import type { Body, PivotTrace, Release } from './types';

/**
 * Phase 1: the slice rests on the table edge with its lower face.
 *
 * Coordinates: the edge is the origin, x points away from the table, y up. The slice is
 * tilted by θ (overhanging end down). u = (cos θ, −sin θ) runs along the lower face, n =
 * (sin θ, cos θ) is its normal. The centre of mass sits at r·u + e·n, so r is the overhang
 * measured along the slice. The edge pushes with N along n and friction F along u.
 *
 *   m (r̈ + e α − r ω²)      =  m g sin θ + F
 *   m (2 ṙ ω + e ω² + r α)  =  m g cos θ − N
 *   m k² α                   =  r N − e F
 */

export interface PivotState {
  theta: number;
  omega: number;
  r: number;
  rDot: number;
}

interface Rates {
  alpha: number;
  rDDot: number;
  /** Normal force per unit mass. */
  normal: number;
}

/** No slipping: a physical pendulum about the edge. Also reports the friction it needs. */
export function stickRates(body: Body, g: number, s: PivotState): Rates & { friction: number } {
  const { e, k2 } = body;
  const sin = Math.sin(s.theta);
  const cos = Math.cos(s.theta);
  const alpha = (g * (s.r * cos + e * sin)) / (k2 + s.r * s.r + e * e);
  return {
    alpha,
    rDDot: 0,
    normal: g * cos - e * s.omega * s.omega - s.r * alpha,
    friction: e * alpha - s.r * s.omega * s.omega - g * sin,
  };
}

/** Slipping along the slice in direction `dir` (+1: outwards), friction at its limit μN. */
export function slipRates(body: Body, g: number, mu: number, dir: number, s: PivotState): Rates {
  const { e, k2 } = body;
  const sin = Math.sin(s.theta);
  const cos = Math.cos(s.theta);
  const arm = s.r + e * mu * dir;
  const free = g * cos - 2 * s.rDot * s.omega - e * s.omega * s.omega;
  const normal = free / Math.max(1e-9, 1 + (s.r * arm) / k2);
  const alpha = (normal * arm) / k2;
  return {
    alpha,
    normal,
    rDDot: g * sin - mu * dir * normal - e * alpha + s.r * s.omega * s.omega,
  };
}

/** Kinetic plus potential energy per unit mass, zero for a slice at rest lying on the table. */
export function pivotEnergy(body: Body, g: number, s: PivotState): number {
  const { e, k2 } = body;
  const along = s.rDot + e * s.omega;
  const across = s.r * s.omega;
  const y = -s.r * Math.sin(s.theta) + e * Math.cos(s.theta);
  return 0.5 * (along * along + across * across + k2 * s.omega * s.omega) + g * (y - e);
}

/** Angular velocity of a slice that has pivoted to tilt θ without slipping, from rest. */
export function noSlipOmega(body: Body, g: number, r: number, theta: number): number {
  const { e, k2 } = body;
  const drop = r * Math.sin(theta) + e * (1 - Math.cos(theta));
  return Math.sqrt((2 * g * drop) / (k2 + r * r + e * e));
}

/**
 * Tilt at which a thin slice pivoting from rest starts to slip: tan θ = μ / (1 + r²/k² · 3),
 * which for a uniform lamina (k² = a²/3, r = ηa) is Matthews' tan θ = μ / (1 + 9η²).
 */
export function slipOnsetAngle(body: Body, mu: number, r: number): number {
  return Math.atan(mu / (1 + (3 * r * r) / body.k2));
}

type Mode = 'stick' | 'slip';

export interface PivotOptions {
  overhang: number;
  push: number;
  friction: number;
  gravity: number;
  record?: boolean;
}

