import React from 'react';
import { EmotionTone } from '../types';
import { Smile, Gauge, Sparkles } from 'lucide-react';

interface VoiceControlsProps {
  emotion: EmotionTone;
  onSelectEmotion: (emotion: EmotionTone) => void;
  speed: number;
  onChangeSpeed: (speed: number) => void;
  disabled?: boolean;
}

const EMOTIONS: { id: EmotionTone; label: string; labelHi: string; icon: string }[] = [
  { id: 'Natural', label: 'Natural', labelHi: 'प्राकृतिक', icon: '✨' },
  { id: 'Cheerful', label: 'Cheerful', labelHi: 'खुशमिजाज', icon: '😄' },
  { id: 'Professional', label: 'Professional', labelHi: 'प्रोफेशनल', icon: '🎙️' },
  { id: 'Dramatic', label: 'Dramatic', labelHi: 'ड्रामाटिक', icon: '🎭' },
  { id: 'Calm', label: 'Calm', labelHi: 'शांत', icon: '🍃' },
  { id: 'Storyteller', label: 'Storyteller', labelHi: 'कहानीकार', icon: '📖' },
  { id: 'Motivational', label: 'Motivational', labelHi: 'जोशीला', icon: '🔥' },
];

export const VoiceControls: React.FC<VoiceControlsProps> = ({
  emotion,
  onSelectEmotion,
  speed,
  onChangeSpeed,
  disabled = false,
}) => {
  return (
    <div className="bg-white/5 border border-white/10 rounded-3xl p-5 sm:p-6 space-y-5 backdrop-blur-sm relative overflow-hidden">
      {/* Subtle radial ambient glow */}
      <div className="absolute bottom-0 right-0 w-48 h-48 bg-[radial-gradient(circle_at_100%_100%,_rgba(112,0,255,0.08),transparent_70%)] pointer-events-none" />

      {/* Emotion / Tone Selector */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <label className="text-xs uppercase tracking-[0.2em] text-white/40 font-bold flex items-center gap-2">
            <Smile className="w-3.5 h-3.5 text-[#00f2ff]" />
            <span>Tone & Expression (अंदाज़)</span>
          </label>
          <span className="text-xs font-mono text-[#00f2ff]">
            {emotion.toUpperCase()}
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {EMOTIONS.map((item) => {
            const isSelected = emotion === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={disabled}
                onClick={() => onSelectEmotion(item.id)}
                className={`px-3 py-2 rounded-xl text-xs font-medium border transition-all flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-gradient-to-r from-[#00f2ff]/20 to-[#7000ff]/20 border-[#00f2ff]/60 text-white shadow-[0_0_12px_rgba(0,242,255,0.2)]'
                    : 'bg-white/5 border-white/5 text-white/60 hover:border-white/20 hover:text-white hover:bg-white/10'
                } ${disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}`}
              >
                <span>{item.icon}</span>
                <span className="font-semibold">{item.label}</span>
                <span className="text-[10px] opacity-50 font-normal">({item.labelHi})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Speed Control Slider with Immersive Track */}
      <div className="pt-4 border-t border-white/5 space-y-3">
        <div className="flex items-center justify-between">
          <label className="text-xs uppercase tracking-widest text-white/40 font-bold flex items-center gap-1.5">
            <Gauge className="w-3.5 h-3.5 text-[#00f2ff]" />
            <span>Speech Speed: <span className="text-[#00f2ff] font-mono">{speed}x</span></span>
          </label>
          <div className="flex gap-1.5">
            {[0.75, 1.0, 1.25, 1.5].map((s) => (
              <button
                key={s}
                type="button"
                disabled={disabled}
                onClick={() => onChangeSpeed(s)}
                className={`px-2.5 py-1 text-[11px] font-mono font-bold rounded-lg border transition ${
                  speed === s
                    ? 'bg-[#00f2ff]/20 text-[#00f2ff] border-[#00f2ff]/40 shadow-[0_0_8px_rgba(0,242,255,0.3)]'
                    : 'bg-white/5 text-white/40 border-white/5 hover:text-white'
                }`}
              >
                {s}x
              </button>
            ))}
          </div>
        </div>

        {/* Speed Track */}
        <div className="space-y-1.5">
          <input
            type="range"
            min="0.5"
            max="2.0"
            step="0.1"
            value={speed}
            disabled={disabled}
            onChange={(e) => onChangeSpeed(parseFloat(e.target.value))}
            className="w-full h-1.5 bg-white/10 rounded-full appearance-none cursor-pointer accent-[#00f2ff]"
          />
          <div className="flex justify-between text-[10px] font-mono text-white/30">
            <span>0.5x (SLOW)</span>
            <span>1.0x (DEFAULT)</span>
            <span>2.0x (FAST)</span>
          </div>
        </div>
      </div>
    </div>
  );
};

