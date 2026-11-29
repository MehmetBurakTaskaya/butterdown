import { GRAVITY, bodyOf } from '../sim';
import { decimal, millimetres, speed } from './format';
import { LIMITS, gravityPreset, type AppState } from './state';

type Hint = string | ((state: AppState) => string);

interface SliderSpec {
  kind: 'slider';
  id: string;
  label: string;
  min: number;
  max: number;
  step: number;
  read: (state: AppState) => number;
  write: (state: AppState, value: number) => void;
  format: (value: number) => string;
  hint?: Hint;
}

interface SelectSpec {
  kind: 'select';
  id: string;
  label: string;
  options: Array<[value: string, label: string]>;
  read: (state: AppState) => string;
  write: (state: AppState, value: string) => void;
  hint?: Hint;
}

interface ToggleSpec {
  kind: 'toggle';
  id: string;
  label: string;
  read: (state: AppState) => boolean;
  write: (state: AppState, value: boolean) => void;
  hint?: Hint;
}

type Spec = SliderSpec | SelectSpec | ToggleSpec;

interface Group {
  title: string;
  note?: string;
  fields: Spec[];
}

const cm = (value: number) => `${value} cm`;
const pct = (value: number) => `± ${value}%`;
const grams = (value: number) => `${value} g`;

const heightField = (lane: number): SliderSpec => ({
  kind: 'slider',
  id: `height-${lane}`,
  label: `Table ${lane + 1}`,
  min: LIMITS.height[0] * 100,
  max: LIMITS.height[1] * 100,
  step: 5,
  read: (s) => Math.round(s.lanes[lane].height * 100),
  write: (s, v) => (s.lanes[lane].height = v / 100),
  format: cm,
});

const GROUPS: Group[] = [
  {
    title: 'The tables',
    fields: [heightField(0), heightField(1), heightField(2)],
  },
  {
    title: 'The nudge',
    fields: [
      {
        kind: 'slider',
        id: 'push',
        label: 'Push speed',
        min: 0,
        max: LIMITS.push[1] * 100,
        step: 1,
        read: (s) => Math.round(s.params.push * 100),
        write: (s, v) => (s.params.push = v / 100),
        format: (v) => speed(v / 100),
        hint: 'How fast the slice is sliding when its centre crosses the edge.',
      },
      {
        kind: 'slider',
        id: 'overhang',
        label: 'Overhang at the start',
        min: LIMITS.overhang[0] * 1000,
        max: LIMITS.overhang[1] * 1000,
        step: 0.1,
        read: (s) => Math.round(s.params.overhang * 10000) / 10,
        write: (s, v) => (s.params.overhang = v / 1000),
        format: (v) => `${decimal(v, 1)} mm`,
        hint: (s) =>
          `Centre of the slice past the edge: ${decimal((s.params.overhang / (s.params.length / 2)) * 100, 1)}% of its half-length.`,
      },
      {
        kind: 'slider',
        id: 'friction',
        label: 'Friction on the edge',
        min: LIMITS.friction[0] * 100,
        max: LIMITS.friction[1] * 100,
        step: 1,
        read: (s) => Math.round(s.params.friction * 100),
        write: (s, v) => (s.params.friction = v / 100),
        format: (v) => decimal(v / 100, 2),
        hint: 'Matthews measured about 0.25 for toast on a table.',
      },
      {
        kind: 'select',
        id: 'side',
        label: 'Butter starts',
        options: [
          ['up', 'on top'],
          ['down', 'underneath'],
        ],
        read: (s) => (s.params.butterUp ? 'up' : 'down'),
        write: (s, v) => (s.params.butterUp = v === 'up'),
      },
    ],
  },
  {
    title: 'The slice',
    fields: [
      {
        kind: 'slider',
        id: 'size',
        label: 'Side length',
        min: LIMITS.length[0] * 100,
        max: LIMITS.length[1] * 100,
        step: 0.5,
        read: (s) => Math.round(s.params.length * 1000) / 10,
        write: (s, v) => (s.params.length = v / 100),
        format: (v) => `${decimal(v, 1)} cm`,
      },
      {
        kind: 'slider',
        id: 'thickness',
        label: 'Thickness',
        min: LIMITS.thickness[0] * 1000,
        max: LIMITS.thickness[1] * 1000,
        step: 1,
        read: (s) => Math.round(s.params.thickness * 1000),
        write: (s, v) => (s.params.thickness = v / 1000),
        format: (v) => `${v} mm`,
      },
      {
        kind: 'slider',
        id: 'mass',
        label: 'Bread',
        min: LIMITS.mass[0] * 1000,
        max: LIMITS.mass[1] * 1000,
        step: 1,
        read: (s) => Math.round(s.params.mass * 1000),
        write: (s, v) => (s.params.mass = v / 1000),
        format: grams,
        hint: 'Only its ratio to the butter enters the equations.',
      },
      {
        kind: 'slider',
        id: 'butter',
        label: 'Butter',
        min: 0,
        max: LIMITS.butter[1] * 1000,
        step: 1,
        read: (s) => Math.round(s.params.butter * 1000),
        write: (s, v) => (s.params.butter = v / 1000),
        format: grams,
        hint: (s) => {
          const shift = Math.abs(bodyOf(s.params).e - s.params.thickness / 2);
          return `Moves the centre of mass ${millimetres(shift)} towards the buttered face.`;
        },
      },
    ],
  },
  {
    title: 'Gravity',
    fields: [
      {
        kind: 'select',
        id: 'planet',
        label: 'Where',
        options: [
          ['earth', 'Earth'],
          ['moon', 'Moon'],
          ['mars', 'Mars'],
          ['custom', 'Somewhere else'],
        ],
        read: (s) => gravityPreset(s.params.gravity),
        write: (s, v) => {
          if (v in GRAVITY) s.params.gravity = GRAVITY[v as keyof typeof GRAVITY];
        },
      },
      {
        kind: 'slider',
        id: 'gravity',
        label: 'g',
        min: LIMITS.gravity[0],
        max: LIMITS.gravity[1],
        step: 0.01,
        read: (s) => s.params.gravity,
        write: (s, v) => (s.params.gravity = v),
        format: (v) => `${decimal(v, 2)} m/s²`,
      },
    ],
  },
  {
    title: 'Repeated drops',
    note: 'How unsteady the hand is from one drop to the next.',
    fields: [
      {
        kind: 'slider',
        id: 'spread-push',
        label: 'Spread of the push',
        min: 0,
        max: 100,
        step: 5,
        read: (s) => Math.round(s.spread.push * 100),
        write: (s, v) => (s.spread.push = v / 100),
        format: pct,
      },
      {
        kind: 'slider',
        id: 'spread-overhang',
        label: 'Spread of the overhang',
        min: 0,
        max: 100,
        step: 5,
        read: (s) => Math.round(s.spread.overhang * 100),
        write: (s, v) => (s.spread.overhang = v / 100),
        format: pct,
      },
      {
        kind: 'slider',
        id: 'drops',
        label: 'Drops in a series',
        min: LIMITS.drops[0],
        max: LIMITS.drops[1],
        step: 10,
        read: (s) => s.drops,
        write: (s, v) => (s.drops = v),
        format: String,
      },
    ],
  },
  {
    title: 'Floor and drawing',
    fields: [
      {
        kind: 'toggle',
        id: 'settle',
        label: 'Let it tip over its corner',
        read: (s) => s.params.settle,
        write: (s, v) => (s.params.settle = v),
        hint: 'A simplification: the first corner sticks to the floor and the slice falls whichever way its momentum takes it. Off, the side is read from the tilt at first contact.',
      },
      {
        kind: 'toggle',
        id: 'shared-scale',
        label: 'Same scale in all lanes',
        read: (s) => s.sharedScale,
        write: (s, v) => (s.sharedScale = v),
      },
    ],
  },
];

