"use client";

import { useEffect, useRef } from "react";
import { applyAudioOutput } from "@/lib/devices";

interface AudioPlayerProps {
  src: string;
  outputDeviceId: string;
  autoPlay?: boolean;
  className?: string;
}

export default function AudioPlayer({
  src,
  outputDeviceId,
  autoPlay = false,
  className,
}: AudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const setOutput = async () => {
      try {
        await applyAudioOutput(audio, outputDeviceId);
      } catch {
        // sink may fail if device was unplugged
      }
    };

    setOutput();
  }, [outputDeviceId, src]);

  return (
    <audio
      ref={audioRef}
      src={src}
      controls
      autoPlay={autoPlay}
      className={className ?? "w-full"}
    />
  );
}
