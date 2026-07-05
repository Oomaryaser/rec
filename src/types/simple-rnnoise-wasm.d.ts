declare module "simple-rnnoise-wasm" {
  export class RNNoiseNode extends AudioWorkletNode {
    constructor(audioContext: AudioContext);
    static module: WebAssembly.Module | null;
    static scriptSrc: string | null;
    static ready: boolean;
    static register(
      audioContext: AudioContext,
      assetData?: [string | URL, Promise<WebAssembly.Module>]
    ): Promise<void>;
    onstatus: ((event: Event) => void) | null;
    update(keepalive?: boolean | "stat"): void;
  }

  export function rnnoise_loadAssets(options?: {
    scriptSrc?: string | URL;
    moduleSrc?: string | URL | BufferSource;
  }): [string | URL, Promise<WebAssembly.Module>];
}
