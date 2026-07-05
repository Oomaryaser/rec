"use client";

import { saveMonitorMuted } from "@/lib/devices";

interface MonitorMuteToggleProps {
  muted: boolean;
  onChange: (muted: boolean) => void;
  isLive?: boolean;
}

export default function MonitorMuteToggle({
  muted,
  onChange,
  isLive = false,
}: MonitorMuteToggleProps) {
  const handleToggle = () => {
    const next = !muted;
    onChange(next);
    saveMonitorMuted(next);
  };

  return (
    <div className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 dark:border-zinc-700 dark:bg-zinc-800/50">
      <div className="flex-1">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
            كتم المخرج أثناء التسجيل
          </span>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
              muted
                ? "bg-zinc-200 text-zinc-600 dark:bg-zinc-700 dark:text-zinc-300"
                : "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300"
            }`}
          >
            {muted ? "صامت" : "مسموع"}
          </span>
        </div>
        <p className="mt-1 text-xs text-zinc-500">
          {muted
            ? "لن تسمع صوتك أثناء التسجيل — يقلّل التشويش والصدى"
            : "تسمع صوتك مباشرة على المخرج المختار أثناء التسجيل"}
        </p>
      </div>

      <button
        type="button"
        onClick={handleToggle}
        className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition ${
          muted
            ? "bg-zinc-200 text-zinc-700 hover:bg-zinc-300 dark:bg-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-600"
            : "bg-blue-600 text-white hover:bg-blue-700"
        }`}
      >
        {muted ? (
          <>
            <span>🔇</span>
            {isLive ? "تشغيل الصوت" : "مكتوم"}
          </>
        ) : (
          <>
            <span>🔊</span>
            {isLive ? "كتم الصوت" : "مسموع"}
          </>
        )}
      </button>
    </div>
  );
}
