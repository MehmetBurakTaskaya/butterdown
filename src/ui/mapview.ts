import type { DropParams, MapAxis, MapRequest, Spread } from '../sim';
import { length, speed } from './format';
import { FURNITURE } from './state';
import { fitCanvas, rgb, type Palette } from './theme';

export const MAP_COLUMNS = 168;
export const MAP_ROWS = 120;
export const MAP_SAMPLES = 24;
const HEIGHT_RANGE = [0.2, 6] as const;

const RANGES: Record<MapAxis, readonly [number, number]> = {
  push: [0, 2.5],
  overhang: [0.0002, 0.025],
};

export interface Marker {
  x: number;
  height: number;
}

/** Heights are spaced evenly in the logarithm, so furniture is not squeezed into a corner. */
function rowHeights(): number[] {
  const [lo, hi] = HEIGHT_RANGE;
  return Array.from({ length: MAP_ROWS }, (_, row) => lo * (hi / lo) ** ((row + 0.5) / MAP_ROWS));
}

function columnValues(axis: MapAxis): number[] {
  const [lo, hi] = RANGES[axis];
  return Array.from(
    { length: MAP_COLUMNS },
    (_, column) => lo + ((hi - lo) * (column + 0.5)) / MAP_COLUMNS,
  );
}

export class MapView {
  private worker: Worker | null = null;
  private shares = new Float32Array(MAP_COLUMNS * MAP_ROWS).fill(-1);
  private done = 0;
  private image: HTMLCanvasElement;
  private markers: Marker[] = [];
  private pending = false;

  constructor(
    private canvas: HTMLCanvasElement,
    private axis: MapAxis,
    private palette: () => Palette,
    private onProgress: () => void,
  ) {
    this.image = document.createElement('canvas');
    this.image.width = MAP_COLUMNS;
    this.image.height = MAP_ROWS;
  }

  get progress(): number {
    return this.done / MAP_COLUMNS;
  }

  /** Share of the map's cells in which more than half the drops land butter-down. */
  get downShare(): number {
    let down = 0;
    for (const share of this.shares) if (share > 0.5) down++;
    return down / this.shares.length;
  }

  /** Mean butter-down share along the row nearest to `height`. */
  rowShare(height: number): number {
    const [lo, hi] = HEIGHT_RANGE;
    const row = Math.min(
      MAP_ROWS - 1,
      Math.max(0, Math.floor((Math.log(height / lo) / Math.log(hi / lo)) * MAP_ROWS)),
    );
    let sum = 0;
    for (let column = 0; column < MAP_COLUMNS; column++)
      sum += this.shares[column * MAP_ROWS + row];
    return sum / MAP_COLUMNS;
  }

  setMarkers(markers: Marker[]): void {
    this.markers = markers;
    this.draw();
  }

  start(params: DropParams, spread: Spread, seed: number): void {
    this.worker?.terminate();
    this.shares.fill(-1);
    this.done = 0;
    const worker = new Worker(new URL('../worker/map.worker.ts', import.meta.url), {
      type: 'module',
    });
    this.worker = worker;
    worker.onmessage = (event: MessageEvent<{ column: number; shares?: Float32Array }>) => {
      const { column, shares } = event.data;
      if (column < 0 || !shares) {
        worker.terminate();
        if (this.worker === worker) this.worker = null;
      } else {
        this.shares.set(shares, column * MAP_ROWS);
        this.done = column + 1;
      }
      // Columns arrive faster than frames; one repaint per frame is plenty.
      if (!this.pending) {
        this.pending = true;
        requestAnimationFrame(() => {
          this.pending = false;
          this.draw();
          this.onProgress();
        });
      }
    };
    const request: MapRequest = {
      params,
      axis: this.axis,
      xs: columnValues(this.axis),
      heights: rowHeights(),
      spread,
      samples: MAP_SAMPLES,
      seed,
    };
    worker.postMessage(request);
    this.draw();
  }

