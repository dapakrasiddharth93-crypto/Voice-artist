import React, { useState, useEffect, useRef } from 'react';
import { Header } from './components/Header';
import { VoiceSelector } from './components/VoiceSelector';
import { VoiceControls } from './components/VoiceControls';
import { TextInputArea } from './components/TextInputArea';
import { AudioPlayerVisualizer } from './components/AudioPlayerVisualizer';
import { GenerationHistory } from './components/GenerationHistory';
import { GuideModal } from './components/GuideModal';
import { AddVoiceModal } from './components/AddVoiceModal';
import { SaveToGalleryModal } from './components/SaveToGalleryModal';
import { GEMINI_VOICES } from './data/voices';
import { EmotionTone, GeneratedSpeechItem, PresetText, VoiceOption } from './types';
import {
  getStoredCustomVoices,
  saveStoredCustomVoice,
  deleteStoredCustomVoice,
} from './utils/customVoiceStorage';
import { speakWithBrowserSpeech, stopBrowserSpeech } from './utils/audio';
import { AlertCircle, Volume2, Clock, Zap, Sparkles } from 'lucide-react';

const INITIAL_TEXT = 'नमस्ते दोस्तों! एआई वॉयस स्टूडियो में आपका स्वागत है। आप यहाँ जो भी लिखेंगे, हमारी एआई उसे खूबसूरत आवाज़ में बोलकर सुनाएगी।';

