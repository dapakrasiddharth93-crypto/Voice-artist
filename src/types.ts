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
  engine?: 'gemini' | 'instant';
  audioUrl?: string;
  audioBase64?: string;
  timestamp: number;
  duration?: number;
  generationTimeMs?: number;
  isCustomVoice?: boolean;
  batchId?: string;
  batchIndex?: number;
}

export interface BatchItemRequest {
  id: string;
  text: string;
  voiceName?: string;
  emotion?: EmotionTone;
}

export interface BatchGenerationResult {
  batchId: string;
  items: Array<{
    id: string;
    text: string;
    audioBase64?: string;
    startTime?: number;
    endTime?: number;
    duration?: number;
  }>;
  combinedAudioBase64: string;
  voiceName: string;
  emotion: EmotionTone;
  totalDuration?: number;
  generationTimeMs: number;
}

export type VideoFormat = 'reel' | 'square' | 'landscape';
export type VideoTheme = 'neon-cyan' | 'violet-glow' | 'cyber-dark' | 'sunset-amber';
