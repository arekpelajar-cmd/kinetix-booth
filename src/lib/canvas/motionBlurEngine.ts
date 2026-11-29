import { EFFECT_DEFAULTS, type EffectParameters } from "./effectConfig";

/** Memburamkan seluruh frame secara halus selama gestur Victory aktif. */
export class MotionBlurEngine {
  private small = document.createElement("canvas");
  private strength = 0;
  private lastActiveAt = Number.NEGATIVE_INFINITY;
  private lastFrameAt = 0;

  render(
    ctx: CanvasRenderingContext2D,
    base: HTMLCanvasElement,
    now: number,
    gestureActive: boolean,
    parameters: EffectParameters,
  ) {
    const width = base.width;
    const height = base.height;
    if (gestureActive) this.lastActiveAt = now;
    const active = now - this.lastActiveAt <= EFFECT_DEFAULTS.blurReleaseHoldMs;
    const elapsed = this.lastFrameAt ? Math.min(100, now - this.lastFrameAt) : 16;
    this.lastFrameAt = now;
    const transition = Math.max(1, parameters.blurTransitionMs);
    const blend = 1 - Math.exp(-elapsed / transition);
    this.strength += ((active ? 1 : 0) - this.strength) * blend;

    ctx.drawImage(base, 0, 0, width, height);
    if (this.strength > 0.005) {
      const smallWidth = Math.max(1, Math.round(width / parameters.blurFactor));
      const smallHeight = Math.max(1, Math.round(height / parameters.blurFactor));
      if (this.small.width !== smallWidth || this.small.height !== smallHeight) {
        this.small.width = smallWidth;
        this.small.height = smallHeight;
      }
      this.small.getContext("2d")!.drawImage(base, 0, 0, smallWidth, smallHeight);
      ctx.save();
      ctx.globalAlpha = this.strength;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(this.small, 0, 0, width, height);
      ctx.restore();
    }

    // Warm grading and vignette remain visible when the blur is inactive.
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.fillStyle = "rgb(255, 214, 172)";
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "rgba(20, 8, 24, 0.18)";
    ctx.fillRect(0, 0, width, height);
    const gradient = ctx.createRadialGradient(
      width / 2, height / 2, height * 0.25,
      width / 2, height / 2, height * 0.75,
    );
    gradient.addColorStop(0, "rgba(0,0,0,0)");
    gradient.addColorStop(1, "rgba(10,0,10,0.55)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  reset() {
    this.strength = 0;
    this.lastActiveAt = Number.NEGATIVE_INFINITY;
    this.lastFrameAt = 0;
  }
}
