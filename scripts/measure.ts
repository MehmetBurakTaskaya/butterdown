/**
 * Prints the figures quoted in the README.
 * Usage: npm run measure -- [drops per series]
 */
import {
  DEFAULT_PARAMS,
  GRAVITY,
  applyNudge,
  bodyOf,
  drawNudges,
  simulateDrop,
  slipOnsetAngle,
  thresholds,
  wilson,
  type DropParams,
  type Spread,
} from '../src/sim';

const drops = Number(process.argv[2] ?? 2000);
const SEED = 1995;
const SPREAD: Spread = { push: 0.4, overhang: 0.4 };
const HEIGHTS = [0.75, 0.9, 3];

const deg = (rad: number) => `${((rad * 180) / Math.PI).toFixed(1)}°`.padStart(7);
const cm = (m: number | null) =>
  m === null ? '   none' : `${(m * 100).toFixed(0)} cm`.padStart(7);
const pct = (share: number) => `${(share * 100).toFixed(1)}%`.padStart(6);
const title = (text: string) => console.log(`\n${text}\n${'-'.repeat(text.length)}`);

const nudges = drawNudges(SEED, drops);

function series(params: DropParams, spread = SPREAD): string {
  let down = 0;
  for (const nudge of nudges) {
    if (simulateDrop(applyNudge(params, nudge, spread)).landing.side === 'down') down++;
  }
  const { share, low, high } = wilson(down, drops);
  return `${pct(share)} butter-down (95% ${pct(low)} to ${pct(high)})`;
}

function nominal(params: DropParams): string {
  const { release, landing } = simulateDrop(params);
  return `air ${landing.fallTime.toFixed(3)} s, lands at ${deg(landing.theta)} = ${(landing.theta / (2 * Math.PI)).toFixed(2)} turns, butter ${landing.side}; left the edge at ${deg(release.theta)} after ${release.time.toFixed(3)} s, ${(release.omega / (2 * Math.PI)).toFixed(2)} turns/s`;
}

/** Smallest value in [lo, hi] at which `test` turns true, assuming it does so once. */
function crossing(lo: number, hi: number, test: (x: number) => boolean): number {
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (test(mid)) hi = mid;
    else lo = mid;
  }
  return hi;
}

title(`Default settings, ${drops} drops per table, seed ${SEED}, spread ±40% on push and overhang`);
console.log(
  `slip starts at ${deg(slipOnsetAngle(bodyOf(DEFAULT_PARAMS), DEFAULT_PARAMS.friction, DEFAULT_PARAMS.overhang))} for a slice starting from rest`,
);
for (const height of HEIGHTS) {
  const params = { ...DEFAULT_PARAMS, height };
  console.log(`${cm(height)}  nominal: ${nominal(params)}`);
  console.log(`         series:  ${series(params)}`);
}
for (const height of [0.45, 1.1, 1.5, 1.8, 2.25]) {
  console.log(`${cm(height)}  series:  ${series({ ...DEFAULT_PARAMS, height })}`);
}

title('How tall the table has to be');
const cases: Array<[string, DropParams]> = [
  ['default nudge (8 cm/s, 1.5 mm)', DEFAULT_PARAMS],
  ['from rest, 1 mm overhang', { ...DEFAULT_PARAMS, push: 0, overhang: 0.001 }],
  ['from rest, 0.75 mm overhang', { ...DEFAULT_PARAMS, push: 0, overhang: 0.00075 }],
  ['from rest, 3 mm overhang', { ...DEFAULT_PARAMS, push: 0, overhang: 0.003 }],
  ['from rest, 10 mm overhang', { ...DEFAULT_PARAMS, push: 0, overhang: 0.01 }],
  ['pushed at 50 cm/s', { ...DEFAULT_PARAMS, push: 0.5 }],
  ['pushed at 1.6 m/s', { ...DEFAULT_PARAMS, push: 1.6 }],
];
for (const [name, params] of cases) {
  const t = thresholds(params);
  console.log(
    `${name.padEnd(32)} quarter turn ${cm(t.quarter)}, three quarters ${cm(t.threeQuarter)}, full turn ${cm(t.full)}, 1¼ turns ${cm(t.fiveQuarter)}`,
  );
}

