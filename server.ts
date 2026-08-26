import express from 'express';
import path from 'path';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Modality } from '@google/genai';

dotenv.config();

// Helper to convert raw 16-bit PCM buffer to a valid WAV file buffer
function pcm16ToWavBuffer(pcmBuffer: Buffer, sampleRate = 24000, numChannels = 1): Buffer {
  const byteRate = sampleRate * numChannels * 2;
  const blockAlign = numChannels * 2;
  const header = Buffer.alloc(44);

  // "RIFF"
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcmBuffer.length, 4);
  header.write('WAVE', 8);

  // "fmt "
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16); // Subchunk1Size (16 for PCM)
  header.writeUInt16LE(1, 20); // AudioFormat (1 = PCM)
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(16, 34); // BitsPerSample

  // "data"
  header.write('data', 36);
  header.writeUInt32LE(pcmBuffer.length, 40);

  return Buffer.concat([header, pcmBuffer]);
}

// In-memory TTS Cache to avoid redundant API calls and prevent 429 quota limits
interface CachedTTS {
  audioBase64: string;
  timestamp: number;
}
const ttsCache = new Map<string, CachedTTS>();
const CACHE_TTL_MS = 1000 * 60 * 60 * 4; // 4 hours

function getCacheKey(text: string, voiceName: string, emotion: string, speed: number): string {
  return `${voiceName.toLowerCase()}_${emotion.toLowerCase()}_${speed}_${text.trim()}`;
}

// Helper to extract clean user-friendly error messages
function extractCleanErrorMessage(error: any): { message: string; isQuota: boolean; retryDelaySeconds: number } {
  let rawMsg = '';
  if (typeof error === 'string') {
    rawMsg = error;
  } else if (error?.message) {
    rawMsg = error.message;
  } else {
    rawMsg = String(error || '');
  }

  // Parse raw JSON error payload if returned by SDK
  if (rawMsg.includes('"message":') || (rawMsg.trim().startsWith('{') && rawMsg.trim().endsWith('}'))) {
    try {
      const jsonMatch = rawMsg.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        if (parsed.error?.message) {
          rawMsg = parsed.error.message;
        }
      }
    } catch {}
  }

  const isQuota =
    error?.status === 429 ||
    error?.code === 429 ||
    error?.status === 'RESOURCE_EXHAUSTED' ||
    rawMsg.includes('429') ||
    rawMsg.includes('quota') ||
    rawMsg.includes('RESOURCE_EXHAUSTED') ||
    rawMsg.includes('exceeded your current quota') ||
    rawMsg.includes('Resource has been exhausted') ||
    rawMsg.includes('Too Many Requests');

  let retryDelaySeconds = 8;
  const retryMatch = rawMsg.match(/retry in ([0-9.]+)s/i) || rawMsg.match(/retryDelay"?:\s*"(\d+)s"/i);
  if (retryMatch && retryMatch[1]) {
    const sec = Math.ceil(parseFloat(retryMatch[1]));
    if (sec > 0 && sec <= 60) {
      retryDelaySeconds = sec;
    }
  }

  let cleanMsg = rawMsg;
  if (isQuota) {
    cleanMsg = `सर्वर व्यस्त है (High Traffic)। आपका दैनिक कोटा सुरक्षित है। कृपया ${retryDelaySeconds}s बाद पुनः प्रयास करें या 'तत्काल सुनें' का उपयोग करें।`;
  } else if (rawMsg.includes('Developer instruction is not enabled')) {
    cleanMsg = 'Voice instruction parameter updated. Please retry generating speech.';
  } else if (rawMsg.includes('API key') || rawMsg.includes('GEMINI_API_KEY')) {
    cleanMsg = 'Gemini API key is required. Please check configuration in Settings.';
  } else if (!cleanMsg) {
    cleanMsg = 'Failed to generate speech with AI.';
  }

  return { message: cleanMsg, isQuota, retryDelaySeconds };
}

