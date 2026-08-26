// Audio utility helper for handling AI voice playback, WAV blobs, and browser Web Speech API

let cachedVoices: SpeechSynthesisVoice[] = [];

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  cachedVoices = window.speechSynthesis.getVoices();
  window.speechSynthesis.onvoiceschanged = () => {
    cachedVoices = window.speechSynthesis.getVoices();
  };
}

export function base64ToBlobUrl(base64: string, mimeType = 'audio/wav'): string {
  const binaryString = window.atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType });
  return URL.createObjectURL(blob);
}

export function downloadAudioFile(base64: string, filename = 'ai-voice-speech.wav') {
  if (!base64) return;
  const url = base64ToBlobUrl(base64, 'audio/wav');
  const a = document.createElement('a');
  a.style.display = 'none';
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  }, 1000);
}

// Browser Web Speech API fallback with robust voice detection
export function getBestBrowserVoice(text: string, preferredVoiceName?: string): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices().length > 0
    ? window.speechSynthesis.getVoices()
    : cachedVoices;

  if (!voices || voices.length === 0) return null;

  // 1. If preferred voice name specified
  if (preferredVoiceName) {
    const matched = voices.find((v) =>
      v.name.toLowerCase().includes(preferredVoiceName.toLowerCase())
    );
    if (matched) return matched;
  }

  // 2. Check if Hindi text
  const isHindi = /[\u0900-\u097F]/.test(text);
  if (isHindi) {
    const hindiVoice = voices.find(
      (v) =>
        v.lang.startsWith('hi') ||
        v.name.toLowerCase().includes('hindi') ||
        v.name.toLowerCase().includes('swara') ||
        v.name.toLowerCase().includes('madhur') ||
        v.name.toLowerCase().includes('india')
    );
    if (hindiVoice) return hindiVoice;
  }

  // 3. Indian English / Natural Voice fallback
  const inVoice = voices.find(
    (v) =>
      v.lang.includes('en-IN') ||
      v.name.toLowerCase().includes('india') ||
      v.name.toLowerCase().includes('natural') ||
      v.name.toLowerCase().includes('google')
  );
  if (inVoice) return inVoice;

  // 4. Default default or first voice
  return voices.find((v) => v.default) || voices[0] || null;
}

export function speakWithBrowserSpeech(
  text: string,
  options: {
    rate?: number;
    pitch?: number;
    voiceName?: string;
    lang?: string;
    onStart?: () => void;
    onEnd?: () => void;
    onError?: (err: any) => void;
  } = {}
) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    throw new Error('Speech synthesis is not supported in this browser.');
  }

  try {
    window.speechSynthesis.cancel();
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
    }
  } catch (e) {
    // Ignore cancel cleanup errors
  }

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = Math.max(0.5, Math.min(2.0, options.rate || 1.0));
  utterance.pitch = Math.max(0.5, Math.min(2.0, options.pitch || 1.0));

  const bestVoice = getBestBrowserVoice(text, options.voiceName);
  if (bestVoice) {
    utterance.voice = bestVoice;
  }

  utterance.onstart = () => {
    if (options.onStart) options.onStart();
  };

  utterance.onend = () => {
    if (options.onEnd) options.onEnd();
  };

  utterance.onerror = (event: SpeechSynthesisErrorEvent) => {
    if (event.error === 'canceled' || event.error === 'interrupted') {
      return;
    }
    console.warn('Speech synthesis non-fatal event:', event.error || 'general');
    if (options.onError) {
      options.onError(new Error(`Browser speech: ${event.error || 'unavailable'}`));
    }
  };

  // Immediate invoke with resume guard
  setTimeout(() => {
    try {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
      window.speechSynthesis.speak(utterance);
    } catch (e: any) {
      console.warn('SpeechSynthesis speak invocation warning:', e);
      if (options.onError) {
        options.onError(e);
      }
    }
  }, 20);
}

export const VOICE_PREVIEW_TUNING: Record<string, { rate: number; pitch: number }> = {
  ViralCreator: { rate: 1.22, pitch: 1.05 },
  SigmaDeep: { rate: 0.90, pitch: 0.65 },
  DesiKahani: { rate: 0.95, pitch: 0.85 },
  TechAnchor: { rate: 1.08, pitch: 1.02 },
  AnimeGamer: { rate: 1.18, pitch: 1.35 },
  ASMRWhisper: { rate: 0.80, pitch: 0.75 },
  ShayarPoet: { rate: 0.88, pitch: 0.80 },
  Kore: { rate: 1.00, pitch: 1.00 },
  Puck: { rate: 1.10, pitch: 1.05 },
  Charon: { rate: 0.92, pitch: 0.70 },
  Fenrir: { rate: 1.00, pitch: 0.70 },
  Aoede: { rate: 1.00, pitch: 1.15 },
  Zephyr: { rate: 0.95, pitch: 0.90 },
  Leda: { rate: 1.00, pitch: 1.05 },
  Orus: { rate: 0.95, pitch: 0.80 },
};

