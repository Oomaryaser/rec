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
  const ctx = new AudioContext({ sampleRate: 48000 });
  try {
    await ensureRNNoiseLoaded(ctx);
  } finally {
    await ctx.close();
  }
}

function createNoiseGate(
  audioContext: AudioContext,
  threshold = 0.012,
  attack = 0.01,
  release = 0.15
): { input: GainNode; output: GainNode; dispose: () => void } {
  const input = audioContext.createGain();
  const output = audioContext.createGain();
  const levelAnalyser = audioContext.createAnalyser();
  levelAnalyser.fftSize = 512;
  levelAnalyser.smoothingTimeConstant = 0.4;

  input.connect(levelAnalyser);
  input.connect(output);

  const data = new Uint8Array(levelAnalyser.fftSize);
  let gateOpen = false;
  let rafId = 0;

  const tick = () => {
    levelAnalyser.getByteTimeDomainData(data);
    let sum = 0;
    for (let i = 0; i < data.length; i++) {
      const v = (data[i] - 128) / 128;
      sum += v * v;
    }
    const rms = Math.sqrt(sum / data.length);
    const now = audioContext.currentTime;

    if (rms > threshold) {
      output.gain.setTargetAtTime(1, now, attack);
      gateOpen = true;
    } else if (gateOpen) {
      output.gain.setTargetAtTime(0.0001, now, release);
      gateOpen = false;
    }

    rafId = requestAnimationFrame(tick);
  };

  rafId = requestAnimationFrame(tick);

  return {
    input,
    output,
    dispose: () => cancelAnimationFrame(rafId),
  };
}

export async function createAudioEnhancer(
  rawStream: MediaStream,
  enabled: boolean
): Promise<AudioEnhancerChain> {
  const audioContext = new AudioContext({ sampleRate: 48000 });
  await audioContext.resume();

  const source = audioContext.createMediaStreamSource(rawStream);
  const analyser = audioContext.createAnalyser();
  analyser.fftSize = 2048;
  analyser.smoothingTimeConstant = 0;

  if (!enabled) {
    source.connect(analyser);
    const silentSink = audioContext.createGain();
    silentSink.gain.value = 0;
    analyser.connect(silentSink);
    silentSink.connect(audioContext.destination);

    return {
      outputStream: rawStream,
      analyser,
      audioContext,
      dispose: () => {
        audioContext.close().catch(() => {});
      },
    };
  }

  const { RNNoiseNode } = await loadRNNoiseModule();
  await ensureRNNoiseLoaded(audioContext);

  const rnnoise = new RNNoiseNode(audioContext);
  rnnoise.update(true);

  const highpass = audioContext.createBiquadFilter();
  highpass.type = "highpass";
  highpass.frequency.value = 100;
  highpass.Q.value = 0.9;

  const gate = createNoiseGate(audioContext, 0.01, 0.008, 0.12);

  const compressor = audioContext.createDynamicsCompressor();
  compressor.threshold.value = -22;
  compressor.knee.value = 18;
  compressor.ratio.value = 6;
  compressor.attack.value = 0.004;
  compressor.release.value = 0.18;

  const gain = audioContext.createGain();
  gain.gain.value = 1.25;

  const destination = audioContext.createMediaStreamDestination();

  source.connect(highpass);
  highpass.connect(rnnoise);
  rnnoise.connect(gate.input);
  gate.output.connect(compressor);
  compressor.connect(gain);
  gain.connect(analyser);
  gain.connect(destination);

  return {
    outputStream: destination.stream,
    analyser,
    audioContext,
    dispose: () => {
      rnnoise.update(false);
      gate.dispose();
      audioContext.close().catch(() => {});
    },
  };
}
