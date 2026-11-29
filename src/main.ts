import './styles.css';
import {
  applyNudge,
  bodyOf,
  drawNudges,
  land,
  releaseOf,
  simulateDrop,
  slipOnsetAngle,
  thresholds,
  type DropResult,
  type Nudge,
  type Side,
} from './sim';
import { buildControls } from './ui/controls';
import {
  capitalise,
  decimal,
  degrees,
  length,
  millimetres,
  percent,
  seconds,
  speed,
  turns,
} from './ui/format';
import { LaneView, flopTime, type Bounds } from './ui/laneview';
import { MAP_COLUMNS, MAP_ROWS, MAP_SAMPLES, MapView } from './ui/mapview';
import {
  DEFAULT_STATE,
  RATES,
  RATE_LABEL,
  cloneState,
  decodeState,
  encodeState,
  furnitureName,
  laneParams,
  type AppState,
} from './ui/state';
import { fitCanvas, initTheme, readPalette, withAlpha, type Palette } from './ui/theme';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

let state: AppState = decodeState(location.search);
let palette: Palette = readPalette();

/** One series of drops: the nudges, how far through it we are, and what has landed. */
interface Series {
  nudges: Nudge[];
  index: number;
  results: DropResult[];
  /** Seconds into the current drop. */
  time: number;
  /** When the last slice of the current drop has come to rest. */
  end: number;
  outcomes: [Side[], Side[], Side[]];
  finished: boolean;
}

let series: Series;
let bounds: Bounds[] = [];
let playing = !reducedMotion.matches;
let dirty = true;
/** Real seconds the finished drop has been held on screen before the next one starts. */
let held = 0;
const HOLD = 0.9;

const lanes = [0, 1, 2].map(
  (i) =>
    new LaneView(
      i,
      (height) => {
        state.lanes[i].height = height;
        settingsChanged();
      },
      (push) => {
        state.lanes[i].push = push;
        settingsChanged();
      },
    ),
);
$('lanes').append(...lanes.map((lane) => lane.root));

const controls = buildControls($<HTMLFormElement>('settings'), () => state, settingsChanged);

const laneName = (i: number) => {
  const h = state.lanes[i].height;
  return furnitureName(h) ? `the ${furnitureName(h)}` : `the ${length(h)} table`;
};

