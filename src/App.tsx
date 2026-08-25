import React, { useState, useEffect } from 'react';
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
import { speakWithBrowserSpeech } from './utils/audio';
import {
  getStoredCustomVoices,
  saveStoredCustomVoice,
  deleteStoredCustomVoice,
} from './utils/customVoiceStorage';
import { AlertCircle, Volume2 } from 'lucide-react';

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
  const [engine, setEngine] = useState<'gemini' | 'browser'>('gemini');

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusNotification, setStatusNotification] = useState<{
    type: 'quota-fallback' | 'info' | 'ready';
    message: string;
  } | null>(null);
  const [isQuotaError, setIsQuotaError] = useState<boolean>(false);
  const [retryCountdown, setRetryCountdown] = useState<number>(0);
  const [autoFallback, setAutoFallback] = useState<boolean>(() => {
    return localStorage.getItem('awaaz_auto_fallback') !== 'false';
  });
  const [isGuideOpen, setIsGuideOpen] = useState<boolean>(false);
  const [isAddVoiceOpen, setIsAddVoiceOpen] = useState<boolean>(false);
  const [isSaveToGalleryOpen, setIsSaveToGalleryOpen] = useState<boolean>(false);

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

  // Countdown timer effect
  useEffect(() => {
    if (retryCountdown <= 0) return;
    const timer = setInterval(() => {
      setRetryCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setStatusNotification({
            type: 'ready',
            message: 'Studio AI is ready again! (स्टूडियो एआई अब तैयार है)',
          });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [retryCountdown]);

  // Save history to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('awaaz_ai_history', JSON.stringify(history));
    } catch (e) {
      console.warn('Failed to save history to storage', e);
    }
  }, [history]);

  // Save auto-fallback preference
  const toggleAutoFallback = () => {
    const next = !autoFallback;
    setAutoFallback(next);
    localStorage.setItem('awaaz_auto_fallback', String(next));
  };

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

  const speakInstantlyWithBrowser = (textToSpeak = text) => {
    if (!textToSpeak.trim()) return;
    setErrorMessage(null);
    try {
      speakWithBrowserSpeech(textToSpeak, {
        rate: speed,
        voiceName: selectedVoice.name,
        onEnd: () => setIsLoading(false),
        onError: (err) => {
          console.error('Browser speech error', err);
          setIsLoading(false);
          setErrorMessage('Browser speech encountered an issue.');
        },
      });

      const newItem: GeneratedSpeechItem = {
        id: `clip_${Date.now()}`,
        text: textToSpeak.trim(),
        voiceId: selectedVoice.id,
        voiceName: `${selectedVoice.name} (Instant Voice)`,
        emotion,
        engine: 'browser',
        timestamp: Date.now(),
        isCustomVoice: !!selectedVoice.isCustom,
      };
      setHistory((prev) => [newItem, ...prev.slice(0, 19)]);
    } catch (err: any) {
      setErrorMessage(err.message || 'Browser speech failed');
    }
  };

  const handleGenerate = async () => {
    if (!text.trim()) return;

    setErrorMessage(null);
    setIsLoading(true);

    // If already in browser engine, speak immediately
    if (engine === 'browser') {
      speakInstantlyWithBrowser(text);
      setIsLoading(false);
      return;
    }

    // If Studio AI is currently in cooldown and auto-fallback is enabled, speak instantly without failing
    if (retryCountdown > 0 && autoFallback) {
      speakInstantlyWithBrowser(text);
      setStatusNotification({
        type: 'quota-fallback',
        message: `Studio AI cooldown active (${retryCountdown}s remaining) — Spoken instantly with Offline Voice engine! (बिना रुके तुरंत बोला गया)`,
      });
      setIsLoading(false);
      return;
    }

    // Gemini Cloud TTS Engine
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

      if (!res.ok || !data.success) {
        if (data.isQuotaError || res.status === 429) {
          setIsQuotaError(true);
          const delay = data.retryDelaySeconds || 30;
          setRetryCountdown(delay);

          if (autoFallback) {
            // Auto fallback seamlessly to browser speech so user is never blocked!
            speakInstantlyWithBrowser(text);
            setStatusNotification({
              type: 'quota-fallback',
              message: `Gemini Studio limit reached (10 req/min). Spoke instantly with Offline Voice so you don't have to wait! (तुरंत आवाज़ चालू हो गई)`,
            });
            setIsLoading(false);
            return;
          }
        }
        throw new Error(data.error || 'Failed to generate voice speech.');
      }

      setIsQuotaError(false);
      setRetryCountdown(0);
      setStatusNotification(null);
      const generatedAudioBase64 = data.audioBase64;

      setActiveSpeech({
        audioBase64: generatedAudioBase64,
        voiceName: selectedVoice.name,
        emotion,
        spokenText: text.trim(),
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
        isCustomVoice: !!selectedVoice.isCustom,
      };

      setHistory((prev) => [newItem, ...prev.slice(0, 19)]);
    } catch (err: any) {
      console.error('TTS Generation error:', err);
      const isQuota =
        err.message?.includes('quota') ||
        err.message?.includes('429') ||
        err.message?.includes('RESOURCE_EXHAUSTED');

      if (isQuota) {
        setIsQuotaError(true);
        if (!retryCountdown) setRetryCountdown(30);

        if (autoFallback) {
          speakInstantlyWithBrowser(text);
          setStatusNotification({
            type: 'quota-fallback',
            message: `Free Tier Studio quota busy — Spoken instantly with Offline Voice engine!`,
          });
          return;
        }
      }

      setErrorMessage(
        err.message || 'Could not generate speech. You can also try Instant Browser mode.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectHistoryClip = (clip: GeneratedSpeechItem) => {
    if (clip.audioBase64) {
      setActiveSpeech({
        audioBase64: clip.audioBase64,
        voiceName: clip.voiceName,
        emotion: clip.emotion,
        spokenText: clip.text,
      });
      setText(clip.text);
    } else {
      setText(clip.text);
      // If browser voice without base64, speak it
      speakWithBrowserSpeech(clip.text, { rate: speed, voiceName: clip.voiceName });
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
        engine={engine}
        onToggleEngine={setEngine}
        onOpenGuide={() => setIsGuideOpen(true)}
        onOpenAddVoice={() => setIsAddVoiceOpen(true)}
      />

      {/* Main Content Layout */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6">
        {/* Status Notification Banner (Auto-fallback, Cooldown & Ready updates) */}
        {statusNotification && !errorMessage && (
          <div
            id="status-notification-banner"
            className="p-4 sm:p-5 rounded-3xl border border-[#00f2ff]/30 bg-gradient-to-r from-[#00f2ff]/10 via-[#7000ff]/10 to-transparent flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 backdrop-blur-md shadow-[0_0_20px_rgba(0,242,255,0.15)] transition-all animate-fadeIn"
          >
            <div className="flex items-start gap-3 flex-1">
              <div className="w-8 h-8 rounded-xl bg-[#00f2ff]/20 border border-[#00f2ff]/40 flex items-center justify-center text-[#00f2ff] shrink-0 mt-0.5 shadow-[0_0_10px_rgba(0,242,255,0.3)]">
                <Volume2 className="w-4 h-4" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-semibold text-white">
                    {statusNotification.message}
                  </p>
                  {retryCountdown > 0 && (
                    <span className="px-2 py-0.5 text-xs font-mono font-bold bg-[#00f2ff]/20 text-[#00f2ff] border border-[#00f2ff]/30 rounded-full">
                      Studio AI Cooldown: {retryCountdown}s
                    </span>
                  )}
                </div>
                <p className="text-xs text-white/60">
                  Tip: Instant mode has no request limits and works offline in your browser.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-end flex-wrap">
              {engine !== 'browser' && (
                <button
                  type="button"
                  onClick={() => setEngine('browser')}
                  className="text-xs px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-mono transition border border-white/10"
                >
                  USE INSTANT ENGINE (UNLIMITED)
                </button>
              )}
              {statusNotification.type === 'ready' && engine === 'gemini' && (
                <button
                  type="button"
                  onClick={handleGenerate}
                  className="text-xs px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#00f2ff] to-[#7000ff] text-white font-mono font-bold transition shadow-[0_0_10px_rgba(0,242,255,0.3)]"
                >
                  TRY STUDIO AI NOW
                </button>
              )}
              <button
                type="button"
                onClick={() => setStatusNotification(null)}
                className="text-xs px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-white/60 hover:text-white transition font-mono"
              >
                DISMISS
              </button>
            </div>
          </div>
        )}

        {/* Quota / Error notification */}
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
              <AlertCircle
                className={`w-5 h-5 shrink-0 mt-0.5 ${
                  isQuotaError ? 'text-amber-400' : 'text-rose-400'
                }`}
              />
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-semibold">{errorMessage}</p>
                  {isQuotaError && retryCountdown > 0 && (
                    <span className="px-2 py-0.5 text-xs font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded-full">
                      Cooldown: {retryCountdown}s
                    </span>
                  )}
                </div>
                <p
                  className={`text-xs ${
                    isQuotaError ? 'text-amber-300/80' : 'text-rose-300/70'
                  }`}
                >
                  {isQuotaError
                    ? 'Free Tier TTS allows 10 requests/min. You can speak instantly with zero limits using the offline browser engine.'
                    : 'Tip: You can switch to Instant Browser mode for offline, fast speech synthesis.'}
                </p>

                {/* Auto fallback toggle */}
                <label className="flex items-center gap-2 pt-1 text-xs cursor-pointer text-white/80 hover:text-white select-none">
                  <input
                    type="checkbox"
                    checked={autoFallback}
                    onChange={toggleAutoFallback}
                    className="w-3.5 h-3.5 rounded border-white/20 text-[#00f2ff] focus:ring-0 bg-black/40"
                  />
                  <span>Auto-speak using Instant Browser voice if Gemini quota is full</span>
                </label>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-end flex-wrap">
              {/* Speak Instantly action */}
              <button
                type="button"
                id="instant-speak-fallback-btn"
                onClick={() => {
                  setEngine('browser');
                  speakInstantlyWithBrowser(text);
                }}
                className="text-xs px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#00f2ff]/20 to-[#7000ff]/20 hover:from-[#00f2ff]/30 hover:to-[#7000ff]/30 border border-[#00f2ff]/40 text-[#00f2ff] font-mono font-bold transition flex items-center gap-1.5 shadow-[0_0_10px_rgba(0,242,255,0.2)]"
              >
                <Volume2 className="w-3.5 h-3.5" />
                SPEAK INSTANTLY
              </button>

              {/* Retry Studio Voice */}
              {isQuotaError && (
                <button
                  type="button"
                  id="retry-gemini-tts-btn"
                  disabled={retryCountdown > 0 || isLoading}
                  onClick={handleGenerate}
                  className={`text-xs px-3 py-2 rounded-xl font-mono transition ${
                    retryCountdown > 0
                      ? 'bg-white/5 border border-white/10 text-white/40 cursor-not-allowed'
                      : 'bg-amber-900/50 hover:bg-amber-900/80 border border-amber-500/40 text-amber-200 cursor-pointer'
                  }`}
                >
                  {retryCountdown > 0 ? `RETRY IN ${retryCountdown}S` : 'RETRY STUDIO VOICE'}
                </button>
              )}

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

