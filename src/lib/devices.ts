export interface AudioDevice {
  deviceId: string;
  label: string;
}

const INPUT_STORAGE_KEY = "audio-recorder-input-device";
const OUTPUT_STORAGE_KEY = "audio-recorder-output-device";
const MONITOR_MUTED_KEY = "audio-recorder-monitor-muted";

export function supportsSinkId(): boolean {
  return typeof HTMLMediaElement !== "undefined" && "setSinkId" in HTMLMediaElement.prototype;
}

export async function requestAudioPermission(): Promise<boolean> {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((t) => t.stop());
    return true;
  } catch {
    return false;
  }
}

export async function getInputDevices(): Promise<AudioDevice[]> {
  if (!navigator.mediaDevices?.enumerateDevices) return [];

  const devices = await navigator.mediaDevices.enumerateDevices();
  return devices
    .filter((d) => d.kind === "audioinput")
    .map((d, i) => ({
      deviceId: d.deviceId,
      label: d.label || `ميكروفون ${i + 1}`,
    }));
}

export async function getOutputDevices(): Promise<AudioDevice[]> {
  if (!navigator.mediaDevices?.enumerateDevices) return [];

  const devices = await navigator.mediaDevices.enumerateDevices();
  const outputs = devices
    .filter((d) => d.kind === "audiooutput")
    .map((d, i) => ({
      deviceId: d.deviceId,
      label: d.label || `مخرج صوت ${i + 1}`,
    }));

  if (outputs.length === 0 && supportsSinkId()) {
    return [{ deviceId: "default", label: "الإخراج الافتراضي" }];
  }

  return outputs;
}

export async function loadAllAudioDevices() {
  await requestAudioPermission();
  const [inputs, outputs] = await Promise.all([
    getInputDevices(),
    getOutputDevices(),
  ]);
  return { inputs, outputs };
}

export function buildAudioConstraints(
  deviceId: string,
  enhancerEnabled = false
): MediaTrackConstraints {
  const base: MediaTrackConstraints = {
    echoCancellation: enhancerEnabled,
    noiseSuppression: enhancerEnabled,
    autoGainControl: enhancerEnabled,
    sampleRate: 48000,
    channelCount: 1,
  };

  if (deviceId) {
    return { ...base, deviceId: { exact: deviceId } };
  }
  return base;
}

export async function applyAudioOutput(
  element: HTMLMediaElement,
  deviceId: string
): Promise<void> {
  if (!deviceId || !supportsSinkId()) return;
  const media = element as HTMLMediaElement & {
    setSinkId: (id: string) => Promise<void>;
  };
  await media.setSinkId(deviceId);
}

export function getSavedInputDevice(): string {
  if (typeof window === "undefined") return "";
  return localStorage.getItem(INPUT_STORAGE_KEY) ?? "";
}

export function getSavedOutputDevice(): string {
  if (typeof window === "undefined") return "";
  return localStorage.getItem(OUTPUT_STORAGE_KEY) ?? "";
}

export function saveInputDevice(deviceId: string) {
  if (deviceId) localStorage.setItem(INPUT_STORAGE_KEY, deviceId);
  else localStorage.removeItem(INPUT_STORAGE_KEY);
}

export function saveOutputDevice(deviceId: string) {
  if (deviceId) localStorage.setItem(OUTPUT_STORAGE_KEY, deviceId);
  else localStorage.removeItem(OUTPUT_STORAGE_KEY);
}

export function getMonitorMuted(): boolean {
  if (typeof window === "undefined") return true;
  const saved = localStorage.getItem(MONITOR_MUTED_KEY);
  if (saved === null) return true;
  return saved === "true";
}

export function saveMonitorMuted(muted: boolean) {
  localStorage.setItem(MONITOR_MUTED_KEY, String(muted));
}

export function pickValidDevice(
  devices: AudioDevice[],
  savedId: string,
  currentId: string
): string {
  if (currentId && devices.some((d) => d.deviceId === currentId)) return currentId;
  if (savedId && devices.some((d) => d.deviceId === savedId)) return savedId;
  return devices[0]?.deviceId ?? "";
}
