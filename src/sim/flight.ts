import type { Body, Landing, Release, Side } from './types';

/**
 * Phase 2: free fall. The centre of mass follows a parabola and, with no torque acting,
 * the angular velocity stays what it was at release.
 */

/** Height of the lowest point of the slice above the table top, `t` seconds after release. */
export function lowestPoint(body: Body, release: Release, g: number, t: number): number {
  const theta = release.theta + release.omega * t;
  const cos = Math.cos(theta);
  const centre = release.y + release.vy * t - 0.5 * g * t * t + (body.thickness / 2 - body.e) * cos;
  return centre - body.a * Math.abs(Math.sin(theta)) - (body.thickness / 2) * Math.abs(cos);
}

/** Time for a point starting at `y` with vertical speed `vy` to drop to `target` (below it). */
export function timeToFall(y: number, vy: number, target: number, g: number): number {
  const drop = y - target;
  if (drop <= 0) return 0;
  return (vy + Math.sqrt(vy * vy + 2 * g * drop)) / g;
}

/** Time from release until some corner of the slice first touches a floor `height` below. */
export function fallTime(body: Body, release: Release, g: number, height: number): number {
  const floor = -height;
  if (lowestPoint(body, release, g, 0) <= floor) return 0;

  // No corner is further from the centre of mass than this, so nothing can touch earlier.
  const reach = Math.hypot(body.a, body.thickness);
  let t = timeToFall(release.y, release.vy, floor + reach, g);
  const spin = Math.abs(release.omega);
  let before = t;
  for (let i = 0; i < 100_000; i++) {
    if (lowestPoint(body, release, g, t) <= floor) break;
    before = t;
    // Short enough that the lowest corner moves by a millimetre or two per step.
    const speed = Math.abs(release.vy - g * t) + spin * reach;
    t += Math.max(1e-5, 0.0015 / Math.max(speed, 1e-6));
  }
  let lo = before;
  let hi = t;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (lowestPoint(body, release, g, mid) <= floor) hi = mid;
    else lo = mid;
  }
  return hi;
}

/** The buttered face points at the floor when the slice has turned between 90° and 270°. */
export function faceDown(theta: number): boolean {
  return Math.cos(theta) < 0;
}

/**
 * A deliberately simple account of what happens after the first corner touches: the corner
 * sticks to the floor without bouncing or sliding, the slice keeps its angular momentum
 * about that corner, and it tips over whichever way that carries it. Returns +1 if it
 * goes on turning the way it tumbled, −1 if it falls back.
 */
export function tipDirection(
  body: Body,
  release: Release,
  g: number,
  t: number,
  theta: number,
): number {
  const sin = Math.sin(theta);
  const cos = Math.cos(theta);
  // Corners relative to the centre of mass, written with u = (cos, −sin) and n = (sin, cos).
  let px = 0;
  let py = Infinity;
  for (const along of [-body.a, body.a]) {
    for (const across of [-body.e, body.thickness - body.e]) {
      const y = -along * sin + across * cos;
      if (y < py) {
        py = y;
        px = along * cos + across * sin;
      }
    }
  }
  const rx = -px;
  const ry = -py;
  const vy = release.vy - g * t;
  const dist2 = rx * rx + ry * ry;
  const spin = (body.k2 * release.omega - (rx * vy - ry * release.vx)) / (body.k2 + dist2);
  // Lean of the centre of mass from straight above the corner, positive in the tumbling sense.
  const lean = Math.atan2(rx, ry);
  if (lean === 0) return spin >= 0 ? 1 : -1;
  if (lean * spin >= 0) return Math.sign(lean);
  const toVertical = g * Math.sqrt(dist2) * (1 - Math.cos(lean));
  const kinetic = 0.5 * (body.k2 + dist2) * spin * spin;
  return kinetic > toVertical ? Math.sign(spin) : Math.sign(lean);
}

export function land(
  body: Body,
  release: Release,
  g: number,
  height: number,
  butterUp: boolean,
  settle: boolean,
): Landing {
  const t = fallTime(body, release, g, height);
  const theta = release.theta + release.omega * t;
  let restTheta: number;
  if (settle) {
    const dir = tipDirection(body, release, g, t, theta);
    restTheta = Math.PI * (dir > 0 ? Math.ceil(theta / Math.PI) : Math.floor(theta / Math.PI));
  } else {
    restTheta = Math.PI * Math.round(theta / Math.PI);
  }
  // An odd number of half turns leaves the face that started on top underneath.
  const flipped = Math.abs(Math.round(restTheta / Math.PI)) % 2 === 1;
  const side: Side = flipped === butterUp ? 'down' : 'up';
  return { fallTime: t, theta, restTheta, side };
}
