import React, { useState, useRef, useEffect } from 'react';
import { VoiceOption } from '../types';
import { GEMINI_VOICES } from '../data/voices';
import {
  X,
  Mic,
  Square,
  Play,
  Pause,
  Upload,
  Sparkles,
  Volume2,
  Trash2,
  Check,
  RotateCcw,
  AlertCircle,
  Radio,
  FileAudio,
  Wand2,
} from 'lucide-react';
import { base64ToBlobUrl, generateSynthesizedSpeechWav } from '../utils/audio';

interface AddVoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onVoiceAdded: (voice: VoiceOption) => void;
  customVoices: VoiceOption[];
  onDeleteCustomVoice: (voiceId: string) => void;
}

export const AddVoiceModal: React.FC<AddVoiceModalProps> = ({
  isOpen,
  onClose,
  onVoiceAdded,
  customVoices,
  onDeleteCustomVoice,
}) => {
  // Tabs: 'record' or 'manage'
  const [activeTab, setActiveTab] = useState<'record' | 'manage'>('record');

  // Recording states
  const [isRecording, setIsRecording] = useState(false);
  const [recordDuration, setRecordDuration] = useState(0);
  const [recordedAudioBase64, setRecordedAudioBase64] = useState<string | null>(null);
  const [recordedAudioUrl, setRecordedAudioUrl] = useState<string | null>(null);
  const [isPlayingSample, setIsPlayingSample] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);

  // Form states
  const [voiceName, setVoiceName] = useState('');
  const [gender, setGender] = useState<'Female' | 'Male' | 'Neutral'>('Male');
  const [baseVoice, setBaseVoice] = useState('Puck');
  const [customStylePrompt, setCustomStylePrompt] = useState('Natural Indian accent, confident and clear');

  // Refs for media recording
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerIntervalRef = useRef<any>(null);
  const audioPreviewRef = useRef<HTMLAudioElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Clean up on close
  useEffect(() => {
    if (!isOpen) {
      stopRecording();
      if (audioPreviewRef.current) {
        audioPreviewRef.current.pause();
      }
      setIsPlayingSample(false);
    }
  }, [isOpen]);

  // Clean up audio URL on unmount
  useEffect(() => {
    return () => {
      if (recordedAudioUrl) {
        URL.revokeObjectURL(recordedAudioUrl);
      }
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
    };
  }, [recordedAudioUrl]);

  // Live Canvas Waveform while recording
  const startCanvasVisualizer = (stream: MediaStream) => {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    const audioCtx = new AudioContextClass();
    audioContextRef.current = audioCtx;

    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 128;
    analyserRef.current = analyser;

    const source = audioCtx.createMediaStreamSource(stream);
    source.connect(analyser);

    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const draw = () => {
      if (!canvasRef.current) return;
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      analyser.getByteFrequencyData(dataArray);

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const width = canvas.width;
      const height = canvas.height;

      const numBars = 32;
      const barWidth = width / numBars - 2;

      for (let i = 0; i < numBars; i++) {
        const val = dataArray[i] || 0;
        const barHeight = Math.max(4, (val / 255) * (height * 0.9));
        const x = i * (barWidth + 2);
        const y = (height - barHeight) / 2;

        const grad = ctx.createLinearGradient(0, y, 0, y + barHeight);
        grad.addColorStop(0, '#00f2ff');
        grad.addColorStop(0.5, '#7000ff');
        grad.addColorStop(1, '#00f2ff');

        ctx.fillStyle = grad;
        ctx.shadowColor = '#00f2ff';
        ctx.shadowBlur = 6;
        ctx.fillRect(x, y, barWidth, barHeight);
      }

      animationFrameRef.current = requestAnimationFrame(draw);
    };

    draw();
  };

  // Start Mic Recording
  const startRecording = async () => {
    setMicError(null);

    // Check if mediaDevices is supported
    if (!navigator?.mediaDevices?.getUserMedia) {
      setMicError(
        'Audio recording is not supported in this browser or iframe context. Please use "Upload Audio File" or choose a "Quick Sample Preset" below.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];

      let mimeType = 'audio/webm';
      if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
        mimeType = 'audio/webm;codecs=opus';
      } else if (MediaRecorder.isTypeSupported('audio/mp4')) {
        mimeType = 'audio/mp4';
      }

      const recorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = async () => {
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        const blobUrl = URL.createObjectURL(blob);
        setRecordedAudioUrl(blobUrl);

        // Convert to base64
        const reader = new FileReader();
        reader.onloadend = () => {
          const result = reader.result as string;
          const base64 = result.split(',')[1] || '';
          setRecordedAudioBase64(base64);
        };
        reader.readAsDataURL(blob);

        // Stop all tracks
        stream.getTracks().forEach((track) => track.stop());
        if (animationFrameRef.current) {
          cancelAnimationFrame(animationFrameRef.current);
        }
        if (audioContextRef.current) {
          audioContextRef.current.close();
        }
      };

      recorder.start(100);
      setIsRecording(true);
      setRecordDuration(0);

      // Start duration timer
      timerIntervalRef.current = setInterval(() => {
        setRecordDuration((prev) => {
          if (prev >= 30) {
            stopRecording();
            return 30;
          }
          return prev + 1;
        });
      }, 1000);

      // Start Visualizer
      startCanvasVisualizer(stream);
    } catch (err: any) {
      console.warn('Microphone access notice:', err);
      const errName = err?.name || '';
      const errMsg = String(err?.message || '').toLowerCase();

      if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError' || errMsg.includes('not found') || errMsg.includes('device')) {
        setMicError(
          'No microphone device found on this computer/phone. You can still easily create custom voices by clicking "Upload Audio File" or selecting any "Quick Preset Voice" below!'
        );
      } else if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError' || errMsg.includes('permission') || errMsg.includes('denied')) {
        setMicError(
          'Microphone permission was denied. Please allow microphone access in your browser site permissions, or use "Upload Audio File" / "Quick Preset Voice".'
        );
      } else if (errName === 'NotReadableError' || errName === 'TrackStartError') {
        setMicError(
          'Microphone is currently in use by another application. Please close other recording apps or upload an audio file.'
        );
      } else {
        setMicError(
          'Microphone could not be accessed. Please upload an audio file (.mp3/.wav) or pick a preset voice below.'
        );
      }
      setIsRecording(false);
    }
  };

  // Quick Preset Sample Generator (No microphone required)
  const handleLoadPresetVoice = (presetName: string, presetGender: 'Male' | 'Female', engine: string, promptText: string) => {
    setMicError(null);
    setVoiceName(presetName);
    setGender(presetGender);
    setBaseVoice(engine);
    setCustomStylePrompt(promptText);

    // Generate sample speech WAV
    const tuning = presetGender === 'Female' ? { rate: 1.05, pitch: 1.18 } : { rate: 0.98, pitch: 0.92 };
    const sampleBase64 = generateSynthesizedSpeechWav(`नमस्ते! मैं ${presetName} हूँ। यह मेरी कस्टम AI आवाज़ का हाई-डेफ़िनिशन सैंपल है।`, tuning);
    const blobUrl = base64ToBlobUrl(sampleBase64, 'audio/wav');

    setRecordedAudioBase64(sampleBase64);
    setRecordedAudioUrl(blobUrl);
    setRecordDuration(5);
  };

  // Stop Mic Recording
  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
    }
    setIsRecording(false);
  };

  // File Upload Handler
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('audio/')) {
      setMicError('Please select a valid audio file (.mp3, .wav, .m4a, .webm).');
      return;
    }

    setMicError(null);
    const blobUrl = URL.createObjectURL(file);
    setRecordedAudioUrl(blobUrl);

    // Default name from file
    if (!voiceName) {
      const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]/g, ' ');
      setVoiceName(cleanName);
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      const base64 = result.split(',')[1] || '';
      setRecordedAudioBase64(base64);
    };
    reader.readAsDataURL(file);
  };

  // Play / Pause Sample
  const togglePlaySample = () => {
    if (!audioPreviewRef.current || !recordedAudioUrl) return;

    if (isPlayingSample) {
      audioPreviewRef.current.pause();
      setIsPlayingSample(false);
    } else {
      audioPreviewRef.current.play();
      setIsPlayingSample(true);
    }
  };

  // Reset Recording
  const handleResetRecord = () => {
    if (isPlayingSample && audioPreviewRef.current) {
      audioPreviewRef.current.pause();
    }
    setRecordedAudioUrl(null);
    setRecordedAudioBase64(null);
    setIsPlayingSample(false);
    setRecordDuration(0);
  };

  // Save Voice Profile
  const handleSaveVoice = () => {
    const finalName = voiceName.trim() || `My Voice ${customVoices.length + 1}`;

    const newVoice: VoiceOption = {
      id: `custom_voice_${Date.now()}`,
      name: finalName,
      gender: gender,
      accent: 'Custom Voice Profile',
      description: `Custom recorded voice profile (${gender}) matched with ${baseVoice} neural model.`,
      descriptionHi: `आपकी खुद की रिकॉर्ड की गई आवाज़ (${finalName})।`,
      tag: 'Custom Voice',
      avatarColor: gender === 'Female' ? 'from-fuchsia-500 to-pink-600' : 'from-cyan-500 to-blue-600',
      iconName: 'Mic',
      isCustom: true,
      baseVoice: baseVoice,
      sampleAudioBase64: recordedAudioBase64 || undefined,
      customStylePrompt: customStylePrompt,
      createdAt: Date.now(),
    };

    onVoiceAdded(newVoice);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-[#080a0f] border border-white/10 rounded-3xl max-w-xl w-full p-6 sm:p-7 shadow-[0_0_50px_rgba(0,242,255,0.15)] space-y-5 relative max-h-[92vh] overflow-y-auto">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-xl text-white/50 hover:text-white hover:bg-white/5 transition border border-white/5"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#00f2ff] to-[#7000ff] flex items-center justify-center text-white shadow-[0_0_15px_rgba(0,242,255,0.4)]">
            <Mic className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white tracking-wide">
              Add Custom Voice (अपनी आवाज़ जोड़ें)
            </h2>
            <p className="text-xs text-white/50">
              Record or upload your voice to create your custom AI speaking profile
            </p>
          </div>
        </div>

        {/* Tab switcher */}
        <div className="flex bg-white/5 p-1 rounded-2xl border border-white/5 text-xs font-mono">
          <button
            type="button"
            onClick={() => setActiveTab('record')}
            className={`flex-1 py-2 rounded-xl transition flex items-center justify-center gap-1.5 font-bold ${
              activeTab === 'record'
                ? 'bg-gradient-to-r from-[#00f2ff]/20 to-[#7000ff]/20 text-[#00f2ff] border border-[#00f2ff]/40 shadow-[0_0_10px_rgba(0,242,255,0.2)]'
                : 'text-white/50 hover:text-white'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            <span>RECORD & CREATE</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('manage')}
            className={`flex-1 py-2 rounded-xl transition flex items-center justify-center gap-1.5 font-bold ${
              activeTab === 'manage'
                ? 'bg-gradient-to-r from-[#00f2ff]/20 to-[#7000ff]/20 text-[#00f2ff] border border-[#00f2ff]/40 shadow-[0_0_10px_rgba(0,242,255,0.2)]'
                : 'text-white/50 hover:text-white'
            }`}
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>SAVED VOICES ({customVoices.length})</span>
          </button>
        </div>

        {/* Tab 1: Record & Create */}
        {activeTab === 'record' && (
          <div className="space-y-5">
            {/* Error banner */}
            {micError && (
              <div className="p-3.5 rounded-2xl bg-rose-950/40 border border-rose-500/30 text-rose-200 text-xs flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <p>{micError}</p>
              </div>
            )}

            {/* Recording Area Card */}
            <div className="bg-white/5 rounded-3xl border border-white/10 p-5 sm:p-6 text-center space-y-4 relative overflow-hidden">
              <div className="space-y-1">
                <span className="text-[11px] uppercase tracking-widest text-[#00f2ff] font-mono font-bold">
                  Step 1: Record Sample (5 to 15 seconds)
                </span>
                <p className="text-xs text-white/60">
                  Speak a sample line: "नमस्ते! यह मेरी आवाज़ का सैंपल है।"
                </p>
              </div>

              {/* Visualizer Canvas or Sample Player */}
              {isRecording ? (
                <div className="space-y-2">
                  <div className="h-16 bg-[#05060a]/80 rounded-2xl p-2 border border-[#00f2ff]/30 flex items-center justify-center shadow-[0_0_15px_rgba(0,242,255,0.15)]">
                    <canvas ref={canvasRef} width={400} height={60} className="w-full h-full" />
                  </div>
                  <div className="flex items-center justify-center gap-2 text-rose-400 font-mono text-xs animate-pulse">
                    <div className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                    <span>RECORDING: 00:{recordDuration < 10 ? `0${recordDuration}` : recordDuration} / 00:30</span>
                  </div>
                </div>
              ) : recordedAudioUrl ? (
                <div className="p-4 rounded-2xl bg-white/[0.04] border border-[#00f2ff]/30 space-y-3">
                  <audio
                    ref={audioPreviewRef}
                    src={recordedAudioUrl}
                    onEnded={() => setIsPlayingSample(false)}
                    className="hidden"
                  />
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Check className="w-4 h-4 text-emerald-400" />
                      <span className="text-xs text-emerald-300 font-mono font-bold">
                        Voice Sample Recorded! ({recordDuration > 0 ? `${recordDuration}s` : 'Audio Ready'})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleResetRecord}
                      className="text-xs text-white/50 hover:text-rose-400 flex items-center gap-1 transition font-mono"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>RE-RECORD</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={togglePlaySample}
                    className="w-full py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-white font-mono text-xs flex items-center justify-center gap-2 transition"
                  >
                    {isPlayingSample ? <Pause className="w-3.5 h-3.5 text-[#00f2ff]" /> : <Play className="w-3.5 h-3.5 text-[#00f2ff] fill-[#00f2ff]" />}
                    <span>{isPlayingSample ? 'PAUSE PREVIEW' : 'PLAY RECORDED SAMPLE'}</span>
                  </button>
                </div>
              ) : null}

              {/* Record Action Buttons */}
              {!recordedAudioUrl && (
                <div className="space-y-4 pt-1">
                  <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                    {!isRecording ? (
                      <button
                        type="button"
                        onClick={startRecording}
                        className="w-full sm:w-auto px-6 py-3.5 rounded-2xl bg-gradient-to-r from-rose-500 to-purple-600 hover:opacity-90 text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2.5 shadow-[0_0_20px_rgba(244,63,94,0.3)] transition active:scale-95"
                      >
                        <Mic className="w-4 h-4" />
                        <span>Start Recording (माइक चालू करें)</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={stopRecording}
                        className="w-full sm:w-auto px-6 py-3.5 rounded-2xl bg-white text-black hover:bg-white/90 font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2.5 shadow-[0_0_20px_rgba(255,255,255,0.4)] transition active:scale-95"
                      >
                        <Square className="w-4 h-4 fill-black" />
                        <span>Stop Recording (रिकॉर्डिंग रोकें)</span>
                      </button>
                    )}

                    {!isRecording && (
                      <>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="audio/*"
                          onChange={handleFileUpload}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="w-full sm:w-auto px-5 py-3.5 rounded-2xl bg-white/5 hover:bg-white/10 text-white/80 hover:text-white border border-white/10 font-mono text-xs flex items-center justify-center gap-2 transition"
                        >
                          <Upload className="w-3.5 h-3.5 text-[#00f2ff]" />
                          <span>Upload Audio File</span>
                        </button>
                      </>
                    )}
                  </div>

                  {/* No Microphone / Quick Preset Shortcuts */}
                  {!isRecording && (
                    <div className="pt-2 border-t border-white/5 space-y-2 text-left">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-mono text-white/50 flex items-center gap-1.5">
                          <Wand2 className="w-3.5 h-3.5 text-[#00f2ff]" />
                          <span>Or 1-Click Load Preset Sample (No Mic needed):</span>
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {[
                          { name: 'Host Saksham', gender: 'Male' as const, engine: 'Puck', prompt: 'Confident Hindi Tech Youtuber', label: '🎙️ Tech Host' },
                          { name: 'RJ Priya', gender: 'Female' as const, engine: 'Kore', prompt: 'Sweet melodious Hindi radio jockey', label: '🌟 RJ Priya' },
                          { name: 'Devendra Voice', gender: 'Male' as const, engine: 'Fenrir', prompt: 'Deep authoritative Hindi news presenter', label: '⚡ News Host' },
                          { name: 'Aanya Stories', gender: 'Female' as const, engine: 'Aoede', prompt: 'Expressive emotional Hindi storyteller', label: '📖 Story Voice' },
                        ].map((preset) => (
                          <button
                            key={preset.name}
                            type="button"
                            onClick={() => handleLoadPresetVoice(preset.name, preset.gender, preset.engine, preset.prompt)}
                            className="p-2.5 rounded-xl bg-white/5 hover:bg-[#00f2ff]/15 border border-white/10 hover:border-[#00f2ff]/40 text-left transition group"
                          >
                            <div className="text-xs font-bold text-white group-hover:text-[#00f2ff] flex items-center gap-1">
                              {preset.label}
                            </div>
                            <div className="text-[10px] text-white/40 font-mono">
                              {preset.gender} • 1-Click Load
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Voice Details Form */}
            <div className="space-y-4 pt-1">
              <div className="space-y-1.5">
                <label className="text-xs uppercase tracking-wider text-white/50 font-mono font-bold">
                  Voice Name (आवाज़ का नाम)
                </label>
                <input
                  type="text"
                  value={voiceName}
                  onChange={(e) => setVoiceName(e.target.value)}
                  placeholder="e.g. Meri Awaaz, Host Saksham, Story Voice"
                  className="w-full bg-white/5 border border-white/10 rounded-2xl p-3.5 text-sm text-white placeholder-white/30 focus:outline-none focus:border-[#00f2ff] transition font-sans"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs uppercase tracking-wider text-white/50 font-mono font-bold">
                    Gender (लिंग)
                  </label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as any)}
                    className="w-full bg-[#0d1017] border border-white/10 rounded-2xl p-3 text-xs text-white focus:outline-none focus:border-[#00f2ff] transition"
                  >
                    <option value="Male">Male (पुरुष)</option>
                    <option value="Female">Female (महिला)</option>
                    <option value="Neutral">Neutral (न्यूट्रल)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs uppercase tracking-wider text-white/50 font-mono font-bold">
                    Neural Base Engine
                  </label>
                  <select
                    value={baseVoice}
                    onChange={(e) => setBaseVoice(e.target.value)}
                    className="w-full bg-[#0d1017] border border-white/10 rounded-2xl p-3 text-xs text-white focus:outline-none focus:border-[#00f2ff] transition"
                  >
                    {GEMINI_VOICES.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} ({v.gender} • {v.tag})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs uppercase tracking-wider text-white/50 font-mono font-bold">
                    Voice Style Notes (अंदाज़ / टोन निर्देश)
                  </label>
                  <span className="text-[10px] text-[#00f2ff]/80 font-mono">Quick Preset Tags:</span>
                </div>
                <input
                  type="text"
                  value={customStylePrompt}
                  onChange={(e) => setCustomStylePrompt(e.target.value)}
                  placeholder="e.g. Energetic Hindi YouTuber voice, clear and expressive"
                  className="w-full bg-white/5 border border-white/10 rounded-2xl p-3 text-xs text-white placeholder-white/30 focus:outline-none focus:border-[#00f2ff] transition"
                />
                {/* Quick style tags */}
                <div className="flex items-center gap-1.5 flex-wrap pt-1">
                  {[
                    { label: '🎙️ Reels Creator', prompt: 'Energetic Hindi Reels creator, fast-paced and upbeat' },
                    { label: '📖 Storyteller', prompt: 'Calm and emotional Hindi storyteller, deep narrative cadence' },
                    { label: '💼 News Anchor', prompt: 'Clear professional Hindi news presenter, articulate and confident' },
                    { label: '🔥 Motivational', prompt: 'Powerful high-energy motivational voice, inspiring tone' },
                    { label: '✨ ASMR Whisper', prompt: 'Gentle soft whisper tone, soothing and relaxing' },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setCustomStylePrompt(preset.prompt)}
                      className="text-[10px] px-2.5 py-1 rounded-lg bg-white/5 hover:bg-[#00f2ff]/20 hover:text-[#00f2ff] border border-white/10 text-white/70 transition font-mono"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Save Voice Profile Button */}
              <button
                type="button"
                onClick={handleSaveVoice}
                className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-[#00f2ff] via-[#7000ff] to-[#00f2ff] bg-[length:200%_auto] hover:opacity-95 text-white font-bold text-sm tracking-wider uppercase flex items-center justify-center gap-2 shadow-[0_0_25px_rgba(0,242,255,0.4)] transition active:scale-95 cursor-pointer mt-3"
              >
                <Sparkles className="w-4 h-4 text-white" />
                <span>Save & Use Custom Voice (आवाज़ सेव करें व उपयोग करें)</span>
              </button>
            </div>
          </div>
        )}

        {/* Tab 2: Manage Saved Custom Voices */}
        {activeTab === 'manage' && (
          <div className="space-y-4">
            {customVoices.length === 0 ? (
              <div className="p-8 text-center bg-white/5 rounded-3xl border border-white/10 space-y-3">
                <FileAudio className="w-8 h-8 text-white/30 mx-auto" />
                <p className="text-xs text-white/60">
                  No custom voices recorded yet. Click <strong>"RECORD & CREATE"</strong> to add your first custom voice profile!
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                {customVoices.map((voice) => (
                  <div
                    key={voice.id}
                    className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-between gap-3 hover:border-[#00f2ff]/40 transition"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#00f2ff] to-[#7000ff] flex items-center justify-center text-white font-bold text-xs">
                        <Mic className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="font-bold text-sm text-white flex items-center gap-2">
                          {voice.name}
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#00f2ff]/20 text-[#00f2ff] font-mono border border-[#00f2ff]/30">
                            CUSTOM
                          </span>
                        </div>
                        <p className="text-xs text-white/50">
                          {voice.gender} • Engine: {voice.baseVoice || 'Kore'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onVoiceAdded(voice);
                          onClose();
                        }}
                        className="px-3 py-1.5 rounded-xl bg-[#00f2ff]/20 text-[#00f2ff] hover:bg-[#00f2ff] hover:text-black font-mono font-bold text-xs transition"
                      >
                        SELECT
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCustomVoice(voice.id)}
                        className="p-2 rounded-xl text-white/40 hover:text-rose-400 hover:bg-rose-500/10 transition"
                        title="Delete voice"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
