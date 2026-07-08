"use client";

import { useEffect, useState } from "react";
import AudioRecorder from "@/components/AudioRecorder";
import AudioSettings from "@/components/AudioSettings";
import ScriptPanel from "@/components/ScriptPanel";
import RecordingsList from "@/components/RecordingsList";
import { getSavedInputDevice, getSavedOutputDevice, getMonitorMuted, saveMonitorMuted } from "@/lib/devices";
import { getEnhancerEnabled, preloadNoiseSuppression, saveEnhancerEnabled } from "@/lib/audioEnhancer";
import { getScreenRecordingEnabled, saveScreenRecordingEnabled } from "@/lib/screen";
import { QUICK_TEST_SECONDS } from "@/lib/audio";
import { SCROLL_SPEED_DEFAULT } from "@/lib/script";
import FloatingScriptPrompter from "@/components/FloatingScriptPrompter";
import WebmToMp4Converter from "@/components/WebmToMp4Converter";

type RecorderStatus = "idle" | "recording" | "paused" | "preview";
type Tab = "record" | "convert" | "settings" | "saved";

const SCRIPT_STORAGE_KEY = "audio-recorder-script";

const TABS: { id: Tab; label: string }[] = [
  { id: "record", label: "تسجيل" },
  { id: "convert", label: "تحويل MP4" },
  { id: "settings", label: "إعدادات" },
  { id: "saved", label: "محفوظات" },
];

export default function RecordingStudio() {
  const [script, setScript] = useState("");
  const [status, setStatus] = useState<RecorderStatus>("idle");
  const [duration, setDuration] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedInput, setSelectedInput] = useState("");
  const [selectedOutput, setSelectedOutput] = useState("");
  const [isTestMode, setIsTestMode] = useState(false);
  const [enhancerEnabled, setEnhancerEnabled] = useState(true);
  const [screenEnabled, setScreenEnabled] = useState(false);
  const [monitorMuted, setMonitorMuted] = useState(true);
  const [scrollSpeed, setScrollSpeed] = useState(SCROLL_SPEED_DEFAULT);
  const [fontSize, setFontSize] = useState(26);
  const [tab, setTab] = useState<Tab>("record");

  const isLive = status === "recording" || status === "paused";
  const useFloatingPrompter =
    screenEnabled && isLive && script.trim().length > 0 && (status === "recording" || status === "paused");

  useEffect(() => {
    const saved = localStorage.getItem(SCRIPT_STORAGE_KEY);
    if (saved) setScript(saved);
    setSelectedInput(getSavedInputDevice());
    setSelectedOutput(getSavedOutputDevice());
    setEnhancerEnabled(getEnhancerEnabled());
    setScreenEnabled(getScreenRecordingEnabled());
    setMonitorMuted(getMonitorMuted());
    if (getEnhancerEnabled()) preloadNoiseSuppression().catch(() => {});
  }, []);

  useEffect(() => {
    if (script) localStorage.setItem(SCRIPT_STORAGE_KEY, script);
    else localStorage.removeItem(SCRIPT_STORAGE_KEY);
  }, [script]);

  useEffect(() => {
    if (isLive) setTab("record");
  }, [isLive]);

  const handleEnhancerChange = (v: boolean) => {
    setEnhancerEnabled(v);
    saveEnhancerEnabled(v);
    if (v) preloadNoiseSuppression().catch(() => {});
  };

  const handleMonitorChange = (v: boolean) => {
    setMonitorMuted(v);
    saveMonitorMuted(v);
  };

  const handleScreenChange = (v: boolean) => {
    setScreenEnabled(v);
    saveScreenRecordingEnabled(v);
  };

  return (
    <div className="flex flex-col gap-4">
      {!isLive && (
        <nav className="sticky top-0 z-30 flex gap-1 rounded-xl border border-zinc-200 bg-white/90 p-1 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/90">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium transition ${
                tab === t.id
                  ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                  : "text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>
      )}

      {tab === "record" && (
        <div className={`flex flex-col gap-4 ${isLive && !useFloatingPrompter ? "min-h-[70vh]" : ""}`}>
          <FloatingScriptPrompter
            enabled={useFloatingPrompter}
            script={script}
            duration={duration}
            status={status === "recording" || status === "paused" ? status : "recording"}
            isTestMode={isTestMode}
            testSeconds={QUICK_TEST_SECONDS}
            scrollSpeed={scrollSpeed}
            fontSize={fontSize}
            onScrollSpeedChange={setScrollSpeed}
            onFontSizeChange={setFontSize}
          />
          <ScriptPanel
            script={script}
            onScriptChange={setScript}
            status={status}
            duration={duration}
            isTestMode={isTestMode}
            testSeconds={QUICK_TEST_SECONDS}
            fullscreen={isLive && !useFloatingPrompter}
            hidePrompter={useFloatingPrompter}
            screenMode={screenEnabled}
            scrollSpeed={scrollSpeed}
            fontSize={fontSize}
            onScrollSpeedChange={setScrollSpeed}
            onFontSizeChange={setFontSize}
          />
          <AudioRecorder
            onSaved={() => {
              setRefreshKey((k) => k + 1);
              setTab("saved");
            }}
            onStatusChange={setStatus}
            onDurationChange={setDuration}
            onTestModeChange={setIsTestMode}
            hasScript={script.trim().length > 0}
            selectedInput={selectedInput}
            selectedOutput={selectedOutput}
            enhancerEnabled={enhancerEnabled}
            monitorMuted={monitorMuted}
            onMonitorMutedChange={handleMonitorChange}
            screenEnabled={screenEnabled}
            compact={isLive}
          />
        </div>
      )}

      {tab === "convert" && !isLive && <WebmToMp4Converter />}

      {tab === "settings" && !isLive && (
        <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="mb-4 text-base font-semibold">إعدادات الصوت</h2>
          <AudioSettings
            selectedInput={selectedInput}
            selectedOutput={selectedOutput}
            onInputChange={setSelectedInput}
            onOutputChange={setSelectedOutput}
            enhancerEnabled={enhancerEnabled}
            onEnhancerChange={handleEnhancerChange}
            monitorMuted={monitorMuted}
            onMonitorMutedChange={handleMonitorChange}
            screenEnabled={screenEnabled}
            onScreenChange={handleScreenChange}
            disabled={isLive}
            isLive={isLive}
          />
        </div>
      )}

      {tab === "saved" && !isLive && <RecordingsList refreshKey={refreshKey} outputDeviceId={selectedOutput} />}
    </div>
  );
}
