import type { BoxFilterId, Point, Rect } from "@/types/booth";
import { coverTransform } from "./drawCover";
import { EFFECT_DEFAULTS } from "./effectConfig";

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const hasValidPoints = (points: Point[] | null): points is Point[] =>
  Array.isArray(points) &&
  points.length >= 3 &&
  points.every((point) =>
    point !== null &&
    typeof point === "object" &&
    Number.isFinite(point.x) &&
    Number.isFinite(point.y),
  );

function alignPoints(current: Point[], target: Point[]): Point[] {
  let best = target;
  let bestDistance = Number.POSITIVE_INFINITY;
  const count = target.length;

  for (const direction of [1, -1]) {
    for (let offset = 0; offset < count; offset++) {
      let distance = 0;
      for (let index = 0; index < count; index++) {
        const targetIndex = (offset + direction * index + count) % count;
        const dx = current[index].x - target[targetIndex].x;
        const dy = current[index].y - target[targetIndex].y;
        distance += dx * dx + dy * dy;
      }
      if (distance < bestDistance) {
        bestDistance = distance;
        best = Array.from({ length: count }, (_, index) => {
          const targetIndex = (offset + direction * index + count) % count;
          return target[targetIndex];
        });
      }
    }
  }
  return best.map((point) => ({ ...point }));
}

const THERMAL_PALETTE = [
  [0, 0, 0],
  [30, 0, 150],
  [220, 0, 0],
  [255, 220, 0],
  [255, 255, 255],
] as const;

/** Kotak persegi di sekitar satu tangan (semua 21 titik sendi). */
export function boxFromHand(hand: Point[], sw: number, sh: number, dw: number, dh: number): Rect {
  const pts = hand.map((p) => coverTransform(p, sw, sh, dw, dh));
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const size = Math.max(160, Math.max(maxX - minX, maxY - minY) * 1.3);
  return { x: (minX + maxX) / 2 - size / 2, y: (minY + maxY) / 2 - size / 2, w: size, h: size };
}

/** Poligon portal memakai kedua ibu jari dan kedua telunjuk. */
export function portalFromTwoHands(a: Point[], b: Point[], sw: number, sh: number, dw: number, dh: number) {
  const thumbA = coverTransform(a[4], sw, sh, dw, dh);
  const indexA = coverTransform(a[8], sw, sh, dw, dh);
  const thumbB = coverTransform(b[4], sw, sh, dw, dh);
  const indexB = coverTransform(b[8], sw, sh, dw, dh);
  const points = convexHull([thumbA, indexA, thumbB, indexB]);
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const left = Math.min(...xs), top = Math.min(...ys);
  return {
    bounds: { x: left, y: top, w: Math.max(1, Math.max(...xs) - left), h: Math.max(1, Math.max(...ys) - top) },
    points: points.length >= 3 ? points : null,
  };
}

function convexHull(points: Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const cross = (origin: Point, a: Point, b: Point) =>
    (a.x - origin.x) * (b.y - origin.y) - (a.y - origin.y) * (b.x - origin.x);
  const lower: Point[] = [];
  for (const point of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], point) <= 0) lower.pop();
    lower.push(point);
  }
  const upper: Point[] = [];
  for (const point of sorted.slice().reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], point) <= 0) upper.pop();
    upper.push(point);
  }
  lower.pop();
  upper.pop();
  return [...lower, ...upper];
}

/** Kotak filter yang bergerak halus (lerp) dan memudar saat target hilang. */
export class HandBox {
  private cur: Rect | null = null;
  private target: Rect | null = null;
  private curPoints: Point[] | null = null;
  private targetPoints: Point[] | null = null;
  private visible = 0;
  private scratch = document.createElement("canvas");
  private tiny = document.createElement("canvas");

  constructor(private smoothing: number = EFFECT_DEFAULTS.boxLerp) {}

  setSmoothing(smoothing: number) {
    this.smoothing = smoothing;
  }

  setTarget(r: Rect | null, points: Point[] | null = null) {
    this.target = r;
    if (!r) {
      this.targetPoints = null;
      return;
    }

    if (!this.cur) this.cur = { ...r };
    if (!hasValidPoints(points)) {
      this.targetPoints = null;
      this.curPoints = null;
      return;
    }

    const nextPoints = points.map((point) => ({ ...point }));
    this.targetPoints = hasValidPoints(this.curPoints) && this.curPoints.length === nextPoints.length
      ? alignPoints(this.curPoints, nextPoints)
      : nextPoints;
    if (!hasValidPoints(this.curPoints) || this.curPoints.length !== nextPoints.length) {
      this.curPoints = nextPoints.map((point) => ({ ...point }));
    }
  }

  private step() {
    if (this.cur && this.target) {
      const k = this.smoothing;
      this.cur = {
        x: lerp(this.cur.x, this.target.x, k),
        y: lerp(this.cur.y, this.target.y, k),
        w: lerp(this.cur.w, this.target.w, k),
        h: lerp(this.cur.h, this.target.h, k),
      };
      if (this.targetPoints) {
        if (
          !hasValidPoints(this.targetPoints) ||
          !hasValidPoints(this.curPoints) ||
          this.curPoints.length !== this.targetPoints.length
        ) {
          this.curPoints = hasValidPoints(this.targetPoints)
            ? this.targetPoints.map((point) => ({ ...point }))
            : null;
        } else {
          const currentPoints = this.curPoints;
          const targetPoints = this.targetPoints;
          this.curPoints = currentPoints.map((point, index) => ({
            x: lerp(point.x, targetPoints[index].x, k),
            y: lerp(point.y, targetPoints[index].y, k),
          }));
        }
      }
    }
    this.visible = lerp(this.visible, this.target ? 1 : 0, 0.18);
    if (!this.target && this.visible < 0.02) {
      this.cur = null;
      this.curPoints = null;
    }
  }

