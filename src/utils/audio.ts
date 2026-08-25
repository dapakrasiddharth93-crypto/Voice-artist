// Audio utility helper for handling AI voice playback, WAV blobs, and browser Web Speech API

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
  if (!('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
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
  if (!('speechSynthesis' in window)) {
    throw new Error('Speech synthesis is not supported in this browser.');
  }

  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = Math.max(0.5, Math.min(2.0, options.rate || 1.0));
  utterance.pitch = Math.max(0.5, Math.min(2.0, options.pitch || 1.0));

  const bestVoice = getBestBrowserVoice(text, options.voiceName);
  if (bestVoice) {
    utterance.voice = bestVoice;
  }

  if (options.onStart) {
    utterance.onstart = options.onStart;
  }
  if (options.onEnd) {
    utterance.onend = options.onEnd;
  }
  if (options.onError) {
    utterance.onerror = options.onError;
  }

  window.speechSynthesis.speak(utterance);
}

export function stopBrowserSpeech() {
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}
