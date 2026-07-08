const ENHANCER_STORAGE_KEY = "audio-recorder-enhancer-enabled";

const RNNOISE_WORKLET_URL = "/rnnoise/rnnoise.worklet.js";
const RNNOISE_WASM_URL = "/rnnoise/rnnoise.wasm";

let registeredContext: AudioContext | null = null;

type RNNoiseModule = typeof import("simple-rnnoise-wasm");

let rnnoiseModulePromise: Promise<RNNoiseModule> | null = null;

function loadRNNoiseModule(): Promise<RNNoiseModule> {
  if (!rnnoiseModulePromise) {
    rnnoiseModulePromise = import("simple-rnnoise-wasm");
  }
  return rnnoiseModulePromise;
}

export function getEnhancerEnabled(): boolean {
  if (typeof window === "undefined") return true;
  const saved = localStorage.getItem(ENHANCER_STORAGE_KEY);
  if (saved === null) return true;
  return saved === "true";
}

export function saveEnhancerEnabled(enabled: boolean) {
  localStorage.setItem(ENHANCER_STORAGE_KEY, String(enabled));
}

export interface AudioEnhancerChain {
  outputStream: MediaStream;
  analyser: AnalyserNode;
  audioContext: AudioContext;
  dispose: () => void;
}

async function ensureRNNoiseLoaded(audioContext: AudioContext): Promise<void> {
  const { RNNoiseNode, rnnoise_loadAssets } = await loadRNNoiseModule();

  if (RNNoiseNode.ready && registeredContext === audioContext) return;

  const assets = rnnoise_loadAssets({
    scriptSrc: RNNOISE_WORKLET_URL,
    moduleSrc: RNNOISE_WASM_URL,
  });

  await RNNoiseNode.register(audioContext, assets);
  registeredContext = audioContext;
}

/** تحميل مسبق لعزل الضوضاء — يُسرّع بدء التسجيل */
export async function preloadNoiseSuppression(): Promise<void> {
  if (typeof window === "undefined") return;
  const ctx = new AudioContext();
  try {
    await ensureRNNoiseLoaded(ctx);
  } finally {
    await ctx.close();
  }
}

async function createProcessingContext(): Promise<AudioContext> {
  const ctx = new AudioContext();
  await ctx.resume();
  return ctx;
}

export async function createAudioEnhancer(
  rawStream: MediaStream,
  enabled: boolean
): Promise<AudioEnhancerChain> {
  const audioContext = await createProcessingContext();
  const source = audioContext.createMediaStreamSource(rawStream);
  const analyser = audioContext.createAnalyser();
  analyser.fftSize = 2048;
  analyser.smoothingTimeConstant = 0;

  const destination = audioContext.createMediaStreamDestination();
  const monitorSink = audioContext.createGain();
  monitorSink.gain.value = 0;
  monitorSink.connect(audioContext.destination);

  let disposeExtra: (() => void) | null = null;

  if (!enabled) {
    source.connect(destination);
    source.connect(analyser);
    analyser.connect(monitorSink);
  } else {
    try {
      const { RNNoiseNode } = await loadRNNoiseModule();
      await ensureRNNoiseLoaded(audioContext);

      const rnnoise = new RNNoiseNode(audioContext);
      rnnoise.update(true);

      const dry = audioContext.createGain();
      dry.gain.value = 1;
      const wet = audioContext.createGain();
      wet.gain.value = 0.35;

      source.connect(dry);
      source.connect(rnnoise);
      rnnoise.connect(wet);
      dry.connect(destination);
      wet.connect(destination);
      rnnoise.connect(analyser);
      analyser.connect(monitorSink);

      disposeExtra = () => rnnoise.update(false);
    } catch {
      source.connect(destination);
      source.connect(analyser);
      analyser.connect(monitorSink);
    }
  }

  const outputStream = destination.stream;
  if (outputStream.getAudioTracks().length === 0) {
    throw new Error("no-audio-track");
  }

  return {
    outputStream,
    analyser,
    audioContext,
    dispose: () => {
      disposeExtra?.();
      audioContext.close().catch(() => {});
    },
  };
}
