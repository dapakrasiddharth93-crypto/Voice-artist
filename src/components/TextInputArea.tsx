import React from 'react';
import { PRESET_TEXTS } from '../data/presets';
import { PresetText } from '../types';
import { Sparkles, Trash2, Clipboard, Volume2, Loader2, BookOpen, Clock, Zap } from 'lucide-react';

interface TextInputAreaProps {
  text: string;
  onChangeText: (text: string) => void;
  onGenerate: () => void;
  isLoading: boolean;
  onSelectPreset: (preset: PresetText) => void;
  elapsedTime?: number;
  lastGenerationDuration?: number | null;
}

export const TextInputArea: React.FC<TextInputAreaProps> = ({
  text,
  onChangeText,
  onGenerate,
  isLoading,
  onSelectPreset,
  elapsedTime = 0,
  lastGenerationDuration = null,
}) => {
  const handlePaste = async () => {
    try {
      const clipText = await navigator.clipboard.readText();
      if (clipText) {
        onChangeText(text ? `${text} ${clipText}` : clipText);
      }
    } catch (err) {
      console.warn('Clipboard read failed', err);
    }
  };

  const handleClear = () => {
    onChangeText('');
  };

  const charCount = text.length;
  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;
  const isHindi = /[\u0900-\u097F]/.test(text);

  return (
    <div className="space-y-4">
      {/* Source Text Container */}
      <div className="bg-white/5 rounded-3xl border border-white/10 p-6 sm:p-7 backdrop-blur-sm relative group shadow-2xl space-y-4 overflow-hidden">
        {/* Subtle radial cyan light */}
        <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_50%_30%,_rgba(0,242,255,0.04),transparent_70%)] pointer-events-none" />

        {/* Header bar */}
        <div className="flex items-center justify-between relative z-10">
          <label className="text-xs uppercase tracking-[0.2em] text-[#00f2ff]/70 font-bold flex items-center gap-2">
            <span>Source Text (इनपुट टेक्स्ट)</span>
          </label>

          <div className="flex items-center gap-2">
            {text && (
              <button
                type="button"
                onClick={handleClear}
                disabled={isLoading}
                className="text-xs text-white/40 hover:text-rose-400 flex items-center gap-1 transition px-2.5 py-1 rounded-xl hover:bg-white/5 font-mono"
                title="Clear text"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>CLEAR</span>
              </button>
            )}

            <button
              type="button"
              onClick={handlePaste}
              disabled={isLoading}
              className="text-xs text-white/60 hover:text-[#00f2ff] flex items-center gap-1.5 transition px-3 py-1 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 hover:border-[#00f2ff]/30 font-mono"
              title="Paste from clipboard"
            >
              <Clipboard className="w-3.5 h-3.5 text-[#00f2ff]" />
              <span>PASTE</span>
            </button>
          </div>
        </div>

        {/* Textarea */}
        <div className="relative z-10">
          <textarea
            rows={5}
            value={text}
            onChange={(e) => onChangeText(e.target.value)}
            placeholder="Yahan apna text likhiye... (Type anything in Hindi, Hinglish, or English to speak in Studio AI voice)"
            disabled={isLoading}
            className="w-full bg-transparent border-none outline-none resize-none text-base sm:text-xl font-light leading-relaxed placeholder:text-white/20 text-white focus:ring-0 focus:outline-none"
            spellCheck="false"
          />

          {/* Stats Bar */}
          <div className="flex items-center justify-between pt-3 border-t border-white/5 text-[11px] font-mono text-white/40">
            <span>
              CHARS: {charCount} / 2000 • WORDS: {wordCount}
            </span>
            <span className="text-[#00f2ff]/70">
              LANG: {isHindi ? 'HI-IN (HINDI)' : 'EN / HINGLISH'}
            </span>
          </div>
        </div>
      </div>

      {/* Preset Suggestions Bar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
        <span className="text-white/40 uppercase tracking-wider font-bold text-[10px] whitespace-nowrap flex items-center gap-1 pl-1">
          <BookOpen className="w-3 h-3 text-[#00f2ff]" />
          Samples:
        </span>
        <div className="flex items-center gap-1.5 flex-wrap">
          {PRESET_TEXTS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              disabled={isLoading}
              onClick={() => onSelectPreset(preset)}
              className="text-xs px-3 py-1.5 rounded-xl bg-white/5 border border-white/5 hover:border-[#00f2ff]/40 text-white/70 hover:text-white hover:bg-white/10 transition flex items-center gap-1 backdrop-blur-sm"
            >
              <span>{preset.titleHi}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Live Generation Status / Timer Banner */}
      {isLoading && (
        <div className="p-3.5 rounded-2xl bg-gradient-to-r from-[#00f2ff]/10 via-[#7000ff]/10 to-transparent border border-[#00f2ff]/30 flex items-center justify-between gap-3 text-xs font-mono animate-pulse shadow-[0_0_15px_rgba(0,242,255,0.15)]">
          <div className="flex items-center gap-2 text-white">
            <Loader2 className="w-4 h-4 text-[#00f2ff] animate-spin shrink-0" />
            <span>
              Studio AI आवाज़ बना रहा है... <strong>{elapsedTime.toFixed(1)}s</strong>
            </span>
          </div>
          <span className="text-[#00f2ff] font-bold bg-[#00f2ff]/20 px-2 py-0.5 rounded-md border border-[#00f2ff]/40">
            अनुमानित समय: ~2-4s
          </span>
        </div>
      )}

      {/* Primary Action Button */}
      <button
        type="button"
        disabled={isLoading || !text.trim()}
        onClick={onGenerate}
        className={`w-full py-4.5 px-6 rounded-2xl text-white font-bold text-sm tracking-widest uppercase flex items-center justify-center gap-3 transition-all relative overflow-hidden ${
          isLoading || !text.trim()
            ? 'bg-white/5 text-white/30 cursor-not-allowed border border-white/5'
            : 'bg-gradient-to-tr from-[#00f2ff] to-[#7000ff] shadow-[0_10px_30px_rgba(112,0,255,0.3)] hover:shadow-[0_10px_35px_rgba(0,242,255,0.4)] hover:scale-[1.01] active:scale-95 cursor-pointer'
        }`}
      >
        {isLoading ? (
          <div className="flex items-center gap-3">
            <Loader2 className="w-5 h-5 animate-spin text-[#00f2ff]" />
            <span>Studio AI Generating... ({elapsedTime.toFixed(1)}s)</span>
          </div>
        ) : (
          <div className="flex items-center gap-2 flex-wrap justify-center">
            <Volume2 className="w-5 h-5 text-white" />
            <span>Generate Voice (AI आवाज़ में बोलो)</span>
            <Sparkles className="w-4 h-4 text-white" />
          </div>
        )}
      </button>

      {/* Last Generated Timing Badge */}
      {!isLoading && lastGenerationDuration !== null && (
        <div className="flex items-center justify-center gap-2 text-xs font-mono text-[#00f2ff] bg-white/[0.03] border border-white/5 py-2 px-4 rounded-xl">
          <Zap className="w-3.5 h-3.5" />
          <span>
            Studio AI ने पिछली आवाज़ <strong>{lastGenerationDuration.toFixed(2)}s</strong> में तैयार की!
          </span>
        </div>
      )}
    </div>
  );
};