  draw(): void {
    const p = this.palette();
    const width = this.canvas.clientWidth;
    if (width === 0) return;
    const height = Math.round(Math.min(420, Math.max(260, width * 0.72)));
    const ctx = fitCanvas(this.canvas, width, height);
    ctx.clearRect(0, 0, width, height);
    const pad = { left: 44, right: 8, top: 8, bottom: 34 };
    const w = width - pad.left - pad.right;
    const h = height - pad.top - pad.bottom;

    // The grid is painted one pixel per cell and stretched, which is far cheaper than rectangles.
    const image = this.image.getContext('2d')!;
    const data = image.createImageData(MAP_COLUMNS, MAP_ROWS);
    const from = rgb(p.surface);
    const to = rgb(p.accent);
    for (let column = 0; column < MAP_COLUMNS; column++) {
      for (let row = 0; row < MAP_ROWS; row++) {
        const share = this.shares[column * MAP_ROWS + row];
        const at = ((MAP_ROWS - 1 - row) * MAP_COLUMNS + column) * 4;
        if (share < 0) continue;
        for (let c = 0; c < 3; c++) data.data[at + c] = from[c] + (to[c] - from[c]) * share;
        data.data[at + 3] = 255;
      }
    }
    image.putImageData(data, 0, 0);
    ctx.fillStyle = p.paper;
    ctx.fillRect(pad.left, pad.top, w, h);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.image, pad.left, pad.top, w, h);

    const [xLo, xHi] = RANGES[this.axis];
    const [hLo, hHi] = HEIGHT_RANGE;
    const x = (value: number) => pad.left + ((value - xLo) / (xHi - xLo)) * w;
    const y = (value: number) => pad.top + h - (Math.log(value / hLo) / Math.log(hHi / hLo)) * h;

    ctx.strokeStyle = p.line;
    ctx.lineWidth = 1;
    ctx.strokeRect(pad.left + 0.5, pad.top + 0.5, w - 1, h - 1);

    ctx.font = `500 11px ${p.fontSans}`;
    ctx.fillStyle = p.muted;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (const tick of [0.25, 0.5, 1, 2, 4]) ctx.fillText(length(tick), pad.left - 6, y(tick));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const ticks =
      this.axis === 'push' ? [0, 0.5, 1, 1.5, 2, 2.5] : [0.005, 0.01, 0.015, 0.02, 0.025];
    for (const tick of ticks) {
      const label = this.axis === 'push' ? speed(tick) : `${tick * 1000} mm`;
      ctx.fillText(label, Math.min(x(tick), width - 22), pad.top + h + 5);
    }
    ctx.fillText(
      this.axis === 'push' ? 'push speed' : 'overhang at the start',
      pad.left + w / 2,
      pad.top + h + 19,
    );

    // Ordinary furniture, so the eye finds the heights that matter in a kitchen.
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = p.ink;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.font = `600 10.5px ${p.fontSans}`;
    for (const [furnitureHeight, name] of FURNITURE.slice(0, 4)) {
      const fy = Math.round(y(furnitureHeight)) + 0.5;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.moveTo(pad.left, fy);
      ctx.lineTo(pad.left + w, fy);
      ctx.stroke();
      ctx.globalAlpha = 1;
      const tw = ctx.measureText(name).width;
      ctx.fillStyle = p.surface;
      ctx.fillRect(pad.left + w - tw - 10, fy - 13, tw + 6, 12);
      ctx.fillStyle = p.ink;
      ctx.fillText(name, pad.left + w - 6, fy - 1);
    }
    ctx.setLineDash([]);

    this.markers.forEach((marker, i) => {
      const mx = Math.min(pad.left + w, Math.max(pad.left, x(marker.x)));
      const my = Math.min(pad.top + h, Math.max(pad.top, y(marker.height)));
      ctx.beginPath();
      ctx.arc(mx, my, 9, 0, Math.PI * 2);
      ctx.fillStyle = p.surface;
      ctx.fill();
      ctx.strokeStyle = p.ink;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = p.ink;
      ctx.font = `700 11px ${p.fontSans}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), mx, my + 0.5);
    });
  }
}
