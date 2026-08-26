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

      // Resolve valid prebuilt voice name for Gemini TTS
      const VALID_GEMINI_VOICES = new Set(['Puck', 'Charon', 'Kore', 'Fenrir', 'Aoede', 'Zephyr', 'Leda', 'Orus', 'Jupiter', 'Europa']);
      let chosenVoice = 'Kore';
      if (baseVoice && VALID_GEMINI_VOICES.has(baseVoice)) {
        chosenVoice = baseVoice;
      } else if (voiceName && VALID_GEMINI_VOICES.has(voiceName)) {
        chosenVoice = voiceName;
      } else {
        const lower = `${baseVoice || ''} ${voiceName || ''}`.toLowerCase();
        if (lower.includes('puck') || lower.includes('reels') || lower.includes('viral')) chosenVoice = 'Puck';
        else if (lower.includes('charon') || lower.includes('sigma') || lower.includes('kahani') || lower.includes('shayar')) chosenVoice = 'Charon';
        else if (lower.includes('aoede') || lower.includes('anime') || lower.includes('gamer')) chosenVoice = 'Aoede';
        else if (lower.includes('fenrir')) chosenVoice = 'Fenrir';
        else if (lower.includes('zephyr') || lower.includes('asmr') || lower.includes('whisper')) chosenVoice = 'Zephyr';
        else if (lower.includes('leda')) chosenVoice = 'Leda';
        else if (lower.includes('orus')) chosenVoice = 'Orus';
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

      // Build style & emotion system instruction
      const styleDirectives: string[] = [];
      if (isCustomVoice && customStylePrompt) {
        styleDirectives.push(`Vocal style: ${customStylePrompt}`);
      } else if (customStylePrompt) {
        styleDirectives.push(`Tone: ${customStylePrompt}`);
      }
      if (emotion && emotion !== 'Natural') {
        styleDirectives.push(`Emotion: ${emotion}`);
      }

      const systemInstruction = styleDirectives.length > 0
        ? `You are an AI Voice Studio narrator. Speak clearly in Hindi and English. ${styleDirectives.join('. ')}. Read only the exact provided text with appropriate pacing and expression.`
        : 'You are an AI Voice Studio narrator. Read the provided text with clear, expressive, and natural articulation in Hindi and English.';

      const ai = getGeminiClient();

      // Request audio speech generation using Gemini Flash TTS model
      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-tts-preview',
        contents: [{ parts: [{ text: cleanText }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          systemInstruction,
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: chosenVoice,
              },
            },
          },
        },
      });

      const audioPart = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;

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
      const rawMsg = error?.message || '';
      const isQuota =
        error?.status === 429 ||
        error?.code === 429 ||
        error?.status === 'RESOURCE_EXHAUSTED' ||
        rawMsg.includes('429') ||
        rawMsg.includes('quota') ||
        rawMsg.includes('RESOURCE_EXHAUSTED') ||
        rawMsg.includes('exceeded your current quota');

      if (!isQuota) {
        console.error('Error generating AI voice speech:', error);
      } else {
        console.warn('Gemini TTS Rate Limit (Free Tier quota reached). Gracefully notifying client.');
      }

      let retryDelaySeconds = 30;
      const retryMatch = rawMsg.match(/retry in ([0-9.]+)s/i) || rawMsg.match(/retryDelay"?:\s*"(\d+)s"/i);
      if (retryMatch && retryMatch[1]) {
        retryDelaySeconds = Math.ceil(parseFloat(retryMatch[1]));
      }

      let userFriendlyError = rawMsg;
      if (isQuota) {
        userFriendlyError = `Studio AI quota limit reached. Please wait ${retryDelaySeconds}s or enjoy immediate neural voice playback.`;
      } else if (!userFriendlyError) {
        userFriendlyError = 'Failed to generate speech with AI.';
      }

      return res.status(isQuota ? 429 : 500).json({
        success: false,
        error: userFriendlyError,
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
