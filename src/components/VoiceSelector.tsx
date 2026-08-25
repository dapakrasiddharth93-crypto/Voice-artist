import React from 'react';
import { GEMINI_VOICES } from '../data/voices';
import { VoiceOption } from '../types';
import { Sparkles, Zap, Shield, Flame, Wind, Music, Check, Mic, Plus, UserCheck } from 'lucide-react';

interface VoiceSelectorProps {
  selectedVoiceId: string;
  onSelectVoice: (voice: VoiceOption) => void;
  customVoices?: VoiceOption[];
  onOpenAddVoice?: () => void;
  disabled?: boolean;
}

export const VoiceSelector: React.FC<VoiceSelectorProps> = ({
  selectedVoiceId,
  onSelectVoice,
  customVoices = [],
  onOpenAddVoice,
  disabled = false,
}) => {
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
      default:
        return <Mic className="w-4 h-4" />;
    }
  };

  const allVoices = [...customVoices, ...GEMINI_VOICES];

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between">
        <label className="text-xs uppercase tracking-[0.2em] text-[#00f2ff]/70 font-bold flex items-center gap-2">
          <Mic className="w-3.5 h-3.5 text-[#00f2ff]" />
          <span>Voice Profiles (आवाज़ चुनें)</span>
        </label>
        
        <div className="flex items-center gap-2">
          {onOpenAddVoice && (
            <button
              type="button"
              disabled={disabled}
              onClick={onOpenAddVoice}
              className="text-xs font-mono font-bold px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#00f2ff]/20 to-[#7000ff]/20 hover:from-[#00f2ff]/30 hover:to-[#7000ff]/30 text-[#00f2ff] border border-[#00f2ff]/40 shadow-[0_0_10px_rgba(0,242,255,0.2)] transition flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+ ADD VOICE (रिकॉर्ड करें)</span>
            </button>
          )}
          <span className="text-[11px] font-mono text-white/40 hidden sm:inline">
            {allVoices.length} PROFILES
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {allVoices.map((voice) => {
          const isSelected = voice.id === selectedVoiceId;
          const isCustom = !!voice.isCustom;

          return (
            <button
              key={voice.id}
              type="button"
              disabled={disabled}
              onClick={() => onSelectVoice(voice)}
              className={`relative text-left p-4 rounded-2xl border transition-all flex flex-col justify-between group overflow-hidden ${
                isSelected
                  ? 'bg-gradient-to-r from-[#00f2ff]/15 via-white/[0.04] to-transparent border-[#00f2ff]/50 shadow-[0_0_20px_rgba(0,242,255,0.15)] ring-1 ring-[#00f2ff]/30'
                  : isCustom
                  ? 'bg-gradient-to-r from-purple-950/20 to-cyan-950/20 border-white/10 hover:border-[#00f2ff]/30'
                  : 'bg-white/5 border-white/5 hover:bg-white/[0.08] hover:border-white/10 opacity-75 hover:opacity-100'
              } ${disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}`}
            >
              {/* Active selection glow accent */}
              {isSelected && (
                <div className="absolute top-0 right-0 w-24 h-24 bg-[#00f2ff]/10 rounded-full blur-2xl pointer-events-none" />
              )}

              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center text-white ${
                      isSelected
                        ? 'bg-gradient-to-br from-[#00f2ff] to-[#7000ff] shadow-[0_0_12px_rgba(0,242,255,0.4)]'
                        : isCustom
                        ? 'bg-gradient-to-br from-fuchsia-500 to-indigo-600 shadow-md text-white'
                        : 'bg-white/10 border border-white/10 text-white/70'
                    }`}
                  >
                    {getIcon(voice.iconName, isCustom)}
                  </div>
                  {isSelected ? (
                    <span className="w-5 h-5 rounded-full bg-[#00f2ff] text-black font-bold flex items-center justify-center shadow-[0_0_8px_rgba(0,242,255,0.8)]">
                      <Check className="w-3 h-3 stroke-[3]" />
                    </span>
                  ) : isCustom ? (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#00f2ff]/15 text-[#00f2ff] border border-[#00f2ff]/30 font-mono font-bold">
                      MY VOICE
                    </span>
                  ) : (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/5 text-white/40 border border-white/5 font-mono">
                      {voice.gender === 'Female' ? 'FEMALE' : 'MALE'}
                    </span>
                  )}
                </div>

                <div className="font-bold text-sm text-white flex items-center gap-1.5">
                  {voice.name}
                  <span className="text-[10px] text-[#00f2ff]/80 font-normal uppercase tracking-wider">
                    • {voice.accent}
                  </span>
                </div>

                <p className="text-xs text-white/60 mt-1.5 line-clamp-2 leading-relaxed">
                  {voice.descriptionHi}
                </p>
              </div>

              <div className="mt-3 pt-2.5 border-t border-white/5 flex items-center justify-between text-[11px]">
                <span className="text-[#00f2ff] text-[10px] font-bold uppercase tracking-wider">
                  {voice.tag}
                </span>
                <span className="text-white/30 text-[10px] uppercase font-mono">
                  {isCustom ? `ENGINE: ${voice.baseVoice || 'AI'}` : voice.gender}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