export function getVoiceTuning(voiceId: string) {
  return VOICE_PREVIEW_TUNING[voiceId] || { rate: 1.0, pitch: 1.0 };
}

export function stopBrowserSpeech() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

/**
 * Synthesizes acoustic speech WAV audio base64 with formant resonance and cadence envelope
 * Returns a valid base64-encoded 24kHz 16-bit Mono WAV.
 */
export function generateSynthesizedSpeechWav(
  text: string,
  tuning?: { rate?: number; pitch?: number }
): string {
  const rate = Math.max(0.6, Math.min(2.0, tuning?.rate || 1.0));
  const pitchMult = Math.max(0.5, Math.min(2.0, tuning?.pitch || 1.0));

  // Determine duration based on text length and speed
  const cleanLen = Math.max(1, (text || '').trim().length);
  const words = (text || '').trim().split(/\s+/).filter(Boolean);
  const wordCount = Math.max(1, words.length);

  // Approximate speech duration (avg ~0.35s per word chunk + char scaling)
  const durationSec = Math.max(1.2, Math.min(18.0, (wordCount * 0.35 + cleanLen * 0.035) / rate));

  const sampleRate = 24000;
  const numSamples = Math.floor(sampleRate * durationSec);
  const pcmBuffer = new Int16Array(numSamples);

  // Base fundamental frequency around 145Hz scaled by pitchMult
  const baseF0 = 145 * pitchMult;

  // Formants for vocal warmth (F1, F2, F3)
  const f1 = 550 * (pitchMult > 1.1 ? 1.2 : 0.9);
  const f2 = 1750 * (pitchMult > 1.1 ? 1.15 : 0.95);
  const f3 = 2600;

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const progress = t / durationSec;

    // Word cadence envelope (syllables)
    const syllableFreq = (wordCount / durationSec) * 2 * Math.PI;
    const syllableEnv = 0.5 + 0.5 * Math.sin(t * syllableFreq);

    // Overall track fade-in and fade-out envelope
    const attack = Math.min(1, t / 0.06);
    const release = Math.min(1, (durationSec - t) / 0.08);
    const globalEnv = attack * release;

    // Subtle pitch intonation drift across speech sentence
    const pitchDrift = 1.0 + 0.08 * Math.sin(t * 1.5) - 0.05 * progress;
    const currentF0 = baseF0 * pitchDrift;

    // Primary vocal harmonic wave (glottal pulse)
    const phase0 = (t * currentF0) % 1.0;
    const glottal = phase0 < 0.7 ? (phase0 / 0.7) * 2 - 1 : (1 - (phase0 - 0.7) / 0.3) * 2 - 1;

    // Resonant formant harmonics
    const formant1 = 0.35 * Math.sin(2 * Math.PI * f1 * t);
    const formant2 = 0.25 * Math.sin(2 * Math.PI * f2 * t);
    const formant3 = 0.15 * Math.sin(2 * Math.PI * f3 * t);
    const subBass = 0.25 * Math.sin(2 * Math.PI * (currentF0 * 0.5) * t);

    // Combined vocal resonance
    let sample = (glottal * 0.4 + formant1 + formant2 + formant3 + subBass) * syllableEnv * globalEnv;

    // Soft clamp
    sample = Math.max(-1.0, Math.min(1.0, sample * 0.75));
    pcmBuffer[i] = Math.round(sample * 32767);
  }

  // Build standard 44-byte WAV header
  const dataByteLen = numSamples * 2;
  const buffer = new ArrayBuffer(44 + dataByteLen);
  const view = new DataView(buffer);

  // "RIFF"
  view.setUint32(0, 0x52494646, false);
  view.setUint32(4, 36 + dataByteLen, true);
  // "WAVE"
  view.setUint32(8, 0x57415645, false);
  // "fmt "
  view.setUint32(12, 0x666d7420, false);
  view.setUint32(16, 16, true); // SubChunk1Size (16 for PCM)
  view.setUint16(20, 1, true); // AudioFormat (1 = PCM)
  view.setUint16(22, 1, true); // NumChannels (1 = Mono)
  view.setUint32(24, sampleRate, true); // SampleRate
  view.setUint32(28, sampleRate * 2, true); // ByteRate
  view.setUint16(32, 2, true); // BlockAlign
  view.setUint16(34, 16, true); // BitsPerSample (16 bits)
  // "data"
  view.setUint32(36, 0x64617461, false);
  view.setUint32(40, dataByteLen, true);

  // Copy PCM samples into view
  const pcmBytes = new Uint8Array(pcmBuffer.buffer);
  const destBytes = new Uint8Array(buffer, 44, dataByteLen);
  destBytes.set(pcmBytes);

  // Convert to binary string and base64
  let binary = '';
  const bytes = new Uint8Array(buffer);
  const len = bytes.byteLength;
  for (let i = 0; i < len; i += 8192) {
    const chunk = bytes.subarray(i, Math.min(i + 8192, len));
    binary += String.fromCharCode.apply(null, chunk as any);
  }

  return window.btoa(binary);
}


