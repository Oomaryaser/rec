"use client";

import RecordingStudio from "@/components/RecordingStudio";

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-zinc-50 to-zinc-100 dark:from-zinc-950 dark:to-zinc-900">
      <main className="mx-auto flex min-h-screen max-w-3xl flex-col px-3 py-4 sm:px-4 sm:py-6">
        <header className="mb-4 shrink-0 text-center sm:mb-6">
          <h1 className="text-xl font-bold tracking-tight text-zinc-900 sm:text-2xl dark:text-zinc-50">
            نظام تسجيل الصوت والشاشة
          </h1>
          <p className="mt-1 text-xs text-zinc-500 sm:text-sm">
            سكريبت · تسجيل · شاشة · تحويل MP4
          </p>
        </header>

        <div className="flex-1">
          <RecordingStudio />
        </div>

        <footer className="mt-6 shrink-0 text-center text-[10px] text-zinc-400 sm:text-xs">
          يعمل في المتصفح مباشرة
        </footer>
      </main>
    </div>
  );
}
