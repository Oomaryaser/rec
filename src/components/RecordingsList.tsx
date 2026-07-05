"use client";

import { useCallback, useEffect, useState } from "react";
import { formatDuration, formatFileSize } from "@/lib/audio";
import { isVideoMimeType } from "@/lib/screen";
import AudioPlayer from "@/components/AudioPlayer";

interface Recording {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  duration: number;
  createdAt: string;
}

interface RecordingsListProps {
  refreshKey?: number;
  outputDeviceId?: string;
}

export default function RecordingsList({
  refreshKey,
  outputDeviceId = "",
}: RecordingsListProps) {
  const [recordings, setRecordings] = useState<Recording[]>([]);
  const [loading, setLoading] = useState(true);
  const [playingId, setPlayingId] = useState<string | null>(null);

  const fetchRecordings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/recordings");
      const data = await res.json();
      setRecordings(data);
    } catch {
      setRecordings([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRecordings();
  }, [fetchRecordings, refreshKey]);

  const handleDelete = async (id: string) => {
    if (!confirm("هل تريد حذف هذا التسجيل؟")) return;
    await fetch(`/api/recordings/${id}`, { method: "DELETE" });
    if (playingId === id) setPlayingId(null);
    fetchRecordings();
  };

  const handleDownload = (recording: Recording) => {
    const a = document.createElement("a");
    a.href = `/api/recordings/${recording.id}`;
    a.download = recording.name;
    a.click();
  };

  if (loading) {
    return (
      <div className="w-full rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <p className="text-center text-sm text-zinc-500">جاري التحميل...</p>
      </div>
    );
  }

  if (recordings.length === 0) {
    return (
      <div className="w-full rounded-2xl border border-dashed border-zinc-200 bg-white p-8 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <p className="text-center text-sm text-zinc-500">
          لا توجد تسجيلات محفوظة بعد
        </p>
      </div>
    );
  }

  return (
    <div className="w-full rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <div className="border-b border-zinc-100 px-6 py-4 dark:border-zinc-800">
        <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
          التسجيلات المحفوظة
        </h2>
        <p className="text-sm text-zinc-500">{recordings.length} تسجيل</p>
      </div>

      <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
        {recordings.map((rec) => (
          <li key={rec.id} className="px-6 py-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-zinc-900 dark:text-zinc-100">
                  {rec.name}
                </p>
                <p className="text-xs text-zinc-500">
                  {formatDuration(rec.duration)} · {formatFileSize(rec.size)} ·{" "}
                  {new Date(rec.createdAt).toLocaleString("ar-SA")}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() =>
                    setPlayingId(playingId === rec.id ? null : rec.id)
                  }
                  className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium transition hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
                >
                  {playingId === rec.id ? "إخفاء" : "تشغيل"}
                </button>
                <button
                  onClick={() => handleDownload(rec)}
                  className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-blue-700"
                >
                  تحميل
                </button>
                <button
                  onClick={() => handleDelete(rec.id)}
                  className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950"
                >
                  حذف
                </button>
              </div>
            </div>

            {playingId === rec.id && (
              isVideoMimeType(rec.mimeType) ? (
                <video
                  src={`/api/recordings/${rec.id}`}
                  controls
                  autoPlay
                  className="mt-3 w-full rounded-lg bg-black"
                />
              ) : (
                <AudioPlayer
                  src={`/api/recordings/${rec.id}`}
                  outputDeviceId={outputDeviceId}
                  autoPlay
                  className="mt-3 w-full"
                />
              )
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
