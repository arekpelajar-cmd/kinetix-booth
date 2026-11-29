import type { Point } from "@/types/booth";

interface CropArea { sx: number; sy: number; cw: number; ch: number }

export function coverCrop(sw: number, sh: number, dw: number, dh: number): CropArea {
  const sr = sw / sh;
  const dr = dw / dh;
  if (sr > dr) {
    const cw = sh * dr;
    return { sx: (sw - cw) / 2, sy: 0, cw, ch: sh };
  }
  const ch = sw / dr;
  return { sx: 0, sy: (sh - ch) / 2, cw: sw, ch };
}

/** Menggambar sumber ke kanvas dengan center-crop dan (opsional) mirror horizontal. */
export function drawCover(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  sw: number,
  sh: number,
  dw: number,
  dh: number,
  mirror = true,
) {
  const { sx, sy, cw, ch } = coverCrop(sw, sh, dw, dh);
  ctx.save();
  if (mirror) {
    ctx.translate(dw, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(source, sx, sy, cw, ch, 0, 0, dw, dh);
  ctx.restore();
}

/** Mengubah koordinat ternormalisasi MediaPipe (frame mentah) ke piksel kanvas, memperhitungkan crop + mirror. */
export function coverTransform(
  p: Point,
  sw: number,
  sh: number,
  dw: number,
  dh: number,
  mirror = true,
): Point {
  const { sx, sy, cw, ch } = coverCrop(sw, sh, dw, dh);
  let x = ((p.x * sw - sx) / cw) * dw;
  const y = ((p.y * sh - sy) / ch) * dh;
  if (mirror) x = dw - x;
  return { x, y };
}
