import { poseAt, wilson, type DropResult, type Pose, type Side } from '../sim';
import { decimal, length, percent, speed } from './format';
import { FURNITURE, LANE_PUSHES, furnitureName, type LaneSetup } from './state';
import { fitCanvas, withAlpha, type Palette } from './theme';

/** World rectangle a lane has to show, in metres relative to the table edge. */
export interface Bounds {
  left: number;
  right: number;
  /** Table height the vertical scale is fitted to. */
  height: number;
}

export interface LaneFrame {
  result: DropResult;
  /** Seconds since the start of this drop. */
  time: number;
  bounds: Bounds;
  /** Time between two ghosts of the trail, s. */
  strobe: number;
  /** Shared axes of the three angle charts. */
  chartTime: number;
  chartTurns: number;
  /** Outcomes of this lane so far, oldest first. */
  outcomes: Side[];
  drops: number;
}

/** How long the drawn flop onto the floor takes, in units of √(a/g). */
const FLOP = 2.2;

export function flopTime(result: DropResult): number {
  return FLOP * Math.sqrt(result.body.a / result.params.gravity);
}

/**
 * Pose for drawing. After first contact the slice is eased down flat; that part is
 * decoration, the side it ends on was decided at the moment of contact.
 */
function drawnPose(result: DropResult, time: number): Pose {
  const pose = poseAt(result, time);
  if (time <= result.duration) return pose;
  const { body, landing, params } = result;
  const f = Math.min(1, (time - result.duration) / flopTime(result));
  const ease = f * f * (3 - 2 * f);
  const theta = pose.theta + (landing.restTheta - pose.theta) * ease;
  const flipped = Math.abs(Math.round(landing.restTheta / Math.PI)) % 2 === 1;
  // The reference point is on the face that started underneath, which may now be on top.
  const restY = -params.height + (flipped ? body.thickness : 0);
  const restX = pose.x + body.e * Math.sin(pose.theta);
  const x = pose.x + (restX - pose.x) * ease;
  let y = pose.y + (restY - pose.y) * ease;
  // Keep every corner on or above the floor while it turns.
  const sin = Math.sin(theta);
  const cos = Math.cos(theta);
  let lowest = Infinity;
  for (const along of [-body.a, body.a]) {
    for (const across of [0, body.thickness]) {
      lowest = Math.min(lowest, y - along * sin + across * cos);
    }
  }
  if (lowest < -params.height) y += -params.height - lowest;
  return { x, y, theta, phase: 'floor' };
}

export class LaneView {
  readonly root: HTMLElement;
  private heightSelect: HTMLSelectElement;
  private pushSelect: HTMLSelectElement;
  private resultEl: HTMLElement;
  private detailEl: HTMLElement;
  private scene: HTMLCanvasElement;
  private chart: HTMLCanvasElement;
  private tally: HTMLCanvasElement;
  private tallyText: HTMLElement;
  private lastSetup = '';

  constructor(
    index: number,
    onHeight: (height: number) => void,
    onPush: (push: number | null) => void,
  ) {
    const root = document.createElement('section');
    root.className = 'lane';
    root.setAttribute('aria-label', `Lane ${index + 1}`);
    root.innerHTML = `
      <div class="lane-head">
        <span class="lane-pick"><select aria-label="Table height, lane ${index + 1}"></select></span>
        <span class="lane-pick lane-pick-small"><select aria-label="Nudge, lane ${index + 1}"></select></span>
        <p class="lane-result"><strong></strong><span></span></p>
      </div>
      <canvas class="lane-scene" role="img" aria-label="The fall in lane ${index + 1}"></canvas>
      <canvas class="lane-chart" role="img" aria-label="Tilt against time, lane ${index + 1}"></canvas>
      <div class="lane-tally">
        <canvas aria-hidden="true"></canvas>
        <p></p>
      </div>`;
    this.root = root;
    const selects = root.querySelectorAll('select');
    this.heightSelect = selects[0];
    this.pushSelect = selects[1];
    this.resultEl = root.querySelector('.lane-result strong')!;
    this.detailEl = root.querySelector('.lane-result span')!;
    this.scene = root.querySelector('.lane-scene')!;
    this.chart = root.querySelector('.lane-chart')!;
    this.tally = root.querySelector('.lane-tally canvas')!;
    this.tallyText = root.querySelector('.lane-tally p')!;

    this.heightSelect.addEventListener('change', () => onHeight(Number(this.heightSelect.value)));
    this.pushSelect.addEventListener('change', () =>
      onPush(this.pushSelect.value === '' ? null : Number(this.pushSelect.value)),
    );
  }

