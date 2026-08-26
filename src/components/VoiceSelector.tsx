import React, { useState, useRef, useEffect, useMemo } from 'react';
import { GEMINI_VOICES } from '../data/voices';
import { VoiceOption } from '../types';
import {
  Sparkles,
  Zap,
  Shield,
  Flame,
  Wind,
  Music,
  Check,
  Mic,
  Plus,
  UserCheck,
  Play,
  Square,
  Radio,
  BookOpen,
  Tv,
  Gamepad2,
  Feather,
  TrendingUp,
  ArrowUpRight,
  Volume2,
} from 'lucide-react';
import { base64ToBlobUrl, speakWithBrowserSpeech, stopBrowserSpeech } from '../utils/audio';

interface VoiceSelectorProps {
  selectedVoiceId: string;
  onSelectVoice: (voice: VoiceOption) => void;
  onTestInStudio?: (voice: VoiceOption, sampleText: string) => void;
  customVoices?: VoiceOption[];
  onOpenAddVoice?: () => void;
  disabled?: boolean;
}

type FilterCategory = 'all' | 'trending' | 'story' | 'creator' | 'standard' | 'custom';

// Acoustic styling for local zero-quota sample previews
const VOICE_PREVIEW_TUNING: Record<string, { rate: number; pitch: number }> = {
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

export const VoiceSelector: React.FC<VoiceSelectorProps> = ({
  selectedVoiceId,
  onSelectVoice,
  onTestInStudio,
  customVoices = [],
  onOpenAddVoice,
  disabled = false,
}) => {
  const [activeCategory, setActiveCategory] = useState<FilterCategory>('all');
  const [playingVoiceId, setPlayingVoiceId] = useState<string | null>(null);

  // Active audio element ref for custom voice recording playback
  const customAudioRef = useRef<HTMLAudioElement | null>(null);

  // Clean up audio on unmount
  useEffect(() => {
    return () => {
      stopCurrentAudio();
    };
  }, []);

  const stopCurrentAudio = () => {
    stopBrowserSpeech();
    if (customAudioRef.current) {
      customAudioRef.current.pause();
      customAudioRef.current.src = '';
      customAudioRef.current = null;
    }
    setPlayingVoiceId(null);
  };

  // 100% Free Zero-Quota Instant Sample Player (Never hits Gemini API, 0 Quota used)
  const playFreeSamplePreview = (voice: VoiceOption, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();

    // If already playing this voice, stop it
    if (playingVoiceId === voice.id) {
      stopCurrentAudio();
      return;
    }

    stopCurrentAudio();

    // 1. If custom voice has user's recorded sample audio, play it directly
    if (voice.isCustom && voice.sampleAudioBase64) {
      const audioUrl = base64ToBlobUrl(voice.sampleAudioBase64, 'audio/webm');
      const audio = new Audio(audioUrl);
      customAudioRef.current = audio;
      audio.onended = () => setPlayingVoiceId(null);
      audio.onerror = () => setPlayingVoiceId(null);
      setPlayingVoiceId(voice.id);
      audio.play().catch(() => setPlayingVoiceId(null));
      return;
    }

    // 2. Play sample using instant zero-quota client speech synthesis
    const sampleText =
      voice.sampleTextHi ||
      voice.sampleText ||
      `नमस्ते! मैं ${voice.name} हूँ।`;

    const tuning = VOICE_PREVIEW_TUNING[voice.id] || { rate: 1.0, pitch: 1.0 };

    setPlayingVoiceId(voice.id);

    try {
      speakWithBrowserSpeech(sampleText, {
        rate: tuning.rate,
        pitch: tuning.pitch,
        voiceName: voice.gender === 'Female' ? 'female' : 'male',
        onStart: () => setPlayingVoiceId(voice.id),
        onEnd: () => setPlayingVoiceId(null),
        onError: () => setPlayingVoiceId(null),
      });
    } catch {
      setPlayingVoiceId(null);
    }
  };

  const handleVoiceCardClick = (voice: VoiceOption) => {
    if (disabled) return;
    onSelectVoice(voice);
  };

  const handleLoadInStudio = (voice: VoiceOption, e: React.MouseEvent) => {
    e.stopPropagation();
    stopCurrentAudio();
    const sampleText = voice.sampleTextHi || voice.sampleText || `नमस्ते! मैं ${voice.name} हूँ।`;
    if (onTestInStudio) {
      onTestInStudio(voice, sampleText);
    } else {
      onSelectVoice(voice);
    }
  };

  const getIcon = (iconName: string, isCustom?: boolean) => {
    if (isCustom) return <UserCheck className="w-4 h-4" />;
    switch (iconName) {
      case 'Sparkles':
        return <Sparkles className="w-4 h-4" />;
      case 'Zap':
        return <Zap className="w-4 h-4" />;
      case 'Shield':
        return <Shield className="w-4 h-4" />;
      case 'Flame':
        return <Flame className="w-4 h-4" />;
      case 'Wind':
        return <Wind className="w-4 h-4" />;
      case 'Music':
        return <Music className="w-4 h-4" />;
      case 'BookOpen':
        return <BookOpen className="w-4 h-4" />;
      case 'Tv':
        return <Tv className="w-4 h-4" />;
      case 'Gamepad2':
        return <Gamepad2 className="w-4 h-4" />;
      case 'Feather':
        return <Feather className="w-4 h-4" />;
      default:
        return <Mic className="w-4 h-4" />;
    }
  };

  const allVoices = useMemo(() => {
    return [...customVoices, ...GEMINI_VOICES];
  }, [customVoices]);

  const filteredVoices = useMemo(() => {
    if (activeCategory === 'all') return allVoices;
    if (activeCategory === 'trending') return allVoices.filter((v) => v.isTrending);
    if (activeCategory === 'story') return allVoices.filter((v) => v.category === 'story');
    if (activeCategory === 'creator') return allVoices.filter((v) => v.category === 'creator' || v.category === 'character');
    if (activeCategory === 'standard') return allVoices.filter((v) => v.category === 'standard' && !v.isCustom);
    if (activeCategory === 'custom') return allVoices.filter((v) => v.isCustom);
    return allVoices;
  }, [allVoices, activeCategory]);

  return (
    <div className="space-y-3.5">
      {/* Header & Title */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <label className="text-xs uppercase tracking-[0.2em] text-[#00f2ff]/80 font-bold flex items-center gap-2">
            <Mic className="w-3.5 h-3.5 text-[#00f2ff]" />
            <span>AI Voice Profiles (आवाज़ चुनें)</span>
          </label>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-mono font-semibold">
            ⚡ 0 Quota Samples (Unlimited Free Previews)
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          {onOpenAddVoice && (
            <button
              type="button"
              disabled={disabled}
              onClick={onOpenAddVoice}
              className="text-xs font-mono font-bold px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#00f2ff]/20 to-[#7000ff]/20 hover:from-[#00f2ff]/30 hover:to-[#7000ff]/30 text-[#00f2ff] border border-[#00f2ff]/40 shadow-[0_0_10px_rgba(0,242,255,0.2)] transition flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+ ADD CUSTOM VOICE</span>
            </button>
          )}

          <span className="text-[11px] font-mono text-white/40 hidden md:inline">
            {allVoices.length} PROFILES
          </span>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
        <button
          type="button"
          onClick={() => setActiveCategory('all')}
          className={`px-3 py-1.5 rounded-xl font-medium whitespace-nowrap transition border cursor-pointer ${
            activeCategory === 'all'
              ? 'bg-white/15 text-white border-white/30 shadow-sm'
              : 'bg-white/5 text-white/60 border-white/5 hover:text-white hover:bg-white/10'
          }`}
        >
          ✨ सब आवाज़ें ({allVoices.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveCategory('custom')}
          className={`px-3 py-1.5 rounded-xl font-medium whitespace-nowrap transition border flex items-center gap-1.5 cursor-pointer ${
            activeCategory === 'custom'
              ? 'bg-gradient-to-r from-fuchsia-500/25 to-cyan-500/25 text-fuchsia-300 border-fuchsia-500/40 shadow-[0_0_12px_rgba(217,70,239,0.2)]'
              : 'bg-fuchsia-500/10 text-fuchsia-300/80 border-fuchsia-500/20 hover:text-fuchsia-300 hover:bg-fuchsia-500/20'
          }`}
        >
          <Mic className="w-3.5 h-3.5 text-fuchsia-400" />
          <span>🎙️ मेरी आवाज़ें ({customVoices.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveCategory('trending')}
          className={`px-3 py-1.5 rounded-xl font-medium whitespace-nowrap transition border flex items-center gap-1.5 cursor-pointer ${
            activeCategory === 'trending'
              ? 'bg-gradient-to-r from-amber-500/25 to-rose-500/25 text-amber-300 border-amber-500/40 shadow-[0_0_12px_rgba(245,158,11,0.2)]'
              : 'bg-amber-500/5 text-amber-300/70 border-amber-500/10 hover:text-amber-300 hover:bg-amber-500/10'
          }`}
        >
          <TrendingUp className="w-3.5 h-3.5 text-amber-400" />
          <span>🔥 नई व ट्रेंडिंग AI</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveCategory('creator')}
          className={`px-3 py-1.5 rounded-xl font-medium whitespace-nowrap transition border cursor-pointer ${
            activeCategory === 'creator'
              ? 'bg-[#00f2ff]/20 text-[#00f2ff] border-[#00f2ff]/40 shadow-sm'
              : 'bg-white/5 text-white/60 border-white/5 hover:text-white hover:bg-white/10'
          }`}
        >
          🎙️ रील्स, न्यूज़ & गेमिंग
        </button>

        <button
          type="button"
          onClick={() => setActiveCategory('story')}
          className={`px-3 py-1.5 rounded-xl font-medium whitespace-nowrap transition border cursor-pointer ${
            activeCategory === 'story'
              ? 'bg-purple-500/20 text-purple-300 border-purple-500/40 shadow-sm'
              : 'bg-white/5 text-white/60 border-white/5 hover:text-white hover:bg-white/10'
          }`}
        >
          📖 कहानी, शायरी & ASMR
        </button>

        <button
          type="button"
          onClick={() => setActiveCategory('standard')}
          className={`px-3 py-1.5 rounded-xl font-medium whitespace-nowrap transition border cursor-pointer ${
            activeCategory === 'standard'
              ? 'bg-blue-500/20 text-blue-300 border-blue-500/40 shadow-sm'
              : 'bg-white/5 text-white/60 border-white/5 hover:text-white hover:bg-white/10'
          }`}
        >
          💎 क्लासिक स्टूडियो
        </button>
      </div>

      {/* Voice Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {/* Quick Add Custom Voice Card */}
        {onOpenAddVoice && (
          <button
            type="button"
            onClick={onOpenAddVoice}
            className="p-4 rounded-2xl border-2 border-dashed border-[#00f2ff]/40 hover:border-[#00f2ff] bg-gradient-to-br from-[#00f2ff]/10 via-[#7000ff]/10 to-transparent hover:bg-[#00f2ff]/15 transition-all text-left flex flex-col justify-between group cursor-pointer shadow-[0_0_20px_rgba(0,242,255,0.1)] min-h-[140px]"
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#00f2ff] to-[#7000ff] flex items-center justify-center text-white shadow-md group-hover:scale-105 transition-transform">
                  <Mic className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#00f2ff]/20 text-[#00f2ff] font-bold border border-[#00f2ff]/40">
                  + CREATE VOICE
                </span>
              </div>
              <h4 className="text-sm font-bold text-white group-hover:text-[#00f2ff] transition flex items-center gap-1.5">
                अपनी आवाज़ बनाएं
                <Sparkles className="w-3.5 h-3.5 text-[#00f2ff]" />
              </h4>
              <p className="text-xs text-white/70 mt-1 line-clamp-2">
                माइक से 5 सेकंड बोलकर रिकॉर्ड करें या ऑडियो अपलोड करके अपनी कस्टम आवाज़ तैयार करें।
              </p>
            </div>
            <div className="pt-2 text-[11px] font-mono font-bold text-[#00f2ff] flex items-center gap-1">
              <span>अभी रिकॉर्ड करें</span>
              <ArrowUpRight className="w-3 h-3 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
            </div>
          </button>
        )}
        {filteredVoices.map((voice) => {
          const isSelected = voice.id === selectedVoiceId;
          const isCustom = !!voice.isCustom;
          const isPlaying = playingVoiceId === voice.id;

          return (
            <div
              key={voice.id}
              onClick={() => handleVoiceCardClick(voice)}
              className={`relative text-left p-4 rounded-2xl border transition-all flex flex-col justify-between group overflow-hidden ${
                isSelected
                  ? 'bg-gradient-to-r from-[#00f2ff]/15 via-white/[0.04] to-transparent border-[#00f2ff]/60 shadow-[0_0_20px_rgba(0,242,255,0.18)] ring-1 ring-[#00f2ff]/40'
                  : voice.isTrending
                  ? 'bg-gradient-to-br from-amber-500/[0.06] via-white/[0.03] to-purple-500/[0.04] border-amber-500/20 hover:border-amber-400/50 hover:bg-white/[0.07]'
                  : isCustom
                  ? 'bg-gradient-to-r from-purple-950/20 to-cyan-950/20 border-white/10 hover:border-[#00f2ff]/30'
                  : 'bg-white/5 border-white/5 hover:bg-white/[0.08] hover:border-white/15 opacity-85 hover:opacity-100'
              } ${disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}`}
            >
              {/* Active selection glow accent */}
              {isSelected && (
                <div className="absolute top-0 right-0 w-24 h-24 bg-[#00f2ff]/10 rounded-full blur-2xl pointer-events-none" />
              )}

              {/* Playing ripple border highlight */}
              {isPlaying && (
                <div className="absolute inset-0 border border-emerald-400 rounded-2xl pointer-events-none animate-pulse bg-emerald-500/5" />
              )}

              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <div className="flex items-center gap-2">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center text-white ${
                        isSelected
                          ? 'bg-gradient-to-br from-[#00f2ff] to-[#7000ff] shadow-[0_0_12px_rgba(0,242,255,0.4)]'
                          : isCustom
                          ? 'bg-gradient-to-br from-fuchsia-500 to-indigo-600 shadow-md text-white'
                          : `bg-gradient-to-br ${voice.avatarColor} shadow-md`
                      }`}
                    >
                      {getIcon(voice.iconName, isCustom)}
                    </div>

                    {/* Zero-Quota Free Instant Sample Play/Stop Button */}
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={(e) => playFreeSamplePreview(voice, e)}
                      title={isPlaying ? 'Stop Voice Sample (रोकें)' : 'Play Free Voice Sample (0 Quota)'}
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-medium border transition cursor-pointer ${
                        isPlaying
                          ? 'bg-emerald-500 text-black border-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.5)] font-bold'
                          : 'bg-white/10 text-white/80 hover:text-emerald-300 hover:bg-emerald-950/30 hover:border-emerald-500/40 border-white/15'
                      }`}
                    >
                      {isPlaying ? (
                        <>
                          <Square className="w-2.5 h-2.5 fill-black text-black" />
                          <span className="text-[10px]">सैंपल बज रहा है</span>
                          {/* Animated sound equalizer bars */}
                          <div className="flex items-end gap-0.5 h-2.5 ml-0.5">
                            <span className="w-0.5 bg-black rounded-full animate-bounce h-2" style={{ animationDelay: '0ms' }} />
                            <span className="w-0.5 bg-black rounded-full animate-bounce h-3" style={{ animationDelay: '150ms' }} />
                            <span className="w-0.5 bg-black rounded-full animate-bounce h-1.5" style={{ animationDelay: '300ms' }} />
                          </div>
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-3 h-3 text-emerald-400" />
                          <span className="text-[10px]">सैंपल सुनें</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {isSelected ? (
                      <span className="w-5 h-5 rounded-full bg-[#00f2ff] text-black font-bold flex items-center justify-center shadow-[0_0_8px_rgba(0,242,255,0.8)]">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    ) : isCustom ? (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#00f2ff]/15 text-[#00f2ff] border border-[#00f2ff]/30 font-mono font-bold">
                        MY VOICE
                      </span>
                    ) : voice.isTrending ? (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 font-mono font-bold flex items-center gap-1 shadow-[0_0_8px_rgba(245,158,11,0.2)]">
                        {voice.tag}
                      </span>
                    ) : (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/5 text-white/40 border border-white/5 font-mono">
                        {voice.gender === 'Female' ? 'FEMALE' : 'MALE'}
                      </span>
                    )}
                  </div>
                </div>

                <div className="font-bold text-sm text-white flex items-center gap-1.5">
                  <span>{voice.name}</span>
                </div>

                <div className="text-[11px] text-white/40 mt-0.5 font-mono">
                  {voice.accent}
                </div>

                <p className="text-xs text-white/60 mt-1.5 line-clamp-2 leading-relaxed">
                  {voice.descriptionHi}
                </p>

                {/* Sample phrase snippet */}
                <div className="mt-2 text-[11px] text-cyan-200/80 bg-black/40 px-2.5 py-1.5 rounded-lg border border-white/5 font-sans italic flex items-center gap-1.5">
                  <Radio className="w-3 h-3 text-[#00f2ff] shrink-0" />
                  <span className="truncate">"{voice.sampleTextHi || voice.descriptionHi}"</span>
                </div>
              </div>

              {/* Card Footer Actions */}
              <div className="mt-3 pt-2.5 border-t border-white/5 flex items-center justify-between gap-2">
                <span className={`text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 ${
                  voice.isTrending ? 'text-amber-400' : 'text-[#00f2ff]'
                }`}>
                  {voice.tag}
                </span>

                {/* Load into editor button (does NOT consume quota) */}
                <button
                  type="button"
                  onClick={(e) => handleLoadInStudio(voice, e)}
                  title="इस आवाज़ और सैंपल टेक्स्ट को एडिटर में लोड करें"
                  className="text-[10px] font-mono px-2.5 py-1 rounded-lg bg-white/5 hover:bg-[#00f2ff]/20 text-white/70 hover:text-[#00f2ff] border border-white/10 hover:border-[#00f2ff]/40 transition flex items-center gap-1 cursor-pointer"
                >
                  <span>एडिटर में लोड करें</span>
                  <ArrowUpRight className="w-3 h-3 text-[#00f2ff]" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
