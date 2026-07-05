"use client";

import { saveScreenRecordingEnabled } from "@/lib/screen";

interface ScreenRecordingToggleProps {
  enabled: boolean;
  onChange: (enabled: boolean) => void;
  disabled?: boolean;
}

export default function ScreenRecordingToggle({
  enabled,
  onChange,
  disabled = false,
}: ScreenRecordingToggleProps) {
  const handleToggle = () => {
    const next = !enabled;
    onChange(next);
    saveScreenRecordingEnabled(next);
  };

  return (
    <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-700 dark:bg-zinc-800/50">
      <div className="flex items-center justify-between gap-4">
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
              تسجيل الشاشة
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                enabled
                  ? "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300"
                  : "bg-zinc-200 text-zinc-500 dark:bg-zinc-700 dark:text-zinc-400"
              }`}
            >
              {enabled ? "مفعّل" : "صوت فقط"}
            </span>
          </div>
          <p className="mt-1 text-xs text-zinc-500">
            {enabled
              ? "يسجّل الشاشة مع صوت الميكروفون — حتى 1080p · 60fps · VP9"
              : "تسجيل صوتي فقط بدون فيديو"}
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          disabled={disabled}
          onClick={handleToggle}
          className={`relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-50 ${
            enabled ? "bg-blue-500" : "bg-zinc-300 dark:bg-zinc-600"
          }`}
        >
          <span
            className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all duration-200 ${
              enabled ? "start-5" : "start-0.5"
            }`}
          />
        </button>
      </div>
    </div>
  );
}