function list(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/* Series */

function dropAt(index: number, record: boolean): DropResult[] {
  return [0, 1, 2].map((lane) =>
    simulateDrop(applyNudge(laneParams(state, lane), series.nudges[index], state.spread), record),
  );
}

function loadDrop(index: number): void {
  series.index = index;
  series.results = dropAt(index, true);
  series.time = 0;
  series.end = Math.max(...series.results.map((r) => r.duration + flopTime(r)));
  held = 0;
}

function startSeries(): void {
  series = {
    nudges: drawNudges(state.seed, state.drops),
    index: 0,
    results: [],
    time: 0,
    end: 0,
    outcomes: [[], [], []],
    finished: false,
  };
  loadDrop(0);

  // Each lane's frame is fitted to its nominal drop, with room for harder pushes in the series.
  const tallest = Math.max(...state.lanes.map((lane) => lane.height));
  bounds = [0, 1, 2].map((lane) => {
    const params = laneParams(state, lane);
    const nominal = simulateDrop(params);
    const { release, landing } = nominal;
    const reach = release.x + release.vx * landing.fallTime;
    return {
      left: -(params.length / 2) - 0.045,
      right: Math.max(0.16, reach * (1 + 1.2 * state.spread.push) + params.length * 0.9),
      height: state.sharedScale ? tallest : params.height,
    };
  });
  if (reducedMotion.matches) series.time = series.end;
  dirty = true;
}

/** Outcomes to show: finished drops plus any slice of the current drop that has landed. */
function shownOutcomes(lane: number): Side[] {
  const done = series.outcomes[lane];
  if (series.finished || done.length > series.index) return done;
  const current = series.results[lane];
  return series.time >= current.duration ? [...done, current.landing.side] : done;
}

function bankDrop(): void {
  series.results.forEach((result, lane) => {
    if (series.outcomes[lane].length === series.index) {
      series.outcomes[lane].push(result.landing.side);
    }
  });
}

function nextDrop(): void {
  bankDrop();
  if (series.index + 1 >= state.drops) {
    series.finished = true;
    playing = false;
  } else {
    loadDrop(series.index + 1);
  }
  dirty = true;
}

function finishSeries(): void {
  bankDrop();
  for (let i = series.index + 1; i < state.drops; i++) {
    dropAt(i, false).forEach((result, lane) => series.outcomes[lane].push(result.landing.side));
  }
  // The last drop of the series stays on screen, landed.
  if (series.index !== state.drops - 1) loadDrop(state.drops - 1);
  series.time = series.end;
  series.finished = true;
  playing = false;
  dirty = true;
}

/* Text around the lanes */

function updateVerdict(): void {
  const landed = series.results.every((r) => series.time >= r.duration);
  const line = $('verdict-line');
  const detail = $('verdict-detail');
  if (!landed) {
    if (series.index === 0 && !series.finished) {
      line.textContent = 'Same nudge, three heights. Watch how far round each slice gets.';
      detail.textContent = '';
    }
    return;
  }
  const down = [0, 1, 2].filter((i) => series.results[i].landing.side === 'down');
  const up = [0, 1, 2].filter((i) => series.results[i].landing.side === 'up');
  let text: string;
  if (up.length === 0) text = 'Butter down from all three.';
  else if (down.length === 0) text = 'Butter up from all three.';
  else {
    text = `Butter down from ${list(down.map(laneName))}, butter up from ${list(up.map(laneName))}.`;
  }
  const parts = series.results.map(
    (r, i) =>
      `${capitalise(laneName(i))}: ${seconds(r.landing.fallTime)} in the air, ${turns(r.landing.theta)} turns`,
  );
  const sameNudge = state.lanes.every((lane) => lane.push === state.lanes[0].push);
  const spin = series.results[0].release.omega / (2 * Math.PI);
  const lead = sameNudge
    ? `All three left the edge turning at ${decimal(spin, 2)} turns a second; the only difference is how long they had. `
    : '';
  const next = `${lead}${parts.join('. ')}.`;
  if (line.textContent !== text) line.textContent = text;
  if (detail.textContent !== next) detail.textContent = next;
}

function updateTransport(): void {
  const play = $('play');
  const label = series.finished ? 'Replay' : playing ? 'Pause' : 'Play';
  if (play.textContent !== label) play.textContent = label;
  $('clock').textContent = `${decimal(Math.min(series.time, series.end), 3)} s`;
  $('rate').textContent = RATE_LABEL[state.rate];
  $<HTMLButtonElement>('slower').disabled = state.rate === RATES[0];
  $<HTMLButtonElement>('faster').disabled = state.rate === RATES[RATES.length - 1];
  $<HTMLButtonElement>('finish').disabled = series.finished;

  const drop = series.results[0].params;
  const own = state.lanes.some((lane) => lane.push !== null);
  const pushText = own ? '' : `, pushed at ${speed(drop.push)}`;
  const text = `Drop ${series.index + 1} of ${state.drops}${pushText}, ${millimetres(drop.overhang)} over the edge`;
  const count = $('drop-count');
  if (count.textContent !== text) count.textContent = text;
}

function updateReach(): void {
  const params = { ...state.params };
  const t = thresholds(params);
  const line = $('reach-line');
  if (t.threeQuarter === null) {
    line.textContent =
      'With this push the slice turns so slowly that no table under 200 m would bring it the whole way round.';
  } else {
    const side = params.butterUp ? 'butter-up' : 'butter-down';
    let text = `For this nudge to bring the slice far enough round to land ${side}, the way it started, the table has to be at least ${length(t.threeQuarter)} tall. A clean full turn takes ${length(t.full ?? 0)}.`;
    if (t.quarter !== null && t.quarter > 0.01) {
      text += ` Under ${length(t.quarter)} it has no time to turn over in the first place.`;
    }
    line.textContent = text;
  }
  const own = state.lanes.some((lane) => lane.push !== null);
  $('reach-note').textContent =
    `Worked out for the nudge in the settings, with no spread${own ? ' (a lane with a push of its own is not on this scale)' : ''}. Shaded stretches are heights that end butter-down. Matthews’ figure for a slice that only just tips off the edge is about 3 m.`;

  // A strip of table heights from the floor up to six metres.
  const canvas = $<HTMLCanvasElement>('reach-strip');
  const width = canvas.clientWidth;
  if (width === 0) return;
  const height = 54;
  const ctx = fitCanvas(canvas, width, height);
  ctx.clearRect(0, 0, width, height);
  const top = 6;
  const bar = 20;
  const max = 6;
  const x = (h: number) => Math.round((Math.min(h, max) / max) * (width - 1));
  ctx.fillStyle = palette.surface;
  ctx.fillRect(0, top, width, bar);
  ctx.fillStyle = withAlpha(palette.accent, 0.8);
  const { body, release } = releaseOf(params);
  for (let px = 0; px < width; px++) {
    const h = ((px + 0.5) / width) * max;
    const { side } = land(body, release, params.gravity, h, params.butterUp, params.settle);
    if (side === 'down') ctx.fillRect(px, top, 1, bar);
  }
  ctx.strokeStyle = palette.line;
  ctx.strokeRect(0.5, top + 0.5, width - 1, bar - 1);
  ctx.font = `500 11px ${palette.fontSans}`;
  ctx.fillStyle = palette.muted;
  ctx.textBaseline = 'top';
  for (let m = 0; m <= max; m++) {
    ctx.textAlign = m === 0 ? 'left' : m === max ? 'right' : 'center';
    ctx.fillText(`${m} m`, x(m), top + bar + 14);
    ctx.fillRect(Math.min(x(m), width - 1), top + bar, 1, 4);
  }
  state.lanes.forEach((lane, i) => {
    if (lane.push !== null) return;
    const mx = Math.min(width - 9, Math.max(9, x(lane.height)));
    ctx.beginPath();
    ctx.arc(mx, top + bar / 2, 8, 0, Math.PI * 2);
    ctx.fillStyle = palette.surface;
    ctx.fill();
    ctx.strokeStyle = palette.ink;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = palette.ink;
    ctx.font = `700 10.5px ${palette.fontSans}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(i + 1), mx, top + bar / 2 + 0.5);
  });
}

function updateNotes(): void {
  const params = laneParams(state, 0);
  const body = bodyOf(params);
  const nominal = simulateDrop(params);
  const { release, landing } = nominal;

  $('slip-note').textContent =
    `For a slice let go at rest with the current overhang and friction, that is at ${degrees(slipOnsetAngle(body, params.friction, params.overhang))}.`;
  const how =
    release.reason === 'end'
      ? 'its trailing end slides past the edge'
      : 'the edge stops pressing on it';
  $('numbers-note').textContent =
    `With the current settings and no spread, the first lane’s slice spends ${seconds(release.time)} on the edge and leaves it tilted ${degrees(release.theta)}, when ${how}, turning at ${decimal(release.omega / (2 * Math.PI), 2)} turns a second. It is in the air for ${seconds(landing.fallTime)} and touches the floor at ${degrees(landing.theta)}.`;

  const plain = simulateDrop({ ...params, butter: 0 });
  const shift = Math.abs(body.e - params.thickness / 2);
  $('butter-note').textContent =
    params.butter === 0
      ? 'At the moment there is no butter on the slice at all, and it falls the way it does anyway.'
      : `Here, ${decimal(params.butter * 1000, 0)} g of butter on ${decimal(params.mass * 1000, 0)} g of bread moves the centre of mass ${millimetres(shift)}. In the first lane the slice touches down at ${degrees(landing.theta)} with it and ${degrees(plain.landing.theta)} without.`;

  const strobe = strobeInterval();
  $('strobe-note').textContent = `Where it was, every ${decimal(strobe * 1000, 0)} ms`;
}

/** Time between ghosts: 1/30 s on Earth, stretched where things fall more slowly. */
function strobeInterval(): number {
  return Math.round(Math.sqrt(9.81 / state.params.gravity) * 33.3) / 1000;
}

/* Landing maps */

let mapsSeen = false;
let mapTimer = 0;
const maps = {
  push: new MapView($<HTMLCanvasElement>('map-push'), 'push', () => palette, mapProgress),
  overhang: new MapView(
    $<HTMLCanvasElement>('map-overhang'),
    'overhang',
    () => palette,
    mapProgress,
  ),
};

function mapMarkers(): void {
  maps.push.setMarkers(
    state.lanes.map((lane) => ({ x: lane.push ?? state.params.push, height: lane.height })),
  );
  maps.overhang.setMarkers(
    state.lanes.map((lane) => ({ x: state.params.overhang, height: lane.height })),
  );
}

function runMaps(): void {
  const noisy = state.spread.push > 0 || state.spread.overhang > 0;
  $('map-samples').textContent = noisy
    ? `${MAP_SAMPLES} drops with the spread set above that`
    : 'drops (one per spot, as the spread is zero) that';
  $('map-summary').textContent = '';
  maps.push.start(state.params, state.spread, state.seed);
  maps.overhang.start(state.params, state.spread, state.seed);
  mapProgress();
}

function mapProgress(): void {
  const progress = (maps.push.progress + maps.overhang.progress) / 2;
  const cells = MAP_COLUMNS * MAP_ROWS * 2;
  if (progress < 1) {
    $('map-status').textContent = `Dropping toast: ${percent(progress)}`;
    return;
  }
  $('map-status').textContent = `${decimal(cells, 0)} spots on the two maps`;
  const heights = [...new Set(state.lanes.map((lane) => lane.height))].sort((a, b) => a - b);
  const rows = heights.map((h) => `${percent(maps.push.rowShare(h))} from ${length(h)}`);
  $('map-summary').textContent =
    `Taking every push speed on the left map as equally likely, the slice lands butter-down ${list(rows)}. On the right map, where the slice is nudged at ${speed(state.params.push)} and only the overhang varies, the figures are ${list(heights.map((h) => `${percent(maps.overhang.rowShare(h))} from ${length(h)}`))}.`;
}

function scheduleMaps(): void {
  mapMarkers();
  if (!mapsSeen) return;
  window.clearTimeout(mapTimer);
  mapTimer = window.setTimeout(runMaps, 300);
}

new IntersectionObserver(
  (entries, observer) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    mapsSeen = true;
    observer.disconnect();
    runMaps();
  },
  { threshold: 0.15 },
).observe($('maps'));

/* Settings, URL, presets */

function settingsChanged(): void {
  const wasFinished = series?.finished;
  history.replaceState(null, '', `?${encodeState(state)}`);
  controls.sync(state);
  lanes.forEach((lane, i) => lane.setSetup(state.lanes[i], state.params.push));
  $<HTMLInputElement>('seed').value = String(state.seed);
  startSeries();
  if (wasFinished && !reducedMotion.matches) playing = true;
  updateReach();
  updateNotes();
  scheduleMaps();
}

const PRESETS: Record<string, (s: AppState) => void> = {
  default: () => {},
  pushes: (s) => {
    s.lanes = [
      { height: 0.75, push: 0.02 },
      { height: 0.75, push: 0.8 },
      { height: 0.75, push: 1.6 },
    ];
  },
  moon: (s) => {
    s.params.gravity = 1.62;
    s.rate = 0.5;
  },
  slab: (s) => {
    s.params.butter = 0.04;
  },
  dry: (s) => {
    s.params.butter = 0;
  },
  facedown: (s) => {
    s.params.butterUp = false;
  },
  ladder: (s) => {
    s.lanes = [
      { height: 0.45, push: null },
      { height: 0.75, push: null },
      { height: 1.1, push: null },
    ];
  },
};

document.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach((button) => {
  button.addEventListener('click', () => {
    const next = cloneState(DEFAULT_STATE);
    next.seed = state.seed;
    PRESETS[button.dataset.preset!](next);
    state = next;
    playing = !reducedMotion.matches;
    settingsChanged();
  });
});

/* Transport */

function togglePlay(): void {
  if (series.finished) {
    startSeries();
    playing = true;
  } else {
    playing = !playing;
    // In reduced motion the first drop is shown landed; playing starts it from the top.
    if (playing && series.time >= series.end && series.index === 0) series.time = 0;
  }
  dirty = true;
}

function step(direction: number): void {
  playing = false;
  const size = strobeInterval() / 4;
  series.time = Math.min(series.end, Math.max(0, series.time + direction * size));
  dirty = true;
}

function changeRate(direction: number): void {
  const at = RATES.indexOf(state.rate as (typeof RATES)[number]);
  state.rate = RATES[Math.min(RATES.length - 1, Math.max(0, at + direction))];
  history.replaceState(null, '', `?${encodeState(state)}`);
  dirty = true;
}

function restart(): void {
  startSeries();
  playing = !reducedMotion.matches;
}

function reseed(): void {
  state.seed = Math.floor(Math.random() * 1_000_000);
  settingsChanged();
}

$('play').addEventListener('click', togglePlay);
$('restart').addEventListener('click', restart);
$('step-back').addEventListener('click', () => step(-1));
$('step-on').addEventListener('click', () => step(1));
$('slower').addEventListener('click', () => changeRate(-1));
$('faster').addEventListener('click', () => changeRate(1));
$('finish').addEventListener('click', finishSeries);
$('reseed').addEventListener('click', reseed);
$('map-run').addEventListener('click', () => {
  mapsSeen = true;
  runMaps();
});
$<HTMLInputElement>('seed').addEventListener('change', (event) => {
  const value = Number((event.target as HTMLInputElement).value);
  if (Number.isFinite(value)) {
    state.seed = Math.min(999999, Math.max(0, Math.round(value)));
    settingsChanged();
  }
});

$('reset').addEventListener('click', () => {
  state = cloneState(DEFAULT_STATE);
  settingsChanged();
});

$('copy-link').addEventListener('click', async () => {
  const button = $('copy-link');
  try {
    await navigator.clipboard.writeText(location.href);
    button.textContent = 'Link copied';
  } catch {
    button.textContent = 'Copy it from the address bar';
  }
  window.setTimeout(() => (button.textContent = 'Copy link to this setup'), 1800);
});

const shortcuts = $<HTMLDialogElement>('shortcuts');
$('shortcuts-open').addEventListener('click', () => shortcuts.showModal());

const toggleTheme = initTheme(() => {
  palette = readPalette();
  $('theme-label').textContent =
    document.documentElement.dataset.theme === 'dark' ? 'Light' : 'Dark';
  dirty = true;
  if (series) {
    updateReach();
    maps.push.draw();
    maps.overhang.draw();
  }
});
$('theme-toggle').addEventListener('click', toggleTheme);

document.addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey || shortcuts.open) return;
  const target = event.target as HTMLElement;
  const typing =
    target instanceof HTMLSelectElement ||
    target instanceof HTMLTextAreaElement ||
    (target instanceof HTMLInputElement && target.type !== 'range' && target.type !== 'checkbox');
  if (typing) return;
  // Space on a focused button or checkbox already does something.
  if (
    event.key === ' ' &&
    (target instanceof HTMLButtonElement ||
      target instanceof HTMLInputElement ||
      target.tagName === 'SUMMARY')
  )
    return;
  const actions: Record<string, () => void> = {
    ' ': togglePlay,
    r: restart,
    s: finishSeries,
    n: reseed,
    m: () => {
      mapsSeen = true;
      $('maps').scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth' });
      runMaps();
    },
    t: toggleTheme,
    ',': () => step(-1),
    '.': () => step(1),
    '[': () => changeRate(-1),
    ']': () => changeRate(1),
    '?': () => shortcuts.showModal(),
  };
  const action = actions[event.key.length === 1 ? event.key.toLowerCase() : event.key];
  if (!action) return;
  event.preventDefault();
  action();
});

/* The settings rail is open on wide screens and folded away on a phone. */
const details = $<HTMLDetailsElement>('settings-details');
const wide = window.matchMedia('(min-width: 62rem)');
const placeSettings = () => (details.open = wide.matches);
placeSettings();
wide.addEventListener('change', placeSettings);

/* Frame loop */

function sceneHeight(): number {
  const width = lanes[0].root.querySelector('canvas')!.clientWidth;
  return Math.round(Math.min(470, Math.max(250, width * 1.45)));
}

function draw(): void {
  const chartTime = Math.max(...series.results.map((r) => r.duration)) * 1.04;
  const most = Math.max(...series.results.map((r) => r.landing.theta)) / (2 * Math.PI);
  const chartTurns = Math.max(1, Math.ceil(most * 2 + 0.1) / 2);
  const strobe = strobeInterval();
  const height = sceneHeight();
  lanes.forEach((lane, i) => {
    lane.draw(
      {
        result: series.results[i],
        time: series.time,
        bounds: bounds[i],
        strobe,
        chartTime,
        chartTurns,
        outcomes: shownOutcomes(i),
        drops: state.drops,
      },
      palette,
      height,
    );
  });
  updateVerdict();
  updateTransport();
}

let last = performance.now();
function frame(now: number): void {
  // A background tab can hand back a huge gap; the fall should not jump because of it.
  const elapsed = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (playing && !series.finished) {
    if (series.time < series.end) {
      series.time = Math.min(series.end, series.time + elapsed * state.rate);
    } else {
      held += elapsed;
      if (held >= HOLD) nextDrop();
    }
    dirty = true;
  }
  if (dirty) {
    dirty = false;
    draw();
  }
  requestAnimationFrame(frame);
}

new ResizeObserver(() => {
  dirty = true;
  updateReach();
  maps.push.draw();
  maps.overhang.draw();
}).observe($('lanes'));

settingsChanged();
// The address bar should stay clean until something is actually changed.
if (location.search === `?${encodeState(DEFAULT_STATE)}`) {
  history.replaceState(null, '', location.pathname);
}
document.fonts.ready.then(() => {
  palette = readPalette();
  dirty = true;
  updateReach();
  mapMarkers();
});
requestAnimationFrame(frame);
