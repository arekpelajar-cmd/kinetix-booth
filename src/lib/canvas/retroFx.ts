/** Digicam 2000s / VHS: bloom, scanline, dan stempel tanggal. */
export class RetroFx {
  private small = document.createElement("canvas");

  render(ctx: CanvasRenderingContext2D, base: HTMLCanvasElement, now: number) {
    const W = base.width, H = base.height;
    ctx.drawImage(base, 0, 0);

    // Chromatic shift ringan.
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = 0.12;
    ctx.drawImage(base, 3, 0);
    ctx.globalAlpha = 1;

    // Highlight bloom: salinan kecil yang diperbesar (buram) lalu di-screen.
    const sw = Math.round(W / 14), sh = Math.round(H / 14);
    if (this.small.width !== sw) { this.small.width = sw; this.small.height = sh; }
    const sctx = this.small.getContext("2d")!;
    sctx.drawImage(base, 0, 0, sw, sh);
    ctx.globalAlpha = 0.35;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.small, 0, 0, W, H);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";

    // Scanline.
    ctx.fillStyle = "rgba(0,0,0,0.13)";
    for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 1.5);

    // Pita goyang tipis yang bergerak.
    const bandY = ((now / 14) % (H + 200)) - 100;
    ctx.fillStyle = "rgba(255,255,255,0.04)";
    ctx.fillRect(0, bandY, W, 80);

    // Stempel tanggal.
    const d = new Date();
    const stamp = `'${String(d.getFullYear()).slice(2)} ${String(d.getMonth() + 1).padStart(2, "0")} ${String(d.getDate()).padStart(2, "0")}`;
    ctx.font = `${Math.round(W * 0.05)}px monospace`;
    ctx.textAlign = "right";
    ctx.fillStyle = "#ff9d2e";
    ctx.shadowColor = "rgba(255,120,0,0.8)";
    ctx.shadowBlur = 6;
    ctx.fillText(stamp, W - W * 0.05, H - H * 0.04);
    ctx.shadowBlur = 0;
  }
}