  /** Rebuilds the two pickers when the lane's setup or the nudge in the settings changed. */
  setSetup(setup: LaneSetup, railPush: number): void {
    const key = `${setup.height}|${setup.push}|${railPush}`;
    if (key === this.lastSetup) return;
    this.lastSetup = key;

    const heights: Array<[number, string]> = FURNITURE.map(([h, name]) => [
      h,
      `${name.charAt(0).toUpperCase()}${name.slice(1)}, ${length(h)}`,
    ]);
    if (!furnitureName(setup.height)) {
      heights.push([setup.height, `A table of ${length(setup.height)}`]);
      heights.sort((a, b) => a[0] - b[0]);
    }
    this.heightSelect.replaceChildren(...heights.map(([h, text]) => new Option(text, String(h))));
    this.heightSelect.value = String(setup.height);

    const pushes: Array<[string, string]> = [['', `nudged at ${speed(railPush)}`]];
    for (const [v, name] of LANE_PUSHES) pushes.push([String(v), `${name} at ${speed(v)}`]);
    if (setup.push !== null && !LANE_PUSHES.some(([v]) => v === setup.push)) {
      pushes.push([String(setup.push), `pushed at ${speed(setup.push)}`]);
    }
    this.pushSelect.replaceChildren(...pushes.map(([v, text]) => new Option(text, v)));
    this.pushSelect.value = setup.push === null ? '' : String(setup.push);
  }

  draw(frame: LaneFrame, palette: Palette, sceneHeight: number): void {
    this.drawHead(frame);
    this.drawScene(frame, palette, sceneHeight);
    this.drawChart(frame, palette);
    this.drawTally(frame, palette);
  }

  private drawHead({ result, time }: LaneFrame): void {
    const { release, landing } = result;
    let headline: string;
    let state: string;
    if (time >= result.duration) {
      headline = landing.side === 'down' ? 'Butter down' : 'Butter up';
      state = landing.side;
    } else {
      headline = time < release.time ? 'On the edge' : 'Falling';
      state = 'pending';
    }
    const turned = poseAt(result, time).theta / (2 * Math.PI);
    const detail = `${decimal(turned, 2)} turns`;
    if (this.resultEl.textContent !== headline) this.resultEl.textContent = headline;
    if (this.resultEl.dataset.state !== state) this.resultEl.dataset.state = state;
    if (this.detailEl.textContent !== detail) this.detailEl.textContent = detail;
  }

