import { FFmpeg } from "@ffmpeg/ffmpeg";
import { fetchFile, toBlobURL } from "@ffmpeg/util";

export type ConvertPhase = "loading" | "converting" | "done" | "error";

export interface ConvertProgress {
  phase: ConvertPhase;
  progress: number;
  message: string;
}

let ffmpegInstance: FFmpeg | null = null;
let loadPromise: Promise<FFmpeg> | null = null;

const MAX_FILE_SIZE = 500 * 1024 * 1024;

async function loadFFmpeg(onProgress?: (p: ConvertProgress) => void): Promise<FFmpeg> {
  if (ffmpegInstance?.loaded) return ffmpegInstance;
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    onProgress?.({
      phase: "loading",
      progress: 5,
      message: "جاري تحميل محرك التحويل (أول مرة قد تأخذ دقيقة)...",
    });

    const ffmpeg = new FFmpeg();
    const baseURL = `${window.location.origin}/ffmpeg`;

    await ffmpeg.load({
      coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, "text/javascript"),
      wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, "application/wasm"),
    });

    ffmpegInstance = ffmpeg;
    onProgress?.({ phase: "loading", progress: 100, message: "المحرك جاهز" });
    return ffmpeg;
  })();

  try {
    return await loadPromise;
  } catch (err) {
    loadPromise = null;
    ffmpegInstance = null;
    throw err;
  }
}

export function isWebmFile(file: File): boolean {
  const name = file.name.toLowerCase();
  return (
    name.endsWith(".webm") ||
    file.type === "video/webm" ||
    file.type === "audio/webm"
  );
}

export function validateWebmFile(file: File): string | null {
  if (!isWebmFile(file)) return "يرجى اختيار ملف WebM فقط (.webm)";
  if (file.size > MAX_FILE_SIZE) return "الملف كبير جداً — الحد الأقصى 500 MB";
  if (file.size === 0) return "الملف فارغ";
  return null;
}

export function mp4OutputName(inputName: string): string {
  const base = inputName.replace(/\.webm$/i, "");
  return `${base || "converted"}.mp4`;
}

export async function convertWebmToMp4(
  file: File,
  onProgress?: (p: ConvertProgress) => void
): Promise<Blob> {
  const validation = validateWebmFile(file);
  if (validation) throw new Error(validation);

  const ffmpeg = await loadFFmpeg(onProgress);
  const inputName = "input.webm";
  const outputName = "output.mp4";

  onProgress?.({
    phase: "converting",
    progress: 0,
    message: "جاري قراءة الملف...",
  });

  await ffmpeg.writeFile(inputName, await fetchFile(file));

  const progressHandler = ({ progress }: { progress: number }) => {
    onProgress?.({
      phase: "converting",
      progress: Math.min(99, Math.round(progress * 100)),
      message: `جاري التحويل... ${Math.round(progress * 100)}%`,
    });
  };

  ffmpeg.on("progress", progressHandler);

  try {
    await ffmpeg.exec([
      "-i",
      inputName,
      "-map",
      "0:v?",
      "-map",
      "0:a?",
      "-c:v",
      "libx264",
      "-preset",
      "medium",
      "-crf",
      "18",
      "-c:a",
      "aac",
      "-b:a",
      "192k",
      "-movflags",
      "+faststart",
      "-y",
      outputName,
    ]);
  } finally {
    ffmpeg.off("progress", progressHandler);
    await ffmpeg.deleteFile(inputName).catch(() => {});
  }

  const data = await ffmpeg.readFile(outputName);
  await ffmpeg.deleteFile(outputName).catch(() => {});

  onProgress?.({ phase: "done", progress: 100, message: "اكتمل التحويل — جاهز للتحميل" });

  const bytes = data instanceof Uint8Array ? data : new TextEncoder().encode(String(data));
  return new Blob([new Uint8Array(bytes)], { type: "video/mp4" });
}
