/** Everything that defines one drop. SI units throughout. */
export interface DropParams {
  /** Table top above the floor, m. */
  height: number;
  /** Horizontal speed of the slice at the start, m/s. */
  push: number;
  /** How far the centre of the slice is past the table edge at the start, m. */
  overhang: number;
  /** Coefficient of friction between slice and table edge (static and kinetic taken equal). */
  friction: number;
  /** Side length of the slice, m. */
  length: number;
  /** Thickness of the slice, m. */
  thickness: number;
  /** Mass of the bread, kg. */
  mass: number;
  /** Mass of the butter, spread as a thin layer on one face, kg. */
  butter: number;
  /** Whether the buttered face starts on top. */
  butterUp: boolean;
  /** Gravitational acceleration, m/s². */
  gravity: number;
  /** Let the slice tip over its first corner instead of reading the side off the impact angle. */
  settle: boolean;
}

/** Mass distribution of the slice, per unit mass. */
export interface Body {
  /** Half the side length, m. */
  a: number;
  thickness: number;
  /** Height of the centre of mass above the face that rests on the table, m. */
  e: number;
  /** Radius of gyration about the centre of mass, squared, m². */
  k2: number;
}

export type Side = 'down' | 'up';

export interface Release {
  /** Time from the start to the moment the slice loses contact with the edge, s. */
  time: number;
  /** Tilt at that moment, rad, positive with the overhanging end going down. */
  theta: number;
  /** Angular velocity, rad/s. It does not change again until the floor. */
  omega: number;
  /** Centre of mass relative to the table edge, m; y is up. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** 'lift': the edge stopped pressing on the slice. 'end': the trailing end slid past the edge. */
  reason: 'lift' | 'end';
  /** Time and tilt at which the slice first slipped on the edge, or -1 if it never did. */
  slipTime: number;
  slipTheta: number;
}

/** State samples of the phase on the edge, kept for drawing and for the tests. */
export interface PivotTrace {
  t: number[];
  theta: number[];
  omega: number[];
  r: number[];
  rDot: number[];
}

export interface Landing {
  /** Time from release to first contact with the floor, s. */
  fallTime: number;
  /** Tilt at first contact, rad. */
  theta: number;
  /** Tilt the slice comes to rest at: a multiple of π. */
  restTheta: number;
  side: Side;
}

export interface DropResult {
  params: DropParams;
  body: Body;
  release: Release;
  landing: Landing;
  /** Release time plus fall time, s. */
  duration: number;
  trace: PivotTrace | null;
}
