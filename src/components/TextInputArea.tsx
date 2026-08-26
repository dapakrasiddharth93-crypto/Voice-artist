import React from 'react';
import { PRESET_TEXTS } from '../data/presets';
import { PresetText, VoiceOption } from '../types';
import {
  Sparkles,
  Trash2,
  Clipboard,
  Volume2,
  Loader2,
  BookOpen,
  Clock,
  Zap,
  ShieldCheck,
  Play,
  Flame,
  Layers,
  FileText,
} from 'lucide-react';

interface TextInputAreaProps {
  text: string;
  onChangeText: (text: string) => void;
  onGenerate: () => void;
  onFreeSampleTest: () => void;
  isLoading: boolean;
  onSelectPreset: (preset: PresetText) => void;
  elapsedTime?: number;
  lastGenerationDuration?: number | null;
  dailyUsageCount?: number;
  maxDailyQuota?: number;
  selectedVoice?: VoiceOption;
  isSampleText?: boolean;
  engineMode?: 'auto' | 'instant' | 'cloud';
  onChangeEngineMode?: (mode: 'auto' | 'instant' | 'cloud') => void;
  inputMode?: 'single' | 'batch';
  onChangeInputMode?: (mode: 'single' | 'batch') => void;
  batchViewComponent?: React.ReactNode;
}

