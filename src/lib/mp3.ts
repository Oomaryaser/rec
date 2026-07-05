// eslint-disable-next-line @typescript-eslint/no-require-imports
const lamejs = require("lamejs");

function floatTo16BitPCM(float32: Float32Array): Int16Array {
  const out = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return out;
}

const yieldToMain = () => new Promise<void>((r) => setTimeout(r, 0));

export async function convertBlobToMp3(
  blob: Blob,
  bitrate = 192,
  onProgress?: (pct: number) => void
): Promise<Blob> {
  const arrayBuffer = await blob.arrayBuffer();
  const ctx = new AudioContext();
  let audioBuffer: AudioBuffer;
  try {
    audioBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
  } finally {
    await ctx.close();
  }

  const channels = Math.min(audioBuffer.numberOfChannels, 2);
  const sampleRate = audioBuffer.sampleRate;
  const encoder = new lamejs.Mp3Encoder(channels, sampleRate, bitrate);

  const left = floatTo16BitPCM(audioBuffer.getChannelData(0));
  const right =
    channels > 1
      ? floatTo16BitPCM(audioBuffer.getChannelData(1))
      : left;

  const blockSize = 1152;
  const mp3Chunks: Int8Array[] = [];
  const totalBlocks = Math.ceil(left.length / blockSize);

  for (let i = 0; i < left.length; i += blockSize) {
    const leftChunk = left.subarray(i, i + blockSize);
    const rightChunk = right.subarray(i, i + blockSize);
    const buf =
      channels > 1
        ? encoder.encodeBuffer(leftChunk, rightChunk)
        : encoder.encodeBuffer(leftChunk);
    if (buf.length > 0) mp3Chunks.push(buf);

    const blockIndex = Math.floor(i / blockSize);
    if (blockIndex % 200 === 0) {
      onProgress?.(Math.round((blockIndex / totalBlocks) * 100));
      await yieldToMain();
    }
  }

  const end = encoder.flush();
  if (end.length > 0) mp3Chunks.push(end);
  onProgress?.(100);

  return new Blob(mp3Chunks as BlobPart[], { type: "audio/mpeg" });
}

/** هل الملف كبير جداً لتحويل MP3 بأمان؟ */
export function isLargeRecording(durationSec: number, blobSize: number): boolean {
  return durationSec > 600 || blobSize > 80 * 1024 * 1024;
}