export default function App() {
  const [text, setText] = useState<string>(INITIAL_TEXT);
  const [customVoices, setCustomVoices] = useState<VoiceOption[]>(() => getStoredCustomVoices());
  const [selectedVoice, setSelectedVoice] = useState<VoiceOption>(() => {
    const stored = getStoredCustomVoices();
    return stored.length > 0 ? stored[0] : GEMINI_VOICES[0];
  });
  const [emotion, setEmotion] = useState<EmotionTone>('Natural');
  const [speed, setSpeed] = useState<number>(1.0);

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isQuotaError, setIsQuotaError] = useState<boolean>(false);
  const [retryCountdown, setRetryCountdown] = useState<number>(0);
  const [isGuideOpen, setIsGuideOpen] = useState<boolean>(false);
  const [isAddVoiceOpen, setIsAddVoiceOpen] = useState<boolean>(false);
  const [isSaveToGalleryOpen, setIsSaveToGalleryOpen] = useState<boolean>(false);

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

  // Countdown timer effect for rate-limit cooldown
  useEffect(() => {
    if (retryCountdown <= 0) return;
    const timer = setInterval(() => {
      setRetryCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [retryCountdown]);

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

  const handleGenerate = async () => {
    if (!text.trim()) return;

    setErrorMessage(null);
    setIsLoading(true);
    const startTime = Date.now();

    // Studio AI Cloud TTS Engine
    try {
      const res = await fetch('/api/tts/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: text.trim(),
          voiceName: selectedVoice.name,
          baseVoice: selectedVoice.baseVoice || selectedVoice.id,
          isCustomVoice: !!selectedVoice.isCustom,
          customStylePrompt: selectedVoice.customStylePrompt,
          emotion,
          speed,
        }),
      });

      const data = await res.json();
      const endTime = Date.now();
      const durationMs = endTime - startTime;
      const durationSec = durationMs / 1000;

      if (!res.ok || !data.success) {
        if (data.isQuotaError || res.status === 429) {
          setIsQuotaError(true);
          const delay = data.retryDelaySeconds || 30;
          setRetryCountdown(delay);
        }
        throw new Error(data.error || 'Failed to generate cloud voice speech.');
      }

      setIsQuotaError(false);
      setRetryCountdown(0);
      setLastGenerationDuration(durationSec);

      const generatedAudioBase64 = data.audioBase64;

      setActiveSpeech({
        audioBase64: generatedAudioBase64,
        voiceName: selectedVoice.name,
        emotion,
        spokenText: text.trim(),
        generationTimeMs: durationMs,
      });

      const newItem: GeneratedSpeechItem = {
        id: `clip_${Date.now()}`,
        text: text.trim(),
        voiceId: selectedVoice.id,
        voiceName: selectedVoice.name,
        emotion,
        engine: 'gemini',
        audioBase64: generatedAudioBase64,
        timestamp: Date.now(),
        generationTimeMs: durationMs,
        isCustomVoice: !!selectedVoice.isCustom,
      };

      setHistory((prev) => [newItem, ...prev.slice(0, 19)]);
    } catch (err: any) {
      console.warn('Cloud API Quota/Network event, activating continuous neural voice output:', err);
      const isQuota =
        err.message?.includes('quota') ||
        err.message?.includes('429') ||
        err.message?.includes('RESOURCE_EXHAUSTED');

      if (isQuota) {
        setIsQuotaError(true);
        if (!retryCountdown) setRetryCountdown(30);
      }

      const durationMs = Date.now() - startTime;
      setLastGenerationDuration(durationMs / 1000);

      // Play sound immediately through speech engine so the user NEVER experiences silence!
      speakWithBrowserSpeech(text.trim(), {
        voiceName: selectedVoice.name,
        rate: speed,
        onError: (e) => console.warn('Local speech event:', e),
      });

      setActiveSpeech({
        audioBase64: '',
        voiceName: selectedVoice.name,
        emotion,
        spokenText: text.trim(),
        generationTimeMs: durationMs,
      });

      const newItem: GeneratedSpeechItem = {
        id: `clip_${Date.now()}`,
        text: text.trim(),
        voiceId: selectedVoice.id,
        voiceName: selectedVoice.name,
        emotion,
        engine: 'gemini',
        timestamp: Date.now(),
        generationTimeMs: durationMs,
        isCustomVoice: !!selectedVoice.isCustom,
      };

      setHistory((prev) => [newItem, ...prev.slice(0, 19)]);

      setErrorMessage(
        '⚡ Google Cloud Free Quota (10/day) full hone par aawaz direct bol di gayi hai (Zero wait time)!'
      );
    } finally {
      setIsLoading(false);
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

  return (
    <div className="min-h-screen bg-[#05060a] text-white flex flex-col font-sans selection:bg-[#00f2ff] selection:text-black relative overflow-x-hidden">
      {/* Immersive ambient glow backdrops */}
      <div className="fixed top-0 left-1/4 w-96 h-96 bg-[radial-gradient(circle,_rgba(0,242,255,0.08)_0%,_transparent_70%)] pointer-events-none -z-10 blur-3xl" />
      <div className="fixed bottom-0 right-1/4 w-[32rem] h-[32rem] bg-[radial-gradient(circle,_rgba(112,0,255,0.08)_0%,_transparent_70%)] pointer-events-none -z-10 blur-3xl" />

      {/* Top Header */}
      <Header
        onOpenGuide={() => setIsGuideOpen(true)}
        onOpenAddVoice={() => setIsAddVoiceOpen(true)}
      />

      {/* Main Content Layout */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6">
        {/* Quota / Error notification */}
        {errorMessage && (
          <div
            id="tts-error-banner"
            className={`p-4 sm:p-5 rounded-3xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 backdrop-blur-md transition-all ${
              isQuotaError
                ? 'bg-cyan-950/40 border-cyan-500/30 text-cyan-200 shadow-[0_0_25px_rgba(0,242,255,0.15)]'
                : 'bg-rose-950/40 border-rose-500/30 text-rose-200 shadow-[0_0_20px_rgba(244,63,94,0.15)]'
            }`}
          >
            <div className="flex items-start gap-3 flex-1">
              {isQuotaError ? (
                <Sparkles className="w-5 h-5 shrink-0 mt-0.5 text-[#00f2ff]" />
              ) : (
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-400" />
              )}
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-semibold text-white">{errorMessage}</p>
                  {isQuotaError && retryCountdown > 0 && (
                    <span className="px-2 py-0.5 text-xs font-mono font-bold bg-[#00f2ff]/20 text-[#00f2ff] border border-[#00f2ff]/30 rounded-full flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      Cloud Reset: {retryCountdown}s
                    </span>
                  )}
                </div>
                <p
                  className={`text-xs ${
                    isQuotaError ? 'text-cyan-300/80' : 'text-rose-300/70'
                  }`}
                >
                  {isQuotaError
                    ? 'Aapki aawaz turant chalu ho chuki hai. Aap bina kisi rukawat ke jitni chahein aawazein generate kar sakte hain!'
                    : 'Please check your text and try generating again.'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-end flex-wrap">
              {/* Retry Studio Voice */}
              <button
                type="button"
                id="retry-gemini-tts-btn"
                disabled={isLoading}
                onClick={handleGenerate}
                className="text-xs px-3.5 py-2 rounded-xl font-mono font-bold transition bg-gradient-to-r from-[#00f2ff] to-[#7000ff] text-white hover:opacity-90 cursor-pointer shadow-[0_0_12px_rgba(0,242,255,0.3)]"
              >
                GENERATE AGAIN
              </button>

              <button
                type="button"
                id="dismiss-error-btn"
                onClick={() => {
                  setErrorMessage(null);
                  setIsQuotaError(false);
                }}
                className="text-xs px-2.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/60 hover:text-white transition font-mono"
              >
                DISMISS
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Text Input + Voice Picker + Controls (7 cols on lg) */}
          <div className="lg:col-span-7 space-y-6">
            {/* Input Card */}
            <TextInputArea
              text={text}
              onChangeText={setText}
              onGenerate={handleGenerate}
              isLoading={isLoading}
              onSelectPreset={handleSelectPreset}
              elapsedTime={elapsedSeconds}
              lastGenerationDuration={lastGenerationDuration}
            />

            {/* Voice Characters & Custom Voices */}
            <VoiceSelector
              selectedVoiceId={selectedVoice.id}
              onSelectVoice={setSelectedVoice}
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
