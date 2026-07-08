"use client";

import { useCallback, useRef, useState } from "react";
import { formatFileSize } from "@/lib/audio";
import {
  convertWebmToMp4,
  mp4OutputName,
  type ConvertProgress,
  validateWebmFile,
} from "@/lib/webmToMp4";

type Status = "idle" | "converting" | "done" | "error";

export default function WebmToMp4Converter() {
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [progress, setProgress] = useState<ConvertProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [outputUrl, setOutputUrl] = useState<string | null>(null);
  const [outputSize, setOutputSize] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const resetOutput = useCallback(() => {
    if (outputUrl) URL.revokeObjectURL(outputUrl);
    setOutputUrl(null);
    setOutputSize(0);
  }, [outputUrl]);

  const handleFile = useCallback(
    (picked: File | null) => {
      resetOutput();
      setError(null);
      setProgress(null);
      setStatus("idle");

      if (!picked) {
        setFile(null);
        return;
      }

      const validation = validateWebmFile(picked);
      if (validation) {
        setError(validation);
        setFile(null);
        return;
      }

      setFile(picked);
    },
    [resetOutput]
  );

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      const dropped = e.dataTransfer.files[0];
      if (dropped) handleFile(dropped);
    },
    [handleFile]
  );

  const convert = async () => {
    if (!file) return;

    resetOutput();
    setError(null);
    setStatus("converting");
    setProgress({ phase: "loading", progress: 0, message: "جاري البدء..." });

    try {
      const blob = await convertWebmToMp4(file, setProgress);
      const url = URL.createObjectURL(blob);
      setOutputUrl(url);
      setOutputSize(blob.size);
      setStatus("done");
    } catch (err) {
      setStatus("error");
      setError(
        err instanceof Error
          ? err.message
          : "فشل التحويل — تأكد أن الملف WebM صالح وحاول مرة أخرى"
      );
    }
  };

  const download = () => {
    if (!outputUrl || !file) return;
    const a = document.createElement("a");
    a.href = outputUrl;
    a.download = mp4OutputName(file.name);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const isConverting = status === "converting";

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:p-6">
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
          تحويل WebM إلى MP4
        </h2>
        <p className="mt-1 text-sm text-zinc-500">
          ارفع تسجيل WebM واحصل على MP4 بجودة عالية — يعمل في المتصفح مباشرة
        </p>
      </div>

      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={onDrop}
        onClick={() => !isConverting && inputRef.current?.click()}
        className={`mb-4 cursor-pointer rounded-xl border-2 border-dashed px-4 py-10 text-center transition ${
          isConverting
            ? "cursor-not-allowed border-zinc-200 opacity-60 dark:border-zinc-700"
            : "border-zinc-300 hover:border-blue-400 hover:bg-blue-50/50 dark:border-zinc-600 dark:hover:border-blue-500 dark:hover:bg-blue-950/20"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".webm,video/webm,audio/webm"
          className="hidden"
          disabled={isConverting}
          onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
        />
        {file ? (
          <div>
            <p className="font-medium text-zinc-800 dark:text-zinc-200">{file.name}</p>
            <p className="mt-1 text-xs text-zinc-500">{formatFileSize(file.size)}</p>
            {!isConverting && (
              <p className="mt-2 text-xs text-blue-600 dark:text-blue-400">
                اضغط لتغيير الملف
              </p>
            )}
          </div>
        ) : (
          <div>
            <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
              اسحب ملف WebM هنا أو اضغط للاختيار
            </p>
            <p className="mt-1 text-xs text-zinc-400">حتى 500 MB</p>
          </div>
        )}
      </div>

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {error}
        </div>
      )}

      {progress && isConverting && (
        <div className="mb-4 space-y-2">
          <div className="h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-700">
            <div
              className="h-full bg-blue-500 transition-all duration-300"
              style={{ width: `${progress.progress}%` }}
            />
          </div>
          <p className="text-center text-xs text-zinc-500">{progress.message}</p>
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <button
          onClick={convert}
          disabled={!file || isConverting}
          className="flex-1 rounded-xl bg-blue-600 px-6 py-3 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-50"
        >
          {isConverting ? "جاري التحويل..." : "تحويل إلى MP4"}
        </button>

        {status === "done" && outputUrl && (
          <>
            <button
              onClick={download}
              className="flex-1 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white transition hover:bg-emerald-700"
            >
              تحميل MP4
            </button>
            {outputSize > 0 && (
              <p className="w-full text-center text-xs text-emerald-600 dark:text-emerald-400">
                الحجم النهائي: {formatFileSize(outputSize)}
              </p>
            )}
          </>
        )}
      </div>

      {status === "done" && outputUrl && (
        <video
          src={outputUrl}
          controls
          className="mt-4 w-full rounded-xl bg-black"
        />
      )}

      <p className="mt-4 text-[11px] text-zinc-400">
        التحويل يتم على جهازك — الملف لا يُرفع للسيرفر. الملفات الكبيرة قد تأخذ عدة دقائق.
      </p>
    </div>
  );
}
