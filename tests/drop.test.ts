import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PARAMS,
  bodyOf,
  faceDown,
  fallTime,
  heightForAngle,
  land,
  landingAngle,
  lowestPoint,
  poseAt,
  simulateDrop,
  thresholds,
  timeToFall,
  type DropParams,
  type Release,
} from '../src/sim';

const flat = (y: number): Release => ({
  time: 0,
  theta: 0,
  omega: 0,
  x: 0,
  y,
  vx: 0,
  vy: 0,
  reason: 'lift',
  slipTime: -1,
  slipTheta: -1,
});

describe('free fall', () => {
  it('a slice let go flat and at rest takes √(2h/g)', () => {
    const body = bodyOf(DEFAULT_PARAMS);
    for (const g of [9.81, 1.62]) {
      for (const h of [0.3, 0.75, 3]) {
        // Released with its lower face level with the table top.
        const t = fallTime(body, flat(body.e), g, h);
        expect(t).toBeCloseTo(Math.sqrt((2 * h) / g), 6);
      }
    }
  });

  it('takes √(2h/g) from the release height when there is no vertical speed', () => {
    expect(timeToFall(1.2, 0, 0, 9.81)).toBeCloseTo(Math.sqrt((2 * 1.2) / 9.81), 12);
    expect(timeToFall(0.4, 0, -0.35, 3.72)).toBeCloseTo(Math.sqrt((2 * 0.75) / 3.72), 12);
  });

  it('touches the floor exactly at the reported time, and not before', () => {
    for (const push of [0, 0.08, 0.6]) {
      const result = simulateDrop({ ...DEFAULT_PARAMS, push });
      const { body, release, landing, params } = result;
      const low = lowestPoint(body, release, params.gravity, landing.fallTime);
      expect(low).toBeCloseTo(-params.height, 5);
      for (let i = 0; i < 200; i++) {
        const t = (landing.fallTime * i) / 200;
        expect(lowestPoint(body, release, params.gravity, t)).toBeGreaterThan(-params.height);
      }
    }
  });

  it('turns at a constant rate between the edge and the floor', () => {
    const result = simulateDrop(DEFAULT_PARAMS, true);
    const { release, landing } = result;
    expect(landing.theta).toBeCloseTo(release.theta + release.omega * landing.fallTime, 12);
    const mid = poseAt(result, release.time + landing.fallTime / 2);
    expect(mid.theta).toBeCloseTo(release.theta + (release.omega * landing.fallTime) / 2, 12);
    expect(mid.phase).toBe('air');
  });
});

describe('which side lands', () => {
  it('is butter-down between a quarter and three quarters of a turn', () => {
    expect(faceDown(Math.PI / 2 - 0.01)).toBe(false);
    expect(faceDown(Math.PI / 2 + 0.01)).toBe(true);
    expect(faceDown(1.5 * Math.PI - 0.01)).toBe(true);
    expect(faceDown(1.5 * Math.PI + 0.01)).toBe(false);
    expect(faceDown(2.5 * Math.PI + 0.01)).toBe(true);
  });

  it('flips as the table height crosses the predicted thresholds', () => {
    for (const push of [0, 0.08, 0.3]) {
      const params: DropParams = { ...DEFAULT_PARAMS, push };
      const t = thresholds(params);
      const side = (height: number) => simulateDrop({ ...params, height }).landing.side;
      expect(t.quarter! < t.threeQuarter! && t.threeQuarter! < t.fiveQuarter!).toBe(true);
      expect(side(t.quarter! - 0.01)).toBe('up');
      expect(side(t.quarter! + 0.01)).toBe('down');
      expect(side(t.threeQuarter! - 0.01)).toBe('down');
      expect(side(t.threeQuarter! + 0.01)).toBe('up');
      expect(side(t.fiveQuarter! - 0.01)).toBe('up');
      expect(side(t.fiveQuarter! + 0.01)).toBe('down');
      expect(landingAngle(params, t.full!)).toBeCloseTo(2 * Math.PI, 6);
    }
  });

  it('lands butter-down from a dining table and butter-up from three metres', () => {
    expect(simulateDrop({ ...DEFAULT_PARAMS, height: 0.75 }).landing.side).toBe('down');
    expect(simulateDrop({ ...DEFAULT_PARAMS, height: 0.9 }).landing.side).toBe('down');
    expect(simulateDrop({ ...DEFAULT_PARAMS, height: 3 }).landing.side).toBe('up');
  });

  it('lands butter-up when swept off fast enough', () => {
    expect(simulateDrop({ ...DEFAULT_PARAMS, push: 1.6 }).landing.side).toBe('up');
  });

  it('is mirrored when the butter starts underneath', () => {
    for (const height of [0.75, 3]) {
      const up = simulateDrop({ ...DEFAULT_PARAMS, butter: 0, height });
      const down = simulateDrop({ ...DEFAULT_PARAMS, butter: 0, height, butterUp: false });
      expect(down.landing.theta).toBeCloseTo(up.landing.theta, 12);
      expect(down.landing.side).not.toBe(up.landing.side);
    }
  });

  it('reports no height when the slice never gets that far round', () => {
    expect(heightForAngle({ ...DEFAULT_PARAMS, push: 3 }, 2 * Math.PI, 5)).toBeNull();
  });
});

describe('butter', () => {
  it('changes the tilt at impact by a few degrees, not the outcome', () => {
    for (const height of [0.75, 0.9, 3]) {
      const plain = simulateDrop({ ...DEFAULT_PARAMS, height, butter: 0 });
      const buttered = simulateDrop({ ...DEFAULT_PARAMS, height, butter: 0.008 });
      const thick = simulateDrop({ ...DEFAULT_PARAMS, height, butter: 0.03 });
      const degrees = (a: number, b: number) => (Math.abs(a - b) * 180) / Math.PI;
      expect(degrees(buttered.landing.theta, plain.landing.theta)).toBeLessThan(5);
      expect(degrees(thick.landing.theta, plain.landing.theta)).toBeLessThan(15);
      expect(buttered.landing.side).toBe(plain.landing.side);
      expect(thick.landing.side).toBe(plain.landing.side);
    }
  });

  it('does not care about the total mass at all', () => {
    const light = simulateDrop({ ...DEFAULT_PARAMS, mass: 0.02, butter: 0.004 });
    const heavy = simulateDrop({ ...DEFAULT_PARAMS, mass: 0.2, butter: 0.04 });
    expect(heavy.landing.theta).toBeCloseTo(light.landing.theta, 9);
    expect(heavy.duration).toBeCloseTo(light.duration, 9);
  });
});

describe('settling on the first corner', () => {
  it('always comes to rest flat, within half a turn of the impact angle', () => {
    for (let i = 0; i < 40; i++) {
      const params = { ...DEFAULT_PARAMS, height: 0.3 + i * 0.1, settle: true };
      const { landing } = simulateDrop(params);
      const halfTurns = landing.restTheta / Math.PI;
      expect(Math.abs(halfTurns - Math.round(halfTurns))).toBeLessThan(1e-9);
      expect(Math.abs(landing.restTheta - landing.theta)).toBeLessThanOrEqual(Math.PI);
    }
  });

  it('agrees with the angle rule for a slice that lands nearly flat', () => {
    const body = bodyOf(DEFAULT_PARAMS);
    const release = { ...flat(body.e), theta: Math.PI - 0.1, omega: 0.5 };
    expect(land(body, release, 9.81, 1, true, true).side).toBe('down');
    expect(land(body, release, 9.81, 1, true, false).side).toBe('down');
  });
});
