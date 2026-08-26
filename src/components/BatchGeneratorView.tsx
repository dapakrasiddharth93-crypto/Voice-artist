import React, { useState } from 'react';
import { BatchItemRequest, BatchGenerationResult, VoiceOption, EmotionTone } from '../types';
import {
  Sparkles,
  Plus,
  Trash2,
  Play,
  Pause,
  Download,
  Loader2,
  Layers,
  Zap,
  CheckCircle2,
  Volume2,
  FileText,
  Copy,
  Check,
} from 'lucide-react';
import { base64ToBlobUrl } from '../utils/audio';

interface BatchGeneratorViewProps {
  selectedVoice: VoiceOption;
  emotion: EmotionTone;
  speed: number;
  isLoading: boolean;
  onGenerateBatch: (items: BatchItemRequest[]) => Promise<void>;
  lastBatchResult: BatchGenerationResult | null;
  onSelectVoiceRequested?: () => void;
}

const DEFAULT_BATCH_LINES = [
  'नमस्ते दोस्तों! आज के इस एपिसोड में आपका बहुत-बहुत स्वागत है।',
  'आज हम बात करेंगे आर्टिफिशियल इंटेलिजेंस के सबसे नए और अनोखे टूल्स के बारे में।',
  'अगर आपको यह जानकारी पसंद आई, तो अभी फॉलो और सब्सक्राइब जरूर करें!',
];

const BATCH_PRESETS = [
  {
    title: '🎬 Reel / Shorts Script (3 Lines)',
    lines: [
      'क्या आप जानते हैं AI आपकी आवाज़ को कैसे क्लोन करता है?',
      'यह तकनीक आपके बोलने के अंदाज़ और पिच को समझकर बिल्कुल नेचुरल आवाज़ बनाती है।',
      'इस रील को अभी सेव करें और अपने दोस्तों के साथ शेयर करें!',
    ],
  },
  {
    title: '📢 News Bulletins (3 Headlines)',
    lines: [
      'आज की मुख्य सुर्खियां: टेक जगत में एआई वॉइस टूल्स की मांग बढ़ी।',
      'क्रिएटर्स अब सेकंड्स में अपने वीडियो के लिए वॉयसओवर तैयार कर रहे हैं।',
      'विस्तार से खबरों के लिए बने रहिए हमारे साथ।',
    ],
  },
  {
    title: '🔥 Daily Motivation (3 Lines)',
    lines: [
      'मंजिल उन्हीं को मिलती है, जिनके सपनों में जान होती है।',
      'पंखों से कुछ नहीं होता, हौसलों से उड़ान होती है।',
      'आज का दिन आपका है, पूरे जोश के साथ आगे बढ़ें!',
    ],
  },
];

