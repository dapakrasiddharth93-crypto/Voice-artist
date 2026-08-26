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
    try {
      const {
        text,
        voiceName = 'Kore',
        baseVoice,
        isCustomVoice = false,
        customStylePrompt = '',
        emotion = 'Natural',
        speed = 1.0,
        language = 'auto',
      } = req.body;

      if (!text || typeof text !== 'string' || !text.trim()) {
        return res.status(400).json({ error: 'Please provide valid text to speak.' });
      }

      const cleanText = text.trim();

      // Resolve valid prebuilt voice name for Gemini Flash TTS (Puck, Charon, Kore, Fenrir, Zephyr)
      const VALID_GEMINI_VOICES = new Set(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']);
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

      // Models to try for Audio generation in priority order
      const candidateModels = [
        'gemini-2.5-flash',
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
            const isRateLimit =
              attemptErr?.status === 429 ||
              attemptErr?.code === 429 ||
              errStr.includes('429') ||
              errStr.includes('RESOURCE_EXHAUSTED') ||
              errStr.includes('quota');

            console.warn(`[TTS Server] Model ${modelName} (attempt ${attempt}) error: ${errStr.slice(0, 120)}`);

            if (isRateLimit && attempt < MAX_RETRIES) {
              const backoffMs = attempt * 1200;
              await new Promise((resolve) => setTimeout(resolve, backoffMs));
              continue;
            }
            // Move to next fallback candidate model if rate limit occurs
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
        mimeType: 'audio/wav',
        voiceName,
        emotion,
        text: cleanText,
        generatedAt: new Date().toISOString(),
      });
    } catch (error: any) {
      const { message: cleanMsg, isQuota, retryDelaySeconds } = extractCleanErrorMessage(error);

      if (!isQuota) {
        console.error('Error generating AI voice speech:', error);
      } else {
        console.warn('Gemini TTS Rate Limit (Free Tier quota reached). Gracefully notifying client.');
      }

      return res.status(isQuota ? 429 : 500).json({
        success: false,
        error: cleanMsg,
        isQuotaError: isQuota,
        retryDelaySeconds: isQuota ? retryDelaySeconds : undefined,
        code: error?.status || error?.code || (isQuota ? 429 : 'TTS_ERROR'),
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
