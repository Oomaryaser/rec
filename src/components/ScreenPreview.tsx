"use client";

import { useEffect, useRef } from "react";

interface ScreenPreviewProps {
  stream: MediaStream | null;
  isActive: boolean;
  isPaused?: boolean;
}

export default function ScreenPreview({
  stream,
  isActive,
  isPaused = false,
}: ScreenPreviewProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !stream || !isActive) return;

    video.srcObject = stream;
    video.play().catch(() => {});

    return () => {
      video.srcObject = null;
    };
  }, [stream, isActive]);

  if (!isActive || !stream) return null;

  return (
    <div className="mb-4 overflow-hidden rounded-xl bg-black ring-1 ring-zinc-800">
      <video
        ref={videoRef}
        muted
        playsInline
        className="aspect-video w-full object-contain"
      />
      <div className="flex items-center justify-between border-t border-zinc-800 px-4 py-2">
        <span className="text-xs text-zinc-500">معاينة الشاشة الحية</span>
        {isPaused && (
          <span className="text-xs text-amber-400">متوقف مؤقتاً</span>
        )}
      </div>
    </div>
  );
}
