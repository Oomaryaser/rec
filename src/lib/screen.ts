const SCREEN_STORAGE_KEY = "audio-recorder-screen-enabled";

export const HIGH_QUALITY_SCREEN_CONSTRAINTS: MediaTrackConstraints = {
  width: { ideal: 1920, max: 3840 },
  height: { ideal: 1080, max: 2160 },
  frameRate: { ideal: 60, max: 60 },
};

const VIDEO_MIME_CANDIDATES = [
  "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
  "video/mp4;codecs=avc1,mp4a.40.2",
  "video/mp4",
  "video/webm;codecs=vp9,opus",
  "video/webm;codecs=vp8,opus",
  "video/webm",
];

export const HIGH_QUALITY_VIDEO_BITRATE = 12_000_000;

export function getScreenRecordingEnabled(): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem(SCREEN_STORAGE_KEY) === "true";
}

export function saveScreenRecordingEnabled(enabled: boolean) {
  localStorage.setItem(SCREEN_STORAGE_KEY, String(enabled));
}

export function getBestVideoMimeType(): string {
  if (typeof MediaRecorder === "undefined") return "video/webm";
  return (
    VIDEO_MIME_CANDIDATES.find((type) => MediaRecorder.isTypeSupported(type)) ??
    "video/webm"
  );
}

export function isVideoMimeType(mimeType: string): boolean {
  return mimeType.startsWith("video/");
}

export async function captureScreen(): Promise<MediaStream> {
  return navigator.mediaDevices.getDisplayMedia({
    video: HIGH_QUALITY_SCREEN_CONSTRAINTS,
    audio: false,
    preferCurrentTab: false,
    selfBrowserSurface: "include",
    systemAudio: "exclude",
  } as DisplayMediaStreamOptions);
}

export function combineScreenAndAudio(
  screenStream: MediaStream,
  audioStream: MediaStream
): MediaStream {
  const combined = new MediaStream();
  screenStream.getVideoTracks().forEach((track) => combined.addTrack(track));
  audioStream.getAudioTracks().forEach((track) => combined.addTrack(track));
  return combined;
}

export function stopStream(stream: MediaStream | null) {
  stream?.getTracks().forEach((track) => track.stop());
}
