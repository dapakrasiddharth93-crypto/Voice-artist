import React, { useEffect, useRef, useState } from 'react';
import { Play, Pause, RotateCcw, Download, Share2, Check, VolumeX, Volume2, Music2, Film, Zap } from 'lucide-react';
import { downloadAudioFile, speakWithBrowserSpeech, stopBrowserSpeech } from '../utils/audio';

interface AudioPlayerVisualizerProps {
  audioBase64?: string;
  voiceName: string;
  emotion: string;
  spokenText: string;
  playbackSpeed: number;
  generationTimeMs?: number;
  onOpenSaveToGallery?: () => void;
}

export const AudioPlayerVisualizer: React.FC<AudioPlayerVisualizerProps> = ({
  audioBase64 = '',
  voiceName,
  emotion,
  spokenText,
  playbackSpeed,
  generationTimeMs,
  onOpenSaveToGallery,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [copied, setCopied] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string>('');

  // Setup blob URL from base64
  useEffect(() => {
    if (!audioBase64) {
      setAudioUrl('');
      return;
    }
    try {
      const binaryString = window.atob(audioBase64);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: 'audio/wav' });
      const url = URL.createObjectURL(blob);
      setAudioUrl(url);

      return () => {
        URL.revokeObjectURL(url);
      };
    } catch (e) {
      console.error('Error creating audio blob', e);
    }
  }, [audioBase64]);

  // Set playback rate
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed]);

  // Autoplay on new generation if audioUrl exists
  useEffect(() => {
    if (audioRef.current && audioUrl) {
      audioRef.current.currentTime = 0;
      audioRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch((err) => {
          console.log('Autoplay prevented by browser:', err);
          setIsPlaying(false);
        });
    }
  }, [audioUrl]);

  // Visualizer Animation with Immersive Cyan-Violet Glow
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let phase = 0;
    const numBars = 36;

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const width = canvas.width;
      const height = canvas.height;
      const barWidth = width / numBars - 3;

      phase += isPlaying ? 0.14 : 0.02;

      for (let i = 0; i < numBars; i++) {
        let barHeight = 4;
        if (isPlaying) {
          // Dynamic harmonic motion for vibrant visual feedback
          const sine1 = Math.sin(i * 0.28 + phase);
          const sine2 = Math.cos(i * 0.45 - phase * 0.85);
          const energy = Math.abs(sine1 * 0.65 + sine2 * 0.35);
          barHeight = Math.max(6, energy * (height * 0.88));
        } else {
          barHeight = 5 + Math.sin(i * 0.35 + phase) * 3;
        }

        const x = i * (barWidth + 3);
        const y = (height - barHeight) / 2;

        const gradient = ctx.createLinearGradient(0, y, 0, y + barHeight);
        if (isPlaying) {
          gradient.addColorStop(0, '#00f2ff');
          gradient.addColorStop(0.5, '#7000ff');
          gradient.addColorStop(1, '#00f2ff');
          ctx.shadowColor = '#00f2ff';
          ctx.shadowBlur = 8;
        } else {
          gradient.addColorStop(0, 'rgba(255, 255, 255, 0.25)');
          gradient.addColorStop(1, 'rgba(255, 255, 255, 0.08)');
          ctx.shadowBlur = 0;
        }

        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barHeight, 3);
        ctx.fill();
      }

      animationFrameRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [isPlaying]);

  const togglePlay = () => {
    if (audioRef.current && audioUrl) {
      if (isPlaying) {
        audioRef.current.pause();
        setIsPlaying(false);
      } else {
        audioRef.current.play().then(() => setIsPlaying(true));
      }
    } else {
      if (isPlaying) {
        stopBrowserSpeech();
        setIsPlaying(false);
      } else {
        setIsPlaying(true);
        speakWithBrowserSpeech(spokenText, {
          voiceName,
          rate: playbackSpeed,
          onStart: () => setIsPlaying(true),
          onEnd: () => setIsPlaying(false),
          onError: () => setIsPlaying(false),
        });
      }
    }
  };

  const handleReplay = () => {
    if (audioRef.current && audioUrl) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().then(() => setIsPlaying(true));
    } else {
      stopBrowserSpeech();
      setIsPlaying(true);
      speakWithBrowserSpeech(spokenText, {
        voiceName,
        rate: playbackSpeed,
        onStart: () => setIsPlaying(true),
        onEnd: () => setIsPlaying(false),
        onError: () => setIsPlaying(false),
      });
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value);
    if (audioRef.current && audioUrl) {
      audioRef.current.currentTime = time;
      setCurrentTime(time);
    }
  };

  const handleDownload = () => {
    if (!audioBase64) return;
    const filename = `vocal-ai-${voiceName.toLowerCase()}-${Date.now()}.wav`;
    downloadAudioFile(audioBase64, filename);
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(spokenText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error(err);
    }
  };

  const formatTime = (secs: number) => {
    if (isNaN(secs)) return '0:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div className="bg-white/5 border border-white/10 rounded-3xl p-6 sm:p-7 backdrop-blur-sm relative overflow-hidden space-y-5 shadow-2xl">
      {/* Background ambient radial glow */}
      <div className="absolute top-0 right-0 w-80 h-80 bg-[radial-gradient(circle_at_70%_20%,_rgba(0,242,255,0.08),transparent_70%)] pointer-events-none" />

      {/* Hidden audio element */}
      {audioUrl && (
        <audio
          ref={audioRef}
          src={audioUrl}
          onTimeUpdate={() => setCurrentTime(audioRef.current?.currentTime || 0)}
          onLoadedMetadata={() => setDuration(audioRef.current?.duration || 0)}
          onEnded={() => setIsPlaying(false)}
        />
      )}

      {/* Top status & metadata */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/5 pb-4">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-[#00f2ff] shadow-[0_0_8px_#00f2ff] animate-pulse" />
          <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#00f2ff]">
            Audio Ready
          </span>
          <span className="text-white/20">•</span>
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-white/5 text-white/80 border border-white/10 font-mono">
            VOICE: <strong className="text-white">{voiceName.toUpperCase()}</strong>
          </span>
          {emotion && (
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#7000ff]/20 text-purple-300 border border-[#7000ff]/30 font-mono">
              {emotion.toUpperCase()}
            </span>
          )}
          {generationTimeMs && (
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#00f2ff]/15 text-[#00f2ff] border border-[#00f2ff]/30 font-mono font-bold flex items-center gap-1 shadow-[0_0_8px_rgba(0,242,255,0.2)]">
              <Zap className="w-3 h-3 text-[#00f2ff]" />
              {(generationTimeMs / 1000).toFixed(2)}s
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
          <button
            type="button"
            onClick={handleCopyText}
            className="text-xs px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-white/60 hover:text-white border border-white/10 transition flex items-center gap-1.5 font-mono"
            title="Copy spoken text"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#00f2ff]" /> : <Share2 className="w-3.5 h-3.5 text-white/60" />}
            <span>{copied ? 'COPIED' : 'COPY'}</span>
          </button>

          {onOpenSaveToGallery && (
            <button
              type="button"
              onClick={onOpenSaveToGallery}
              className="text-xs px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-purple-600/30 to-pink-600/30 hover:from-purple-600/50 hover:to-pink-600/50 border border-purple-500/40 text-purple-200 hover:text-white font-bold tracking-wider uppercase transition flex items-center gap-1.5 shadow-[0_0_12px_rgba(168,85,247,0.25)]"
              title="Save directly to Mobile Photos / Gallery / Reels"
            >
              <Film className="w-3.5 h-3.5 text-pink-400" />
              <span>SAVE TO PHOTOS (गैलरी)</span>
            </button>
          )}

          {audioBase64 ? (
            <button
              type="button"
              onClick={handleDownload}
              className="text-xs px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#00f2ff] to-[#7000ff] hover:opacity-90 text-white font-bold tracking-wider uppercase shadow-[0_0_15px_rgba(0,242,255,0.3)] transition flex items-center gap-1.5"
              title="Download .wav audio file"
            >
              <Download className="w-3.5 h-3.5" />
              <span>WAV</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* Waveform preview box */}
      <div className="bg-[#05060a]/80 rounded-2xl p-4 border border-white/5 flex flex-col items-center justify-center relative overflow-hidden">
        {/* Subtle background wave vector */}
        <div className="absolute left-0 w-full h-full opacity-10 pointer-events-none">
          <svg className="w-full h-full" viewBox="0 0 800 100" preserveAspectRatio="none">
            <path
              d="M0 50 Q 50 10 100 50 T 200 50 T 300 50 T 400 50 T 500 50 T 600 50 T 700 50 T 800 50"
              fill="none"
              stroke="#00f2ff"
              strokeWidth="2"
            ></path>
          </svg>
        </div>

        <div className="w-full flex items-center justify-between mb-2">
          <span className="text-[10px] uppercase font-mono tracking-widest text-white/40 font-bold">
            Live Waveform Preview
          </span>
          <span className="text-[10px] font-mono text-[#00f2ff]/80">
            24kHz PCM / WAV
          </span>
        </div>

        <canvas
          ref={canvasRef}
          width={600}
          height={68}
          className="w-full h-16 rounded-lg max-w-full relative z-10"
        />

        <div className="text-xs text-white/60 mt-2 flex items-center gap-1.5 max-w-full px-2">
          <Music2 className="w-3.5 h-3.5 text-[#00f2ff] shrink-0" />
          <span className="italic line-clamp-1">"{spokenText}"</span>
        </div>
      </div>

      {/* Seekbar and time */}
      <div className="space-y-1.5">
        <input
          type="range"
          min={0}
          max={duration || 100}
          value={currentTime}
          onChange={handleSeek}
          className="w-full h-1.5 bg-white/10 rounded-full appearance-none cursor-pointer accent-[#00f2ff]"
        />
        <div className="flex justify-between text-xs text-white/40 font-mono">
          <span>{formatTime(currentTime)}</span>
          <span>{formatTime(duration)}</span>
        </div>
      </div>

      {/* Control Buttons matching Immersive Theme */}
      <div className="flex items-center justify-between pt-1">
        <div className="flex items-center gap-2">
          {/* Mute button */}
          <button
            type="button"
            onClick={() => {
              if (audioRef.current) {
                audioRef.current.muted = !isMuted;
                setIsMuted(!isMuted);
              }
            }}
            className="p-3 rounded-2xl bg-white/5 hover:bg-white/10 text-white/60 hover:text-white transition border border-white/5"
            title={isMuted ? 'Unmute' : 'Mute'}
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>

        {/* Center Play / Pause / Replay */}
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={handleReplay}
            className="p-3 rounded-full bg-white/5 hover:bg-white/10 text-white/60 hover:text-white border border-white/5 transition"
            title="Replay from start"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={togglePlay}
            className="w-16 h-16 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center transition-all shadow-[0_0_20px_rgba(0,242,255,0.2)] hover:shadow-[0_0_25px_rgba(0,242,255,0.4)] group active:scale-95"
            title={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? (
              <Pause className="w-6 h-6 text-[#00f2ff] fill-[#00f2ff]" />
            ) : (
              <Play className="w-6 h-6 text-[#00f2ff] fill-[#00f2ff] ml-1" />
            )}
          </button>
        </div>

        {/* Speed tag */}
        <div className="text-xs font-mono text-white/40 font-medium">
          SPEED: <span className="text-[#00f2ff] font-bold">{playbackSpeed}x</span>
        </div>
      </div>
    </div>
  );
};

