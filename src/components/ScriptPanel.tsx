"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  countWords,
  estimateReadingSeconds,
  calcAutoScroll,
  calcScrollPosition,
  SCROLL_NUDGE_PX,
  SCROLL_SPEED_DEFAULT,
  SCROLL_SPEED_MAX,
  SCROLL_SPEED_MIN,
} from "@/lib/script";
import { formatDuration } from "@/lib/audio";

type RecorderStatus = "idle" | "recording" | "paused" | "preview";

interface ScriptPanelProps {
  script: string;
  onScriptChange: (script: string) => void;
  status: RecorderStatus;
  duration: number;
  isTestMode?: boolean;
  testSeconds?: number;
  fullscreen?: boolean;
}

export default function ScriptPanel({
  script,
  onScriptChange,
  status,
  duration,
  isTestMode = false,
  testSeconds = 10,
  fullscreen = false,
}: ScriptPanelProps) {
  const [scrollSpeed, setScrollSpeed] = useState(SCROLL_SPEED_DEFAULT);
  const [fontSize, setFontSize] = useState(26);
  const [userNudge, setUserNudge] = useState(0);
  const frozenScrollRef = useRef(0);
  const contentRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [readLineOffset, setReadLineOffset] = useState(0);

  const isPrompterMode = status === "recording" || status === "paused";
  const wordCount = countWords(script);
  const estimatedTime = estimateReadingSeconds(script, 130);
  const isPaused = status === "paused";

  const autoScroll = isPaused
    ? frozenScrollRef.current
    : calcAutoScroll(duration, scrollSpeed);
  const scrollY = calcScrollPosition(autoScroll, userNudge);

  const testRemaining = Math.max(0, testSeconds - duration);
  const testProgress = isTestMode ? Math.min(duration / testSeconds, 1) : 0;

  const measureReadLine = useCallback(() => {
    if (containerRef.current) {
      setReadLineOffset(containerRef.current.clientHeight / 2);
    }
  }, []);

  useEffect(() => {
    measureReadLine();
    window.addEventListener("resize", measureReadLine);
    return () => window.removeEventListener("resize", measureReadLine);
  }, [measureReadLine, isPrompterMode, fullscreen]);

  useEffect(() => {
    if (isPaused) {
      frozenScrollRef.current = calcAutoScroll(duration, scrollSpeed) + userNudge;
    }
  }, [isPaused, duration, scrollSpeed, userNudge]);

  useEffect(() => {
    if (!isPrompterMode) {
      setUserNudge(0);
      frozenScrollRef.current = 0;
    }
  }, [isPrompterMode]);

  useEffect(() => {
    if (status === "recording" && duration < 0.2) {
      setUserNudge(0);
      frozenScrollRef.current = 0;
    }
  }, [status, duration]);

  useEffect(() => {
    if (contentRef.current && isPrompterMode) {
      contentRef.current.style.transform = `translate3d(0, -${scrollY}px, 0)`;
    }
  }, [scrollY, isPrompterMode]);

  const nudgeUp = useCallback(() => {
    setUserNudge((n) => n - SCROLL_NUDGE_PX);
  }, []);

  const nudgeDown = useCallback(() => {
    setUserNudge((n) => n + SCROLL_NUDGE_PX);
  }, []);

  useEffect(() => {
    if (!isPrompterMode) return;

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
  }, [isPrompterMode, nudgeUp, nudgeDown]);

  if (!script.trim() && !isPrompterMode) {
    return (
      <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="mb-1 text-base font-semibold">السكريبت</h2>
        <p className="mb-3 text-xs text-zinc-500">الصق النص هنا قبل التسجيل</p>
        <textarea
          value={script}
          onChange={(e) => onScriptChange(e.target.value)}
          placeholder="الصق السكريبت..."
          rows={5}
          className="w-full resize-none rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm leading-relaxed outline-none focus:border-violet-400 dark:border-zinc-700 dark:bg-zinc-800"
        />
      </div>
    );
  }

  if (!isPrompterMode) {
    return (
      <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold">السكريبت</h2>
            <p className="text-xs text-zinc-500">
              {wordCount} كلمة · ~{formatDuration(estimatedTime)}
            </p>
          </div>
          <button
            onClick={() => onScriptChange("")}
            className="text-xs text-zinc-400 hover:text-red-500"
          >
            مسح
          </button>
        </div>

        <textarea
          value={script}
          onChange={(e) => onScriptChange(e.target.value)}
          rows={4}
          className="mb-3 w-full resize-none rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm leading-relaxed outline-none focus:border-violet-400 dark:border-zinc-700 dark:bg-zinc-800"
        />

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs text-zinc-500">سرعة التمرير</label>
            <input
              type="range"
              min={SCROLL_SPEED_MIN}
              max={SCROLL_SPEED_MAX}
              value={scrollSpeed}
              onChange={(e) => setScrollSpeed(Number(e.target.value))}
              className="w-full accent-violet-600"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-zinc-500">حجم الخط ({fontSize})</label>
            <input
              type="range"
              min={18}
              max={38}
              value={fontSize}
              onChange={(e) => setFontSize(Number(e.target.value))}
              className="w-full accent-violet-600"
            />
          </div>
        </div>
      </div>
    );
  }

  const prompterHeight = fullscreen ? "min-h-[50vh] h-[50vh]" : "h-48 sm:h-56";

  return (
    <div
      className={`flex flex-col overflow-hidden rounded-xl border-2 bg-zinc-950 shadow-lg ${
        isTestMode ? "border-amber-400/60" : "border-violet-400/50"
      } ${fullscreen ? "flex-1" : ""}`}
    >
      <div className="flex shrink-0 items-center justify-between border-b border-zinc-800 px-4 py-2">
        <div className="flex items-center gap-2">
          <span
            className={`h-2 w-2 rounded-full ${status === "recording" ? "animate-pulse bg-red-500" : "bg-amber-400"}`}
          />
          <span className="text-xs text-zinc-300">
            {isTestMode ? "اختبار سريع" : "ملقّن"}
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

      <div ref={containerRef} className={`relative ${prompterHeight} flex-1 overflow-hidden`}>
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
