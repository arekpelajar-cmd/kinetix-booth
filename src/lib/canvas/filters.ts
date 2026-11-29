import type { ColorFilterId } from "@/types/booth";

/** Filter CSS untuk pratinjau (cepat, didukung Safari). */
export const CSS_FILTERS: Record<ColorFilterId, string> = {
  normal: "none",
  vintage: "sepia(0.45) contrast(1.05) saturate(1.2) brightness(0.95)",
  bw: "grayscale(1) contrast(1.35)",
  digicam: "saturate(1.35) contrast(1.1) hue-rotate(-6deg)",
};

const clamp = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);

/** Filter piksel untuk foto akhir (tidak bergantung pada ctx.filter). */
export function applyColorFilter(ctx: CanvasRenderingContext2D, w: number, h: number, id: ColorFilterId) {
  if (id === "normal") return;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    let r = d[i], g = d[i + 1], b = d[i + 2];
    if (id === "bw") {
      const l = clamp((0.299 * r + 0.587 * g + 0.114 * b - 128) * 1.35 + 128);
      r = g = b = l;
    } else if (id === "vintage") {
      const nr = 0.393 * r + 0.769 * g + 0.189 * b;
      const ng = 0.349 * r + 0.686 * g + 0.168 * b;
      const nb = 0.272 * r + 0.534 * g + 0.131 * b;
      r = clamp(r * 0.55 + nr * 0.45 + 12);
      g = clamp(g * 0.55 + ng * 0.45 + 6);
      b = clamp(b * 0.55 + nb * 0.45 + 18);
    } else if (id === "digicam") {
      const l = 0.299 * r + 0.587 * g + 0.114 * b;
      r = clamp((l + (r - l) * 1.35 - 128) * 1.1 + 128 + 4);
      g = clamp((l + (g - l) * 1.35 - 128) * 1.1 + 128);
      b = clamp((l + (b - l) * 1.35 - 128) * 1.1 + 128 + 6);
    }
    d[i] = r; d[i + 1] = g; d[i + 2] = b;
  }
  ctx.putImageData(img, 0, 0);
  if (id === "vintage") {
    const grad = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
    grad.addColorStop(0, "rgba(0,0,0,0)");
    grad.addColorStop(1, "rgba(30,15,0,0.45)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }
}