export interface Controls {
  /** Brings every field in line with the state, after a preset or a change made elsewhere. */
  sync: (state: AppState) => void;
}

export function buildControls(
  form: HTMLFormElement,
  state: () => AppState,
  onChange: () => void,
): Controls {
  const syncers: Array<(state: AppState) => void> = [];

  for (const group of GROUPS) {
    const fieldset = document.createElement('fieldset');
    const legend = document.createElement('legend');
    legend.textContent = group.title;
    fieldset.append(legend);
    if (group.note) {
      const note = document.createElement('p');
      note.className = 'group-note';
      note.textContent = group.note;
      fieldset.append(note);
    }

    for (const spec of group.fields) {
      const field = document.createElement('div');
      field.className = `field field-${spec.kind}`;
      const label = document.createElement('label');
      label.htmlFor = `set-${spec.id}`;
      label.textContent = spec.label;

      const hint = document.createElement('p');
      hint.className = 'hint';
      const showHint = (s: AppState) => {
        if (!spec.hint) return;
        hint.textContent = typeof spec.hint === 'string' ? spec.hint : spec.hint(s);
      };

      if (spec.kind === 'slider') {
        const input = document.createElement('input');
        input.type = 'range';
        input.id = `set-${spec.id}`;
        input.min = String(spec.min);
        input.max = String(spec.max);
        input.step = String(spec.step);
        const output = document.createElement('output');
        output.htmlFor.add(input.id);
        const show = (value: number) => {
          output.textContent = spec.format(value);
          input.setAttribute('aria-valuetext', output.textContent);
        };
        input.addEventListener('input', () => {
          spec.write(state(), Number(input.value));
          show(Number(input.value));
          onChange();
        });
        syncers.push((s) => {
          input.value = String(spec.read(s));
          show(spec.read(s));
        });
        field.append(label, output, input);
      } else if (spec.kind === 'select') {
        const select = document.createElement('select');
        select.id = `set-${spec.id}`;
        for (const [value, text] of spec.options) select.add(new Option(text, value));
        select.addEventListener('change', () => {
          spec.write(state(), select.value);
          onChange();
        });
        syncers.push((s) => (select.value = spec.read(s)));
        field.append(label, select);
      } else {
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.id = `set-${spec.id}`;
        input.addEventListener('change', () => {
          spec.write(state(), input.checked);
          onChange();
        });
        syncers.push((s) => (input.checked = spec.read(s)));
        field.append(input, label);
      }
      if (spec.hint) {
        syncers.push(showHint);
        field.append(hint);
      }
      fieldset.append(field);
    }
    form.append(fieldset);
  }

  const sync = (s: AppState) => syncers.forEach((fn) => fn(s));
  sync(state());
  return { sync };
}
