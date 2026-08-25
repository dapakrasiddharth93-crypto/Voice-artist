import React from 'react';
import { X, Sparkles, Mic, Lightbulb, Volume2, Globe } from 'lucide-react';

interface GuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const GuideModal: React.FC<GuideModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-[#080a0f] border border-white/10 rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-[0_0_50px_rgba(0,242,255,0.15)] space-y-5 relative max-h-[90vh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-xl text-white/50 hover:text-white hover:bg-white/5 transition border border-white/5"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#00f2ff] to-[#7000ff] flex items-center justify-center text-white shadow-[0_0_15px_rgba(0,242,255,0.4)]">
            <Lightbulb className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white tracking-wide">
              Quick Guide / उपयोग कैसे करें
            </h2>
            <p className="text-xs text-white/50">
              Tips to get the best natural AI voice output
            </p>
          </div>
        </div>

        <div className="space-y-3 text-xs sm:text-sm text-white/80 leading-relaxed">
          <div className="p-3.5 rounded-2xl bg-white/5 border border-white/5 space-y-1.5">
            <div className="font-bold text-[#00f2ff] flex items-center gap-1.5">
              <Globe className="w-4 h-4" />
              <span>१. किसी भी भाषा में लिखें (Languages)</span>
            </div>
            <p className="text-white/60">
              आप शुद्ध हिंदी (देवनागरी), हिंग्लिश (Roman Hindi), या अंग्रेज़ी में लिख सकते हैं। AI दोनों लिपियों को बहुत स्पष्ट रूप से समझकर बोलती है।
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-white/5 border border-white/5 space-y-1.5">
            <div className="font-bold text-purple-300 flex items-center gap-1.5">
              <Mic className="w-4 h-4 text-[#00f2ff]" />
              <span>२. आवाज़ और अंदाज़ (Voices & Emotions)</span>
            </div>
            <p className="text-white/60">
              अपनी पसंद की आवाज़ (Kore, Puck, Charon आदि) चुनें और टोन (Cheerful, Dramatic, Storyteller) सेट करें।
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 space-y-1.5">
            <div className="font-bold text-amber-300 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" />
              <span>३. विराम चिह्नों (Punctuation) का प्रयोग</span>
            </div>
            <p className="text-white/60">
              अल्पविराम (,), पूर्णविराम (।) या प्रश्नचिह्न (?) लगाने से आवाज़ में स्वाभाविक ठहराव और भाव आता है।
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#00f2ff]/10 border border-[#00f2ff]/20 space-y-1.5">
            <div className="font-bold text-[#00f2ff] flex items-center gap-1.5">
              <Volume2 className="w-4 h-4" />
              <span>४. अल्ट्रा-फास्ट स्टूडियो एआई (Ultra-Fast Studio Voice)</span>
            </div>
            <p className="text-white/70">
              जैसे ही आप <strong>Generate Voice</strong> दबाते हैं, स्क्रीन पर लाइव सेकंड टाइमर (Live Generation Timer) दिखाई देता है और मात्र 2 से 3 सेकंड में आपकी अल्ट्रा-नेचुरल 24kHz HD आवाज़ तैयार हो जाती है।
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#00f2ff] to-[#7000ff] hover:opacity-95 text-white font-bold text-sm tracking-wider uppercase transition shadow-[0_0_20px_rgba(0,242,255,0.3)]"
        >
          समझ गया (Got it, Let's create!)
        </button>
      </div>
    </div>
  );
};

