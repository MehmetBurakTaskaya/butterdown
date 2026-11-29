import { bodyOf } from './body';
import { land } from './flight';
import { runPivot } from './pivot';
import { createRng, gaussian } from './rng';
import { applyNudge, type Spread } from './series';
import type { DropParams } from './types';

export type MapAxis = 'push' | 'overhang';

export interface MapRequest {
  params: DropParams;
  axis: MapAxis;
  /** Values of the horizontal axis, one per column. */
  xs: number[];
  /** Table heights, one per row. */
  heights: number[];
  spread: Spread;
  /** Randomised drops per cell. One is enough when there is no spread. */
  samples: number;
  seed: number;
}

/**
 * One column of a landing map: the share of drops that land butter-down at each height.
 * Each sampled nudge is taken through the edge phase once and then dropped from every height.
 */
export function mapColumn(request: MapRequest, column: number): Float32Array {
  const { params, axis, xs, heights, spread, seed } = request;
  const noisy = spread.push > 0 || spread.overhang > 0;
  const samples = noisy ? request.samples : 1;
  // Every column gets the same hands. Fresh draws per column would show up as stripes.
  const random = createRng(seed);
  const share = new Float32Array(heights.length);
  const base: DropParams = { ...params, [axis]: xs[column] };
  for (let i = 0; i < samples; i++) {
    const nudge = noisy
      ? { push: gaussian(random), overhang: gaussian(random) }
      : { push: 0, overhang: 0 };
    const drop = applyNudge(base, nudge, spread);
    const body = bodyOf(drop);
    const { release } = runPivot(body, {
      overhang: drop.overhang,
      push: drop.push,
      friction: drop.friction,
      gravity: drop.gravity,
    });
    for (let row = 0; row < heights.length; row++) {
      const landing = land(body, release, drop.gravity, heights[row], drop.butterUp, drop.settle);
      if (landing.side === 'down') share[row] += 1;
    }
  }
  for (let row = 0; row < heights.length; row++) share[row] /= samples;
  return share;
}
