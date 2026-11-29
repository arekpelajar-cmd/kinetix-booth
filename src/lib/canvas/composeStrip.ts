import { LAYOUTS, type LayoutId } from "@/types/booth";

export interface StripOptions {
  layout: LayoutId;
  photos: (HTMLCanvasElement | null)[];
  bg: string;
  fg: string;
  caption: string;
}

const CELL_W = 520, CELL_H = 390, PAD = 40, GAP = 24, FOOTER = 130, SCALE = 2;

export function composeStrip({ layout, photos, bg, fg, caption }: StripOptions): HTMLCanvasElement {
  const { slots, cols } = LAYOUTS[layout];
  const cellW = cols === 1 ? CELL_W : 400;
  const cellH = Math.round(cellW * 0.75);
  const rows = Math.ceil(slots / cols);
  const W = PAD * 2 + cols * cellW + (cols - 1) * GAP;
  const H = PAD + rows * cellH + (rows - 1) * GAP + FOOTER;

  const c = document.createElement("canvas");
  c.width = W * SCALE;
  c.height = H * SCALE;
  const ctx = c.getContext("2d")!;
  ctx.scale(SCALE, SCALE);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  for (let i = 0; i < slots; i++) {
    const col = i % cols, row = Math.floor(i / cols);
    const x = PAD + col * (cellW + GAP);
    const y = PAD + row * (cellH + GAP);
    const p = photos[i];
    if (p) ctx.drawImage(p, x, y, cellW, cellH);
    else {
      ctx.fillStyle = "rgba(128,128,128,0.25)";
      ctx.fillRect(x, y, cellW, cellH);
    }
  }

  ctx.fillStyle = fg;
  ctx.textAlign = "center";
  ctx.font = "600 26px system-ui, sans-serif";
  const lines = caption.split("\n").filter(Boolean);
  lines.slice(0, 2).forEach((t, i) => ctx.fillText(t, W / 2, H - FOOTER + 54 + i * 34));
  return c;
}
