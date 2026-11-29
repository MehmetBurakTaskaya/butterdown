export * from './types';
export * from './body';
export * from './pivot';
export * from './flight';
export * from './drop';
export * from './rng';
export * from './series';
export * from './thresholds';
export * from './map';

import type { DropParams } from './types';

export const GRAVITY = { earth: 9.81, moon: 1.62, mars: 3.72 } as const;

export const DEFAULT_PARAMS: DropParams = {
  height: 0.75,
  push: 0.08,
  overhang: 0.0015,
  friction: 0.25,
  length: 0.1,
  thickness: 0.012,
  mass: 0.035,
  butter: 0.008,
  butterUp: true,
  gravity: GRAVITY.earth,
  settle: false,
};
