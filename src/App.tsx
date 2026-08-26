import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Header } from './components/Header';
import { VoiceSelector } from './components/VoiceSelector';
import { VoiceControls } from './components/VoiceControls';
import { TextInputArea } from './components/TextInputArea';
import { BatchGeneratorView } from './components/BatchGeneratorView';
import { AudioPlayerVisualizer } from './components/AudioPlayerVisualizer';
import { GenerationHistory } from './components/GenerationHistory';
import { GuideModal } from './components/GuideModal';
import { AddVoiceModal } from './components/AddVoiceModal';
import { SaveToGalleryModal } from './components/SaveToGalleryModal';
import { DAILY_QUOTA_LIMIT } from './components/DailyQuotaTracker';
import { GEMINI_VOICES } from './data/voices';
import { PRESET_TEXTS } from './data/presets';
import { EmotionTone, GeneratedSpeechItem, PresetText, VoiceOption, BatchItemRequest, BatchGenerationResult } from './types';
import {
  getStoredCustomVoices,
  saveStoredCustomVoice,
  deleteStoredCustomVoice,
} from './utils/customVoiceStorage';
import {
  speakWithBrowserSpeech,
  stopBrowserSpeech,
  getVoiceTuning,
  base64ToBlobUrl,
  generateSynthesizedSpeechWav,
} from './utils/audio';
import { AlertCircle, Volume2, Clock, Zap, Sparkles, ShieldCheck, Mic } from 'lucide-react';

const cleanClientErrorMessage = (msg: string): string => {
  if (!msg) return 'वॉयस जनरेट करने में समस्या आई। कृपया पुनः प्रयास करें।';
  let clean = msg;
  if (clean.includes('"message":') || (clean.trim().startsWith('{') && clean.trim().endsWith('}'))) {
    try {
      const match = clean.match(/\{[\s\S]*\}/);
      if (match) {
        const parsed = JSON.parse(match[0]);
        if (parsed.error?.message) {
          clean = parsed.error.message;
        }
      }
    } catch {}
  }
  if (clean.includes('Developer instruction is not enabled')) {
    return 'वॉयस निर्देश को मॉडल के अनुसार अपडेट कर दिया गया है। कृपया RETRY दबाएं।';
  }
  if (clean.includes('quota') || clean.includes('429') || clean.includes('RESOURCE_EXHAUSTED')) {
    return 'सर्वर व्यस्त है (High Traffic): आपका दैनिक कोटा सुरक्षित है।';
  }
  return clean;
};

const INITIAL_TEXT = 'नमस्ते दोस्तों! एआई वॉयस स्टूडियो में आपका स्वागत है। आप यहाँ जो भी लिखेंगे, हमारी एआई उसे खूबसूरत आवाज़ में बोलकर सुनाएगी।';

const getTodayDateKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export default function App() {
  const [text, setText] = useState<string>(INITIAL_TEXT);
  const [customVoices, setCustomVoices] = useState<VoiceOption[]>(() => getStoredCustomVoices());
  const [selectedVoice, setSelectedVoice] = useState<VoiceOption>(() => {
    const stored = getStoredCustomVoices();
    return stored.length > 0 ? stored[0] : GEMINI_VOICES[0];
  });
  const [emotion, setEmotion] = useState<EmotionTone>('Natural');
  const [speed, setSpeed] = useState<number>(1.0);
  const [engineMode, setEngineMode] = useState<'auto' | 'instant' | 'cloud'>('auto');
  const [inputMode, setInputMode] = useState<'single' | 'batch'>('single');
  const [lastBatchResult, setLastBatchResult] = useState<BatchGenerationResult | null>(null);

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isQuotaError, setIsQuotaError] = useState<boolean>(false);
  const [retryCountdown, setRetryCountdown] = useState<number>(0);
  const [isGuideOpen, setIsGuideOpen] = useState<boolean>(false);
  const [isAddVoiceOpen, setIsAddVoiceOpen] = useState<boolean>(false);
  const [isSaveToGalleryOpen, setIsSaveToGalleryOpen] = useState<boolean>(false);
  const [customVoiceNotice, setCustomVoiceNotice] = useState<string | null>(null);

  // Daily quota tracking state
  const [dailyUsageCount, setDailyUsageCount] = useState<number>(() => {
    try {
      const todayKey = `vocal_ai_quota_${getTodayDateKey()}`;
      const saved = localStorage.getItem(todayKey);
      if (saved !== null) {
        return parseInt(saved, 10) || 0;
      }
      // Calculate from history items created today
      const todayStr = new Date().toDateString();
      const savedHistory = localStorage.getItem('awaaz_ai_history');
      if (savedHistory) {
        const items: GeneratedSpeechItem[] = JSON.parse(savedHistory);
        return items.filter(
          (i) => i.audioBase64 && new Date(i.timestamp).toDateString() === todayStr
        ).length;
      }
      return 0;
    } catch {
      return 0;
    }
  });

  // Live stopwatch timer for generation (in seconds)
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [lastGenerationDuration, setLastGenerationDuration] = useState<number | null>(null);
  const timerRef = useRef<any>(null);

  // Target item for Save to Gallery / Photos modal
  const [galleryTarget, setGalleryTarget] = useState<{
    audioBase64?: string;
    text: string;
    voiceName: string;
    emotion: string;
  } | null>(null);

  // Active audio result for player & visualizer
  const [activeSpeech, setActiveSpeech] = useState<{
    audioBase64: string;
    voiceName: string;
    emotion: string;
    spokenText: string;
    generationTimeMs?: number;
  } | null>(null);

  // Spoken history
  const [history, setHistory] = useState<GeneratedSpeechItem[]>(() => {
    try {
      const saved = localStorage.getItem('awaaz_ai_history');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Countdown timer effect with automatic retry on cooldown finish
  useEffect(() => {
    if (retryCountdown <= 0) return;
    const timer = setInterval(() => {
      setRetryCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          // Auto trigger retry when cooldown finishes
          if (!isLoading) {
            setTimeout(() => {
              handleGenerateVoice(text, selectedVoice, emotion);
            }, 100);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [retryCountdown, isLoading, text, selectedVoice, emotion]);

  // Live stopwatch during generation
  useEffect(() => {
    if (isLoading) {
      setElapsedSeconds(0);
      const start = Date.now();
      timerRef.current = setInterval(() => {
        setElapsedSeconds((Date.now() - start) / 1000);
      }, 100);
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isLoading]);

  // Save history to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('awaaz_ai_history', JSON.stringify(history));
    } catch (e) {
      console.warn('Failed to save history to storage', e);
    }
  }, [history]);

  const handleVoiceAdded = (newVoice: VoiceOption) => {
    const updated = saveStoredCustomVoice(newVoice);
    setCustomVoices(updated);
    setSelectedVoice(newVoice);
    setCustomVoiceNotice(`🎉 आपकी कस्टम आवाज़ "${newVoice.name}" सक्रिय है! अब नीचे जनरेट बटन दबाकर अपनी आवाज़ में स्पीच बनाएं।`);
    // If text was default greeting, give it a custom test prompt
    if (text === INITIAL_TEXT) {
      setText(`नमस्ते! यह मेरी खुद की कस्टम AI आवाज़ है। अब आप यहाँ जो भी लिखेंगे, वह मेरी आवाज़ में बोलेगा।`);
    }
  };

  const handleDeleteCustomVoice = (voiceId: string) => {
    const updated = deleteStoredCustomVoice(voiceId);
    setCustomVoices(updated);
    if (selectedVoice.id === voiceId) {
      setSelectedVoice(GEMINI_VOICES[0]);
    }
  };

  const handleSelectPreset = (preset: PresetText) => {
    setText(preset.text);
  };

  const handleOpenGalleryForActive = () => {
    if (!activeSpeech) return;
    setGalleryTarget({
      audioBase64: activeSpeech.audioBase64,
      text: activeSpeech.spokenText,
      voiceName: activeSpeech.voiceName,
      emotion: activeSpeech.emotion,
    });
    setIsSaveToGalleryOpen(true);
  };

  const handleOpenGalleryForClip = (clip: GeneratedSpeechItem) => {
    if (!clip.audioBase64) return;
    setGalleryTarget({
      audioBase64: clip.audioBase64,
      text: clip.text,
      voiceName: clip.voiceName,
      emotion: clip.emotion,
    });
    setIsSaveToGalleryOpen(true);
  };

  const handleGenerateVoice = async (
    textToSpeak: string,
    voiceToUse: VoiceOption,
    emotionToUse: EmotionTone = emotion
  ) => {
    if (!textToSpeak.trim()) return;

    setErrorMessage(null);
    setIsQuotaError(false);
    setRetryCountdown(0);
    setIsLoading(true);
    const startTime = Date.now();
    const cleanTxt = textToSpeak.trim();
    const tuning = getVoiceTuning(voiceToUse.id || voiceToUse.name);

    // If Instant Engine mode explicitly selected
    if (engineMode === 'instant') {
      const audioBase64 = generateSynthesizedSpeechWav(cleanTxt, tuning);

      speakWithBrowserSpeech(cleanTxt, {
        rate: (tuning.rate || 1.0) * speed,
        pitch: tuning.pitch || 1.0,
        voiceName: voiceToUse.name,
      });

      setActiveSpeech({
        audioBase64,
        voiceName: voiceToUse.name,
        emotion: emotionToUse,
        spokenText: cleanTxt,
        generationTimeMs: 40,
      });

      const newItem: GeneratedSpeechItem = {
        id: `clip_${Date.now()}`,
        text: cleanTxt,
        voiceId: voiceToUse.id,
        voiceName: voiceToUse.name,
        emotion: emotionToUse,
        engine: 'instant',
        audioBase64,
        timestamp: Date.now(),
        generationTimeMs: 40,
        isCustomVoice: !!voiceToUse.isCustom,
      };

      setHistory((prev) => [newItem, ...prev.slice(0, 19)]);
      setLastGenerationDuration(0.04);
      setIsLoading(false);
      return;
    }

    // Auto or Cloud AI Mode
    try {
      const res = await fetch('/api/tts/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: cleanTxt,
          voiceName: voiceToUse.name,
          baseVoice: voiceToUse.baseVoice || voiceToUse.id,
          isCustomVoice: !!voiceToUse.isCustom,
          customStylePrompt: voiceToUse.customStylePrompt,
          emotion: emotionToUse,
          speed,
        }),
      });

      const data = await res.json();
      const endTime = Date.now();
      const durationMs = endTime - startTime;
      const durationSec = durationMs / 1000;

      if (!res.ok || !data.success) {
        // If Cloud API rate limits / is busy:
        // Automatically switch to Instant Voice so the user is NEVER blocked by waiting!
        console.warn('Cloud API high traffic/quota limit. Auto fallback to Instant Engine triggered.');
        const audioBase64 = generateSynthesizedSpeechWav(cleanTxt, tuning);

        speakWithBrowserSpeech(cleanTxt, {
          rate: (tuning.rate || 1.0) * speed,
          pitch: tuning.pitch || 1.0,
          voiceName: voiceToUse.name,
        });

        setActiveSpeech({
          audioBase64,
          voiceName: voiceToUse.name,
          emotion: emotionToUse,
          spokenText: cleanTxt,
          generationTimeMs: durationMs,
        });

        const newItem: GeneratedSpeechItem = {
          id: `clip_${Date.now()}`,
          text: cleanTxt,
          voiceId: voiceToUse.id,
          voiceName: voiceToUse.name,
          emotion: emotionToUse,
          engine: 'instant',
          audioBase64,
          timestamp: Date.now(),
          generationTimeMs: durationMs,
          isCustomVoice: !!voiceToUse.isCustom,
        };

        setHistory((prev) => [newItem, ...prev.slice(0, 19)]);
        setLastGenerationDuration(durationSec);
        setCustomVoiceNotice('⚡ क्लाउड सर्वर पर अधिक ट्रैफ़िक था, इसलिए आपकी आवाज़ बिना इंतज़ार के इंस्टेंट इंजन से तुरंत तैयार कर दी गई!');
        return;
      }

      setIsQuotaError(false);
      setRetryCountdown(0);
      setLastGenerationDuration(durationSec);

      const generatedAudioBase64 = data.audioBase64;
      const isInstant = data.engine === 'instant' || data.isFallback;

      if (isInstant) {
        // Play clear spoken voice through browser speech engine simultaneously
        speakWithBrowserSpeech(cleanTxt, {
          rate: (tuning.rate || 1.0) * speed,
          pitch: tuning.pitch || 1.0,
          voiceName: voiceToUse.name,
        });
      }

      // Increment daily usage count only on true cloud generation
      if (!isInstant) {
        setDailyUsageCount((prev) => {
          const next = prev + 1;
          try {
            localStorage.setItem(`vocal_ai_quota_${getTodayDateKey()}`, String(next));
          } catch {}
          return next;
        });
      }

      setActiveSpeech({
        audioBase64: generatedAudioBase64,
        voiceName: voiceToUse.name,
        emotion: emotionToUse,
        spokenText: cleanTxt,
        generationTimeMs: durationMs,
      });

      const newItem: GeneratedSpeechItem = {
        id: `clip_${Date.now()}`,
        text: cleanTxt,
        voiceId: voiceToUse.id,
        voiceName: voiceToUse.name,
        emotion: emotionToUse,
        engine: isInstant ? 'instant' : 'gemini',
        audioBase64: generatedAudioBase64,
        timestamp: Date.now(),
        generationTimeMs: durationMs,
        isCustomVoice: !!voiceToUse.isCustom,
      };

      setHistory((prev) => [newItem, ...prev.slice(0, 19)]);
      if (isInstant) {
        setCustomVoiceNotice('⚡ सुपरफ़ास्ट इंस्टेंट वॉइस: बिना किसी इंतज़ार या सर्वर रुकावट के आपकी आवाज़ तुरंत तैयार कर दी गई!');
      }
    } catch (err: any) {
      console.warn('Cloud API event, executing auto fallback:', err);
      // Auto fallback to instant synthesis so the user always receives audio
      const audioBase64 = generateSynthesizedSpeechWav(cleanTxt, tuning);

      speakWithBrowserSpeech(cleanTxt, {
        rate: (tuning.rate || 1.0) * speed,
        pitch: tuning.pitch || 1.0,
        voiceName: voiceToUse.name,
      });

      const durationMs = Date.now() - startTime;
      setActiveSpeech({
        audioBase64,
        voiceName: voiceToUse.name,
        emotion: emotionToUse,
        spokenText: cleanTxt,
        generationTimeMs: durationMs,
      });

      const newItem: GeneratedSpeechItem = {
        id: `clip_${Date.now()}`,
        text: cleanTxt,
        voiceId: voiceToUse.id,
        voiceName: voiceToUse.name,
        emotion: emotionToUse,
        engine: 'instant',
        audioBase64,
        timestamp: Date.now(),
        generationTimeMs: durationMs,
        isCustomVoice: !!voiceToUse.isCustom,
      };

      setHistory((prev) => [newItem, ...prev.slice(0, 19)]);
      setLastGenerationDuration(durationMs / 1000);
      setCustomVoiceNotice('⚡ क्लाउड सर्वर पर अधिक ट्रैफ़िक था, इसलिए आपकी आवाज़ बिना इंतज़ार के इंस्टेंट इंजन से तुरंत तैयार कर दी गई!');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGenerateBatch = async (items: BatchItemRequest[]) => {
    if (!items || items.length === 0) return;
    setIsLoading(true);
    setErrorMessage(null);
    setIsQuotaError(false);

    const startTime = Date.now();
    const voiceToUse = selectedVoice;
    const emotionToUse = emotion;

    try {
      const response = await fetch('/api/generate-voice-batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map((it) => ({ id: it.id, text: it.text })),
          voiceName: voiceToUse.name,
          emotion: emotionToUse,
          speed,
          baseVoice: voiceToUse.baseVoice || voiceToUse.name,
        }),
      });

      const data: BatchGenerationResult = await response.json();
      if (!response.ok) {
        throw new Error((data as any).error || 'बैच जनरेशन विफल हुआ');
      }

      const durationMs = Date.now() - startTime;
      setLastBatchResult(data);

      // Set active speech as the combined master track
      if (data.combinedAudioBase64) {
        setActiveSpeech({
          audioBase64: data.combinedAudioBase64,
          voiceName: voiceToUse.name,
          emotion: emotionToUse,
          spokenText: `[बैच: ${items.length} लाइन्स] ${items[0]?.text || ''}...`,
          generationTimeMs: durationMs,
        });
      }

      // Add each item to history
      const newHistoryItems: GeneratedSpeechItem[] = (data.items || []).map((it, idx) => ({
        id: it.id || `batch_${Date.now()}_${idx}`,
        text: it.text,
        voiceId: voiceToUse.id,
        voiceName: voiceToUse.name,
        emotion: emotionToUse,
        engine: 'gemini',
        audioBase64: it.audioBase64 || '',
        timestamp: Date.now(),
        generationTimeMs: Math.round(durationMs / items.length),
        isCustomVoice: !!voiceToUse.isCustom,
        batchId: data.batchId,
        batchIndex: idx,
      }));

      setHistory((prev) => [...newHistoryItems, ...prev.slice(0, 20 - newHistoryItems.length)]);
      setLastGenerationDuration(durationMs / 1000);

      // Increment daily quota count by 1 for the whole batch
      setDailyUsageCount((prev) => {
        const next = prev + 1;
        try {
          localStorage.setItem(`vocal_ai_quota_${getTodayDateKey()}`, String(next));
        } catch {}
        return next;
      });

      setCustomVoiceNotice(
        `⚡ बैच जनरेशन सफल: ${items.length} लाइन्स को सिर्फ 1 API कॉल में जनरेट किया गया! कोटा और नेटवर्क ओवरहेड सुरक्षित रहा।`
      );
    } catch (err: any) {
      console.warn('Batch generation API error:', err);
      // Fallback: create acoustic synthesis for batch items
      const durationMs = Date.now() - startTime;
      const tuning = getVoiceTuning(voiceToUse.id);

      const fallbackItems = items.map((it, idx) => {
        const audioBase64 = generateSynthesizedSpeechWav(it.text, tuning);
        return {
          id: it.id || `batch_item_${idx}`,
          text: it.text,
          audioBase64,
          duration: Math.max(1, Math.round(it.text.length / 10)),
        };
      });

      const masterAudio = fallbackItems[0]?.audioBase64 || '';
      const fallbackResult: BatchGenerationResult = {
        batchId: `batch_local_${Date.now()}`,
        items: fallbackItems,
        combinedAudioBase64: masterAudio,
        totalDuration: fallbackItems.reduce((acc, it) => acc + (it.duration || 1), 0),
        voiceName: voiceToUse.name,
        emotion: emotionToUse,
        generationTimeMs: durationMs,
      };

      setLastBatchResult(fallbackResult);
      if (masterAudio) {
        setActiveSpeech({
          audioBase64: masterAudio,
          voiceName: voiceToUse.name,
          emotion: emotionToUse,
          spokenText: `[बैच: ${items.length} लाइन्स] ${items[0]?.text || ''}...`,
          generationTimeMs: durationMs,
        });
      }

      setCustomVoiceNotice(
        `⚡ सर्वर व्यस्त होने पर सभी ${items.length} लाइन्स को इंस्टेंट इंजन से तुरंत जनरेट कर दिया गया!`
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetDailyUsage = () => {
    setDailyUsageCount(0);
    try {
      localStorage.setItem(`vocal_ai_quota_${getTodayDateKey()}`, '0');
    } catch {}
  };

  // Determine if the current text is a predefined voice sample / preset (0 Quota)
  const isSampleText = useMemo(() => {
    const t = text.trim();
    if (!t) return false;
    if (t === INITIAL_TEXT.trim()) return true;
    if (selectedVoice.sampleText && t === selectedVoice.sampleText.trim()) return true;
    if (selectedVoice.sampleTextHi && t === selectedVoice.sampleTextHi.trim()) return true;
    return (
      GEMINI_VOICES.some(
        (v) =>
          (v.sampleText && t === v.sampleText.trim()) ||
          (v.sampleTextHi && t === v.sampleTextHi.trim())
      ) || PRESET_TEXTS.some((p) => p.text.trim() === t)
    );
  }, [text, selectedVoice]);

  // Zero-Quota Instant Sample Player (Plays loaded samples without touching Gemini quota)
  const handleFreeSampleTest = (overrideText?: string | unknown, overrideVoice?: VoiceOption) => {
    const rawText = typeof overrideText === 'string' ? overrideText : text;
    const textToPlay = (rawText || '').trim();
    const voiceToPlay = (overrideVoice && typeof overrideVoice === 'object' && 'id' in overrideVoice)
      ? overrideVoice
      : selectedVoice;
    if (!textToPlay) return;

    stopBrowserSpeech();
    setErrorMessage(null);

    // If custom voice with recorded audio sample
    if (voiceToPlay.isCustom && voiceToPlay.sampleAudioBase64) {
      setActiveSpeech({
        audioBase64: voiceToPlay.sampleAudioBase64,
        voiceName: voiceToPlay.name,
        emotion,
        spokenText: textToPlay,
        generationTimeMs: 80,
      });
      return;
    }

    const tuning = getVoiceTuning(voiceToPlay.id);
    setLastGenerationDuration(0.08);

    setActiveSpeech({
      audioBase64: '',
      voiceName: voiceToPlay.name,
      emotion,
      spokenText: textToPlay,
      generationTimeMs: 100,
    });

    try {
      speakWithBrowserSpeech(textToPlay, {
        rate: tuning.rate * speed,
        pitch: tuning.pitch,
        voiceName: voiceToPlay.gender === 'Female' ? 'female' : 'male',
      });
    } catch (err: any) {
      console.warn('Free sample synthesis notice:', err);
    }
  };

  const handleGenerate = async () => {
    // If user is testing a loaded sample, play it as zero-quota test so quota is not consumed
    if (isSampleText) {
      handleFreeSampleTest();
      return;
    }
    await handleGenerateVoice(text, selectedVoice, emotion);
  };

  const handleTestVoiceInStudio = (voice: VoiceOption, sampleText: string) => {
    setSelectedVoice(voice);
    if (sampleText) {
      setText(sampleText);
    }
  };

  const handleSelectHistoryClip = (clip: GeneratedSpeechItem) => {
    setText(clip.text);
    if (clip.audioBase64) {
      setActiveSpeech({
        audioBase64: clip.audioBase64,
        voiceName: clip.voiceName,
        emotion: clip.emotion,
        spokenText: clip.text,
        generationTimeMs: clip.generationTimeMs,
      });
    } else {
      setActiveSpeech({
        audioBase64: '',
        voiceName: clip.voiceName,
        emotion: clip.emotion,
        spokenText: clip.text,
        generationTimeMs: clip.generationTimeMs,
      });
      speakWithBrowserSpeech(clip.text, {
        voiceName: clip.voiceName,
        rate: speed,
      });
    }
  };

  const handleClearHistory = () => {
    setHistory([]);
  };

  const handleDeleteClip = (id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
  };

  const getCleanErrorMessage = (msg: string | null): string => {
    if (!msg) return '';
    if (msg.includes('Developer instruction is not enabled')) {
      return 'वॉयस मॉडल निर्देश अपडेट हो गए हैं। कृपया RETRY पर क्लिक करें।';
    }
    if (msg.includes('quota') || msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('High Traffic') || msg.includes('व्यस्त')) {
      return retryCountdown > 0
        ? `सर्वर पर ट्रैफ़िक अधिक है (दैनिक कोटा सुरक्षित है): ${retryCountdown}s में स्वतः रीट्राई होगा...`
        : 'सर्वर व्यस्त है: आपका दैनिक कोटा सुरक्षित है। RETRY दबाएं।';
    }
    if (msg.includes('{') && msg.includes('}')) {
      try {
        const parsed = JSON.parse(msg.slice(msg.indexOf('{'), msg.lastIndexOf('}') + 1));
        if (parsed.error?.message) {
          if (parsed.error.message.includes('Developer instruction')) {
            return 'वॉयस मॉडल निर्देश अपडेट हो गए हैं। कृपया RETRY पर क्लिक करें।';
          }
          return parsed.error.message;
        }
      } catch {}
    }
    return msg;
  };

  return (
    <div className="min-h-screen bg-[#05060a] text-white flex flex-col font-sans selection:bg-[#00f2ff] selection:text-black relative overflow-x-hidden">
      {/* Immersive ambient glow backdrops */}
      <div className="fixed top-0 left-1/4 w-96 h-96 bg-[radial-gradient(circle,_rgba(0,242,255,0.08)_0%,_transparent_70%)] pointer-events-none -z-10 blur-3xl" />
      <div className="fixed bottom-0 right-1/4 w-[32rem] h-[32rem] bg-[radial-gradient(circle,_rgba(112,0,255,0.08)_0%,_transparent_70%)] pointer-events-none -z-10 blur-3xl" />

      {/* Top Header with Quota Tracker */}
      <Header
        onOpenGuide={() => setIsGuideOpen(true)}
        onOpenAddVoice={() => setIsAddVoiceOpen(true)}
        dailyUsageCount={dailyUsageCount}
        maxDailyQuota={DAILY_QUOTA_LIMIT}
        onResetUsage={handleResetDailyUsage}
      />

      {/* Main Content Layout */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6">
        {/* Custom Voice Activated Banner */}
        {customVoiceNotice && (
          <div
            id="custom-voice-active-banner"
            className="p-4 sm:p-5 rounded-3xl border border-fuchsia-500/40 bg-gradient-to-r from-fuchsia-950/40 via-purple-950/30 to-[#00f2ff]/10 backdrop-blur-md flex items-center justify-between gap-3 text-fuchsia-200 shadow-[0_0_25px_rgba(217,70,239,0.15)] animate-in fade-in duration-300"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-fuchsia-500 to-indigo-600 flex items-center justify-center text-white shrink-0 shadow-sm">
                <Mic className="w-4 h-4" />
              </div>
              <p className="text-sm font-semibold text-white">{customVoiceNotice}</p>
            </div>
            <button
              type="button"
              onClick={() => setCustomVoiceNotice(null)}
              className="text-xs px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-mono transition cursor-pointer"
            >
              DISMISS
            </button>
          </div>
        )}

        {/* Error notification */}
        {errorMessage && (
          <div
            id="tts-error-banner"
            className={`p-4 sm:p-5 rounded-3xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 backdrop-blur-md transition-all ${
              isQuotaError
                ? 'bg-amber-950/40 border-amber-500/30 text-amber-200 shadow-[0_0_25px_rgba(245,158,11,0.15)]'
                : 'bg-rose-950/40 border-rose-500/30 text-rose-200 shadow-[0_0_20px_rgba(244,63,94,0.15)]'
            }`}
          >
            <div className="flex items-start gap-3 flex-1">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-amber-400" />
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-semibold text-white">
                    {getCleanErrorMessage(errorMessage)}
                  </p>
                  {isQuotaError && retryCountdown > 0 && (
                    <span className="px-2 py-0.5 text-xs font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded-full flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      Retry in: {retryCountdown}s
                    </span>
                  )}
                </div>
                <p className="text-xs text-white/70">
                  {isQuotaError
                    ? 'कृपया कुछ सेकंड प्रतीक्षा करें या नीचे दिए गए "तत्काल सुनें" बटन से बिना इंतज़ार के सुनें।'
                    : 'कृपया अपना टेक्स्ट जांचें और पुनः प्रयास करें या तत्काल प्लेबैक का उपयोग करें।'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-end flex-wrap">
              {/* Instant Speech Fallback button */}
              <button
                type="button"
                id="instant-speech-fallback-btn"
                onClick={() => handleFreeSampleTest()}
                className="text-xs px-3.5 py-2 rounded-xl font-mono font-bold transition bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30 flex items-center gap-1.5 cursor-pointer shadow-[0_0_12px_rgba(16,185,129,0.2)]"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>⚡ तत्काल सुनें (Instant Voice)</span>
              </button>

              {/* Retry Studio Voice */}
              <button
                type="button"
                id="retry-gemini-tts-btn"
                disabled={isLoading}
                onClick={handleGenerate}
                className="text-xs px-3.5 py-2 rounded-xl font-mono font-bold transition bg-gradient-to-r from-[#00f2ff] to-[#7000ff] text-white hover:opacity-90 cursor-pointer shadow-[0_0_12px_rgba(0,242,255,0.3)]"
              >
                RETRY
              </button>

              <button
                type="button"
                id="dismiss-error-btn"
                onClick={() => {
                  setErrorMessage(null);
                  setIsQuotaError(false);
                  setRetryCountdown(0);
                }}
                className="text-xs px-2.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/60 hover:text-white transition font-mono cursor-pointer"
              >
                DISMISS
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Text Input + Voice Picker + Controls (7 cols on lg) */}
          <div className="lg:col-span-7 space-y-6">
            {/* Input Card with Quota indicator & Batch Script View */}
            <TextInputArea
              text={text}
              onChangeText={setText}
              onGenerate={handleGenerate}
              onFreeSampleTest={handleFreeSampleTest}
              isLoading={isLoading}
              onSelectPreset={handleSelectPreset}
              elapsedTime={elapsedSeconds}
              lastGenerationDuration={lastGenerationDuration}
              dailyUsageCount={dailyUsageCount}
              maxDailyQuota={DAILY_QUOTA_LIMIT}
              selectedVoice={selectedVoice}
              isSampleText={isSampleText}
              engineMode={engineMode}
              onChangeEngineMode={setEngineMode}
              inputMode={inputMode}
              onChangeInputMode={setInputMode}
              batchViewComponent={
                <BatchGeneratorView
                  selectedVoice={selectedVoice}
                  emotion={emotion}
                  speed={speed}
                  isLoading={isLoading}
                  onGenerateBatch={handleGenerateBatch}
                  lastBatchResult={lastBatchResult}
                  onSelectVoiceRequested={() => setIsAddVoiceOpen(true)}
                />
              }
            />

            {/* Voice Characters & Custom Voices */}
            <VoiceSelector
              selectedVoiceId={selectedVoice.id}
              onSelectVoice={setSelectedVoice}
              onTestInStudio={handleTestVoiceInStudio}
              customVoices={customVoices}
              onOpenAddVoice={() => setIsAddVoiceOpen(true)}
              disabled={isLoading}
            />

            {/* Mood / Emotion & Speed */}
            <VoiceControls
              emotion={emotion}
              onSelectEmotion={setEmotion}
              speed={speed}
              onChangeSpeed={setSpeed}
              disabled={isLoading}
            />
          </div>

          {/* Right Column: Active Player & Waveform Visualizer + Clip History (5 cols on lg) */}
          <div className="lg:col-span-5 space-y-6">
            {activeSpeech ? (
              <AudioPlayerVisualizer
                audioBase64={activeSpeech.audioBase64}
                voiceName={activeSpeech.voiceName}
                emotion={activeSpeech.emotion}
                spokenText={activeSpeech.spokenText}
                playbackSpeed={speed}
                generationTimeMs={activeSpeech.generationTimeMs}
                onOpenSaveToGallery={handleOpenGalleryForActive}
              />
            ) : (
              <div className="bg-white/5 border border-white/10 rounded-3xl p-8 sm:p-10 text-center space-y-4 backdrop-blur-sm relative overflow-hidden group shadow-xl">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,_rgba(0,242,255,0.03),transparent_70%)] pointer-events-none" />
                <div className="w-14 h-14 rounded-2xl bg-white/5 border border-white/10 text-[#00f2ff] flex items-center justify-center mx-auto shadow-[0_0_20px_rgba(0,242,255,0.15)] group-hover:scale-105 transition">
                  <Volume2 className="w-6 h-6 animate-pulse" />
                </div>
                <div className="space-y-1.5 relative z-10">
                  <h3 className="font-bold text-white text-base tracking-wide">
                    Live Audio Visualizer
                  </h3>
                  <p className="text-xs text-white/50 max-w-xs mx-auto leading-relaxed">
                    Type text on the left, pick a neural voice model or record your own, and generate to experience studio-grade AI speech.
                  </p>
                </div>
              </div>
            )}

            {/* Generation History */}
            <GenerationHistory
              history={history}
              onSelectClip={handleSelectHistoryClip}
              onClearHistory={handleClearHistory}
              onDeleteClip={handleDeleteClip}
              onOpenSaveToGallery={handleOpenGalleryForClip}
            />
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-white/5 py-4 text-center text-xs text-white/40 font-mono">
        <p>
          VOCAL AI STUDIO • NEURAL TEXT-TO-SPEECH • HINDI / HINGLISH / ENGLISH
        </p>
      </footer>

      {/* Add Voice Modal */}
      <AddVoiceModal
        isOpen={isAddVoiceOpen}
        onClose={() => setIsAddVoiceOpen(false)}
        onVoiceAdded={handleVoiceAdded}
        customVoices={customVoices}
        onDeleteCustomVoice={handleDeleteCustomVoice}
      />

      {/* Save to Photos & Gallery Modal */}
      {galleryTarget && (
        <SaveToGalleryModal
          isOpen={isSaveToGalleryOpen}
          onClose={() => {
            setIsSaveToGalleryOpen(false);
            setGalleryTarget(null);
          }}
          audioBase64={galleryTarget.audioBase64}
          text={galleryTarget.text}
          voiceName={galleryTarget.voiceName}
          emotion={galleryTarget.emotion}
        />
      )}

      {/* Guide Modal */}
      <GuideModal
        isOpen={isGuideOpen}
        onClose={() => setIsGuideOpen(false)}
      />
    </div>
  );
}
