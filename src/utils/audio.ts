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

// Browser Web Speech API fallback
export function speakWithBrowserSpeech(
  text: string,
  options: {
    rate?: number;
    pitch?: number;
    voiceName?: string;
    lang?: string;
    onEnd?: () => void;
    onError?: (err: any) => void;
  } = {}
) {
  if (!('speechSynthesis' in window)) {
    throw new Error('Speech synthesis is not supported in this browser.');
  }

  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = options.rate || 1.0;
  utterance.pitch = options.pitch || 1.0;

  const voices = window.speechSynthesis.getVoices();

  // Try to find matching voice for Hindi or English
  if (options.voiceName) {
    const matched = voices.find((v) => v.name.toLowerCase().includes(options.voiceName!.toLowerCase()));
    if (matched) utterance.voice = matched;
  } else {
    // Check if text is Hindi
    const isHindi = /[\u0900-\u097F]/.test(text);
    if (isHindi) {
      const hindiVoice = voices.find((v) => v.lang.startsWith('hi') || v.name.toLowerCase().includes('hindi') || v.name.toLowerCase().includes('india'));
      if (hindiVoice) utterance.voice = hindiVoice;
    }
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
