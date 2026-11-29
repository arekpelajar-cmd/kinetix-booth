interface FrameCandidate {
  canvas: HTMLCanvasElement;
  score: number;
  timeMs: number;
}

/** Menyimpan frame paling tajam per jendela waktu tanpa menahan video beresolusi penuh. */
export class SharpFrameSelector {
  private readonly analysis = document.createElement("canvas");
  private readonly buckets = new Map<number, FrameCandidate>();

  constructor(private readonly bucketMs = 500, private readonly minSpacingMs = 700) {
    this.analysis.width = 72;
    this.analysis.height = 128;
  }

  capture(source: HTMLCanvasElement, timeMs: number) {
    const context = this.analysis.getContext("2d", { willReadFrequently: true });
    if (!context || source.width === 0 || source.height === 0) return;
    context.drawImage(source, 0, 0, this.analysis.width, this.analysis.height);
    const score = this.laplacianVariance(context.getImageData(0, 0, this.analysis.width, this.analysis.height).data);
    const bucket = Math.floor(timeMs / this.bucketMs);
    const previous = this.buckets.get(bucket);
    if (previous && previous.score >= score) return;

    const canvas = document.createElement("canvas");
    canvas.width = Math.min(360, source.width);
    canvas.height = Math.round(canvas.width * source.height / source.width);
    canvas.getContext("2d")!.drawImage(source, 0, 0, canvas.width, canvas.height);
    this.buckets.set(bucket, { canvas, score, timeMs });
  }

  select(count = 3): string[] {
    const ranked = [...this.buckets.values()].sort((a, b) => b.score - a.score);
    const selected: FrameCandidate[] = [];
    for (const candidate of ranked) {
      if (selected.every((frame) => Math.abs(frame.timeMs - candidate.timeMs) >= this.minSpacingMs)) {
        selected.push(candidate);
        if (selected.length === count) break;
      }
    }

    return selected
      .sort((a, b) => a.timeMs - b.timeMs)
      .map((frame) => frame.canvas.toDataURL("image/png"));
  }

  private laplacianVariance(data: Uint8ClampedArray): number {
    const width = this.analysis.width;
    const height = this.analysis.height;
    let sum = 0;
    let sumSquares = 0;
    let samples = 0;
    const luminance = (x: number, y: number) => {
      const index = (y * width + x) * 4;
      return 0.299 * data[index] + 0.587 * data[index + 1] + 0.114 * data[index + 2];
    };

    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const laplacian = luminance(x - 1, y) + luminance(x + 1, y)
          + luminance(x, y - 1) + luminance(x, y + 1) - 4 * luminance(x, y);
        sum += laplacian;
        sumSquares += laplacian * laplacian;
        samples++;
      }
    }
    const mean = sum / samples;
    return sumSquares / samples - mean * mean;
  }
}
