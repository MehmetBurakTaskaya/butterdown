import { DEFAULT_PARAMS, GRAVITY, type DropParams, type Spread } from '../sim';

export type GravityPreset = keyof typeof GRAVITY | 'custom';

export interface LaneSetup {
  /** Table height, m. */
  height: number;
  /** Push speed of this lane's own, m/s, or null to use the one in the settings. */
  push: number | null;
}

export interface AppState {
  /** Everything except the table height, which belongs to the lanes. */
  params: DropParams;
  lanes: [LaneSetup, LaneSetup, LaneSetup];
  spread: Spread;
  drops: number;
  seed: number;
  /** Playback speed as a fraction of real time. */
  rate: number;
  /** Draw all three lanes to the scale of the tallest table. */
  sharedScale: boolean;
}

export const RATES = [0.05, 0.1, 0.25, 0.5, 1] as const;
export const RATE_LABEL: Record<number, string> = {
  0.05: '1⁄20×',
  0.1: '1⁄10×',
  0.25: '¼×',
  0.5: '½×',
  1: '1×',
};

/** Slider ranges, shared by the settings panel and the URL parser. SI units. */
export const LIMITS = {
  height: [0.2, 5],
  push: [0, 2.5],
  overhang: [0.0002, 0.025],
  friction: [0.05, 1],
  length: [0.06, 0.16],
  thickness: [0.004, 0.025],
  mass: [0.015, 0.08],
  butter: [0, 0.04],
  gravity: [0.5, 25],
  spread: [0, 1],
  drops: [10, 500],
} as const;

export const DEFAULT_STATE: AppState = {
  params: DEFAULT_PARAMS,
  lanes: [
    { height: 0.75, push: null },
    { height: 0.9, push: null },
    { height: 3, push: null },
  ],
  spread: { push: 0.4, overhang: 0.4 },
  drops: 100,
  // The year Matthews' paper on tumbling toast came out.
  seed: 1995,
  rate: 0.25,
  sharedScale: false,
};

export function cloneState(state: AppState): AppState {
  return {
    ...state,
    params: { ...state.params },
    lanes: state.lanes.map((lane) => ({ ...lane })) as AppState['lanes'],
    spread: { ...state.spread },
  };
}

export function gravityPreset(g: number): GravityPreset {
  for (const [name, value] of Object.entries(GRAVITY)) {
    if (Math.abs(value - g) < 0.005) return name as GravityPreset;
  }
  return 'custom';
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function readNumber(
  params: URLSearchParams,
  key: string,
  fallback: number,
  [min, max]: readonly [number, number],
  scale = 1,
) {
  const raw = params.get(key);
  if (raw === null || raw.trim() === '') return fallback;
  const value = Number(raw) / scale;
  return Number.isFinite(value) ? clamp(value, min, max) : fallback;
}

const trim = (value: number) => String(Math.round(value * 100) / 100);

/** Lengths travel in the URL as centimetres or millimetres so the link stays readable. */
export function encodeState(state: AppState): string {
  const p = state.params;
  const preset = gravityPreset(p.gravity);
  const params = new URLSearchParams({
    h: state.lanes.map((lane) => trim(lane.height * 100)).join('-'),
    lane: state.lanes.map((lane) => (lane.push === null ? 'x' : trim(lane.push * 100))).join('-'),
    push: trim(p.push * 100),
    over: trim(p.overhang * 1000),
    mu: trim(p.friction * 100),
    size: trim(p.length * 1000),
    thick: trim(p.thickness * 1000),
    mass: trim(p.mass * 1000),
    butter: trim(p.butter * 1000),
    up: p.butterUp ? '1' : '0',
    g: preset === 'custom' ? trim(p.gravity) : preset,
    settle: p.settle ? '1' : '0',
    sp: trim(state.spread.push * 100),
    so: trim(state.spread.overhang * 100),
    n: String(state.drops),
    seed: String(state.seed),
    rate: trim(state.rate * 100),
    scale: state.sharedScale ? 'shared' : 'own',
  });
  return params.toString();
}

export function decodeState(query: string): AppState {
  const params = new URLSearchParams(query);
  const d = DEFAULT_STATE;
  const state = cloneState(d);

  (params.get('h') ?? '').split('-').forEach((raw, i) => {
    const value = Number(raw) / 100;
    if (raw !== '' && Number.isFinite(value) && i < 3) {
      state.lanes[i].height = clamp(value, ...LIMITS.height);
    }
  });
  (params.get('lane') ?? '').split('-').forEach((raw, i) => {
    const value = Number(raw) / 100;
    if (raw !== '' && raw !== 'x' && Number.isFinite(value) && i < 3) {
      state.lanes[i].push = clamp(value, ...LIMITS.push);
    }
  });

  const p = d.params;
  const g = params.get('g') ?? '';
  const flag = (key: string, fallback: boolean) =>
    params.get(key) === null ? fallback : params.get(key) === '1';
  state.params = {
    height: p.height,
    push: readNumber(params, 'push', p.push, LIMITS.push, 100),
    overhang: readNumber(params, 'over', p.overhang, LIMITS.overhang, 1000),
    friction: readNumber(params, 'mu', p.friction, LIMITS.friction, 100),
    length: readNumber(params, 'size', p.length, LIMITS.length, 1000),
    thickness: readNumber(params, 'thick', p.thickness, LIMITS.thickness, 1000),
    mass: readNumber(params, 'mass', p.mass, LIMITS.mass, 1000),
    butter: readNumber(params, 'butter', p.butter, LIMITS.butter, 1000),
    butterUp: flag('up', p.butterUp),
    gravity:
      g in GRAVITY
        ? GRAVITY[g as keyof typeof GRAVITY]
        : readNumber(params, 'g', p.gravity, LIMITS.gravity),
    settle: flag('settle', p.settle),
  };
  state.spread = {
    push: readNumber(params, 'sp', d.spread.push, LIMITS.spread, 100),
    overhang: readNumber(params, 'so', d.spread.overhang, LIMITS.spread, 100),
  };
  state.drops = Math.round(readNumber(params, 'n', d.drops, LIMITS.drops));
  state.seed = Math.round(readNumber(params, 'seed', d.seed, [0, 999999]));
  const rate = readNumber(params, 'rate', d.rate, [0.05, 1], 100);
  state.rate = RATES.reduce((best, r) => (Math.abs(r - rate) < Math.abs(best - rate) ? r : best));
  state.sharedScale = params.get('scale') === 'shared';
  return state;
}

/** Parameters of one lane's nominal drop. */
export function laneParams(state: AppState, lane: number): DropParams {
  const setup = state.lanes[lane];
  return { ...state.params, height: setup.height, push: setup.push ?? state.params.push };
}

export const FURNITURE: Array<[height: number, name: string]> = [
  [0.45, 'coffee table'],
  [0.75, 'dining table'],
  [0.9, 'kitchen counter'],
  [1.1, 'bar counter'],
  [1.8, 'top of the fridge'],
  [3, 'very tall table'],
];

export function furnitureName(height: number): string | null {
  const match = FURNITURE.find(([h]) => Math.abs(h - height) < 0.005);
  return match ? match[1] : null;
}

export const LANE_PUSHES: Array<[speed: number, name: string]> = [
  [0.02, 'barely nudged'],
  [0.3, 'slid off'],
  [0.8, 'knocked off'],
  [1.6, 'swept off'],
];
