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

    if (engine === 'browser') {
      try {
        speakWithBrowserSpeech(text, {
          rate: speed,
          voiceName: selectedVoice.name,
          onEnd: () => setIsLoading(false),
          onError: (err) => {
            console.error('Browser speech error', err);
            setIsLoading(false);
            setErrorMessage('Browser speech encountered an issue.');
          },
        });

        // Add to history as instant clip
        const newItem: GeneratedSpeechItem = {
          id: `clip_${Date.now()}`,
          text: text.trim(),
          voiceId: selectedVoice.id,
          voiceName: `${selectedVoice.name} (Browser Voice)`,
          emotion,
          engine: 'browser',
          timestamp: Date.now(),
          isCustomVoice: !!selectedVoice.isCustom,
        };
        setHistory((prev) => [newItem, ...prev.slice(0, 19)]);
        setIsLoading(false);
      } catch (err: any) {
        setIsLoading(false);
        setErrorMessage(err.message || 'Browser speech failed');
      }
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
        throw new Error(data.error || 'Failed to generate voice speech.');
      }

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
        {/* Error notification */}
        {errorMessage && (
          <div className="p-4 sm:p-5 rounded-3xl bg-rose-950/40 border border-rose-500/30 text-rose-200 flex items-start justify-between gap-3 shadow-[0_0_20px_rgba(244,63,94,0.15)] backdrop-blur-sm">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold">{errorMessage}</p>
                <p className="text-xs text-rose-300/70 mt-1 font-mono">
                  Tip: Toggle "Instant" mode at the top for immediate offline browser speech synthesis.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setEngine('browser');
                setErrorMessage(null);
              }}
              className="text-xs px-3 py-1.5 rounded-xl bg-rose-900/40 hover:bg-rose-900/60 border border-rose-500/40 text-white font-mono shrink-0 transition"
            >
              SWITCH TO INSTANT
            </button>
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

