import { createRng, gaussian } from './rng';
import type { DropParams } from './types';

export interface Spread {
  /** Standard deviation of the push speed, as a fraction of its nominal value. */
  push: number;
  /** Standard deviation of the overhang, as a fraction of its nominal value. */
  overhang: number;
}

export interface Nudge {
  /** Standard normal draws; scaled by the spread when applied. */
  push: number;
  overhang: number;
}

/** The hands behind a run of drops. Drawn once per seed and shared by every lane. */
export function drawNudges(seed: number, count: number): Nudge[] {
  const random = createRng(seed);
  const nudges: Nudge[] = [];
  for (let i = 0; i < count; i++) {
    nudges.push({ push: gaussian(random), overhang: gaussian(random) });
  }
  return nudges;
}

/** The smallest overhang the model accepts: with none at all the slice just lies there. */
export const MIN_OVERHANG = 0.0002;

export function applyNudge(params: DropParams, nudge: Nudge, spread: Spread): DropParams {
  const half = params.length / 2;
  const overhang = params.overhang * (1 + spread.overhang * nudge.overhang);
  return {
    ...params,
    push: Math.max(0, params.push * (1 + spread.push * nudge.push)),
    overhang: Math.min(0.95 * half, Math.max(MIN_OVERHANG, overhang)),
  };
}

export interface Interval {
  share: number;
  low: number;
  high: number;
}

/** Wilson score interval for a proportion, 95% by default. */
export function wilson(hits: number, total: number, z = 1.96): Interval {
  if (total === 0) return { share: 0, low: 0, high: 1 };
  const p = hits / total;
  const z2 = z * z;
  const centre = (p + z2 / (2 * total)) / (1 + z2 / total);
  const half = (z * Math.sqrt((p * (1 - p)) / total + z2 / (4 * total * total))) / (1 + z2 / total);
  return { share: p, low: Math.max(0, centre - half), high: Math.min(1, centre + half) };
}
