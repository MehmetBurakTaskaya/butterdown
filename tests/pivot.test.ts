import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PARAMS,
  bodyOf,
  noSlipOmega,
  pivotEnergy,
  runPivot,
  slipOnsetAngle,
  type DropParams,
} from '../src/sim';

const lamina: DropParams = { ...DEFAULT_PARAMS, thickness: 0, butter: 0, push: 0 };

describe('pivoting on the edge without slipping', () => {
  it('conserves energy', () => {
    for (const params of [lamina, { ...DEFAULT_PARAMS, push: 0 }]) {
      const body = bodyOf(params);
      const { trace } = runPivot(body, {
        overhang: 0.01,
        push: 0,
        friction: Infinity,
        gravity: params.gravity,
        record: true,
      });
      const scale = params.gravity * body.a;
      let worst = 0;
      for (let i = 0; i < trace!.t.length; i++) {
        const energy = pivotEnergy(body, params.gravity, {
          theta: trace!.theta[i],
          omega: trace!.omega[i],
          r: trace!.r[i],
          rDot: trace!.rDot[i],
        });
        worst = Math.max(worst, Math.abs(energy) / scale);
      }
      expect(trace!.t.length).toBeGreaterThan(100);
      expect(worst).toBeLessThan(1e-9);
    }
  });

  it('never slips and lets go when the slice is vertical', () => {
    const body = bodyOf(lamina);
    const { release } = runPivot(body, {
      overhang: 0.01,
      push: 0,
      friction: Infinity,
      gravity: lamina.gravity,
    });
    expect(release.slipTime).toBe(-1);
    expect(release.reason).toBe('lift');
    expect(release.theta).toBeCloseTo(Math.PI / 2, 2);
  });

  it('leaves with the angular velocity energy conservation predicts', () => {
    for (const params of [lamina, { ...DEFAULT_PARAMS, push: 0 }]) {
      for (const overhang of [0.002, 0.01, 0.03]) {
        const body = bodyOf(params);
        const { release } = runPivot(body, {
          overhang,
          push: 0,
          friction: Infinity,
          gravity: params.gravity,
        });
        const expected = noSlipOmega(body, params.gravity, overhang, release.theta);
        expect(release.omega / expected).toBeCloseTo(1, 6);
      }
    }
  });

  it('reduces to the lamina formula ω² = (6g/a) η sin θ / (1 + 3η²)', () => {
    const body = bodyOf(lamina);
    const g = lamina.gravity;
    const eta = 0.2;
    const theta = 0.4;
    const omega = noSlipOmega(body, g, eta * body.a, theta);
    const matthews = ((6 * g) / body.a) * (eta / (1 + 3 * eta * eta)) * Math.sin(theta);
    expect(omega * omega).toBeCloseTo(matthews, 9);
  });
});

describe('slipping', () => {
  it('starts at tan θ = μ / (1 + 9η²) for a thin slice', () => {
    const body = bodyOf(lamina);
    for (const [mu, overhang] of [
      [0.25, 0.005],
      [0.5, 0.01],
      [0.1, 0.02],
    ]) {
      const { release } = runPivot(body, {
        overhang,
        push: 0,
        friction: mu,
        gravity: lamina.gravity,
      });
      const eta = overhang / body.a;
      expect(slipOnsetAngle(body, mu, overhang)).toBeCloseTo(
        Math.atan(mu / (1 + 9 * eta * eta)),
        12,
      );
      expect(release.slipTheta).toBeGreaterThan(0);
      expect(release.slipTheta).toBeCloseTo(slipOnsetAngle(body, mu, overhang), 2);
    }
  });

  it('loses energy to friction and lets go before the slice is vertical', () => {
    const body = bodyOf(lamina);
    const g = lamina.gravity;
    const { release, trace } = runPivot(body, {
      overhang: 0.005,
      push: 0,
      friction: 0.25,
      gravity: g,
      record: true,
    });
    const last = trace!.t.length - 1;
    const energy = pivotEnergy(body, g, {
      theta: trace!.theta[last],
      omega: trace!.omega[last],
      r: trace!.r[last],
      rDot: trace!.rDot[last],
    });
    expect(energy).toBeLessThan(0);
    expect(release.theta).toBeLessThan(Math.PI / 2);
    expect(release.theta).toBeGreaterThan(release.slipTheta);
  });

  it('a slice pushed fast slides off the edge almost without turning', () => {
    const params = { ...DEFAULT_PARAMS, push: 2 };
    const { release } = runPivot(bodyOf(params), { ...params });
    expect(release.reason).toBe('end');
    expect(release.theta).toBeLessThan(0.05);
    expect(release.vx).toBeGreaterThan(1.9);
  });
});

describe('scaling', () => {
  it('without a push, gravity changes the timing and nothing else', () => {
    const body = bodyOf({ ...DEFAULT_PARAMS });
    const run = (gravity: number) =>
      runPivot(body, { overhang: 0.004, push: 0, friction: 0.25, gravity }).release;
    const earth = run(9.81);
    const moon = run(1.62);
    expect(moon.theta).toBeCloseTo(earth.theta, 6);
    expect(moon.time / earth.time).toBeCloseTo(Math.sqrt(9.81 / 1.62), 6);
    expect(moon.omega / earth.omega).toBeCloseTo(Math.sqrt(1.62 / 9.81), 6);
  });
});
