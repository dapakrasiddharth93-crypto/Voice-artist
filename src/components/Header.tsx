import React from 'react';
import { Sparkles, Wand2, Info, Mic, Plus } from 'lucide-react';

interface HeaderProps {
  engine: 'gemini' | 'browser';
  onToggleEngine: (engine: 'gemini' | 'browser') => void;
  onOpenGuide: () => void;
  onOpenAddVoice?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ engine, onToggleEngine, onOpenGuide, onOpenAddVoice }) => {
  return (
    <header className="border-b border-white/5 bg-[#080a0f]/80 backdrop-blur-md sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-3.5 flex items-center justify-between">
        {/* Brand */}
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 bg-gradient-to-br from-[#00f2ff] to-[#7000ff] rounded-xl flex items-center justify-center shadow-[0_0_15px_rgba(0,242,255,0.3)]">
            <Mic className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xl font-bold tracking-tight text-white">
                Vocal<span className="text-[#00f2ff]">AI</span>
              </span>
              <span className="px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase bg-[#00f2ff]/10 text-[#00f2ff] border border-[#00f2ff]/30 rounded-full shadow-[0_0_8px_rgba(0,242,255,0.15)]">
                Studio TTS
              </span>
            </div>
            <p className="text-[11px] text-white/50 hidden sm:block">
              AI Voice Generator • जो लिखोगे, वही बोलेगा
            </p>
          </div>
        </div>

        {/* Engine switcher & Add Voice & Help */}
        <div className="flex items-center gap-2.5 sm:gap-4">
          {onOpenAddVoice && (
            <button
              type="button"
              onClick={onOpenAddVoice}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold font-mono bg-gradient-to-r from-[#00f2ff]/20 to-[#7000ff]/20 hover:from-[#00f2ff]/30 hover:to-[#7000ff]/30 border border-[#00f2ff]/40 text-[#00f2ff] shadow-[0_0_12px_rgba(0,242,255,0.2)] transition"
              title="Record and add your own custom voice profile"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">+ ADD VOICE (अपनी आवाज़)</span>
              <span className="sm:hidden">+ VOICE</span>
            </button>
          )}

          {/* Mode Selector */}
          <div className="bg-white/5 border border-white/10 rounded-2xl p-1 flex items-center gap-1 backdrop-blur-sm">
            <button
              type="button"
              onClick={() => onToggleEngine('gemini')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                engine === 'gemini'
                  ? 'bg-gradient-to-r from-[#00f2ff] to-[#7000ff] text-white shadow-[0_0_15px_rgba(0,242,255,0.3)]'
                  : 'text-white/60 hover:text-white hover:bg-white/5'
              }`}
              title="Studio AI Quality Voice (Gemini TTS)"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Studio AI</span>
            </button>
            <button
              type="button"
              onClick={() => onToggleEngine('browser')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                engine === 'browser'
                  ? 'bg-white/20 text-white shadow-[0_0_10px_rgba(255,255,255,0.2)]'
                  : 'text-white/60 hover:text-white hover:bg-white/5'
              }`}
              title="Instant Offline Browser Speech"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>Instant</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenGuide}
            className="p-2 text-white/60 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl transition backdrop-blur-sm"
            title="How to use & Voice tips"
          >
            <Info className="w-4 h-4 text-[#00f2ff]" />
          </button>
        </div>
      </div>
    </header>
  );
};

