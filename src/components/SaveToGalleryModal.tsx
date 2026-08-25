import React, { useState, useEffect } from 'react';
import {
  X,
  Sparkles,
  Download,
  Share2,
  CheckCircle2,
  Loader2,
  Film,
  Smartphone,
  Square as SquareIcon,
  Palette,
  Eye,
  Volume2,
} from 'lucide-react';
import { generateGalleryVideo, saveToPhotosOrGallery } from '../utils/galleryVideo';

interface SaveToGalleryModalProps {
  isOpen: boolean;
  onClose: () => void;
  audioBase64?: string;
  text: string;
  voiceName: string;
  emotion: string;
}

export const SaveToGalleryModal: React.FC<SaveToGalleryModalProps> = ({
  isOpen,
  onClose,
  audioBase64,
  text,
  voiceName,
  emotion,
}) => {
  const [format, setFormat] = useState<'reel' | 'square'>('reel');
  const [theme, setTheme] = useState<'neon-cyan' | 'violet-glow' | 'cyber-dark' | 'sunset-amber'>('neon-cyan');
  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [exportResult, setExportResult] = useState<{ success: boolean; message: string } | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setIsExporting(false);
      setProgress(0);
      setExportResult(null);
    }
  }, [isOpen]);

  if (!isOpen || !audioBase64) return null;

  const handleExportAndSave = async () => {
    try {
      setIsExporting(true);
      setProgress(0);
      setExportResult(null);

      const result = await generateGalleryVideo({
        audioBase64,
        text,
        voiceName,
        emotion,
        format,
        theme,
        onProgress: (p) => setProgress(p),
      });

      const filename = `vocal-ai-${voiceName.toLowerCase()}-${Date.now()}`;
      const outcome = await saveToPhotosOrGallery(result.blob, filename);

      if (outcome.shared) {
        setExportResult({
          success: true,
          message: 'Saved to Photos / Shared successfully! (गैलरी / शेयर पूरा हुआ)',
        });
      } else {
        setExportResult({
          success: true,
          message: 'Video downloaded & ready for your Photos / Gallery app!',
        });
      }
    } catch (err: any) {
      console.error('Export video error:', err);
      setExportResult({
        success: false,
        message: err?.message || 'Failed to export video. Please try again.',
      });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-[#080a0f] border border-white/10 rounded-3xl max-w-xl w-full p-6 sm:p-7 shadow-[0_0_50px_rgba(0,242,255,0.2)] space-y-5 relative max-h-[92vh] overflow-y-auto">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          disabled={isExporting}
          className="absolute top-5 right-5 p-2 rounded-xl text-white/50 hover:text-white hover:bg-white/5 transition border border-white/5 disabled:opacity-30"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#00f2ff] to-[#7000ff] flex items-center justify-center text-white shadow-[0_0_15px_rgba(0,242,255,0.4)]">
            <Film className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white tracking-wide">
              Save to Photos & Gallery (गैलरी में सेव करें)
            </h2>
            <p className="text-xs text-white/50">
              Export voice speech as an animated waveform video clip directly to Photos
            </p>
          </div>
        </div>

        {/* Live Card Preview */}
        <div
          className={`rounded-3xl border border-white/10 p-5 flex flex-col justify-between relative overflow-hidden transition-all ${
            format === 'reel' ? 'h-64' : 'h-52'
          } ${
            theme === 'neon-cyan'
              ? 'bg-gradient-to-b from-[#050a12] via-[#040d1a] to-[#020509] shadow-[0_0_25px_rgba(0,242,255,0.15)]'
              : theme === 'violet-glow'
              ? 'bg-gradient-to-b from-[#10051e] via-[#090314] to-[#030108] shadow-[0_0_25px_rgba(168,85,247,0.15)]'
              : theme === 'sunset-amber'
              ? 'bg-gradient-to-b from-[#1a0b05] via-[#12050b] to-[#050203] shadow-[0_0_25px_rgba(245,158,11,0.15)]'
              : 'bg-black shadow-xl'
          }`}
        >
          {/* Top banner */}
          <div className="flex items-center justify-between text-[11px] font-mono relative z-10">
            <span className="text-white/80 font-bold tracking-widest">VOCAL AI STUDIO</span>
            <span
              className={`px-2 py-0.5 rounded-full border font-bold uppercase ${
                theme === 'neon-cyan'
                  ? 'bg-[#00f2ff]/20 text-[#00f2ff] border-[#00f2ff]/30'
                  : 'bg-purple-500/20 text-purple-300 border-purple-500/30'
              }`}
            >
              {voiceName} • {emotion}
            </span>
          </div>

          {/* Central animated wave bars */}
          <div className="flex items-center justify-center gap-1.5 py-4 relative z-10">
            {[16, 28, 44, 60, 40, 24, 52, 68, 48, 30, 20].map((h, i) => (
              <div
                key={i}
                style={{ height: `${h}px` }}
                className={`w-1.5 rounded-full transition-all duration-300 ${
                  theme === 'neon-cyan'
                    ? 'bg-[#00f2ff] shadow-[0_0_8px_#00f2ff]'
                    : theme === 'violet-glow'
                    ? 'bg-purple-400 shadow-[0_0_8px_#c084fc]'
                    : theme === 'sunset-amber'
                    ? 'bg-amber-400 shadow-[0_0_8px_#fbbf24]'
                    : 'bg-white shadow-[0_0_8px_white]'
                }`}
              />
            ))}
          </div>

          {/* Text card inside preview */}
          <div className="bg-white/5 border border-white/10 rounded-2xl p-3 text-center relative z-10 backdrop-blur-sm">
            <p className="text-xs text-white line-clamp-2 italic leading-relaxed">
              "{text}"
            </p>
          </div>
        </div>

        {/* Format Selector */}
        <div className="space-y-2">
          <label className="text-xs uppercase tracking-wider text-white/50 font-mono font-bold flex items-center gap-1.5">
            <Smartphone className="w-3.5 h-3.5 text-[#00f2ff]" />
            <span>Select Video Size & Aspect Ratio:</span>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled={isExporting}
              onClick={() => setFormat('reel')}
              className={`p-3.5 rounded-2xl border text-left flex items-center gap-3 transition ${
                format === 'reel'
                  ? 'bg-gradient-to-r from-[#00f2ff]/20 to-[#7000ff]/20 border-[#00f2ff]/50 text-white shadow-[0_0_12px_rgba(0,242,255,0.2)]'
                  : 'bg-white/5 border-white/5 text-white/60 hover:text-white hover:bg-white/10'
              }`}
            >
              <Smartphone className="w-5 h-5 text-[#00f2ff]" />
              <div>
                <div className="font-bold text-xs">Reel / Story (9:16)</div>
                <div className="text-[10px] text-white/40">Instagram Reels, Shorts, Status</div>
              </div>
            </button>

            <button
              type="button"
              disabled={isExporting}
              onClick={() => setFormat('square')}
              className={`p-3.5 rounded-2xl border text-left flex items-center gap-3 transition ${
                format === 'square'
                  ? 'bg-gradient-to-r from-[#00f2ff]/20 to-[#7000ff]/20 border-[#00f2ff]/50 text-white shadow-[0_0_12px_rgba(0,242,255,0.2)]'
                  : 'bg-white/5 border-white/5 text-white/60 hover:text-white hover:bg-white/10'
              }`}
            >
              <SquareIcon className="w-5 h-5 text-purple-400" />
              <div>
                <div className="font-bold text-xs">Square Post (1:1)</div>
                <div className="text-[10px] text-white/40">Feeds, Posts, Photos App</div>
              </div>
            </button>
          </div>
        </div>

        {/* Theme Selector */}
        <div className="space-y-2">
          <label className="text-xs uppercase tracking-wider text-white/50 font-mono font-bold flex items-center gap-1.5">
            <Palette className="w-3.5 h-3.5 text-[#00f2ff]" />
            <span>Waveform Glow Theme:</span>
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { id: 'neon-cyan', label: 'Neon Cyan', color: 'from-[#00f2ff] to-[#7000ff]' },
              { id: 'violet-glow', label: 'Cyber Violet', color: 'from-purple-500 to-pink-600' },
              { id: 'sunset-amber', label: 'Sunset Glow', color: 'from-amber-500 to-rose-600' },
              { id: 'cyber-dark', label: 'Midnight Black', color: 'from-slate-700 to-slate-950' },
            ].map((th) => (
              <button
                key={th.id}
                type="button"
                disabled={isExporting}
                onClick={() => setTheme(th.id as any)}
                className={`p-2.5 rounded-xl border text-xs font-mono font-bold transition flex items-center gap-2 ${
                  theme === th.id
                    ? 'bg-white/15 border-[#00f2ff]/60 text-white shadow-[0_0_10px_rgba(0,242,255,0.2)]'
                    : 'bg-white/5 border-white/5 text-white/50 hover:text-white'
                }`}
              >
                <div className={`w-3 h-3 rounded-full bg-gradient-to-r ${th.color}`} />
                <span className="truncate">{th.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Export Status & Progress */}
        {isExporting && (
          <div className="space-y-2 p-4 rounded-2xl bg-[#00f2ff]/10 border border-[#00f2ff]/30">
            <div className="flex items-center justify-between text-xs font-mono text-[#00f2ff]">
              <span className="flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                Rendering Animated Waveform Video...
              </span>
              <span>{progress}%</span>
            </div>
            <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
              <div
                style={{ width: `${progress}%` }}
                className="h-full bg-gradient-to-r from-[#00f2ff] to-[#7000ff] transition-all duration-200"
              />
            </div>
          </div>
        )}

        {/* Export Result Notice */}
        {exportResult && (
          <div
            className={`p-4 rounded-2xl border text-xs flex items-center gap-3 ${
              exportResult.success
                ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200 shadow-[0_0_15px_rgba(52,211,153,0.15)]'
                : 'bg-rose-950/40 border-rose-500/40 text-rose-200'
            }`}
          >
            {exportResult.success ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            ) : (
              <X className="w-5 h-5 text-rose-400 shrink-0" />
            )}
            <p className="font-medium leading-relaxed">{exportResult.message}</p>
          </div>
        )}

        {/* Primary Action Button */}
        <button
          type="button"
          disabled={isExporting}
          onClick={handleExportAndSave}
          className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-[#00f2ff] to-[#7000ff] hover:opacity-95 text-white font-bold text-sm tracking-wider uppercase flex items-center justify-center gap-2.5 shadow-[0_0_30px_rgba(0,242,255,0.35)] transition active:scale-95 cursor-pointer disabled:opacity-50"
        >
          {isExporting ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>Generating Video for Photos ({progress}%)...</span>
            </>
          ) : (
            <>
              <Share2 className="w-4 h-4 text-white" />
              <span>Save to Photos / Gallery (गैलरी में सेव करें)</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
