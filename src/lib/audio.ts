export const HIGH_QUALITY_AUDIO_CONSTRAINTS: MediaTrackConstraints = {
  echoCancellation: false,
  noiseSuppression: false,
  autoGainControl: false,
  channelCount: 1,
  sampleRate: { ideal: 48000 },
};

export const AUDIO_RECORD_BITRATE = 320_000;

const MIME_CANDIDATES = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/ogg;codecs=opus",
  "audio/mp4",
];

export function getBestMimeType(): string {
  if (typeof MediaRecorder === "undefined") return "audio/webm";
  return MIME_CANDIDATES.find((type) => MediaRecorder.isTypeSupported(type)) ?? "audio/webm";
}

export function createMediaRecorder(
  stream: MediaStream,
  mimeType: string,
  options?: { videoBitsPerSecond?: number }
): MediaRecorder {
  const withVideo = mimeType.startsWith("video/");
  const fullOptions: MediaRecorderOptions = {
    mimeType,
    audioBitsPerSecond: AUDIO_RECORD_BITRATE,
    ...(withVideo && options?.videoBitsPerSecond
      ? { videoBitsPerSecond: options.videoBitsPerSecond }
      : {}),
  };

  try {
    return new MediaRecorder(stream, fullOptions);
  } catch {
    try {
      return new MediaRecorder(stream, { mimeType });
    } catch {
      return new MediaRecorder(stream);
    }
  }
}

export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}

export const QUICK_TEST_SECONDS = 10;

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getExtensionFromMime(mimeType: string): string {
  if (mimeType.startsWith("video/")) {
    if (mimeType.includes("mp4")) return "mp4";
    return "webm";
  }
  if (mimeType.includes("webm")) return "webm";
  if (mimeType.includes("ogg")) return "ogg";
  if (mimeType.includes("mp4")) return "m4a";
  return "webm";
}
