/* Structures of the Wave Editor surface (src/post-oct/015d-xen-wave-ui-*.js). Zero runtime bytes. */

export interface SampleRange {
  start: number;
  end: number;
}

/** An edit on its way into the core (`WaveCoreApi.edit`). Only the fields of its type are set. */
export interface WaveEditOperation {
  type: string;
  range: SampleRange;
  channels: any;
  clipboard?: any;
  frames?: number;
  [parameter: string]: any;
}

/** Bar under the pointer on the structure lane. */
export interface BarHover {
  barIdx: number;
  inHeader: boolean;
  dragging: boolean;
}
