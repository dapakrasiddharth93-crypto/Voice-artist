// Video generator utility to export AI Voice speech as an animated waveform video (.webm/.mp4)
// This enables direct saving to mobile Gallery / Apple Photos / Google Photos app!

import { base64ToBlobUrl } from './audio';

export interface RenderVideoOptions {
  audioBase64: string;
  text: string;
  voiceName: string;
  emotion: string;
  format: 'reel' | 'square';
  theme: 'neon-cyan' | 'violet-glow' | 'cyber-dark' | 'sunset-amber';
  onProgress?: (percent: number) => void;
}

export async function generateGalleryVideo(options: RenderVideoOptions): Promise<{ blob: Blob; mimeType: string }> {
  const { audioBase64, text, voiceName, emotion, format, theme, onProgress } = options;

  // Set resolution based on format
  const width = format === 'reel' ? 720 : 720;
  const height = format === 'reel' ? 1280 : 720;

  // Create canvas for rendering frames
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Create audio element to decode and play audio
  const audioBlobUrl = base64ToBlobUrl(audioBase64, 'audio/wav');
  const audio = new Audio(audioBlobUrl);
  audio.crossOrigin = 'anonymous';

  // Wait for audio metadata
  await new Promise<void>((resolve, reject) => {
    audio.onloadedmetadata = () => resolve();
    audio.onerror = (e) => reject(new Error('Failed to load audio for video rendering'));
  });

  const duration = audio.duration || 3;

  // Set up Web Audio API to analyze audio in real-time or offline
  const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
  const audioCtx = new AudioContextClass();
  const source = audioCtx.createMediaElementSource(audio);
  const analyser = audioCtx.createAnalyser();
  analyser.fftSize = 256;
  const bufferLength = analyser.frequencyBinCount;
  const dataArray = new Uint8Array(bufferLength);

  // Connect audio graph
  const dest = audioCtx.createMediaStreamDestination();
  source.connect(analyser);
  analyser.connect(dest);
  analyser.connect(audioCtx.destination);

  // Capture canvas video stream
  const canvasStream = canvas.captureStream(30); // 30 FPS
  // Combine canvas video track + destination audio track
  const combinedStream = new MediaStream([
    ...canvasStream.getVideoTracks(),
    ...dest.stream.getAudioTracks(),
  ]);

  // Determine supported mimeType
  let mimeType = 'video/mp4';
  if (!MediaRecorder.isTypeSupported('video/mp4')) {
    if (MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')) {
      mimeType = 'video/webm;codecs=vp9,opus';
    } else if (MediaRecorder.isTypeSupported('video/webm')) {
      mimeType = 'video/webm';
    }
  }

  const mediaRecorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond: 2500000,
  });

  const chunks: Blob[] = [];
  mediaRecorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const recordingPromise = new Promise<{ blob: Blob; mimeType: string }>((resolve, reject) => {
    mediaRecorder.onstop = () => {
      const finalBlob = new Blob(chunks, { type: mimeType });
      resolve({ blob: finalBlob, mimeType });
    };
    mediaRecorder.onerror = (err) => reject(err);
  });

  // Start recording & playing
  mediaRecorder.start();
  await audio.play();

  // Animation Loop
  let isRendering = true;
  let phase = 0;

  const renderFrame = () => {
    if (!isRendering) return;

    analyser.getByteFrequencyData(dataArray);

    // Calculate progress
    const currentTime = audio.currentTime;
    const progress = Math.min(100, Math.round((currentTime / duration) * 100));
    if (onProgress) onProgress(progress);

    // 1. Draw Background
    const bgGrad = ctx.createLinearGradient(0, 0, width, height);
    if (theme === 'neon-cyan') {
      bgGrad.addColorStop(0, '#050a12');
      bgGrad.addColorStop(0.5, '#040d1a');
      bgGrad.addColorStop(1, '#020509');
    } else if (theme === 'violet-glow') {
      bgGrad.addColorStop(0, '#10051e');
      bgGrad.addColorStop(0.5, '#090314');
      bgGrad.addColorStop(1, '#030108');
    } else if (theme === 'sunset-amber') {
      bgGrad.addColorStop(0, '#1a0b05');
      bgGrad.addColorStop(0.5, '#12050b');
      bgGrad.addColorStop(1, '#050203');
    } else {
      // cyber dark
      bgGrad.addColorStop(0, '#0a0a0f');
      bgGrad.addColorStop(0.5, '#050508');
      bgGrad.addColorStop(1, '#000000');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // 2. Ambient radial glow in center
    const centerX = width / 2;
    const centerY = format === 'reel' ? height * 0.45 : height * 0.42;
    const glowRadius = width * 0.5;
    const radialGlow = ctx.createRadialGradient(centerX, centerY, 10, centerX, centerY, glowRadius);

    if (theme === 'neon-cyan') {
      radialGlow.addColorStop(0, 'rgba(0, 242, 255, 0.18)');
      radialGlow.addColorStop(0.6, 'rgba(112, 0, 255, 0.06)');
      radialGlow.addColorStop(1, 'transparent');
    } else if (theme === 'violet-glow') {
      radialGlow.addColorStop(0, 'rgba(168, 85, 247, 0.22)');
      radialGlow.addColorStop(0.6, 'rgba(236, 72, 153, 0.08)');
      radialGlow.addColorStop(1, 'transparent');
    } else if (theme === 'sunset-amber') {
      radialGlow.addColorStop(0, 'rgba(245, 158, 11, 0.22)');
      radialGlow.addColorStop(0.6, 'rgba(239, 68, 68, 0.08)');
      radialGlow.addColorStop(1, 'transparent');
    } else {
      radialGlow.addColorStop(0, 'rgba(255, 255, 255, 0.12)');
      radialGlow.addColorStop(0.6, 'rgba(0, 242, 255, 0.04)');
      radialGlow.addColorStop(1, 'transparent');
    }
    ctx.fillStyle = radialGlow;
    ctx.fillRect(0, 0, width, height);

    // 3. Top Branding Header
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.font = 'bold 22px system-ui, -apple-system, sans-serif';
    ctx.fillText('VOCAL AI STUDIO', width / 2, format === 'reel' ? 100 : 70);

    ctx.fillStyle = theme === 'neon-cyan' ? '#00f2ff' : '#c084fc';
    ctx.font = 'bold 12px monospace';
    ctx.fillText(`VOICE: ${voiceName.toUpperCase()} • ${emotion.toUpperCase()}`, width / 2, format === 'reel' ? 130 : 96);
    ctx.restore();

    // 4. Central Circular Waveform / Sound Bars
    ctx.save();
    const numBars = 48;
    const barWidth = 6;
    const totalBarsWidth = numBars * (barWidth + 4);
    const startX = (width - totalBarsWidth) / 2;
    const waveCenterY = centerY;

    phase += 0.1;

    for (let i = 0; i < numBars; i++) {
      const dataIndex = Math.floor((i / numBars) * (bufferLength * 0.6));
      const freqValue = dataArray[dataIndex] || 0;
      const normalizedFreq = freqValue / 255;

      const dynamicHeight = Math.max(8, normalizedFreq * (format === 'reel' ? 160 : 120) + Math.sin(i * 0.4 + phase) * 8);
      const x = startX + i * (barWidth + 4);
      const y = waveCenterY - dynamicHeight / 2;

      const barGrad = ctx.createLinearGradient(0, y, 0, y + dynamicHeight);
      if (theme === 'neon-cyan') {
        barGrad.addColorStop(0, '#00f2ff');
        barGrad.addColorStop(0.5, '#7000ff');
        barGrad.addColorStop(1, '#00f2ff');
        ctx.shadowColor = '#00f2ff';
        ctx.shadowBlur = 10;
      } else if (theme === 'violet-glow') {
        barGrad.addColorStop(0, '#c084fc');
        barGrad.addColorStop(0.5, '#ec4899');
        barGrad.addColorStop(1, '#818cf8');
        ctx.shadowColor = '#c084fc';
        ctx.shadowBlur = 10;
      } else if (theme === 'sunset-amber') {
        barGrad.addColorStop(0, '#fbbf24');
        barGrad.addColorStop(0.5, '#f43f5e');
        barGrad.addColorStop(1, '#fbbf24');
        ctx.shadowColor = '#fbbf24';
        ctx.shadowBlur = 10;
      } else {
        barGrad.addColorStop(0, '#ffffff');
        barGrad.addColorStop(0.5, '#00f2ff');
        barGrad.addColorStop(1, '#ffffff');
        ctx.shadowColor = '#ffffff';
        ctx.shadowBlur = 8;
      }

      ctx.fillStyle = barGrad;
      ctx.beginPath();
      ctx.roundRect(x, y, barWidth, dynamicHeight, 4);
      ctx.fill();
    }
    ctx.restore();

    // 5. Quote Box with Spoken Text
    ctx.save();
    const boxPadding = 30;
    const boxWidth = width - 80;
    const boxY = format === 'reel' ? height * 0.62 : height * 0.58;
    const boxHeight = format === 'reel' ? 320 : 200;

    // Glass card background
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(40, boxY, boxWidth, boxHeight, 20);
    ctx.fill();
    ctx.stroke();

    // Text rendering with word wrap
    ctx.fillStyle = '#ffffff';
    ctx.font = '22px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
    ctx.shadowBlur = 4;

    const words = text.split(' ');
    let currentLine = '';
    const lines: string[] = [];
    const maxLineWidth = boxWidth - 50;

    for (let w = 0; w < words.length; w++) {
      const testLine = currentLine + words[w] + ' ';
      const metrics = ctx.measureText(testLine);
      if (metrics.width > maxLineWidth && w > 0) {
        lines.push(currentLine.trim());
        currentLine = words[w] + ' ';
      } else {
        currentLine = testLine;
      }
    }
    lines.push(currentLine.trim());

    // Limit displayed lines to fit
    const maxLines = format === 'reel' ? 8 : 4;
    const visibleLines = lines.slice(0, maxLines);
    const lineHeight = 34;
    const textStartY = boxY + 45 + (boxHeight - 80 - visibleLines.length * lineHeight) / 2;

    visibleLines.forEach((line, index) => {
      ctx.fillText(line, width / 2, textStartY + index * lineHeight);
    });

    ctx.restore();

    // 6. Bottom Progress Bar
    const barY = format === 'reel' ? height - 60 : height - 40;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.fillRect(40, barY, width - 80, 4);

    const activeWidth = (width - 80) * (audio.currentTime / duration);
    ctx.fillStyle = theme === 'neon-cyan' ? '#00f2ff' : '#c084fc';
    ctx.fillRect(40, barY, activeWidth, 4);

    if (audio.ended || audio.currentTime >= duration) {
      isRendering = false;
    } else {
      requestAnimationFrame(renderFrame);
    }
  };

  renderFrame();

  audio.onended = () => {
    isRendering = false;
    setTimeout(() => {
      if (mediaRecorder.state !== 'inactive') {
        mediaRecorder.stop();
      }
      audioCtx.close();
      URL.revokeObjectURL(audioBlobUrl);
    }, 200);
  };

  return recordingPromise;
}

// Function to save or share to Photos / Gallery
export async function saveToPhotosOrGallery(blob: Blob, filename = 'vocal-ai-voice.mp4'): Promise<{ shared: boolean; downloaded: boolean }> {
  const extension = blob.type.includes('mp4') ? 'mp4' : 'webm';
  const cleanFilename = filename.endsWith('.mp4') || filename.endsWith('.webm') ? filename : `${filename}.${extension}`;
  const file = new File([blob], cleanFilename, { type: blob.type });

  // 1. Check if native Web Share API with files is available (iOS Safari, Android Chrome)
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        files: [file],
        title: 'Save to Photos / Gallery',
        text: 'AI Generated Voice Reel from VocalAI',
      });
      return { shared: true, downloaded: false };
    } catch (err: any) {
      if (err.name === 'AbortError') {
        return { shared: false, downloaded: false };
      }
      console.warn('Share aborted, falling back to direct download', err);
    }
  }

  // 2. Direct Download Fallback which saves directly to mobile Gallery / Files
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.style.display = 'none';
  a.href = url;
  a.download = cleanFilename;
  document.body.appendChild(a);
  a.click();

  setTimeout(() => {
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  }, 1500);

  return { shared: false, downloaded: true };
}