export const TextInputArea: React.FC<TextInputAreaProps> = ({
  text,
  onChangeText,
  onGenerate,
  onFreeSampleTest,
  isLoading,
  onSelectPreset,
  elapsedTime = 0,
  lastGenerationDuration = null,
  dailyUsageCount = 0,
  maxDailyQuota = 10,
  selectedVoice,
  isSampleText = false,
  engineMode = 'auto',
  onChangeEngineMode,
  inputMode = 'single',
  onChangeInputMode,
  batchViewComponent,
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
      {/* Top Input Mode Switcher: Single vs Batch */}
      {onChangeInputMode && (
        <div className="flex items-center justify-between gap-2 p-1.5 bg-white/5 border border-white/10 rounded-2xl">
          <button
            type="button"
            onClick={() => onChangeInputMode('single')}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer ${
              inputMode === 'single'
                ? 'bg-gradient-to-r from-[#00f2ff]/20 to-[#7000ff]/20 text-white border border-[#00f2ff]/40 shadow-sm'
                : 'text-white/60 hover:text-white hover:bg-white/5'
            }`}
          >
            <FileText className="w-3.5 h-3.5 text-[#00f2ff]" />
            <span>सिंगल टेक्स्ट (Standard Text)</span>
          </button>

          <button
            type="button"
            onClick={() => onChangeInputMode('batch')}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer ${
              inputMode === 'batch'
                ? 'bg-gradient-to-r from-emerald-500/25 to-[#00f2ff]/25 text-emerald-300 border border-emerald-500/40 shadow-[0_0_15px_rgba(16,185,129,0.2)]'
                : 'text-white/60 hover:text-emerald-300 hover:bg-white/5'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-emerald-400" />
            <span>⚡ मल्टी-लाइन बैच मोड (1 API Call)</span>
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold">
              BATCH
            </span>
          </button>
        </div>
      )}

      {/* If in Batch Mode, show Batch Generator Component */}
      {inputMode === 'batch' && batchViewComponent ? (
        batchViewComponent
      ) : (
        <>
          {/* Source Text Container */}
          <div className="bg-white/5 rounded-3xl border border-white/10 p-6 sm:p-7 backdrop-blur-sm relative group shadow-2xl space-y-4 overflow-hidden">
            {/* Subtle radial cyan light */}
            <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_50%_30%,_rgba(0,242,255,0.04),transparent_70%)] pointer-events-none" />

            {/* Header bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 relative z-10">
              <div className="flex items-center gap-2">
                <label className="text-xs uppercase tracking-[0.2em] text-[#00f2ff]/80 font-bold flex items-center gap-2">
                  <span>Source Text (इनपुट टेक्स्ट)</span>
                </label>

                {/* Zero-Quota Sample Mode Pill */}
                {isSampleText ? (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center gap-1 font-bold shadow-[0_0_10px_rgba(16,185,129,0.2)]">
                    <ShieldCheck className="w-3 h-3 text-emerald-400" />
                    <span>0 QUOTA SAMPLE (फ्री टेस्ट)</span>
                  </span>
                ) : (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/5 text-white/50 border border-white/10">
                    Custom Text (1 Quota)
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                {text && (
                  <button
                    type="button"
                    onClick={handleClear}
                    disabled={isLoading}
                    className="text-xs text-white/40 hover:text-rose-400 flex items-center gap-1 transition px-2.5 py-1 rounded-xl hover:bg-white/5 font-mono cursor-pointer"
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
                  className="text-xs text-white/60 hover:text-[#00f2ff] flex items-center gap-1.5 transition px-3 py-1 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 hover:border-[#00f2ff]/30 font-mono cursor-pointer"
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
                placeholder="यहाँ अपना टेक्स्ट लिखिए... (Type anything in Hindi, Hinglish, or English to speak in Studio AI voice)"
                disabled={isLoading}
                className="w-full bg-transparent border-none outline-none resize-none text-base sm:text-xl font-light leading-relaxed placeholder:text-white/20 text-white focus:ring-0 focus:outline-none"
                spellCheck="false"
              />

              {/* Sample Loaded Notice Banner if isSampleText */}
              {isSampleText && (
                <div className="mb-2 p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-between gap-2 text-xs text-emerald-300">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>
                      <strong>वॉयस सैंपल मोड:</strong> इस सैंपल को टेस्ट करने पर <strong>0 कोटा</strong> कटेगा (Unlimited Free).
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onFreeSampleTest()}
                    className="px-2.5 py-1 rounded-lg bg-emerald-500 text-black font-bold text-[11px] hover:bg-emerald-400 transition flex items-center gap-1 shrink-0 cursor-pointer shadow-sm"
                  >
                    <Play className="w-3 h-3 fill-black" />
                    <span>तुरंत टेस्ट करें (0 Quota)</span>
                  </button>
                </div>
              )}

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

          {/* Engine Mode Switcher Bar */}
          {onChangeEngineMode && (
            <div className="flex items-center justify-between gap-2 p-2 bg-white/5 border border-white/10 rounded-2xl">
              <div className="flex items-center gap-1.5 pl-2">
                <Zap className="w-4 h-4 text-[#00f2ff]" />
                <span className="text-xs font-bold text-white uppercase tracking-wider font-mono">Engine:</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onChangeEngineMode('auto')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold transition flex items-center gap-1 cursor-pointer ${
                    engineMode === 'auto'
                      ? 'bg-[#00f2ff]/20 text-[#00f2ff] border border-[#00f2ff]/40 shadow-sm'
                      : 'bg-transparent text-white/50 hover:text-white'
                  }`}
                >
                  <span>🤖 SMART AUTO</span>
                  <span className="text-[10px] opacity-60">(Recommended)</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeEngineMode('instant')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold transition flex items-center gap-1 cursor-pointer ${
                    engineMode === 'instant'
                      ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 shadow-sm'
                      : 'bg-transparent text-white/50 hover:text-white'
                  }`}
                >
                  <span>⚡ INSTANT FAST</span>
                  <span className="text-[10px] opacity-75 text-emerald-400 font-bold">(0 Wait / Free)</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeEngineMode('cloud')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold transition flex items-center gap-1 cursor-pointer ${
                    engineMode === 'cloud'
                      ? 'bg-purple-500/25 text-purple-300 border border-purple-500/40 shadow-sm'
                      : 'bg-transparent text-white/50 hover:text-white'
                  }`}
                >
                  <span>💎 STUDIO AI</span>
                  <span className="text-[10px] opacity-60">(High-Fi)</span>
                </button>
              </div>
            </div>
          )}

          {/* Preset Suggestions Bar */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
            <span className="text-white/40 uppercase tracking-wider font-bold text-[10px] whitespace-nowrap flex items-center gap-1 pl-1">
              <BookOpen className="w-3 h-3 text-[#00f2ff]" />
              Samples (0 Quota):
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              {PRESET_TEXTS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  disabled={isLoading}
                  onClick={() => onSelectPreset(preset)}
                  className="text-xs px-3 py-1.5 rounded-xl bg-white/5 border border-white/5 hover:border-[#00f2ff]/40 text-white/70 hover:text-white hover:bg-white/10 transition flex items-center gap-1 backdrop-blur-sm cursor-pointer"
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

          {/* Action Buttons Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            {/* Instant 0-Quota Free Preview Button */}
            <button
              type="button"
              disabled={isLoading || !text.trim()}
              onClick={() => onFreeSampleTest()}
              title="Play sample instantly using local engine with zero quota deducted"
              className={`sm:col-span-4 py-4 px-4 rounded-2xl font-bold text-xs tracking-wider uppercase flex items-center justify-center gap-2 transition-all border ${
                isLoading || !text.trim()
                  ? 'bg-white/5 text-white/30 border-white/5 cursor-not-allowed'
                  : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/40 hover:border-emerald-400 shadow-[0_0_15px_rgba(16,185,129,0.15)] active:scale-98 cursor-pointer'
              }`}
            >
              <Play className="w-4 h-4 fill-emerald-400 text-emerald-400" />
              <span>⚡ FREE TEST (0 Quota)</span>
            </button>

            {/* Primary Studio AI Generation Button */}
            <button
              type="button"
              disabled={isLoading || !text.trim()}
              onClick={onGenerate}
              className={`sm:col-span-8 py-4 px-6 rounded-2xl text-white font-bold text-xs sm:text-sm tracking-widest uppercase flex items-center justify-center gap-2.5 transition-all relative overflow-hidden ${
                isLoading || !text.trim()
                  ? 'bg-white/5 text-white/30 cursor-not-allowed border border-white/5'
                  : 'bg-gradient-to-tr from-[#00f2ff] to-[#7000ff] shadow-[0_10px_30px_rgba(112,0,255,0.3)] hover:shadow-[0_10px_35px_rgba(0,242,255,0.4)] hover:scale-[1.01] active:scale-98 cursor-pointer'
              }`}
            >
              {isLoading ? (
                <div className="flex items-center gap-2.5">
                  <Loader2 className="w-4 h-4 animate-spin text-[#00f2ff]" />
                  <span>Studio AI Generating... ({elapsedTime.toFixed(1)}s)</span>
                </div>
              ) : (
                <div className="flex items-center gap-2 flex-wrap justify-center">
                  <Volume2 className="w-4 h-4 text-white" />
                  <span>
                    {isSampleText ? '⚡ GENERATE SAMPLE (0 Quota)' : 'GENERATE AUDIO (1 Quota)'}
                  </span>
                  <Sparkles className="w-3.5 h-3.5 text-white" />
                </div>
              )}
            </button>
          </div>

          {/* Action Footer Info: Timing & Quota Status */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs font-mono text-white/50 px-1">
            {/* Quota Status Indicator */}
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#00f2ff]" />
              <span>
                Daily Studio Quota:{' '}
                <strong className="text-white">
                  {dailyUsageCount}/{maxDailyQuota}
                </strong>{' '}
                used ({Math.max(0, maxDailyQuota - dailyUsageCount)} remaining)
              </span>
            </div>

            {/* Last Generation Timing Badge */}
            {!isLoading && lastGenerationDuration !== null && (
              <div className="flex items-center gap-1.5 text-[#00f2ff] bg-white/[0.03] border border-white/5 py-1 px-3 rounded-lg">
                <Zap className="w-3 h-3" />
                <span>
                  Last: <strong>{lastGenerationDuration.toFixed(2)}s</strong>
                </span>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

