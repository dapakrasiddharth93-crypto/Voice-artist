import React from 'react';
import { GeneratedSpeechItem } from '../types';
import { History, Play, Download, Trash2, Mic, Clock, Film, Zap } from 'lucide-react';
import { downloadAudioFile } from '../utils/audio';

interface GenerationHistoryProps {
  history: GeneratedSpeechItem[];
  onSelectClip: (clip: GeneratedSpeechItem) => void;
  onClearHistory: () => void;
  onDeleteClip: (id: string) => void;
  onOpenSaveToGallery?: (clip: GeneratedSpeechItem) => void;
}

export const GenerationHistory: React.FC<GenerationHistoryProps> = ({
  history,
  onSelectClip,
  onClearHistory,
  onDeleteClip,
  onOpenSaveToGallery,
}) => {
  if (history.length === 0) {
    return null;
  }

  const formatTimestamp = (timestamp: number) => {
    const d = new Date(timestamp);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="bg-white/5 border border-white/10 rounded-3xl p-5 sm:p-6 space-y-4 backdrop-blur-sm shadow-xl">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <History className="w-4 h-4 text-[#00f2ff]" />
          <h3 className="text-xs uppercase tracking-[0.2em] font-bold text-white">
            Recent Generations (पिछली रिकॉर्डिंग)
          </h3>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/5 text-[#00f2ff] border border-white/10">
            {history.length}
          </span>
        </div>

        <button
          type="button"
          onClick={onClearHistory}
          className="text-xs font-mono text-white/40 hover:text-rose-400 transition flex items-center gap-1 hover:bg-white/5 px-2 py-1 rounded-lg"
          title="Clear all history"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>CLEAR ALL</span>
        </button>
      </div>

      <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
        {history.map((clip) => (
          <div
            key={clip.id}
            className="group p-3.5 rounded-2xl bg-white/[0.03] border border-white/5 hover:border-[#00f2ff]/40 hover:bg-white/[0.06] transition flex items-start justify-between gap-3"
          >
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1.5">
                <span className="text-xs font-bold text-[#00f2ff] flex items-center gap-1">
                  <Mic className="w-3 h-3" />
                  {clip.voiceName}
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/5 text-white/60 font-mono border border-white/5">
                  {clip.emotion}
                </span>
                {clip.generationTimeMs && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#00f2ff]/10 text-[#00f2ff] font-mono border border-[#00f2ff]/30 flex items-center gap-0.5">
                    <Zap className="w-2.5 h-2.5" />
                    {(clip.generationTimeMs / 1000).toFixed(1)}s
                  </span>
                )}
                <span className="text-[10px] font-mono text-white/30 flex items-center gap-1 ml-auto">
                  <Clock className="w-3 h-3" />
                  {formatTimestamp(clip.timestamp)}
                </span>
              </div>
              <p className="text-xs text-white/70 line-clamp-2 leading-relaxed">
                "{clip.text}"
              </p>
            </div>

            <div className="flex items-center gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() => onSelectClip(clip)}
                className="p-2 rounded-xl bg-[#00f2ff]/10 hover:bg-[#00f2ff] text-[#00f2ff] hover:text-black transition shadow-[0_0_8px_rgba(0,242,255,0.2)]"
                title="Play this clip"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
              </button>

              {clip.audioBase64 && onOpenSaveToGallery && (
                <button
                  type="button"
                  onClick={() => onOpenSaveToGallery(clip)}
                  className="p-2 rounded-xl bg-purple-500/10 hover:bg-purple-500 text-purple-300 hover:text-white border border-purple-500/20 transition"
                  title="Save to Photos / Gallery"
                >
                  <Film className="w-3.5 h-3.5" />
                </button>
              )}

              {clip.audioBase64 && (
                <button
                  type="button"
                  onClick={() =>
                    downloadAudioFile(
                      clip.audioBase64!,
                      `vocal-ai-${clip.voiceName.toLowerCase()}-${clip.id}.wav`
                    )
                  }
                  className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/60 hover:text-white border border-white/10 transition"
                  title="Download WAV"
                >
                  <Download className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={() => onDeleteClip(clip.id)}
                className="p-2 rounded-xl hover:bg-rose-500/20 text-white/30 hover:text-rose-400 transition"
                title="Delete clip"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

