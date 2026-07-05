"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  calcAutoScroll,
  calcScrollPosition,
  SCROLL_NUDGE_PX,
  SCROLL_SPEED_DEFAULT,
  SCROLL_SPEED_MAX,
  SCROLL_SPEED_MIN,
} from "@/lib/script";
import { formatDuration } from "@/lib/audio";

type PrompterStatus = "recording" | "paused";

interface ScriptPrompterViewProps {
  script: string;
  duration: number;
  status: PrompterStatus;
  isTestMode?: boolean;
  testSeconds?: number;
  scrollSpeed?: number;
  fontSize?: number;
  onScrollSpeedChange?: (speed: number) => void;
  onFontSizeChange?: (size: number) => void;
  compact?: boolean;
}

export default function ScriptPrompterView({
  script,
  duration,
  status,
  isTestMode = false,
  testSeconds = 10,
  scrollSpeed: scrollSpeedProp,
  fontSize: fontSizeProp,
  onScrollSpeedChange,
  onFontSizeChange,
  compact = false,
}: ScriptPrompterViewProps) {
  const [scrollSpeedLocal, setScrollSpeedLocal] = useState(SCROLL_SPEED_DEFAULT);
  const [fontSizeLocal, setFontSizeLocal] = useState(26);
  const [userNudge, setUserNudge] = useState(0);
  const frozenScrollRef = useRef(0);
  const contentRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [readLineOffset, setReadLineOffset] = useState(0);

  const scrollSpeed = scrollSpeedProp ?? scrollSpeedLocal;
  const fontSize = fontSizeProp ?? fontSizeLocal;
  const isPaused = status === "paused";

  const autoScroll = isPaused
    ? frozenScrollRef.current
    : calcAutoScroll(duration, scrollSpeed);
  const scrollY = calcScrollPosition(autoScroll, userNudge);

  const testRemaining = Math.max(0, testSeconds - duration);
  const testProgress = isTestMode ? Math.min(duration / testSeconds, 1) : 0;

  const setScrollSpeed = (value: number | ((prev: number) => number)) => {
    const next = typeof value === "function" ? value(scrollSpeed) : value;
    if (onScrollSpeedChange) onScrollSpeedChange(next);
    else setScrollSpeedLocal(next);
  };

  const setFontSize = (value: number) => {
    if (onFontSizeChange) onFontSizeChange(value);
    else setFontSizeLocal(value);
  };

  const measureReadLine = useCallback(() => {
    if (containerRef.current) {
      setReadLineOffset(containerRef.current.clientHeight / 2);
    }
  }, []);

  useEffect(() => {
    measureReadLine();
    window.addEventListener("resize", measureReadLine);
    return () => window.removeEventListener("resize", measureReadLine);
  }, [measureReadLine]);

  useEffect(() => {
    if (isPaused) {
      frozenScrollRef.current = calcAutoScroll(duration, scrollSpeed) + userNudge;
    }
  }, [isPaused, duration, scrollSpeed, userNudge]);

  useEffect(() => {
    if (status === "recording" && duration < 0.2) {
      setUserNudge(0);
      frozenScrollRef.current = 0;
    }
  }, [status, duration]);

  useEffect(() => {
    if (contentRef.current) {
      contentRef.current.style.transform = `translate3d(0, -${scrollY}px, 0)`;
    }
  }, [scrollY]);

  const nudgeUp = useCallback(() => {
    setUserNudge((n) => n - SCROLL_NUDGE_PX);
  }, []);

  const nudgeDown = useCallback(() => {
    setUserNudge((n) => n + SCROLL_NUDGE_PX);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "ArrowDown" || e.code === "PageDown") {
        e.preventDefault();
        nudgeDown();
      }
      if (e.code === "ArrowUp" || e.code === "PageUp") {
        e.preventDefault();
        nudgeUp();
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [nudgeUp, nudgeDown]);

  const prompterHeight = compact ? "h-full min-h-0 flex-1" : "h-48 sm:h-56";

  return (
    <div
      className={`flex h-full min-h-0 flex-col overflow-hidden bg-zinc-950 ${
        compact ? "" : `rounded-xl border-2 shadow-lg ${isTestMode ? "border-amber-400/60" : "border-violet-400/50"}`
      }`}
    >
      <div className="flex shrink-0 items-center justify-between border-b border-zinc-800 px-4 py-2">
        <div className="flex items-center gap-2">
          <span
            className={`h-2 w-2 rounded-full ${status === "recording" ? "animate-pulse bg-red-500" : "bg-amber-400"}`}
          />
          <span className="text-xs text-zinc-300">
            {isTestMode ? "اختبار سريع" : "ملقّن عائم"}
          </span>
        </div>
        {isTestMode && (
          <span className="font-mono text-xs font-bold text-amber-400">
            {formatDuration(testRemaining)}
          </span>
        )}
      </div>

      {isTestMode && (
        <div className="h-1 shrink-0 bg-zinc-800">
          <div
            className="h-full bg-amber-400 transition-all duration-100"
            style={{ width: `${testProgress * 100}%` }}
          />
        </div>
      )}

      <div ref={containerRef} className={`relative ${prompterHeight} overflow-hidden`}>
        <div className="pointer-events-none absolute inset-x-0 top-1/2 z-10 -translate-y-1/2 border-t-2 border-violet-500/70" />
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-12 bg-gradient-to-b from-zinc-950 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-12 bg-gradient-to-t from-zinc-950 to-transparent" />

        <div
          ref={contentRef}
          className="absolute inset-x-0 px-6 will-change-transform"
          style={{
            top: 0,
            paddingTop: readLineOffset,
            paddingBottom: readLineOffset,
            fontSize: `${fontSize}px`,
            lineHeight: 1.75,
          }}
        >
          {script.split("\n").map((line, i) => (
            <p key={i} className={`mb-3 ${line.trim() ? "text-zinc-100" : "h-3"}`}>
              {line.trim() || "\u00A0"}
            </p>
          ))}
        </div>
      </div>

      <div className="flex shrink-0 items-center justify-between gap-2 border-t border-zinc-800 px-3 py-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setScrollSpeed((s) => Math.max(SCROLL_SPEED_MIN, s - 5))}
            className="rounded-lg bg-zinc-800 px-2.5 py-1.5 text-xs text-zinc-300 hover:bg-zinc-700"
          >
            − سرعة
          </button>
          <span className="w-8 text-center text-[10px] text-zinc-500">{scrollSpeed}</span>
          <button
            type="button"
            onClick={() => setScrollSpeed((s) => Math.min(SCROLL_SPEED_MAX, s + 5))}
            className="rounded-lg bg-zinc-800 px-2.5 py-1.5 text-xs text-zinc-300 hover:bg-zinc-700"
          >
            + سرعة
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={nudgeUp}
            className="flex items-center gap-1 rounded-lg bg-violet-900/60 px-3 py-1.5 text-xs font-medium text-violet-200 hover:bg-violet-800/60"
          >
            ↑ صعود
          </button>
          <button
            type="button"
            onClick={nudgeDown}
            className="flex items-center gap-1 rounded-lg bg-violet-900/60 px-3 py-1.5 text-xs font-medium text-violet-200 hover:bg-violet-800/60"
          >
            ↓ نزول
          </button>
        </div>
      </div>
    </div>
  );
}
