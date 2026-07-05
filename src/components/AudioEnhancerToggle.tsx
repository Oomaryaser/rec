"use client";

import { saveEnhancerEnabled } from "@/lib/audioEnhancer";

interface AudioEnhancerToggleProps {
  enabled: boolean;
  onChange: (enabled: boolean) => void;
  disabled?: boolean;
}

export default function AudioEnhancerToggle({
  enabled,
  onChange,
  disabled = false,
}: AudioEnhancerToggleProps) {
  const handleToggle = () => {
    const next = !enabled;
    onChange(next);
    saveEnhancerEnabled(next);
  };

  return (
    <div className="mb-5 rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-700 dark:bg-zinc-800/50">
      <div className="flex items-center justify-between gap-4">
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
              عزل الضوضاء AI
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                enabled
                  ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                  : "bg-zinc-200 text-zinc-500 dark:bg-zinc-700 dark:text-zinc-400"
              }`}
            >
              {enabled ? "مفعّل" : "متوقف"}
            </span>
          </div>
          <p className="mt-1 text-xs text-zinc-500">
            {enabled
              ? "RNNoise AI — يزيل ضوضاء المروحة والشارع والكيبورد تلقائياً"
              : "صوت خام 100% بدون أي معالجة — للمقارنة أو ميكروفونات احترافية"}
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          disabled={disabled}
          onClick={handleToggle}
          className={`relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-50 ${
            enabled ? "bg-emerald-500" : "bg-zinc-300 dark:bg-zinc-600"
          }`}
        >
          <span
            className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all duration-200 ${
              enabled ? "start-5" : "start-0.5"
            }`}
          />
        </button>
      </div>

      {enabled && (
        <div className="mt-3 flex flex-wrap gap-2">
          {["RNNoise AI", "Noise Gate", "موازنة"].map((tag) => (
            <span
              key={tag}
              className="rounded-md bg-emerald-100/80 px-2 py-0.5 text-[10px] text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
            >
              {tag}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
