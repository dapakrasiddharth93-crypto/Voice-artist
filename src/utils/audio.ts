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