  /** `source` = frame bersih; hasil digambar ke `ctx` (yang sudah berisi frame normal). */
  draw(ctx: CanvasRenderingContext2D, source: HTMLCanvasElement, filter: BoxFilterId) {
    this.step();
    if (!this.cur || this.visible < 0.02) return;
    if (
      (this.curPoints && !hasValidPoints(this.curPoints)) ||
      (this.targetPoints && !hasValidPoints(this.targetPoints)) ||
      (this.curPoints && this.targetPoints && this.curPoints.length !== this.targetPoints.length)
    ) return;

    const W = source.width, H = source.height;
    const left = this.curPoints ? Math.min(...this.curPoints.map((point) => point.x)) : this.cur.x;
    const top = this.curPoints ? Math.min(...this.curPoints.map((point) => point.y)) : this.cur.y;
    const right = this.curPoints ? Math.max(...this.curPoints.map((point) => point.x)) : this.cur.x + this.cur.w;
    const bottom = this.curPoints ? Math.max(...this.curPoints.map((point) => point.y)) : this.cur.y + this.cur.h;
    const x = Math.max(0, Math.floor(left));
    const y = Math.max(0, Math.floor(top));
    const w = Math.min(W, Math.ceil(right)) - x;
    const h = Math.min(H, Math.ceil(bottom)) - y;
    if (w < 8 || h < 8) return;

    const filtered = this.filterRegion(source, x, y, w, h, filter);
    const radius = Math.min(w, h) * 0.08;

    ctx.save();
    ctx.globalAlpha = this.visible;
    this.beginShape(ctx, x, y, w, h, radius);
    ctx.clip();
    ctx.drawImage(filtered, 0, 0, filtered.width, filtered.height, x, y, w, h);
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = this.visible * 0.9;
    ctx.lineWidth = this.curPoints ? 1 : 3;
    ctx.strokeStyle = "#ffffff";
    this.beginShape(ctx, x, y, w, h, radius);
    ctx.stroke();
    ctx.restore();
  }

  private beginShape(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, radius: number) {
    ctx.beginPath();
    if (this.curPoints?.length) {
      ctx.moveTo(this.curPoints[0].x, this.curPoints[0].y);
      this.curPoints.slice(1).forEach((point) => ctx.lineTo(point.x, point.y));
      ctx.closePath();
    } else {
      ctx.roundRect(x, y, w, h, radius);
    }
  }

  private filterRegion(src: HTMLCanvasElement, x: number, y: number, w: number, h: number, f: BoxFilterId) {
    const out = this.scratch;
    if (out.width !== w || out.height !== h) { out.width = w; out.height = h; }
    const octx = out.getContext("2d", { willReadFrequently: true })!;

    if (f === "pixel" || f === "blur") {
      const factor = f === "pixel" ? 16 : 10;
      const tw = Math.max(2, Math.round(w / factor));
      const th = Math.max(2, Math.round(h / factor));
      const t = this.tiny;
      if (t.width !== tw || t.height !== th) { t.width = tw; t.height = th; }
      const tctx = t.getContext("2d")!;
      tctx.imageSmoothingEnabled = true;
      tctx.drawImage(src, x, y, w, h, 0, 0, tw, th);
      octx.imageSmoothingEnabled = f === "blur";
      octx.drawImage(t, 0, 0, tw, th, 0, 0, w, h);
      return out;
    }

    octx.drawImage(src, x, y, w, h, 0, 0, w, h);
    const img = octx.getImageData(0, 0, w, h);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      if (f === "invert") {
        d[i] = 255 - d[i]; d[i + 1] = 255 - d[i + 1]; d[i + 2] = 255 - d[i + 2];
      } else if (f === "bw") {
        const l = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2] - 128) * 1.5 + 128;
        const c = l < 0 ? 0 : l > 255 ? 255 : l;
        d[i] = d[i + 1] = d[i + 2] = c;
      } else {
        const luminance = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
        const scaled = luminance * (THERMAL_PALETTE.length - 1);
        const index = Math.min(THERMAL_PALETTE.length - 2, Math.floor(scaled));
        const amount = scaled - index;
        d[i] = THERMAL_PALETTE[index][0] + (THERMAL_PALETTE[index + 1][0] - THERMAL_PALETTE[index][0]) * amount;
        d[i + 1] = THERMAL_PALETTE[index][1] + (THERMAL_PALETTE[index + 1][1] - THERMAL_PALETTE[index][1]) * amount;
        d[i + 2] = THERMAL_PALETTE[index][2] + (THERMAL_PALETTE[index + 1][2] - THERMAL_PALETTE[index][2]) * amount;
      }
    }
    octx.putImageData(img, 0, 0);
    return out;
  }
}