  private drawScene(frame: LaneFrame, p: Palette, height: number): void {
    const { result, time, bounds, strobe } = frame;
    const { body, params } = result;
    const width = this.scene.clientWidth;
    if (width === 0) return;
    const ctx = fitCanvas(this.scene, width, height);
    ctx.clearRect(0, 0, width, height);

    const pad = { left: 0, right: 22, top: 10, bottom: 14 };
    const head = 0.09;
    const scale = Math.min(
      (width - pad.left - pad.right) / (bounds.right - bounds.left),
      (height - pad.top - pad.bottom) / (bounds.height + head),
    );
    const floorY = height - pad.bottom;
    // A lane fitted to a taller table than its own keeps its floor at the bottom.
    const sx = (x: number) => pad.left + (x - bounds.left) * scale;
    const sy = (y: number) => floorY - (y + params.height) * scale;

    // Floor.
    ctx.fillStyle = p.line;
    ctx.fillRect(0, floorY, width, 2);

    // Table: a slab and a leg, cut off at the left edge of the lane.
    const top = sy(0);
    const slab = Math.max(4, 0.035 * scale);
    ctx.fillStyle = p.ink;
    ctx.fillRect(0, top, sx(0), slab);
    ctx.fillStyle = p.line;
    const leg = Math.max(3, 0.03 * scale);
    ctx.fillRect(Math.max(0, sx(-0.06) - leg), top + slab, leg, floorY - top - slab);

    // Ruler on the right: a tick every 10 cm, longer every 50 cm, labelled at the table top.
    ctx.strokeStyle = p.muted;
    ctx.fillStyle = p.muted;
    ctx.lineWidth = 1;
    const rx = width - 1;
    const fine = 0.1 * scale >= 3;
    ctx.beginPath();
    for (let i = 0; i <= Math.floor(params.height * 10 + 1e-6); i++) {
      const major = i % 5 === 0;
      if (!major && !fine) continue;
      const y = Math.round(floorY - i * 0.1 * scale) + 0.5;
      ctx.moveTo(rx, y);
      ctx.lineTo(rx - (major ? 9 : 4), y);
    }
    ctx.moveTo(rx - 0.5, floorY);
    ctx.lineTo(rx - 0.5, top);
    ctx.stroke();
    ctx.font = `600 11px ${p.fontSans}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText(length(params.height), rx - 2, Math.max(12, top - 3));

    // Trail first, then the slice itself on top.
    const upTo = Math.min(time, result.duration);
    const count = Math.floor(upTo / strobe + 1e-9);
    for (let i = 0; i <= count; i++) {
      const at = i * strobe;
      if (at >= time - strobe * 0.25) break;
      this.drawSlice(
        ctx,
        p,
        poseAt(result, at),
        body.a,
        body.thickness,
        params.butterUp,
        scale,
        sx,
        sy,
        0.5,
      );
    }
    const pose = drawnPose(result, time);
    if (time >= result.duration && result.landing.side === 'down') {
      // A smear of butter where it came down.
      const f = Math.min(1, (time - result.duration) / flopTime(result));
      ctx.fillStyle = withAlpha(p.butter, 0.75 * f);
      const cx = sx(pose.x);
      ctx.beginPath();
      ctx.ellipse(cx, floorY + 1, body.a * scale * 1.25 * f + 1, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    this.drawSlice(ctx, p, pose, body.a, body.thickness, params.butterUp, scale, sx, sy, 1);
  }

  private drawSlice(
    ctx: CanvasRenderingContext2D,
    p: Palette,
    pose: Pose,
    a: number,
    thickness: number,
    butterUp: boolean,
    scale: number,
    sx: (x: number) => number,
    sy: (y: number) => number,
    alpha: number,
  ): void {
    // Screen y runs down and θ is clockwise for a slice tipping to the right, so they agree.
    const half = a * scale;
    const thick = Math.max(3.5, thickness * scale);
    const butter = Math.max(1.5, Math.min(thick * 0.42, 5));
    ctx.save();
    ctx.translate(sx(pose.x), sy(pose.y));
    ctx.rotate(pose.theta);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.bread;
    ctx.fillRect(-half, -thick, half * 2, thick);
    // Butter on one face, a toasted underside on the other: the two must not be confused.
    const under = Math.max(1.25, butter * 0.7);
    ctx.fillStyle = p.butter;
    ctx.fillRect(-half, butterUp ? -thick : -butter, half * 2, butter);
    ctx.fillStyle = p.crust;
    ctx.fillRect(-half, butterUp ? -under : -thick, half * 2, under);
    ctx.strokeStyle = p.crust;
    ctx.lineWidth = alpha < 1 ? 0.75 : 1.25;
    ctx.strokeRect(-half, -thick, half * 2, thick);
    ctx.restore();
  }

  private drawChart(frame: LaneFrame, p: Palette): void {
    const { result, time, chartTime, chartTurns } = frame;
    const width = this.chart.clientWidth;
    if (width === 0) return;
    const height = 112;
    const ctx = fitCanvas(this.chart, width, height);
    ctx.clearRect(0, 0, width, height);
    const pad = { left: 30, right: 6, top: 6, bottom: 16 };
    const w = width - pad.left - pad.right;
    const h = height - pad.top - pad.bottom;
    const maxAngle = chartTurns * 2 * Math.PI;
    const x = (t: number) => pad.left + (t / chartTime) * w;
    const y = (angle: number) => pad.top + h - (angle / maxAngle) * h;

    // Butter-down bands: a quarter turn to three quarters, then every full turn after.
    ctx.fillStyle = withAlpha(p.accent, 0.16);
    for (let k = 0; k * 2 * Math.PI + Math.PI / 2 < maxAngle; k++) {
      const from = k * 2 * Math.PI + Math.PI / 2;
      const to = Math.min(maxAngle, from + Math.PI);
      ctx.fillRect(pad.left, y(to), w, y(from) - y(to));
    }

    ctx.font = `500 10px ${p.fontSans}`;
    ctx.fillStyle = p.muted;
    ctx.strokeStyle = p.line;
    ctx.lineWidth = 1;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    const stepTurns = chartTurns > 2 ? 1 : 0.5;
    for (let turn = 0; turn <= chartTurns + 1e-9; turn += stepTurns) {
      ctx.fillText(`${turn * 360}°`, pad.left - 4, y(turn * 2 * Math.PI));
    }
    ctx.beginPath();
    ctx.moveTo(pad.left + 0.5, pad.top);
    ctx.lineTo(pad.left + 0.5, pad.top + h + 0.5);
    ctx.lineTo(pad.left + w, pad.top + h + 0.5);
    ctx.stroke();
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText(`${decimal(chartTime, 2)} s`, pad.left + w, pad.top + h + 3);
    ctx.textAlign = 'left';
    ctx.fillText('butter down', pad.left + 4, y(Math.min(maxAngle, 1.5 * Math.PI)) + 3);

    // The moment the edge lets go.
    const { release } = result;
    ctx.setLineDash([2, 3]);
    ctx.strokeStyle = p.muted;
    ctx.beginPath();
    ctx.moveTo(x(release.time), pad.top);
    ctx.lineTo(x(release.time), pad.top + h);
    ctx.stroke();
    ctx.setLineDash([]);

    const upTo = Math.min(time, result.duration);
    ctx.strokeStyle = p.ink;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x(0), y(0));
    const steps = 48;
    const edgeEnd = Math.min(upTo, release.time);
    for (let i = 1; i <= steps; i++) {
      const t = (edgeEnd * i) / steps;
      ctx.lineTo(x(t), y(poseAt(result, t).theta));
    }
    // In the air the tilt grows at a steady rate: a straight line.
    if (upTo > release.time) ctx.lineTo(x(upTo), y(poseAt(result, upTo).theta));
    ctx.stroke();

    if (time >= result.duration) {
      const down = result.landing.side === 'down';
      ctx.beginPath();
      ctx.arc(x(result.duration), y(result.landing.theta), 4.5, 0, Math.PI * 2);
      ctx.fillStyle = down ? p.accent : p.surface;
      ctx.fill();
      ctx.strokeStyle = p.ink;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  private drawTally({ outcomes, drops }: LaneFrame, p: Palette): void {
    const width = this.tally.clientWidth;
    if (width === 0) return;
    // As many rows as it takes for squares of a readable size.
    let cell = 9;
    let perRow = Math.max(1, Math.floor(width / cell));
    let rows = Math.ceil(drops / perRow);
    while (rows > 5 && cell > 4) {
      cell -= 1;
      perRow = Math.max(1, Math.floor(width / cell));
      rows = Math.ceil(drops / perRow);
    }
    const height = rows * cell;
    const ctx = fitCanvas(this.tally, width, height);
    ctx.clearRect(0, 0, width, height);
    const size = cell - 2;
    for (let i = 0; i < drops; i++) {
      const cx = (i % perRow) * cell;
      const cy = Math.floor(i / perRow) * cell;
      if (i >= outcomes.length) {
        ctx.fillStyle = p.line;
        ctx.fillRect(cx + size / 2 - 0.5, cy + size / 2 - 0.5, 1.5, 1.5);
      } else if (outcomes[i] === 'down') {
        ctx.fillStyle = p.accent;
        ctx.fillRect(cx, cy, size, size);
      } else {
        ctx.strokeStyle = p.muted;
        ctx.lineWidth = 1;
        ctx.strokeRect(cx + 0.5, cy + 0.5, size - 1, size - 1);
      }
    }

    const down = outcomes.filter((side) => side === 'down').length;
    let text: string;
    if (outcomes.length === 0) {
      text = 'No drops yet';
    } else {
      const { share, low, high } = wilson(down, outcomes.length);
      text = `${down} of ${outcomes.length} butter-down: ${percent(share)} (95% interval ${decimal(low * 100, 0)}–${percent(high)})`;
    }
    if (this.tallyText.textContent !== text) this.tallyText.textContent = text;
  }
}
