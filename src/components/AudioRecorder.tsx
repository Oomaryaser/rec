"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  formatDuration,
  getBestMimeType,
  getExtensionFromMime,
  formatFileSize,
  QUICK_TEST_SECONDS,
  AUDIO_RECORD_BITRATE,
  createMediaRecorder,
} from "@/lib/audio";
import {
  applyAudioOutput,
  buildAudioConstraints,
} from "@/lib/devices";
import { createAudioEnhancer, type AudioEnhancerChain } from "@/lib/audioEnhancer";
import { convertBlobToMp3, isLargeRecording } from "@/lib/mp3";
import {
  captureScreen,
  combineScreenAndAudio,
  getBestVideoMimeType,
  HIGH_QUALITY_VIDEO_BITRATE,
  stopStream,
} from "@/lib/screen";
import { ensureMp4Blob, type ConvertProgress } from "@/lib/webmToMp4";
import AudioPlayer from "@/components/AudioPlayer";
import ScreenPreview from "@/components/ScreenPreview";
import WaveformVisualizer from "@/components/WaveformVisualizer";

export type RecorderStatus = "idle" | "recording" | "paused" | "preview";

interface AudioRecorderProps {
  onSaved?: () => void;
  onStatusChange?: (status: RecorderStatus) => void;
  onDurationChange?: (duration: number) => void;
  onTestModeChange?: (isTest: boolean) => void;
  hasScript?: boolean;
  selectedInput: string;
  selectedOutput: string;
  enhancerEnabled: boolean;
  monitorMuted: boolean;
  onMonitorMutedChange: (muted: boolean) => void;
  screenEnabled?: boolean;
  compact?: boolean;
}

