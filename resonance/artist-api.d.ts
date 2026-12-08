export {};
declare global {
  type ResonanceBand = 'low' | 'mid' | 'high';
  interface ResonanceNode {
    readonly id: string;
    readonly x: number;
    readonly y: number;
    readonly tuning: ResonanceBand;
    readonly active: boolean;
    readonly gain: number;
  }
  interface ResonanceControls {
    readonly tMs: number;
    readonly audio: Readonly<{ bass: number; mid: number; high: number; loud: number }>;
    readonly hits: ReadonlyArray<
      Readonly<{ id: number; kind: 'kick' | 'snare' | 'hat'; strength: number; tMs: number }>
    >;
    readonly clock: Readonly<{ bpm: number; beat: number; phase: number; source: 'manual' }>;
    readonly nodes: ReadonlyArray<ResonanceNode>;
    readonly midi: Readonly<{ cc: ReadonlyArray<number>; note: number; velocity: number; gate: number }>;
    readonly macros: Readonly<{ travel: number; crowd: number; music: number; memory: number }>;
    readonly routes: Readonly<{ fold: number; shear: number; grain: number }>;
    readonly field: (x: number, y: number) => number;
    readonly wake: (x: number, y: number) => number;
  }
  interface ResonancePatch {
    always?: boolean;
    contours?: boolean;
    source?: (
      ctx: CanvasRenderingContext2D,
      controls: ResonanceControls,
      entropy: HTMLCanvasElement,
    ) => void;
    displace?: (
      x: number,
      y: number,
      controls: ResonanceControls,
      out: { dx: number; dy: number },
    ) => void;
    draw?: (
      ctx: CanvasRenderingContext2D,
      controls: ResonanceControls,
      source: HTMLCanvasElement,
    ) => void;
  }
  interface Window {
    resonancePatch: ResonancePatch;
    ResonanceArtist: { readonly current: ResonanceControls | null };
  }
}
