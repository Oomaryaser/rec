"use client";

import ScriptPrompterView from "@/components/ScriptPrompterView";
import {
  countWords,
  estimateReadingSeconds,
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
  hidePrompter?: boolean;
  screenMode?: boolean;
  scrollSpeed?: number;
  fontSize?: number;
  onScrollSpeedChange?: (speed: number) => void;
  onFontSizeChange?: (size: number) => void;
}

export default function ScriptPanel({
  script,
  onScriptChange,
  status,
  duration,
  isTestMode = false,
  testSeconds = 10,
  fullscreen = false,
  hidePrompter = false,
  screenMode = false,
  scrollSpeed = SCROLL_SPEED_DEFAULT,
  fontSize = 26,
  onScrollSpeedChange,
  onFontSizeChange,
}: ScriptPanelProps) {
  const isPrompterMode = status === "recording" || status === "paused";
  const wordCount = countWords(script);
  const estimatedTime = estimateReadingSeconds(script, 130);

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
              onChange={(e) => onScrollSpeedChange?.(Number(e.target.value))}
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
              onChange={(e) => onFontSizeChange?.(Number(e.target.value))}
              className="w-full accent-violet-600"
            />
          </div>
        </div>

        {screenMode && script.trim() && (
          <p className="mt-3 rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-700 dark:bg-blue-950 dark:text-blue-300">
            عند التسجيل يُفتح السكريبت في نافذة عائمة منفصلة — لن يظهر في تسجيل الشاشة
          </p>
        )}
      </div>
    );
  }

  if (hidePrompter) {
    return (
      <div className="rounded-xl border border-blue-500/30 bg-blue-950/30 px-4 py-6 text-center dark:bg-blue-950/20">
        <p className="text-sm font-medium text-blue-200">السكريبت في النافذة العائمة</p>
        <p className="mt-2 text-xs text-blue-300/80">
          لن يظهر في تسجيل الشاشة — اختر نافذة أو تطبيقاً آخر عند المشاركة
        </p>
      </div>
    );
  }

  return (
    <div className={fullscreen ? "flex min-h-0 flex-1 flex-col" : ""}>
      <ScriptPrompterView
        script={script}
        duration={duration}
        status={status}
        isTestMode={isTestMode}
        testSeconds={testSeconds}
        scrollSpeed={scrollSpeed}
        fontSize={fontSize}
        onScrollSpeedChange={onScrollSpeedChange}
        onFontSizeChange={onFontSizeChange}
      />
    </div>
  );
}
