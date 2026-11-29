import { releaseOf } from './drop';
import { fallTime } from './flight';
import type { DropParams } from './types';

/** Tilt at first contact with the floor for a table of the given height, rad. */
export function landingAngle(params: DropParams, height: number): number {
  const { body, release } = releaseOf(params);
  return release.theta + release.omega * fallTime(body, release, params.gravity, height);
}

/**
 * The table height at which the slice arrives at the floor turned by exactly `angle`.
 * The fall only gets longer with height, so the tilt at impact rises with it and bisection
 * finds the crossing. Returns null if even `limit` metres are not enough, and 0 if the
 * slice has already turned that far when it leaves the table.
 */
export function heightForAngle(params: DropParams, angle: number, limit = 200): number | null {
  const { body, release } = releaseOf(params);
  const at = (h: number) =>
    release.theta + release.omega * fallTime(body, release, params.gravity, h);
  if (release.theta >= angle) return 0;
  if (at(limit) < angle) return null;
  let lo = 0;
  let hi = limit;
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    if (at(mid) < angle) lo = mid;
    else hi = mid;
  }
  return hi;
}

export interface Thresholds {
  /** Below this the slice has not even reached a quarter turn: butter stays up. */
  quarter: number | null;
  /** Above this it has come three quarters round and lands on the unbuttered face again. */
  threeQuarter: number | null;
  /** A clean full turn. */
  full: number | null;
  /** Above this the second butter-down band starts (one and a quarter turns). */
  fiveQuarter: number | null;
}

export function thresholds(params: DropParams): Thresholds {
  return {
    quarter: heightForAngle(params, Math.PI / 2),
    threeQuarter: heightForAngle(params, (3 * Math.PI) / 2),
    full: heightForAngle(params, 2 * Math.PI),
    fiveQuarter: heightForAngle(params, (5 * Math.PI) / 2),
  };
}
