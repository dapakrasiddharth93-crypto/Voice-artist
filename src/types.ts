export interface VoiceOption {
  id: string;
  name: string;
  gender: 'Female' | 'Male' | 'Neutral';
  accent: string;
  description: string;
  descriptionHi: string;
  sampleText?: string;
  sampleTextHi?: string;
  tag: string;
  avatarColor: string;
  iconName: string;
  category?: 'trending' | 'standard' | 'creator' | 'story' | 'character';
  isTrending?: boolean;
  isCustom?: boolean;
  baseVoice?: string;
  sampleAudioBase64?: string;
  customStylePrompt?: string;
  createdAt?: number;
}

export interface CustomVoiceRecord {
  id: string;
  name: string;
  gender: 'Female' | 'Male' | 'Neutral';
  baseVoice: string;
  sampleAudioBase64: string;
  customStylePrompt?: string;
  createdAt: number;
}

export type EmotionTone =
  | 'Natural'
  | 'Cheerful'
  | 'Professional'
  | 'Dramatic'
  | 'Calm'
  | 'Storyteller'
  | 'Motivational';

export interface PresetText {
  id: string;
  title: string;
  titleHi: string;
  category: 'Hindi' | 'Hinglish' | 'English' | 'Motivation' | 'Creator';
  text: string;
}

export interface GeneratedSpeechItem {
  id: string;
  text: string;
  voiceId: string;
  voiceName: string;
  emotion: EmotionTone;
  engine?: 'gemini';
  audioUrl?: string;
  audioBase64?: string;
  timestamp: number;
  duration?: number;
  generationTimeMs?: number;
  isCustomVoice?: boolean;
}

export type VideoFormat = 'reel' | 'square' | 'landscape';
export type VideoTheme = 'neon-cyan' | 'violet-glow' | 'cyber-dark' | 'sunset-amber';