export default function AudioRecorder({
  onSaved,
  onStatusChange,
  onDurationChange,
  onTestModeChange,
  hasScript = false,
  selectedInput,
  selectedOutput,
  enhancerEnabled,
  monitorMuted,
  onMonitorMutedChange,
  screenEnabled = false,
  compact = false,
}: AudioRecorderProps) {
  const [status, setStatus] = useState<RecorderStatus>("idle");
  const [isTestMode, setIsTestMode] = useState(false);
  const [duration, setDuration] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [mimeType, setMimeType] = useState("");
  const [recordingName, setRecordingName] = useState("");
  const [saving, setSaving] = useState(false);
  const [converting, setConverting] = useState(false);
  const [convertProgress, setConvertProgress] = useState(0);
  const [convertMessage, setConvertMessage] = useState("");
  const [downloadingMp4, setDownloadingMp4] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [initializingEnhancer, setInitializingEnhancer] = useState(false);
  const [isVideoRecording, setIsVideoRecording] = useState(false);
  const [screenPreviewStream, setScreenPreviewStream] = useState<MediaStream | null>(null);
  const monitorMutedRef = useRef(monitorMuted);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const rawStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const enhancerRef = useRef<AudioEnhancerChain | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const monitorRef = useRef<HTMLAudioElement | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef(0);
  const pausedDurationRef = useRef(0);
  const animFrameRef = useRef<number | null>(null);
  const testTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTestModeRef = useRef(false);
  const isLiveRef = useRef(false);
  const contextKeepAliveRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const visibilityHandlerRef = useRef<(() => void) | null>(null);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);

  const setTestMode = useCallback(
    (value: boolean) => {
      isTestModeRef.current = value;
      setIsTestMode(value);
      onTestModeChange?.(value);
    },
    [onTestModeChange]
  );

  const stopMonitor = useCallback(() => {
    if (monitorRef.current) {
      monitorRef.current.pause();
      monitorRef.current.srcObject = null;
      monitorRef.current = null;
    }
  }, []);

  const startMonitor = useCallback(
    async (stream: MediaStream, muted = monitorMutedRef.current) => {
      stopMonitor();
      if (!selectedOutput || muted) return;

      const monitor = new Audio();
      monitor.srcObject = stream;
      monitor.volume = 1;
      try {
        await applyAudioOutput(monitor, selectedOutput);
        await monitor.play();
        monitorRef.current = monitor;
      } catch {
        // monitoring is optional
      }
    },
    [selectedOutput, stopMonitor]
  );

  useEffect(() => {
    isLiveRef.current = status === "recording" || status === "paused";
  }, [status]);

  useEffect(() => {
    monitorMutedRef.current = monitorMuted;
    if (!isLiveRef.current) return;
    if (monitorMuted) {
      stopMonitor();
    } else if (streamRef.current) {
      startMonitor(streamRef.current, false);
    }
  }, [monitorMuted, startMonitor, stopMonitor]);

  const cleanup = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (testTimeoutRef.current) clearTimeout(testTimeoutRef.current);
    testTimeoutRef.current = null;
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    if (contextKeepAliveRef.current) clearInterval(contextKeepAliveRef.current);
    contextKeepAliveRef.current = null;
    if (visibilityHandlerRef.current) {
      document.removeEventListener("visibilitychange", visibilityHandlerRef.current);
      visibilityHandlerRef.current = null;
    }
    stopMonitor();
    stopStream(screenStreamRef.current);
    screenStreamRef.current = null;
    setScreenPreviewStream(null);
    streamRef.current = null;
    rawStreamRef.current?.getTracks().forEach((t) => t.stop());
    rawStreamRef.current = null;
    enhancerRef.current?.dispose();
    enhancerRef.current = null;
    setAnalyser(null);
  }, [stopMonitor]);

  useEffect(() => {
    onStatusChange?.(status);
  }, [status, onStatusChange]);

  useEffect(() => {
    onDurationChange?.(duration);
  }, [duration, onDurationChange]);

  useEffect(() => {
    return () => {
      cleanup();
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [cleanup, audioUrl]);

  const prepareNewSession = () => {
    cleanup();
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(null);
    setAudioBlob(null);
    setDuration(0);
    setRecordingName("");
    setIsVideoRecording(false);
    setStatus("idle");
    chunksRef.current = [];
  };

  const startRecording = async (testMode = false) => {
    if (screenEnabled && testMode) return;

    setError(null);
    prepareNewSession();
    setTestMode(testMode);
    const withScreen = screenEnabled;

    try {
      let screenStream: MediaStream | null = null;
      if (withScreen) {
        screenStream = await captureScreen();
        screenStreamRef.current = screenStream;
        setScreenPreviewStream(screenStream);
        setIsVideoRecording(true);

        const videoTrack = screenStream.getVideoTracks()[0];
        if (videoTrack) {
          videoTrack.onended = () => stopRecording();
        }
      }

      const rawStream = await navigator.mediaDevices.getUserMedia({
        audio: buildAudioConstraints(selectedInput, enhancerEnabled),
      });
      rawStreamRef.current = rawStream;

      setInitializingEnhancer(enhancerEnabled);
      const chain = await createAudioEnhancer(rawStream, enhancerEnabled);
      setInitializingEnhancer(false);
      enhancerRef.current = chain;
      streamRef.current = chain.outputStream;
      setAnalyser(chain.analyser);

      contextKeepAliveRef.current = setInterval(() => {
        if (chain.audioContext.state === "suspended") {
          chain.audioContext.resume().catch(() => {});
        }
      }, 500);

      const onVisibility = () => {
        if (document.visibilityState === "visible") {
          chain.audioContext.resume().catch(() => {});
        }
      };
      visibilityHandlerRef.current = onVisibility;
      document.addEventListener("visibilitychange", onVisibility);

      await startMonitor(chain.outputStream, monitorMutedRef.current);

      const recordStream = withScreen
        ? combineScreenAndAudio(screenStream!, chain.outputStream)
        : chain.outputStream;

      if (recordStream.getAudioTracks().length === 0) {
        throw new Error("no-audio-track");
      }

      const selectedMime = withScreen ? getBestVideoMimeType() : getBestMimeType();
      setMimeType(selectedMime);

      const recorder = createMediaRecorder(recordStream, selectedMime, {
        videoBitsPerSecond: withScreen ? HIGH_QUALITY_VIDEO_BITRATE : undefined,
      });

      chunksRef.current = [];

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: selectedMime });
        if (blob.size === 0) {
          setError("التسجيل فارغ — تحقق من الميكروفون وحاول مرة أخرى");
          setStatus("idle");
          cleanup();
          return;
        }
        const url = URL.createObjectURL(blob);
        if (audioUrl) URL.revokeObjectURL(audioUrl);
        setAudioBlob(blob);
        setAudioUrl(url);
        setStatus("preview");
        cleanup();
      };

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      mediaRecorderRef.current = recorder;
      recorder.start(1000);
      startTimeRef.current = Date.now();
      pausedDurationRef.current = 0;
      setDuration(0);
      setStatus("recording");

      timerRef.current = setInterval(() => {
        const elapsed =
          (Date.now() - startTimeRef.current - pausedDurationRef.current) / 1000;
        setDuration(elapsed);

        if (testMode && elapsed >= QUICK_TEST_SECONDS) {
          stopRecording();
        }
      }, 100);

      if (testMode) {
        testTimeoutRef.current = setTimeout(() => {
          stopRecording();
        }, QUICK_TEST_SECONDS * 1000);
      }
    } catch (err) {
      setInitializingEnhancer(false);
      setTestMode(false);
      setIsVideoRecording(false);
      stopStream(screenStreamRef.current);
      screenStreamRef.current = null;
      setScreenPreviewStream(null);
      const code = err instanceof Error ? err.message : "";
      setError(
        code === "no-audio-track"
          ? "لم يُكتشف صوت من الميكروفون — تحقق من الجهاز والإذن"
          : withScreen
            ? "تعذّر تسجيل الشاشة. تأكد من اختيار نافذة أو شاشة ومنح الإذن."
            : enhancerEnabled
              ? "تعذّر تشغيل عزل الضوضاء. جرّب إيقاف المحسّن أو تحقق من إذن الميكروفون."
              : "تعذّر الوصول للميكروفون. تأكد من منح الإذن واختيار جهاز إدخال صحيح."
      );
    }
  };

  const startQuickTest = () => startRecording(true);

  const pauseRecording = () => {
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.pause();
      pausedDurationRef.current += Date.now() - startTimeRef.current;
      if (timerRef.current) clearInterval(timerRef.current);
      monitorRef.current?.pause();
      setStatus("paused");
    }
  };

  const resumeRecording = () => {
    if (mediaRecorderRef.current?.state === "paused") {
      mediaRecorderRef.current.resume();
      startTimeRef.current = Date.now();
      monitorRef.current?.play().catch(() => {});
      timerRef.current = setInterval(() => {
        setDuration(
          (Date.now() - startTimeRef.current - pausedDurationRef.current) / 1000
        );
      }, 100);
      setStatus("recording");
    }
  };

  const stopRecording = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === "inactive") return;
    try {
      recorder.requestData();
    } catch {
      // optional API
    }
    recorder.stop();
  };

  const resetRecording = () => {
    cleanup();
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(null);
    setAudioBlob(null);
    setDuration(0);
    setRecordingName("");
    setStatus("idle");
    setTestMode(false);
    setIsVideoRecording(false);
    chunksRef.current = [];
  };

  const downloadInstant = async () => {
    if (!audioBlob || !audioUrl) return;
    setError(null);

    const name = recordingName.trim() || `تسجيل-${Date.now()}`;
    const currentMime = mimeType || audioBlob.type;

    // تسجيل شاشة (أو فيديو): نزّل دائماً كـ MP4
    if (isVideoRecording || currentMime.startsWith("video/")) {
      setDownloadingMp4(true);
      setConvertProgress(0);
      setConvertMessage("جاري تجهيز MP4...");
      try {
        const onProgress = (p: ConvertProgress) => {
          setConvertProgress(p.progress);
          setConvertMessage(p.message);
        };
        const { blob: mp4Blob } = await ensureMp4Blob(audioBlob, currentMime, onProgress);
        const url = URL.createObjectURL(mp4Blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${name}.mp4`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      } catch {
        setError("فشل تجهيز MP4 — حاول مرة أخرى أو استخدم تبويب التحويل");
      } finally {
        setDownloadingMp4(false);
        setConvertProgress(0);
        setConvertMessage("");
      }
      return;
    }

    // صوت فقط: التحميل الفوري بالصيغة الأصلية
    const ext = getExtensionFromMime(currentMime);
    const a = document.createElement("a");
    a.href = audioUrl;
    a.download = `${name}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const downloadAsMp3 = async () => {
    if (!audioBlob || isVideoRecording) return;
    setConverting(true);
    setConvertProgress(0);
    setError(null);
    try {
      const mp3Blob = await convertBlobToMp3(audioBlob, 192, setConvertProgress);
      const name = recordingName.trim() || `تسجيل-${Date.now()}`;
      const url = URL.createObjectURL(mp3Blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${name}.mp3`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      setError("فشل تحويل MP3 — استخدم «تحميل فوري» لحفظ التسجيل الآن");
    } finally {
      setConverting(false);
      setConvertProgress(0);
    }
  };

  const saveToServer = async () => {
    if (!audioBlob) return;
    setSaving(true);
    setError(null);
    try {
      const name = recordingName.trim() || `تسجيل-${Date.now()}`;
      let blobToSave = audioBlob;
      let mimeToSave = mimeType || audioBlob.type;

      if (isVideoRecording || mimeToSave.startsWith("video/")) {
        setDownloadingMp4(true);
        const { blob, mimeType: outMime } = await ensureMp4Blob(
          audioBlob,
          mimeToSave,
          (p) => {
            setConvertProgress(p.progress);
            setConvertMessage(p.message);
          }
        );
        blobToSave = blob;
        mimeToSave = outMime;
        setDownloadingMp4(false);
        setConvertProgress(0);
        setConvertMessage("");
      }

      const ext = getExtensionFromMime(mimeToSave);
      const formData = new FormData();
      formData.append("audio", blobToSave, `${name}.${ext}`);
      formData.append("name", name);
      formData.append("duration", String(duration));
      formData.append("mimeType", mimeToSave);

      const res = await fetch("/api/recordings", { method: "POST", body: formData });
      if (!res.ok) throw new Error("server");
      resetRecording();
      onSaved?.();
    } catch {
      setDownloadingMp4(false);
      setConvertProgress(0);
      setConvertMessage("");
      setError("فشل الحفظ على السيرفر — استخدم «تحميل MP4» فوراً لحفظ التسجيل على جهازك");
    } finally {
      setSaving(false);
    }
  };

  const isLive = status === "recording" || status === "paused";
  const testRemaining = Math.max(0, QUICK_TEST_SECONDS - duration);

  return (
    <div
      className={`w-full rounded-xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900 ${
        compact ? "p-4" : "p-6"
      } ${isLive && compact ? "sticky bottom-0 z-20 shadow-lg" : ""}`}
    >
      <div className={`flex items-center justify-between ${compact ? "mb-3" : "mb-6"}`}>
        <div>
          <h2 className={`font-semibold text-zinc-900 dark:text-zinc-100 ${compact ? "text-sm" : "text-lg"}`}>
            {isTestMode && isLive
              ? "اختبار سريع"
              : screenEnabled || isVideoRecording
                ? "تسجيل شاشة وصوت"
                : "تسجيل صوتي"}
          </h2>
          {!compact && (
            <p className="text-sm text-zinc-500">
              {isTestMode && isLive
                ? `تجربة ${QUICK_TEST_SECONDS} ثوانٍ مع السكريبت`
                : screenEnabled || isVideoRecording
                  ? `1080p · 60fps · 12Mbps${enhancerEnabled ? " · عزل AI" : ""}${hasScript && status === "idle" ? " · السكريبت جاهز" : ""}`
                  : `48kHz · 320kbps · MP3${enhancerEnabled ? " · عزل AI" : " · صوت خام"}${hasScript && status === "idle" ? " · السكريبت جاهز" : ""}`}
            </p>
          )}
        </div>
        <div className="text-end">
          <div
            className={`font-mono font-bold tabular-nums ${compact ? "text-2xl" : "text-3xl"} ${
              isTestMode && isLive ? "text-amber-500" : "text-zinc-800 dark:text-zinc-200"
            }`}
          >
            {isTestMode && isLive ? formatDuration(testRemaining) : formatDuration(duration)}
          </div>
          {isTestMode && isLive && (
            <p className="text-xs text-zinc-400">متبقي من الاختبار</p>
          )}
        </div>
      </div>

      {initializingEnhancer && (
        <p className="mb-3 text-center text-xs text-violet-600 dark:text-violet-400">
          جاري تحميل عزل الضوضاء...
        </p>
      )}

      {!compact && isLive && (
        <p className="mb-3 text-xs text-zinc-400">
          {isVideoRecording
            ? "يُسجَّل الشاشة مع صوت الميكروفون — أوقف المشاركة من المتصفح لإنهاء التسجيل"
            : isTestMode
              ? `اختبار ${QUICK_TEST_SECONDS} ثوانٍ${monitorMuted ? " · المخرج صامت" : " · تسمع صوتك على المخرج"}`
              : monitorMuted
                ? "التسجيل يعمل — المخرج صامت حتى لا يشوّش عليك"
                : "تسجّل وتسمع صوتك مباشرة على المخرج المختار"}
        </p>
      )}

      <ScreenPreview
        stream={screenPreviewStream}
        isActive={isLive && isVideoRecording}
        isPaused={status === "paused"}
      />

      <WaveformVisualizer
        analyser={analyser}
        isActive={isLive}
        isPaused={status === "paused"}
      />

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-center gap-3">
        {status === "idle" && (
          <>
            <button
              onClick={() => startRecording(false)}
              disabled={!selectedInput || initializingEnhancer}
              className="flex items-center gap-2 rounded-xl bg-red-600 px-8 py-3 text-sm font-medium text-white transition hover:bg-red-700 active:scale-95 disabled:opacity-50"
            >
              <span className="h-3 w-3 rounded-full bg-white" />
              {screenEnabled ? "بدء تسجيل الشاشة" : "بدء التسجيل"}
            </button>
            {hasScript && !screenEnabled && (
              <button
                onClick={startQuickTest}
                disabled={!selectedInput || initializingEnhancer}
                className="flex items-center gap-2 rounded-xl border-2 border-amber-400 bg-amber-50 px-6 py-3 text-sm font-medium text-amber-800 transition hover:bg-amber-100 active:scale-95 disabled:opacity-50 dark:bg-amber-950 dark:text-amber-200 dark:hover:bg-amber-900"
              >
                <span className="font-mono text-xs font-bold">10ث</span>
                اختبار سريع
              </button>
            )}
          </>
        )}

        {status === "recording" && !isTestMode && (
          <>
            <button
              onClick={pauseRecording}
              className="rounded-xl border border-zinc-300 px-6 py-3 text-sm font-medium transition hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
            >
              إيقاف مؤقت
            </button>
            <button
              onClick={stopRecording}
              className="flex items-center gap-2 rounded-xl bg-zinc-900 px-8 py-3 text-sm font-medium text-white transition hover:bg-zinc-700 active:scale-95 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
            >
              <span className="h-3 w-3 rounded-sm bg-red-500" />
              إنهاء
            </button>
          </>
        )}

        {status === "recording" && isTestMode && (
          <button
            onClick={stopRecording}
            className="rounded-xl border border-amber-300 px-6 py-3 text-sm font-medium text-amber-700 transition hover:bg-amber-50 dark:border-amber-700 dark:text-amber-300 dark:hover:bg-amber-950"
          >
            إيقاف الاختبار
          </button>
        )}

        {status === "paused" && (
          <>
            <button
              onClick={resumeRecording}
              className="flex items-center gap-2 rounded-xl bg-red-600 px-6 py-3 text-sm font-medium text-white transition hover:bg-red-700"
            >
              متابعة
            </button>
            <button
              onClick={stopRecording}
              className="rounded-xl border border-zinc-300 px-6 py-3 text-sm font-medium transition hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
            >
              إنهاء
            </button>
          </>
        )}
      </div>

      {status === "preview" && audioUrl && audioBlob && (
        <div className="mt-6 space-y-4 border-t border-zinc-100 pt-6 dark:border-zinc-800">
          {isTestMode && (
            <div className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">
              اكتمل الاختبار — استمع للنتيجة وتأكد من جودة الصوت وسرعة السكريبت
            </div>
          )}

          {!isTestMode && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 dark:border-emerald-900 dark:bg-emerald-950">
              <p className="text-sm font-medium text-emerald-800 dark:text-emerald-200">
                التسجيل جاهز — {formatDuration(duration)} · {formatFileSize(audioBlob.size)}
              </p>
              <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-300">
                {isVideoRecording
                  ? "اضغط «تحميل MP4» — الملف يُنزَّل مباشرة بصيغة MP4"
                  : "اضغط «تحميل فوري» الآن قبل أي شيء — لا تضغط تسجيل جديد!"}
              </p>
            </div>
          )}

          {!isVideoRecording ? (
            <AudioPlayer
              src={audioUrl}
              outputDeviceId={selectedOutput}
              className="w-full"
            />
          ) : (
            <video
              src={audioUrl}
              controls
              className="w-full rounded-xl bg-black"
            />
          )}

          {!isTestMode && (
            <input
              type="text"
              value={recordingName}
              onChange={(e) => setRecordingName(e.target.value)}
              placeholder="اسم التسجيل (اختياري)"
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm outline-none focus:border-red-400 focus:ring-2 focus:ring-red-100 dark:border-zinc-700 dark:bg-zinc-800 dark:focus:ring-red-900"
            />
          )}

          {(converting || downloadingMp4) && convertProgress > 0 && (
            <div className="space-y-1">
              <div className="h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-700">
                <div
                  className="h-full bg-blue-500 transition-all"
                  style={{ width: `${convertProgress}%` }}
                />
              </div>
              <p className="text-center text-xs text-zinc-500">
                {downloadingMp4
                  ? convertMessage || `جاري تجهيز MP4... ${convertProgress}%`
                  : `جاري تحويل MP3... ${convertProgress}%`}
              </p>
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            {isTestMode ? (
              <>
                <button
                  onClick={startQuickTest}
                  className="flex-1 rounded-xl border-2 border-amber-400 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800 transition hover:bg-amber-100 dark:bg-amber-950 dark:text-amber-200"
                >
                  إعادة الاختبار
                </button>
                <button
                  onClick={() => {
                    resetRecording();
                    startRecording(false);
                  }}
                  className="flex-1 rounded-xl bg-red-600 px-4 py-3 text-sm font-medium text-white transition hover:bg-red-700"
                >
                  ابدأ التسجيل الكامل
                </button>
                <button
                  onClick={resetRecording}
                  className="rounded-xl border border-zinc-300 px-4 py-3 text-sm font-medium transition hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
                >
                  تجاهل
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={downloadInstant}
                  disabled={downloadingMp4 || converting}
                  className="w-full rounded-xl bg-emerald-600 px-4 py-4 text-base font-bold text-white shadow-lg transition hover:bg-emerald-700 active:scale-[0.98] disabled:opacity-50"
                >
                  {downloadingMp4
                    ? `جاري تجهيز MP4... ${convertProgress}%`
                    : isVideoRecording
                      ? "⚡ تحميل MP4"
                      : "⚡ تحميل فوري — احفظ الآن"}
                </button>
                <button
                  onClick={downloadAsMp3}
                  disabled={converting || isLargeRecording(duration, audioBlob.size) || isVideoRecording}
                  className="flex-1 rounded-xl bg-blue-600 px-4 py-3 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-50"
                  title={
                    isVideoRecording
                      ? "تحويل MP3 غير متاح لتسجيلات الشاشة"
                      : isLargeRecording(duration, audioBlob.size)
                        ? "التسجيل طويل — استخدم التحميل الفوري"
                        : undefined
                  }
                >
                  {converting ? `تحويل MP3 ${convertProgress}%` : "تحميل MP3"}
                </button>
                <button
                  onClick={saveToServer}
                  disabled={saving}
                  className="flex-1 rounded-xl border border-emerald-600 px-4 py-3 text-sm font-medium text-emerald-700 transition hover:bg-emerald-50 disabled:opacity-50 dark:text-emerald-300 dark:hover:bg-emerald-950"
                >
                  {saving ? "جاري الحفظ..." : "حفظ على السيرفر"}
                </button>
                <button
                  onClick={resetRecording}
                  className="rounded-xl border border-zinc-300 px-4 py-3 text-sm font-medium text-zinc-500 transition hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
                >
                  تسجيل جديد
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
