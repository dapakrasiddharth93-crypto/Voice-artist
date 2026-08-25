import { VoiceOption } from '../types';

const STORAGE_KEY = 'vocal_ai_custom_voices_v1';

export function getStoredCustomVoices(): VoiceOption[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    console.error('Failed to load custom voices from storage:', e);
    return [];
  }
}

export function saveStoredCustomVoice(voice: VoiceOption): VoiceOption[] {
  try {
    const existing = getStoredCustomVoices();
    const updated = [voice, ...existing.filter((v) => v.id !== voice.id)];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    return updated;
  } catch (e) {
    console.error('Failed to save custom voice to storage:', e);
    return getStoredCustomVoices();
  }
}

export function deleteStoredCustomVoice(voiceId: string): VoiceOption[] {
  try {
    const existing = getStoredCustomVoices();
    const updated = existing.filter((v) => v.id !== voiceId);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    return updated;
  } catch (e) {
    console.error('Failed to delete custom voice:', e);
    return getStoredCustomVoices();
  }
}
