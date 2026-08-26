import React, { useState, useRef, useEffect } from 'react';
import {
  Zap,
  Clock,
  Sparkles,
  Info,
  CheckCircle2,
  AlertTriangle,
  Flame,
  X,
  RotateCcw,
} from 'lucide-react';

interface DailyQuotaTrackerProps {
  usedCount: number;
  maxLimit?: number;
  onResetUsage?: () => void;
}

export const DAILY_QUOTA_LIMIT = 10;

export const DailyQuotaTracker: React.FC<DailyQuotaTrackerProps> = ({
  usedCount,
  maxLimit = DAILY_QUOTA_LIMIT,
  onResetUsage,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const remaining = Math.max(0, maxLimit - usedCount);
  const percentage = Math.min(100, Math.round((usedCount / maxLimit) * 100));

  // Determine status & color palette
  const isExhausted = remaining === 0;
  const isLow = remaining <= 2 && remaining > 0;
  const isHealthy = remaining > 2;

  const statusColor = isExhausted
    ? 'rose'
    : isLow
    ? 'amber'
    : 'cyan';

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Header Compact Interactive Badge */}
      <button
        type="button"
        id="daily-quota-tracker-btn"
        onClick={() => setIsOpen(!isOpen)}
        className={`group flex items-center gap-2 px-3 py-1.5 rounded-xl border transition-all cursor-pointer select-none ${
          isExhausted
            ? 'bg-rose-500/10 border-rose-500/30 text-rose-300 hover:bg-rose-500/20 shadow-[0_0_12px_rgba(244,63,94,0.2)]'
            : isLow
            ? 'bg-amber-500/10 border-amber-500/30 text-amber-300 hover:bg-amber-500/20 shadow-[0_0_12px_rgba(245,158,11,0.2)]'
            : 'bg-white/5 border-white/10 text-white/90 hover:bg-white/10 hover:border-[#00f2ff]/40 shadow-sm'
        }`}
        title="View your daily Studio AI generation quota & limits"
      >
        <div className="flex items-center gap-1.5">
          <div
            className={`w-2 h-2 rounded-full ${
              isExhausted
                ? 'bg-rose-500 animate-ping'
                : isLow
                ? 'bg-amber-400 animate-pulse'
                : 'bg-[#00f2ff]'
            }`}
          />
          <Zap
            className={`w-3.5 h-3.5 ${
              isExhausted
                ? 'text-rose-400'
                : isLow
                ? 'text-amber-400'
                : 'text-[#00f2ff]'
            }`}
          />
        </div>

        {/* Text & Count */}
        <div className="flex items-center gap-1.5 font-mono text-xs">
          <span className="text-[11px] text-white/50 hidden md:inline">QUOTA:</span>
          <span
            className={`font-bold ${
              isExhausted
                ? 'text-rose-400'
                : isLow
                ? 'text-amber-300'
                : 'text-white'
            }`}
          >
            {usedCount}/{maxLimit}
          </span>
          <span className="text-[10px] text-white/40 hidden sm:inline">
            ({remaining} left)
          </span>
        </div>

        {/* Mini Segmented Progress Bar in Pill */}
        <div className="w-12 h-1.5 bg-black/40 rounded-full overflow-hidden border border-white/10 hidden sm:block">
          <div
            className={`h-full transition-all duration-500 rounded-full ${
              isExhausted
                ? 'bg-rose-500'
                : isLow
                ? 'bg-amber-400'
                : 'bg-gradient-to-r from-[#00f2ff] to-[#7000ff]'
            }`}
            style={{ width: `${percentage}%` }}
          />
        </div>
      </button>

      {/* Popover / Quota Details Card */}
      {isOpen && (
        <div
          id="quota-details-popover"
          className="absolute right-0 top-full mt-2 w-80 sm:w-96 p-4 rounded-2xl bg-[#0e131f]/95 border border-white/15 shadow-[0_10px_35px_rgba(0,0,0,0.8)] backdrop-blur-xl z-50 animate-in fade-in slide-in-from-top-2 duration-200"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <div className="flex items-center gap-2">
              <div
                className={`p-1.5 rounded-lg ${
                  isExhausted
                    ? 'bg-rose-500/20 text-rose-400'
                    : isLow
                    ? 'bg-amber-500/20 text-amber-400'
                    : 'bg-[#00f2ff]/20 text-[#00f2ff]'
                }`}
              >
                <Zap className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white flex items-center gap-1.5">
                  <span>Daily Quota Tracker</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-white/70 font-mono">
                    Free Tier
                  </span>
                </h4>
                <p className="text-[11px] text-white/50">Google AI Studio TTS Engine</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-1 rounded-lg text-white/40 hover:text-white hover:bg-white/10 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Usage Meter Card */}
          <div className="mt-3 p-3.5 rounded-xl bg-black/40 border border-white/5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs text-white/70">आज का उपयोग (Today's Usage):</span>
              <span className="font-mono text-sm font-bold text-white">
                <span
                  className={
                    isExhausted
                      ? 'text-rose-400'
                      : isLow
                      ? 'text-amber-300'
                      : 'text-[#00f2ff]'
                  }
                >
                  {usedCount}
                </span>{' '}
                <span className="text-white/40">/ {maxLimit} generations</span>
              </span>
            </div>

            {/* Main Visual Progress Bar */}
            <div className="space-y-1">
              <div className="h-3 w-full bg-white/10 rounded-full overflow-hidden p-0.5 border border-white/5">
                <div
                  className={`h-full rounded-full transition-all duration-700 ${
                    isExhausted
                      ? 'bg-gradient-to-r from-rose-500 to-red-600'
                      : isLow
                      ? 'bg-gradient-to-r from-amber-400 to-orange-500'
                      : 'bg-gradient-to-r from-[#00f2ff] to-[#7000ff]'
                  }`}
                  style={{ width: `${percentage}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[11px] font-mono text-white/50 px-0.5">
                <span>0 Used</span>
                <span className="font-bold text-white/80">{percentage}% Consumed</span>
                <span>{maxLimit} Max/Day</span>
              </div>
            </div>

            {/* Status Summary Banner */}
            <div
              className={`p-2.5 rounded-lg text-xs flex items-start gap-2 border ${
                isExhausted
                  ? 'bg-rose-500/10 border-rose-500/20 text-rose-300'
                  : isLow
                  ? 'bg-amber-500/10 border-amber-500/20 text-amber-300'
                  : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
              }`}
            >
              {isExhausted ? (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              ) : isLow ? (
                <Flame className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
              )}
              <div className="space-y-0.5">
                <p className="font-semibold">
                  {isExhausted
                    ? 'दैनिक कोटा पूरा हो गया (Daily Limit Reached)'
                    : isLow
                    ? `कोटा लगभग खत्म होने वाला है (${remaining} बची हैं)`
                    : `पर्याप्त कोटा उपलब्ध है (${remaining} जेनरेशन बाकी)`}
                </p>
                <p className="text-[11px] opacity-80 leading-relaxed">
                  {isExhausted
                    ? 'AI Studio Free Tier प्रतिदिन 10 वॉयस जेनरेशन की अनुमति देता है। यह कोटा 24 घंटे में रीसेट हो जाता है।'
                    : 'आप नए टेक्स्ट के साथ Studio AI आवाज़ें बेझिझक जनरेट कर सकते हैं।'}
                </p>
              </div>
            </div>
          </div>

          {/* Quota Saving Features / Guidelines */}
          <div className="mt-3 space-y-2 text-xs">
            <h5 className="text-[11px] font-bold text-white/60 uppercase tracking-wider font-mono">
              💡 Zero Quota फीचर्स (कोटा नहीं कटेगा):
            </h5>

            <div className="grid grid-cols-1 gap-1.5">
              <div className="flex items-start gap-2 p-2 rounded-lg bg-white/[0.03] border border-white/5">
                <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                <div className="text-[11px] text-white/70">
                  <span className="text-white font-medium">वॉयस सैंपल सुनना:</span> सभी वॉयस प्रोफाइल के नमूने सुनना 100% फ्री और अनलिमिटेड है।
                </div>
              </div>

              <div className="flex items-start gap-2 p-2 rounded-lg bg-white/[0.03] border border-white/5">
                <Clock className="w-3.5 h-3.5 text-[#00f2ff] shrink-0 mt-0.5" />
                <div className="text-[11px] text-white/70">
                  <span className="text-white font-medium">स्मार्ट कैश:</span> पहले से बनाई गई क्लिप को दोबारा सुनने या डाउनलोड करने पर 0 कोटा लगेगा।
                </div>
              </div>
            </div>
          </div>

          {/* Footer Reset & Close */}
          <div className="mt-3.5 pt-2.5 border-t border-white/10 flex items-center justify-between text-[11px]">
            <span className="text-white/40 flex items-center gap-1 font-mono">
              <Clock className="w-3 h-3 text-white/40" />
              <span>Resets daily</span>
            </span>

            {onResetUsage && (
              <button
                type="button"
                onClick={() => {
                  onResetUsage();
                  setIsOpen(false);
                }}
                className="text-white/50 hover:text-white flex items-center gap-1 hover:underline cursor-pointer"
                title="Reset counter for new testing session"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset Tracker</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