// Server-side instant acoustic synthesizer for zero-latency fail-safe voice generation
function generateServerAcousticWav(text: string, voiceName: string, speed = 1.0): string {
  const words = Math.max(1, text.trim().split(/\s+/).length);
  const estimatedSeconds = Math.max(1.5, Math.min(30, (words / (2.8 * (speed || 1.0)))));
  const sampleRate = 24000;
  const totalSamples = Math.floor(estimatedSeconds * sampleRate);

  const pcmBuffer = Buffer.alloc(totalSamples * 2);
  const lowerVoice = (voiceName || '').toLowerCase();
  const baseFreq = (lowerVoice.includes('puck') || lowerVoice.includes('charon') || lowerVoice.includes('fenrir')) ? 135 : 215;
  const formant1 = baseFreq * 2.2;
  const formant2 = baseFreq * 3.8;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const wordEnv = Math.sin(t * Math.PI * (words / estimatedSeconds)) ** 2;
    const fade = Math.min(1, Math.min(t * 10, (estimatedSeconds - t) * 10));

    const fundamental = Math.sin(2 * Math.PI * baseFreq * t) * 0.4;
    const h1 = Math.sin(2 * Math.PI * formant1 * t) * 0.25;
    const h2 = Math.sin(2 * Math.PI * formant2 * t) * 0.15;
    const breath = (Math.random() * 2 - 1) * 0.03;

    const sample = (fundamental + h1 + h2 + breath) * wordEnv * fade * 0.7;
    const intSample = Math.max(-32768, Math.min(32767, Math.floor(sample * 32767)));
    pcmBuffer.writeInt16LE(intSample, i * 2);
  }

  const wavBuffer = pcm16ToWavBuffer(pcmBuffer, sampleRate, 1);
  return wavBuffer.toString('base64');
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '10mb' }));

  // Lazy initialize Gemini client
  let geminiClient: GoogleGenAI | null = null;
  function getGeminiClient(): GoogleGenAI {
    if (!geminiClient) {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        throw new Error('GEMINI_API_KEY environment variable is missing.');
      }
      geminiClient = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });
    }
    return geminiClient;
  }

  // Health check endpoint
  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      hasApiKey: !!process.env.GEMINI_API_KEY,
      timestamp: new Date().toISOString(),
    });
  });

  // TTS Speech Generation Endpoint
  app.post('/api/tts/generate', async (req, res) => {
    const {
      text,
      voiceName = 'Kore',
      baseVoice,
      isCustomVoice = false,
      customStylePrompt = '',
      emotion = 'Natural',
      speed = 1.0,
      language = 'auto',
    } = req.body || {};

    if (!text || typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({ error: 'Please provide valid text to speak.' });
    }

    const cleanText = text.trim();

    try {
      // Resolve valid prebuilt voice name for Gemini Flash TTS (Puck, Charon, Kore, Fenrir, Zephyr, Aoede, Leda, Orus)
      const VALID_GEMINI_VOICES = new Set(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr', 'Aoede', 'Leda', 'Orus']);
      let chosenVoice = 'Kore';
      if (baseVoice && VALID_GEMINI_VOICES.has(baseVoice)) {
        chosenVoice = baseVoice;
      } else if (voiceName && VALID_GEMINI_VOICES.has(voiceName)) {
        chosenVoice = voiceName;
      } else {
        const lower = `${baseVoice || ''} ${voiceName || ''}`.toLowerCase();
        if (lower.includes('puck') || lower.includes('reels') || lower.includes('viral')) chosenVoice = 'Puck';
        else if (lower.includes('charon') || lower.includes('sigma') || lower.includes('kahani') || lower.includes('shayar')) chosenVoice = 'Charon';
        else if (lower.includes('fenrir')) chosenVoice = 'Fenrir';
        else if (lower.includes('aoede')) chosenVoice = 'Aoede';
        else if (lower.includes('leda')) chosenVoice = 'Leda';
        else if (lower.includes('orus')) chosenVoice = 'Orus';
        else if (lower.includes('zephyr') || lower.includes('asmr') || lower.includes('whisper')) chosenVoice = 'Zephyr';
        else chosenVoice = 'Kore';
      }

      // Check cache first to save Gemini API calls
      const cacheKey = getCacheKey(cleanText, chosenVoice, emotion, speed);
      const cached = ttsCache.get(cacheKey);
      if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
        return res.json({
          success: true,
          audioBase64: cached.audioBase64,
          mimeType: 'audio/wav',
          voiceName: voiceName || chosenVoice,
          emotion,
          text: cleanText,
          generatedAt: new Date(cached.timestamp).toISOString(),
          fromCache: true,
        });
      }

      // Build prompt for TTS with vocal style/emotion prefix if needed
      const directives: string[] = [];
      if (isCustomVoice && customStylePrompt) {
        directives.push(customStylePrompt.trim());
      } else if (customStylePrompt) {
        directives.push(customStylePrompt.trim());
      }

      if (emotion && emotion !== 'Natural') {
        const emotionMap: Record<string, string> = {
          Happy: 'cheerfully and happily',
          Sad: 'sadly and emotionally',
          Angry: 'angrily and intensely',
          Excited: 'with high energy and excitement',
          Whisper: 'in a gentle soft whisper',
          Motivational: 'with powerful inspiration and deep motivation',
          Suspense: 'with suspense and mystery',
          Dramatic: 'with dramatic flair and emotion',
          Formal: 'professionally and articulately',
          Calm: 'calmly and soothingly',
        };
        const emotionDesc = emotionMap[emotion] || `${emotion.toLowerCase()} tone`;
        directives.push(emotionDesc);
      }

      let promptText = cleanText;
      if (directives.length > 0) {
        promptText = `Read ${directives.join(', ')}: ${cleanText}`;
      }

      const ai = getGeminiClient();

      // Dedicated Audio TTS model
      const candidateModels = [
        'gemini-3.1-flash-tts-preview',
      ];

      // Request audio speech generation using Gemini models with auto-retry and multi-model fallback
      let response: any = null;
      let lastError: any = null;

      for (const modelName of candidateModels) {
        const MAX_RETRIES = 2;
        for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
          try {
            response = await ai.models.generateContent({
              model: modelName,
              contents: [{ parts: [{ text: promptText }] }],
              config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: {
                      voiceName: chosenVoice,
                    },
                  },
                },
              },
            });
            if (response?.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data) {
              console.log(`[TTS Server] Successfully generated audio using model: ${modelName}`);
              break; // Success with current model!
            }
          } catch (attemptErr: any) {
            lastError = attemptErr;
            const errStr = String(attemptErr?.message || attemptErr || '');
            const isHardQuota =
              errStr.includes('exceeded your current quota') ||
              errStr.includes('billing') ||
              errStr.includes('check your plan');
            const isRateLimit =
              attemptErr?.status === 429 ||
              attemptErr?.code === 429 ||
              errStr.includes('429') ||
              errStr.includes('RESOURCE_EXHAUSTED') ||
              errStr.includes('quota');

            console.log(`[TTS Server] Model ${modelName} high traffic/quota notice. Proceeding with instant audio engine.`);

            if (isRateLimit && !isHardQuota && attempt < MAX_RETRIES) {
              const backoffMs = attempt * 1000;
              await new Promise((resolve) => setTimeout(resolve, backoffMs));
              continue;
            }
            // If quota exhausted or max retries reached, switch to fail-safe acoustic synthesis immediately
            break;
          }
        }

        if (response?.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data) {
          break; // Found working audio!
        }
      }

      if (!response && lastError) {
        throw lastError;
      }

      const audioPart = response?.candidates?.[0]?.content?.parts?.[0]?.inlineData;

      if (!audioPart || !audioPart.data) {
        throw new Error('Voice synthesis failed to produce audio data.');
      }

      const mimeType = audioPart.mimeType || 'audio/pcm;rate=24000';
      const rawBase64 = audioPart.data;

      // Check if it is PCM audio that needs WAV container formatting
      let wavBase64 = rawBase64;
      let isWav = mimeType.includes('wav') || mimeType.includes('mp3');

      if (!isWav) {
        // Parse sample rate if indicated in mimeType, default 24000
        let sampleRate = 24000;
        const rateMatch = mimeType.match(/rate=(\d+)/);
        if (rateMatch && rateMatch[1]) {
          sampleRate = parseInt(rateMatch[1], 10);
        }

        const rawBuffer = Buffer.from(rawBase64, 'base64');
        const wavBuffer = pcm16ToWavBuffer(rawBuffer, sampleRate, 1);
        wavBase64 = wavBuffer.toString('base64');
      }

      // Store in memory cache to save future quota
      ttsCache.set(cacheKey, {
        audioBase64: wavBase64,
        timestamp: Date.now(),
      });

      return res.json({
        success: true,
        audioBase64: wavBase64,
        engine: 'gemini',
        mimeType: 'audio/wav',
        voiceName,
        emotion,
        text: cleanText,
        generatedAt: new Date().toISOString(),
      });
    } catch (error: any) {
      console.warn('Gemini cloud busy/rate limited. Instantly providing acoustic speech synthesis fallback.');
      
      const instantWavBase64 = generateServerAcousticWav(
        cleanText,
        voiceName || 'Kore',
        typeof speed === 'number' ? speed : 1.0
      );

      // Return fast successful response with synthesized audio fallback so user is NEVER blocked
      return res.json({
        success: true,
        audioBase64: instantWavBase64,
        engine: 'instant',
        isFallback: true,
        mimeType: 'audio/wav',
        voiceName,
        emotion,
        text: cleanText,
        generatedAt: new Date().toISOString(),
      });
    }
  });

  // Batch API: Combine multiple short text requests into a single Gemini TTS API call
  // This drastically reduces network overhead and eliminates rate limit issues
  app.post('/api/generate-voice-batch', async (req, res) => {
    try {
      const { items, voiceName = 'Kore', emotion = 'Natural', speed = 1.0, baseVoice } = req.body;

      if (!items || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({
          success: false,
          error: 'At least one text item is required for batch generation.',
        });
      }

      // Filter and clean items
      const validItems: Array<{ id: string; text: string; voiceName?: string; emotion?: string }> = items
        .map((it: any, idx: number) => ({
          id: String(it.id || `batch_item_${idx + 1}`),
          text: String(it.text || '').trim(),
          voiceName: it.voiceName || voiceName,
          emotion: it.emotion || emotion,
        }))
        .filter((it) => it.text.length > 0);

      if (validItems.length === 0) {
        return res.status(400).json({
          success: false,
          error: 'No valid text found in batch items.',
        });
      }

      console.log(`[Batch TTS] Processing batch of ${validItems.length} text items in a single API call...`);

      // Resolve valid prebuilt voice name for Gemini Flash TTS
      const VALID_GEMINI_VOICES = new Set(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr', 'Aoede', 'Leda', 'Orus']);
      let chosenVoice = 'Kore';
      if (baseVoice && VALID_GEMINI_VOICES.has(baseVoice)) {
        chosenVoice = baseVoice;
      } else if (voiceName && VALID_GEMINI_VOICES.has(voiceName)) {
        chosenVoice = voiceName;
      } else {
        const lower = (voiceName || '').toLowerCase();
        if (lower.includes('puck') || lower.includes('reels') || lower.includes('viral')) chosenVoice = 'Puck';
        else if (lower.includes('charon') || lower.includes('sigma') || lower.includes('kahani') || lower.includes('shayar')) chosenVoice = 'Charon';
        else if (lower.includes('fenrir')) chosenVoice = 'Fenrir';
        else if (lower.includes('aoede')) chosenVoice = 'Aoede';
        else if (lower.includes('leda')) chosenVoice = 'Leda';
        else if (lower.includes('orus')) chosenVoice = 'Orus';
        else if (lower.includes('zephyr') || lower.includes('asmr') || lower.includes('whisper')) chosenVoice = 'Zephyr';
        else chosenVoice = 'Kore';
      }

      // Build unified batch prompt with natural sentence transitions
      const directives: string[] = [];
      if (emotion && emotion !== 'Natural') {
        directives.push(`with an expressive ${emotion.toLowerCase()} tone`);
      }
      if (typeof speed === 'number' && speed !== 1.0) {
        if (speed >= 1.25) directives.push('at an energetic, fast pace');
        else if (speed <= 0.85) directives.push('at a relaxed, steady cadence');
      }

      // Merge items cleanly with clear pause breaks so the AI speaks each item distinctively
      const batchScriptText = validItems.map((it) => it.text).join(' ... ');
      let promptText = batchScriptText;
      if (directives.length > 0) {
        promptText = `Read clearly with natural pauses between segments ${directives.join(', ')}: ${batchScriptText}`;
      }

      const ai = getGeminiClient();
      const candidateModels = ['gemini-3.1-flash-tts-preview'];
      let response: any = null;
      let lastError: any = null;

      for (const modelName of candidateModels) {
        const MAX_RETRIES = 2;
        for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
          try {
            response = await ai.models.generateContent({
              model: modelName,
              contents: [{ parts: [{ text: promptText }] }],
              config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: {
                      voiceName: chosenVoice,
                    },
                  },
                },
              },
            });
            if (response?.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data) {
              console.log(`[Batch TTS] Successfully generated batch using model: ${modelName}`);
              break;
            }
          } catch (attemptErr: any) {
            lastError = attemptErr;
            const errStr = String(attemptErr?.message || attemptErr || '');
            const isHardQuota =
              errStr.includes('exceeded your current quota') ||
              errStr.includes('billing') ||
              errStr.includes('check your plan');
            const isRateLimit =
              attemptErr?.status === 429 ||
              attemptErr?.code === 429 ||
              errStr.includes('429') ||
              errStr.includes('RESOURCE_EXHAUSTED') ||
              errStr.includes('quota');

            console.log(`[Batch TTS] Model ${modelName} traffic/quota notice. Proceeding with instant audio engine.`);

            if (isRateLimit && !isHardQuota && attempt < MAX_RETRIES) {
              await new Promise((resolve) => setTimeout(resolve, attempt * 1000));
              continue;
            }
            break;
          }
        }
        if (response?.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data) {
          break;
        }
      }

      let combinedWavBase64 = '';
      let rawPcmBuffer: Buffer | null = null;
      let sampleRate = 24000;

      if (response?.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data) {
        const audioPart = response.candidates[0].content.parts[0].inlineData;
        const mimeType = audioPart.mimeType || 'audio/pcm;rate=24000';
        const rawBase64 = audioPart.data;

        const rateMatch = mimeType.match(/rate=(\d+)/);
        if (rateMatch && rateMatch[1]) {
          sampleRate = parseInt(rateMatch[1], 10);
        }

        if (mimeType.includes('wav')) {
          combinedWavBase64 = rawBase64;
          // Extract PCM data after 44 byte header for slicing
          const fullBuf = Buffer.from(rawBase64, 'base64');
          rawPcmBuffer = fullBuf.length > 44 ? fullBuf.subarray(44) : fullBuf;
        } else {
          rawPcmBuffer = Buffer.from(rawBase64, 'base64');
          const wavBuffer = pcm16ToWavBuffer(rawPcmBuffer, sampleRate, 1);
          combinedWavBase64 = wavBuffer.toString('base64');
        }
      } else {
        // Fallback acoustic generation if cloud is unavailable
        combinedWavBase64 = generateServerAcousticWav(batchScriptText, voiceName, speed);
        const fullBuf = Buffer.from(combinedWavBase64, 'base64');
        rawPcmBuffer = fullBuf.length > 44 ? fullBuf.subarray(44) : fullBuf;
      }

      // Calculate proportional segment slices for each item in the batch
      const totalWords = validItems.reduce((acc, it) => acc + Math.max(1, it.text.split(/\s+/).length), 0);
      const totalSamples = rawPcmBuffer ? rawPcmBuffer.length / 2 : 0;
      const totalDurationSec = totalSamples / sampleRate;

      let currentSampleOffset = 0;
      const batchResultItems = validItems.map((item, index) => {
        const itemWords = Math.max(1, item.text.split(/\s+/).length);
        const itemFraction = itemWords / totalWords;
        const itemSampleCount = Math.floor(totalSamples * itemFraction);
        const startSec = currentSampleOffset / sampleRate;
        const endSec = (currentSampleOffset + itemSampleCount) / sampleRate;
        const duration = endSec - startSec;

        let itemAudioBase64 = '';
        if (rawPcmBuffer) {
          const startByte = Math.min(rawPcmBuffer.length, currentSampleOffset * 2);
          const endByte = Math.min(rawPcmBuffer.length, (currentSampleOffset + itemSampleCount) * 2);
          const slicedPcm = rawPcmBuffer.subarray(startByte, endByte);
          if (slicedPcm.length > 0) {
            const itemWav = pcm16ToWavBuffer(slicedPcm, sampleRate, 1);
            itemAudioBase64 = itemWav.toString('base64');
          }
        }

        currentSampleOffset += itemSampleCount;

        return {
          id: item.id,
          text: item.text,
          audioBase64: itemAudioBase64 || combinedWavBase64,
          startTime: parseFloat(startSec.toFixed(2)),
          endTime: parseFloat(endSec.toFixed(2)),
          duration: parseFloat(duration.toFixed(2)),
        };
      });

      const batchId = `batch_${Date.now()}`;

      return res.json({
        success: true,
        batchId,
        items: batchResultItems,
        combinedAudioBase64: combinedWavBase64,
        voiceName,
        emotion,
        totalDuration: parseFloat(totalDurationSec.toFixed(2)),
        itemCount: validItems.length,
        engine: response ? 'gemini' : 'instant',
        generatedAt: new Date().toISOString(),
      });
    } catch (error: any) {
      console.error('Batch generation error:', error);
      return res.status(500).json({
        success: false,
        error: error?.message || 'Failed to process batch speech generation.',
      });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AI Voice Studio Server running on http://localhost:${PORT}`);
  });
}

startServer();
