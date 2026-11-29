const CANDIDATES = [
  "video/mp4;codecs=avc1",
  "video/mp4",
  "video/webm;codecs=vp9",
  "video/webm;codecs=vp8",
  "video/webm",
];

export function pickMime(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  return CANDIDATES.find((m) => MediaRecorder.isTypeSupported(m));
}

export const extFromMime = (mime: string) => (mime.includes("mp4") ? "mp4" : "webm");

export class CanvasRecorder {
  private rec: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private chunks: BlobPart[] = [];
  private mime = "";
  private failure: Error | null = null;

  get recording() { return this.rec?.state === "recording"; }

  start(canvas: HTMLCanvasElement, opts: { fps?: number; audio?: MediaStream | null } = {}) {
    if (typeof MediaRecorder === "undefined") throw new Error("Browser ini tidak mendukung MediaRecorder. Gunakan browser versi terbaru untuk merekam video.");
    if (typeof canvas.captureStream !== "function") throw new Error("Browser ini tidak mendukung perekaman kanvas. Gunakan browser versi terbaru untuk merekam video.");
    const mime = pickMime();
    if (!mime) throw new Error("Browser ini tidak mendukung format video yang diperlukan. Coba browser versi terbaru.");
    const stream = canvas.captureStream(opts.fps ?? 30);
    opts.audio?.getAudioTracks().forEach((track) => stream.addTrack(track));
    this.mime = mime;
    this.chunks = [];
    this.failure = null;
    try {
      this.rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4_000_000 });
    } catch (error) {
      stream.getTracks().forEach((track) => track.stop());
      throw new Error(error instanceof Error ? error.message : "Perekam video gagal disiapkan.");
    }
    this.stream = stream;
    this.rec.ondataavailable = (e) => e.data.size && this.chunks.push(e.data);
    this.rec.onerror = () => { this.failure = new Error("Perekaman video gagal. Coba rekam lagi."); };
    try {
      this.rec.start(250);
    } catch (error) {
      this.cleanup();
      throw new Error(error instanceof Error ? error.message : "Perekaman video gagal dimulai.");
    }
  }

  stop(): Promise<{ blob: Blob; mime: string }> {
    return new Promise((resolve, reject) => {
      const rec = this.rec;
      if (!rec) return reject(new Error("Perekaman belum dimulai."));
      rec.onstop = () => {
        const failure = this.failure;
        const mime = rec.mimeType || this.mime;
        this.cleanup();
        if (failure) reject(failure);
        else resolve({ blob: new Blob(this.chunks, { type: mime }), mime });
      };
      try {
        rec.stop();
      } catch (error) {
        this.cleanup();
        reject(new Error(error instanceof Error ? error.message : "Perekaman video gagal dihentikan."));
      }
    });
  }

  abort(): Error | null {
    const rec = this.rec;
    let failure: Error | null = null;
    if (rec && rec.state !== "inactive") {
      try {
        rec.stop();
      } catch (error) {
        failure = error instanceof Error ? error : new Error("Perekaman gagal dihentikan.");
      }
    }
    this.cleanup();
    return failure;
  }

  private cleanup() {
    if (this.rec) {
      this.rec.ondataavailable = null;
      this.rec.onerror = null;
      this.rec.onstop = null;
    }
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
    this.rec = null;
  }
}
