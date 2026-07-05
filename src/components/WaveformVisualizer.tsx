"use client";

import { useEffect, useRef } from "react";

interface WaveformVisualizerProps {
  analyser: AnalyserNode | null;
  isActive: boolean;
  isPaused?: boolean;
}

const AMPLIFY = 2.5;

export default function WaveformVisualizer({
  analyser,
  isActive,
  isPaused = false,
}: WaveformVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const animRef = useRef<number | null>(null);
  const isPausedRef = useRef(isPaused);

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container || !analyser || !isActive) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0;
    const bufferLength = analyser.fftSize;
    const timeData = new Uint8Array(bufferLength);

    let peaks: Float32Array | null = null;
    let width = 0;
    let height = 0;
    let dpr = 1;

    const resize = () => {
      dpr = window.devicePixelRatio || 1;
      width = container.clientWidth;
      height = container.clientHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      peaks = new Float32Array(width);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const drawGrid = () => {
      ctx.clearRect(0, 0, width, height);

      ctx.strokeStyle = "rgba(255,255,255,0.05)";
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        const y = (height / 4) * i;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      ctx.strokeStyle = "rgba(255,255,255,0.15)";
      ctx.beginPath();
      ctx.moveTo(0, height / 2);
      ctx.lineTo(width, height / 2);
      ctx.stroke();
    };

    const measurePeak = () => {
      analyser.getByteTimeDomainData(timeData);

      let peak = 0;
      let sumSq = 0;
      for (let i = 0; i < bufferLength; i++) {
        const sample = (timeData[i] - 128) / 128;
        sumSq += sample * sample;
        const abs = Math.abs(sample);
        if (abs > peak) peak = abs;
      }

      const rms = Math.sqrt(sumSq / bufferLength);
      const level = Math.max(peak, rms * 1.4);
      return Math.min(1, level * AMPLIFY);
    };

    const draw = () => {
      animRef.current = requestAnimationFrame(draw);

      if (!peaks || width === 0) return;

      drawGrid();

      if (!isPausedRef.current) {
        peaks.copyWithin(0, 1);
        peaks[width - 1] = measurePeak();
      }

      const centerY = height / 2;
      const maxAmp = centerY - 4;

      ctx.beginPath();
      for (let x = 0; x < width; x++) {
        const amp = peaks[x] * maxAmp;
        const y = centerY - amp;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }

      for (let x = width - 1; x >= 0; x--) {
        const amp = peaks[x] * maxAmp;
        ctx.lineTo(x, centerY + amp);
      }

      ctx.closePath();
      ctx.fillStyle = "rgba(239, 68, 68, 0.2)";
      ctx.fill();

      ctx.beginPath();
      for (let x = 0; x < width; x++) {
        const amp = peaks[x] * maxAmp;
        const yTop = centerY - amp;
        if (x === 0) ctx.moveTo(x, yTop);
        else ctx.lineTo(x, yTop);
      }
      ctx.strokeStyle = "#ef4444";
      ctx.lineWidth = 1.5;
      ctx.shadowColor = "#ef4444";
      ctx.shadowBlur = 6;
      ctx.stroke();
      ctx.shadowBlur = 0;

      ctx.beginPath();
      for (let x = 0; x < width; x++) {
        const amp = peaks[x] * maxAmp;
        const yBottom = centerY + amp;
        if (x === 0) ctx.moveTo(x, yBottom);
        else ctx.lineTo(x, yBottom);
      }
      ctx.stroke();
    };

    draw();

    return () => {
      ro.disconnect();
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [analyser, isActive]);

  if (!isActive) return null;

  return (
    <div className="mb-6 overflow-hidden rounded-xl bg-zinc-950 ring-1 ring-zinc-800">
      <div ref={containerRef} className="h-28 w-full">
        <canvas ref={canvasRef} className="block h-full w-full" />
      </div>
      <div className="flex items-center justify-between border-t border-zinc-800 px-4 py-2">
        <span className="text-xs text-zinc-500">موجات الصوت الحية</span>
        {isPaused && (
          <span className="text-xs text-amber-400">متوقف مؤقتاً</span>
        )}
      </div>
    </div>
  );
}