export const BatchGeneratorView: React.FC<BatchGeneratorViewProps> = ({
  selectedVoice,
  emotion,
  speed,
  isLoading,
  onGenerateBatch,
  lastBatchResult,
}) => {
  const [lines, setLines] = useState<string[]>(DEFAULT_BATCH_LINES);
  const [activePlayingId, setActivePlayingId] = useState<string | null>(null);
  const [audioElements, setAudioElements] = useState<{ [key: string]: HTMLAudioElement }>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleLineChange = (index: number, val: string) => {
    const updated = [...lines];
    updated[index] = val;
    setLines(updated);
  };

  const handleAddLine = () => {
    if (lines.length >= 12) return;
    setLines([...lines, '']);
  };

  const handleRemoveLine = (index: number) => {
    if (lines.length <= 1) return;
    const updated = lines.filter((_, i) => i !== index);
    setLines(updated);
  };

  const handleLoadPreset = (presetLines: string[]) => {
    setLines(presetLines);
  };

  const handlePasteMultiLine = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (!clip) return;
      const splitLines = clip
        .split(/[\r\n]+/)
        .map((l) => l.trim())
        .filter((l) => l.length > 0)
        .slice(0, 10);
      if (splitLines.length > 0) {
        setLines(splitLines);
      }
    } catch (e) {
      console.warn('Clipboard paste failed', e);
    }
  };

  // Cleanup any playing audio on unmount
  React.useEffect(() => {
    return () => {
      (Object.values(audioElements) as HTMLAudioElement[]).forEach((audio) => {
        try {
          audio.pause();
          audio.currentTime = 0;
        } catch {}
      });
    };
  }, [audioElements]);

  const handlePlayAudio = (id: string, base64Audio: string) => {
    // Stop currently playing
    if (activePlayingId && audioElements[activePlayingId]) {
      try {
        audioElements[activePlayingId].pause();
        audioElements[activePlayingId].currentTime = 0;
      } catch {}
    }

    if (activePlayingId === id) {
      setActivePlayingId(null);
      return;
    }

    const blobUrl = base64ToBlobUrl(base64Audio, 'audio/wav');
    const audio = new Audio(blobUrl);
    audio.onended = () => setActivePlayingId(null);
    audio.onerror = () => setActivePlayingId(null);

    setAudioElements((prev) => ({ ...prev, [id]: audio }));
    audio
      .play()
      .then(() => {
        setActivePlayingId(id);
      })
      .catch((err) => {
        console.warn('Audio playback error:', err);
        setActivePlayingId(null);
      });
  };

  const handleDownload = (base64Audio: string, filename: string) => {
    const blobUrl = base64ToBlobUrl(base64Audio, 'audio/wav');
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = `${filename}.wav`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCopyText = (id: string, txt: string) => {
    navigator.clipboard.writeText(txt);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleSubmitBatch = () => {
    const valid = lines
      .map((l, i) => ({ id: `line_${i + 1}_${Date.now()}`, text: l.trim() }))
      .filter((it) => it.text.length > 0);

    if (valid.length === 0) return;
    onGenerateBatch(valid);
  };

  const totalWords = lines.reduce((acc, l) => acc + (l.trim() ? l.trim().split(/\s+/).length : 0), 0);
  const totalChars = lines.reduce((acc, l) => acc + l.length, 0);

  return (
    <div id="batch-generator-module" className="space-y-6">
      {/* Batch Benefit Info Banner */}
      <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-r from-[#00f2ff]/15 via-[#7000ff]/15 to-purple-950/30 border border-[#00f2ff]/30 backdrop-blur-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-[0_0_25px_rgba(0,242,255,0.1)]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#00f2ff] to-[#7000ff] flex items-center justify-center text-white shrink-0 shadow-md">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-white">स्मार्ट बैच जनरेटर (Single Call Batching)</h3>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#00f2ff]/20 text-[#00f2ff] font-bold border border-[#00f2ff]/40">
                ⚡ 1 API CALL ONLY
              </span>
            </div>
            <p className="text-xs text-white/70 mt-0.5">
              कई छोटी लाइनों को एक साथ <strong>1 सिंगल API कॉल</strong> में जनरेट करें। नेटवर्क लोड खत्म और रेट लिमिट से पूरी तरह सुरक्षित!
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-center">
          <button
            type="button"
            onClick={handlePasteMultiLine}
            className="text-xs font-mono px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/10 transition flex items-center gap-1.5 cursor-pointer"
            title="Paste script from clipboard"
          >
            <FileText className="w-3.5 h-3.5 text-[#00f2ff]" />
            <span>PASTE SCRIPT</span>
          </button>
        </div>
      </div>

      {/* Preset Batch Scripts */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
        <span className="text-white/40 uppercase tracking-wider font-bold text-[10px] whitespace-nowrap flex items-center gap-1">
          <Zap className="w-3 h-3 text-[#00f2ff]" />
          बैच स्क्रिप्ट टेम्पलेट:
        </span>
        <div className="flex items-center gap-1.5 flex-wrap">
          {BATCH_PRESETS.map((p, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleLoadPreset(p.lines)}
              className="text-xs px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 hover:border-[#00f2ff]/40 text-white/80 hover:text-white transition cursor-pointer"
            >
              {p.title}
            </button>
          ))}
        </div>
      </div>

      {/* Script Lines Editor Container */}
      <div className="space-y-3 bg-white/5 rounded-3xl border border-white/10 p-5 sm:p-6 backdrop-blur-sm">
        <div className="flex items-center justify-between text-xs font-mono text-white/60 pb-2 border-b border-white/5">
          <span>
            LINES: <strong className="text-white">{lines.length}</strong> / 12 • TOTAL WORDS:{' '}
            <strong className="text-white">{totalWords}</strong>
          </span>
          <span className="text-[#00f2ff]">
            VOICE: {selectedVoice.name} ({emotion})
          </span>
        </div>

        {/* Input Lines List */}
        <div className="space-y-2.5">
          {lines.map((line, idx) => (
            <div
              key={idx}
              className="flex items-start gap-2.5 p-2 rounded-2xl bg-white/[0.03] border border-white/5 focus-within:border-[#00f2ff]/50 transition"
            >
              <div className="w-7 h-7 rounded-xl bg-white/5 flex items-center justify-center text-xs font-mono font-bold text-[#00f2ff] shrink-0 mt-1">
                {idx + 1}
              </div>

              <textarea
                rows={2}
                value={line}
                onChange={(e) => handleLineChange(idx, e.target.value)}
                placeholder={`लाइन ${idx + 1}: यहाँ अपना डायलॉग या वाक्य लिखिए...`}
                className="flex-1 bg-transparent border-none outline-none text-sm text-white placeholder-white/25 resize-none py-1 focus:ring-0 leading-relaxed"
              />

              <button
                type="button"
                onClick={() => handleRemoveLine(idx)}
                disabled={lines.length <= 1}
                className="p-1.5 rounded-lg text-white/30 hover:text-rose-400 hover:bg-rose-500/10 transition disabled:opacity-20 cursor-pointer shrink-0 mt-1"
                title="Delete this line"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        {/* Add Line Button */}
        {lines.length < 12 && (
          <button
            type="button"
            onClick={handleAddLine}
            className="w-full py-2.5 rounded-xl border border-dashed border-white/20 hover:border-[#00f2ff]/50 bg-white/[0.02] hover:bg-[#00f2ff]/5 text-xs text-white/70 hover:text-[#00f2ff] font-mono transition flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ नई लाइन जोड़ें (Add Next Line)</span>
          </button>
        )}

        {/* Action Button: Batch Generate */}
        <button
          type="button"
          disabled={isLoading || totalWords === 0}
          onClick={handleSubmitBatch}
          className={`w-full py-4 px-6 rounded-2xl text-white font-bold text-sm tracking-wider uppercase flex items-center justify-center gap-2.5 transition-all shadow-xl cursor-pointer ${
            isLoading || totalWords === 0
              ? 'bg-white/5 text-white/30 cursor-not-allowed border border-white/5'
              : 'bg-gradient-to-r from-[#00f2ff] via-[#7000ff] to-[#00f2ff] bg-[length:200%_auto] hover:opacity-95 shadow-[0_0_30px_rgba(0,242,255,0.3)] active:scale-[0.99]'
          }`}
        >
          {isLoading ? (
            <div className="flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-[#00f2ff]" />
              <span>बैच प्रोसेस हो रहा है (1 Unified API Call)...</span>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-[#00f2ff]" />
              <span>⚡ BATCH GENERATE ALL ({lines.filter((l) => l.trim()).length} Lines • 1 Single Call)</span>
              <Sparkles className="w-4 h-4 text-white" />
            </div>
          )}
        </button>
      </div>

      {/* Generated Batch Results View */}
      {lastBatchResult && (
        <div id="batch-results-display" className="space-y-4 animate-in fade-in duration-300">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-white flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>बैच जनरेशन परिणाम ({lastBatchResult.items.length} लाइन्स)</span>
            </h4>
            <span className="text-xs font-mono text-[#00f2ff]">
              Total Duration: ~{lastBatchResult.totalDuration}s
            </span>
          </div>

          {/* Master Continuous Audio Player Card */}
          <div className="p-5 rounded-3xl bg-gradient-to-r from-[#00f2ff]/10 via-[#7000ff]/10 to-transparent border border-[#00f2ff]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_0_20px_rgba(0,242,255,0.15)]">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => handlePlayAudio('master_combined', lastBatchResult.combinedAudioBase64)}
                className="w-12 h-12 rounded-2xl bg-[#00f2ff] hover:bg-[#00f2ff]/90 text-black flex items-center justify-center shadow-lg transition active:scale-95 cursor-pointer shrink-0"
              >
                {activePlayingId === 'master_combined' ? (
                  <Pause className="w-6 h-6 fill-black" />
                ) : (
                  <Play className="w-6 h-6 fill-black ml-0.5" />
                )}
              </button>
              <div>
                <h5 className="text-sm font-bold text-white">संयुक्त मास्टर ऑडियो (Full Continuous Track)</h5>
                <p className="text-xs text-white/60 mt-0.5">
                  सभी {lastBatchResult.items.length} लाइनों की एक संयुक्त ऑडियो फ़ाइल।
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-center">
              <button
                type="button"
                onClick={() => handleDownload(lastBatchResult.combinedAudioBase64, `Batch_Combined_${selectedVoice.name}`)}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-mono text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#00f2ff]" />
                <span>DOWNLOAD MASTER (.WAV)</span>
              </button>
            </div>
          </div>

          {/* Individual Sliced Line Items */}
          <div className="space-y-2.5">
            <label className="text-xs uppercase tracking-wider text-white/50 font-mono font-bold">
              अलग-अलग लाइनें (Individual Line Clips):
            </label>
            {lastBatchResult.items.map((item, idx) => {
              const isItemPlaying = activePlayingId === item.id;
              const hasAudio = !!item.audioBase64;

              return (
                <div
                  key={item.id || idx}
                  className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/5 hover:border-white/15 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start sm:items-center gap-3">
                    <button
                      type="button"
                      disabled={!hasAudio}
                      onClick={() => item.audioBase64 && handlePlayAudio(item.id, item.audioBase64)}
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition cursor-pointer ${
                        isItemPlaying
                          ? 'bg-[#00f2ff] text-black shadow-md'
                          : 'bg-white/10 hover:bg-[#00f2ff]/20 text-white hover:text-[#00f2ff]'
                      }`}
                    >
                      {isItemPlaying ? (
                        <Pause className="w-3.5 h-3.5 fill-current" />
                      ) : (
                        <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                      )}
                    </button>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/5 text-[#00f2ff] font-bold">
                          LINE {idx + 1}
                        </span>
                        {item.duration && (
                          <span className="text-[10px] font-mono text-white/40">~{item.duration}s</span>
                        )}
                      </div>
                      <p className="text-xs text-white/90 mt-1 leading-relaxed">{item.text}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopyText(item.id, item.text)}
                      className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-white/60 hover:text-white transition cursor-pointer"
                      title="Copy text"
                    >
                      {copiedId === item.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                    {item.audioBase64 && (
                      <button
                        type="button"
                        onClick={() => handleDownload(item.audioBase64!, `Line_${idx + 1}_${selectedVoice.name}`)}
                        className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-white/80 hover:text-[#00f2ff] font-mono text-[11px] transition flex items-center gap-1 cursor-pointer"
                        title="Download Line Audio"
                      >
                        <Download className="w-3 h-3 text-[#00f2ff]" />
                        <span>WAV</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
