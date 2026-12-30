/* How sound is described when it moves between the parts of the app (src/contracts/01_asset_contract.js,
   02_asset_resolution.js). The descriptions hold no sound: the bytes stay where they are. Zero runtime bytes. */

/** Description of decoded sound: mono, or left and right of the same recording. */
export interface PcmDescriptor {
  readonly format: 'xensonar.asset';
  readonly schemaVersion: 1;
  readonly kind: 'audio/pcm';
  /** Who made it, in lower case: "donor-library". */
  readonly source: { readonly producer: string };
  readonly audio: { readonly sampleRate: number; readonly frames: number; readonly channelCount: number; readonly encoding: 'f32-planar' };
  readonly payload: { readonly storage: 'borrowed-pcm'; readonly assetRef: string | null };
}
/** Description of a finished WAV file. */
export interface WavDescriptor {
  readonly format: 'xensonar.asset';
  readonly schemaVersion: 1;
  readonly kind: 'audio/wav';
  readonly source: { readonly producer: string };
  readonly audio: Record<string, never>;
  readonly payload: {
    readonly storage: 'borrowed-blob';
    readonly assetRef: string | null;
    readonly mime: 'audio/wav';
    readonly byteLength: number;
  };
}
export type AssetDescriptor = PcmDescriptor | WavDescriptor;

export interface DescribeOptions {
  producer?: string;
  /** "asset:…", "melodic-sample:…"; null when the sound is not stored. */
  assetId?: string | null;
}

/** Something that carries a description. The field is not enumerable: JSON and spreads do not see it. */
export type Described<Target, Descriptor extends AssetDescriptor = AssetDescriptor> = Target & { readonly xenData: Descriptor };

/** A finished WAV on its way to a room. */
export interface WavTransfer {
  blob: Blob;
  [detail: string]: any;
}

/** The PCM fields that count; mono, left and right are views of one recording. */
export interface PcmSource {
  sampleRate: number;
  channelCount?: number;
  monoSamples?: Float32Array;
  leftSamples?: Float32Array;
  rightSamples?: Float32Array;
}

/* --- References --- */

export type AssetNamespace = 'asset' | 'melodic-sample';

/** A reference taken apart. `id` = `<namespace>:<key>`, exactly as it was stored. */
export interface ParsedReference {
  readonly format: 'xensonar.asset-ref';
  readonly schemaVersion: 1;
  readonly namespace: AssetNamespace;
  readonly id: string;
  readonly key: string;
}
/** Reads the sounds of one namespace. null = missing. */
export interface AssetProvider {
  namespace: AssetNamespace;
  producer: string;
  load(key: string, id: string, options?: any): Promise<any> | any;
}
export interface AssetResolver {
  /** The stored asset as it is. Older Forge assets may have no usable shape. */
  read(reference: string | ParsedReference, options?: any): Promise<Readonly<{ reference: ParsedReference; asset: any }>>;
  /** The same, but the PCM was checked. Throws with code XEN_ASSET_MISSING when there is none. */
  resolve(
    reference: string | ParsedReference,
    options?: any
  ): Promise<Readonly<{ reference: ParsedReference; asset: any; xenData: PcmDescriptor }>>;
}