title('Butter (dining table, 75 cm)');
for (const butter of [0, 0.008, 0.02, 0.04]) {
  const params = { ...DEFAULT_PARAMS, butter };
  const shift = bodyOf(params).e - params.thickness / 2;
  const { landing } = simulateDrop(params);
  console.log(
    `${String(butter * 1000).padStart(3)} g: centre of mass ${(shift * 1000).toFixed(2)} mm up, lands at ${deg(landing.theta)}; ${series(params)}`,
  );
}
for (const height of [0.9, 3]) {
  for (const butter of [0, 0.008, 0.04]) {
    console.log(
      `${cm(height)} ${String(butter * 1000).padStart(3)} g: ${series({ ...DEFAULT_PARAMS, height, butter })}`,
    );
  }
}
console.log(
  `bread 20 g vs 80 g with butter in proportion: ${deg(simulateDrop({ ...DEFAULT_PARAMS, mass: 0.02, butter: 0.02 * (8 / 35) }).landing.theta)} vs ${deg(simulateDrop({ ...DEFAULT_PARAMS, mass: 0.08, butter: 0.08 * (8 / 35) }).landing.theta)}`,
);

title('Push speed (75 cm table, 1.5 mm overhang, no spread)');
for (const push of [0, 0.08, 0.3, 0.5, 0.8, 1, 1.2, 1.6, 2]) {
  console.log(`${String(push).padStart(5)} m/s  ${nominal({ ...DEFAULT_PARAMS, push })}`);
}
const side = (params: DropParams) => simulateDrop(params).landing.side;
for (const height of [0.75, 0.9]) {
  const limit = crossing(0.5, 2.5, (push) => side({ ...DEFAULT_PARAMS, height, push }) === 'up');
  console.log(`${cm(height)}: lands butter-up for pushes above ${(limit * 100).toFixed(0)} cm/s`);
}

title('Overhang (75 cm table, from rest and at the default 8 cm/s, no spread)');
for (const push of [0, 0.08]) {
  const limit = crossing(
    0.0005,
    0.02,
    (overhang) => side({ ...DEFAULT_PARAMS, push, overhang }) === 'up',
  );
  const eta = limit / (DEFAULT_PARAMS.length / 2);
  console.log(
    `push ${push}: over-rotates to butter-up once the overhang exceeds ${(limit * 1000).toFixed(2)} mm (eta = ${eta.toFixed(3)})`,
  );
}
for (const height of [0.75, 0.9]) {
  let down = 0;
  const steps = 500;
  for (let i = 0; i < steps; i++) {
    const overhang = 0.0002 + ((0.025 - 0.0002) * (i + 0.5)) / steps;
    if (side({ ...DEFAULT_PARAMS, height, overhang }) === 'down') down++;
  }
  console.log(
    `${cm(height)}: butter-down for ${pct(down / steps)} of overhangs between 0.2 and 25 mm`,
  );
}

title('Gravity');
for (const [name, gravity] of Object.entries(GRAVITY)) {
  const rest = simulateDrop({ ...DEFAULT_PARAMS, gravity, push: 0 });
  const pushed = simulateDrop({ ...DEFAULT_PARAMS, gravity });
  console.log(
    `${name.padEnd(6)} from rest: ${deg(rest.landing.theta)} in ${rest.duration.toFixed(2)} s | default push: ${deg(pushed.landing.theta)} butter ${pushed.landing.side} | ${series({ ...DEFAULT_PARAMS, gravity })}`,
  );
  for (const height of [0.9, 3]) {
    console.log(`       ${cm(height)}: ${series({ ...DEFAULT_PARAMS, gravity, height })}`);
  }
  const limit = crossing(
    0.05,
    2.5,
    (push) => side({ ...DEFAULT_PARAMS, gravity, push }) === 'up' && push > 0.3,
  );
  console.log(`       75 cm: butter-up for pushes above about ${(limit * 100).toFixed(0)} cm/s`);
}

title('Tipping over the first corner instead of reading the impact angle');
for (const height of HEIGHTS) {
  console.log(
    `${cm(height)}  angle rule: ${series({ ...DEFAULT_PARAMS, height })} | corner rule: ${series({ ...DEFAULT_PARAMS, height, settle: true })}`,
  );
}

title('Friction (75 cm, default nudge, no spread)');
for (const friction of [0.1, 0.25, 0.5, 1]) {
  console.log(`mu ${friction}: ${nominal({ ...DEFAULT_PARAMS, friction })}`);
}
