import { bodyOf } from './body';
import { land } from './flight';
import { runPivot } from './pivot';
import type { Body, DropParams, DropResult, Release } from './types';

export function simulateDrop(params: DropParams, record = false): DropResult {
  const body = bodyOf(params);
  const { release, trace } = runPivot(body, {
    overhang: params.overhang,
    push: params.push,
    friction: params.friction,
    gravity: params.gravity,
    record,
  });
  const landing = land(
    body,
    release,
    params.gravity,
    params.height,
    params.butterUp,
    params.settle,
  );
  return { params, body, release, landing, duration: release.time + landing.fallTime, trace };
}

/** The phase on the edge does not know how tall the table is, so one release serves any height. */
export function releaseOf(params: DropParams): { body: Body; release: Release } {
  const body = bodyOf(params);
  const { release } = runPivot(body, {
    overhang: params.overhang,
    push: params.push,
    friction: params.friction,
    gravity: params.gravity,
  });
  return { body, release };
}

export interface Pose {
  /** Point of the lower face directly under the centre of mass, relative to the table edge. */
  x: number;
  y: number;
  theta: number;
  phase: 'edge' | 'air' | 'floor';
}

function interpolate(times: number[], values: number[], t: number): number {
  let lo = 0;
  let hi = times.length - 1;
  if (t <= times[0]) return values[0];
  if (t >= times[hi]) return values[hi];
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (times[mid] <= t) lo = mid;
    else hi = mid;
  }
  const f = (t - times[lo]) / (times[hi] - times[lo]);
  return values[lo] + f * (values[hi] - values[lo]);
}

/** Where the slice is `t` seconds after the start. Needs a result simulated with `record`. */
export function poseAt(result: DropResult, t: number): Pose {
  const { release, landing, body, params, trace } = result;
  if (t < release.time && trace) {
    const theta = interpolate(trace.t, trace.theta, t);
    const r = interpolate(trace.t, trace.r, t);
    return { x: r * Math.cos(theta), y: -r * Math.sin(theta), theta, phase: 'edge' };
  }
  const air = Math.min(Math.max(0, t - release.time), landing.fallTime);
  const theta = release.theta + release.omega * air;
  const cx = release.x + release.vx * air;
  const cy = release.y + release.vy * air - 0.5 * params.gravity * air * air;
  return {
    x: cx - body.e * Math.sin(theta),
    y: cy - body.e * Math.cos(theta),
    theta,
    phase: t >= result.duration ? 'floor' : 'air',
  };
}