export function runPivot(
  body: Body,
  options: PivotOptions,
): { release: Release; trace: PivotTrace | null } {
  const g = options.gravity;
  const mu = options.friction;
  // The natural time unit is √(a/g); stepping in it keeps the accuracy the same on the Moon.
  const dt = 1.5e-3 * Math.sqrt(body.a / g);
  const maxSteps = 400_000;

  const s: PivotState = { theta: 0, omega: 0, r: options.overhang, rDot: options.push };
  let mode: Mode = options.push > 0 ? 'slip' : 'stick';
  let dir = 1;
  let t = 0;
  let slipTime = options.push > 0 ? 0 : -1;
  let slipTheta = options.push > 0 ? 0 : -1;

  const trace: PivotTrace | null = options.record
    ? { t: [], theta: [], omega: [], r: [], rDot: [] }
    : null;
  const sample = () => {
    if (!trace) return;
    trace.t.push(t);
    trace.theta.push(s.theta);
    trace.omega.push(s.omega);
    trace.r.push(s.r);
    trace.rDot.push(s.rDot);
  };

  const rates = (state: PivotState): Rates =>
    mode === 'stick' ? stickRates(body, g, state) : slipRates(body, g, mu, dir, state);

  // Decides between holding and slipping whenever the slice is not moving along the edge.
  const settleMode = () => {
    const hold = stickRates(body, g, s);
    // The edge is about to let go; the main loop ends the phase on its next pass.
    if (hold.normal <= 0) return;
    if (Math.abs(hold.friction) <= mu * hold.normal) {
      mode = 'stick';
      s.rDot = 0;
    } else {
      mode = 'slip';
      // Friction would have to pull along −u to hold it, so it slides along +u, and vice versa.
      dir = hold.friction < 0 ? 1 : -1;
      if (slipTime < 0) {
        slipTime = t;
        slipTheta = s.theta;
      }
    }
  };
  if (mode === 'stick') settleMode();

  const scratch: PivotState = { theta: 0, omega: 0, r: 0, rDot: 0 };
  const advance = (from: PivotState, k: Rates, kOmega: number, kRDot: number, h: number) => {
    scratch.theta = from.theta + kOmega * h;
    scratch.omega = from.omega + k.alpha * h;
    scratch.r = from.r + kRDot * h;
    scratch.rDot = from.rDot + k.rDDot * h;
    return scratch;
  };

  let reason: Release['reason'] = 'lift';
  sample();
  for (let step = 0; step < maxSteps; step++) {
    const now = rates(s);
    if (now.normal <= 0) break;
    if (s.r >= body.a) {
      reason = 'end';
      break;
    }

    // Classical fourth-order Runge–Kutta on (θ, ω, r, ṙ).
    const k1 = now;
    const o1 = s.omega;
    const v1 = s.rDot;
    const s2 = advance(s, k1, o1, v1, dt / 2);
    const o2 = s2.omega;
    const v2 = s2.rDot;
    const k2 = rates(s2);
    const s3 = advance(s, k2, o2, v2, dt / 2);
    const o3 = s3.omega;
    const v3 = s3.rDot;
    const k3 = rates(s3);
    const s4 = advance(s, k3, o3, v3, dt);
    const o4 = s4.omega;
    const v4 = s4.rDot;
    const k4 = rates(s4);

    s.theta += (dt / 6) * (o1 + 2 * o2 + 2 * o3 + o4);
    s.omega += (dt / 6) * (k1.alpha + 2 * k2.alpha + 2 * k3.alpha + k4.alpha);
    if (mode === 'slip') {
      s.r += (dt / 6) * (v1 + 2 * v2 + 2 * v3 + v4);
      s.rDot += (dt / 6) * (k1.rDDot + 2 * k2.rDDot + 2 * k3.rDDot + k4.rDDot);
    }
    t += dt;

    if (mode === 'stick') {
      settleMode();
    } else if (s.rDot * dir <= 0) {
      // Friction has brought the sliding to a halt; it may now hold, or reverse.
      s.rDot = 0;
      settleMode();
    }
    sample();
  }

  const sin = Math.sin(s.theta);
  const cos = Math.cos(s.theta);
  const along = s.rDot + body.e * s.omega;
  const across = s.r * s.omega;
  return {
    release: {
      time: t,
      theta: s.theta,
      omega: s.omega,
      x: s.r * cos + body.e * sin,
      y: -s.r * sin + body.e * cos,
      vx: along * cos - across * sin,
      vy: -along * sin - across * cos,
      reason,
      slipTime,
      slipTheta,
    },
    trace,
  };
}
