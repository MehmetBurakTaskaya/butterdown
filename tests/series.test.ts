import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PARAMS,
  applyNudge,
  createRng,
  drawNudges,
  mapColumn,
  simulateDrop,
  wilson,
  type MapRequest,
} from '../src/sim';

const spread = { push: 0.4, overhang: 0.4 };

describe('randomised drops', () => {
  it('are the same for the same seed', () => {
    expect(drawNudges(7, 50)).toEqual(drawNudges(7, 50));
    const sides = (seed: number) =>
      drawNudges(seed, 60).map(
        (nudge) =>
          simulateDrop(applyNudge({ ...DEFAULT_PARAMS, height: 0.9 }, nudge, spread)).landing.theta,
      );
    expect(sides(11)).toEqual(sides(11));
    expect(sides(11)).not.toEqual(sides(12));
  });

  it('extend rather than reshuffle when more drops are asked for', () => {
    expect(drawNudges(3, 80).slice(0, 20)).toEqual(drawNudges(3, 20));
  });

  it('leave the nominal drop alone when the spread is zero', () => {
    const [nudge] = drawNudges(5, 1);
    expect(applyNudge(DEFAULT_PARAMS, nudge, { push: 0, overhang: 0 })).toEqual(DEFAULT_PARAMS);
  });

  it('never produce a negative push or an overhang outside the slice', () => {
    for (const nudge of drawNudges(9, 500)) {
      const drop = applyNudge(DEFAULT_PARAMS, nudge, { push: 2, overhang: 2 });
      expect(drop.push).toBeGreaterThanOrEqual(0);
      expect(drop.overhang).toBeGreaterThan(0);
      expect(drop.overhang).toBeLessThan(DEFAULT_PARAMS.length / 2);
    }
  });

  it('use a generator that is uniform enough', () => {
    const random = createRng(1);
    let sum = 0;
    for (let i = 0; i < 20000; i++) sum += random();
    expect(sum / 20000).toBeCloseTo(0.5, 2);
  });
});

describe('Wilson interval', () => {
  it('matches worked values', () => {
    const half = wilson(50, 100);
    expect(half.low).toBeCloseTo(0.4038, 3);
    expect(half.high).toBeCloseTo(0.5962, 3);
    const all = wilson(20, 20);
    expect(all.high).toBe(1);
    expect(all.low).toBeCloseTo(0.8389, 3);
  });

  it('says nothing useful without data', () => {
    expect(wilson(0, 0)).toEqual({ share: 0, low: 0, high: 1 });
  });
});

describe('landing map', () => {
  const request: MapRequest = {
    params: DEFAULT_PARAMS,
    axis: 'push',
    xs: [0, 0.08, 0.5, 1.6],
    heights: [0.3, 0.75, 0.9, 2, 3],
    spread: { push: 0, overhang: 0 },
    samples: 16,
    seed: 4,
  };

  it('agrees with single drops when there is no spread', () => {
    request.xs.forEach((push, column) => {
      const shares = mapColumn(request, column);
      request.heights.forEach((height, row) => {
        const side = simulateDrop({ ...DEFAULT_PARAMS, push, height }).landing.side;
        expect(shares[row]).toBe(side === 'down' ? 1 : 0);
      });
    });
  });

  it('gives shares between 0 and 1, repeatably, with spread', () => {
    const noisy = { ...request, spread };
    const first = mapColumn(noisy, 1);
    expect(Array.from(mapColumn(noisy, 1))).toEqual(Array.from(first));
    for (const share of first) {
      expect(share).toBeGreaterThanOrEqual(0);
      expect(share).toBeLessThanOrEqual(1);
    }
  });
});
