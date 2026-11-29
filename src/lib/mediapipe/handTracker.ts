import { FilesetResolver, GestureRecognizer, type GestureRecognizerResult } from "@mediapipe/tasks-vision";
import type { Point } from "@/types/booth";
import { EFFECT_DEFAULTS } from "@/lib/canvas/effectConfig";

type ConsoleWithInfoFilter = Console & { __kinetixInfoErrorFilterInstalled?: boolean };

if (typeof window !== "undefined") {
  const browserConsole = window.console as ConsoleWithInfoFilter;
  if (!browserConsole.__kinetixInfoErrorFilterInstalled) {
    const originalError = browserConsole.error;
    browserConsole.error = (...args: Parameters<Console["error"]>) => {
      if (typeof args[0] === "string" && args[0].startsWith("INFO:")) return;
      originalError.apply(browserConsole, args);
    };
    browserConsole.__kinetixInfoErrorFilterInstalled = true;
  }
}

type TrackerStatus = "loading" | "ready" | "recovering" | "error";

export interface HandFrame {
  hands: Point[][];      // koordinat ternormalisasi pada frame mentah (belum mirror)
  gestures: string[];    // mis. "Victory", "Open_Palm", "None"
}

/** Deteksi berjalan ±tiap 90 ms pada kanvas kecil, terpisah dari loop render. */
export class HandTracker {
  private rec: GestureRecognizer | null = null;
  private makeCpu: (() => Promise<GestureRecognizer>) | null = null;
  private delegate: "GPU" | "CPU" | null = null;
  private recovering = false;
  private small = document.createElement("canvas");
  private lastRun = 0;
  private lastTs = 0;
  private disposed = false;
  status: TrackerStatus = "loading";
  error: string | null = null;
  last: HandFrame = { hands: [], gestures: [] };

  constructor(private intervalMs: number = EFFECT_DEFAULTS.handDetectionIntervalMs, private width = 320) {}

  setIntervalMs(intervalMs: number) {
    this.intervalMs = intervalMs;
  }

  async init() {
    this.disposed = false;
    try {
      const fileset = await FilesetResolver.forVisionTasks("/mediapipe/wasm");
      const make = (delegate: "GPU" | "CPU") =>
        GestureRecognizer.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: "/mediapipe/gesture_recognizer.task", delegate },
          runningMode: "VIDEO",
          numHands: 2,
        });
      this.makeCpu = () => make("CPU");
      try {
        this.rec = await make("GPU");
        this.delegate = "GPU";
      } catch {
        this.rec = await this.makeCpu();
        this.delegate = "CPU";
      }
      this.status = "ready";
    } catch (error) {
      this.status = "error";
      this.error = error instanceof Error ? error.message : "Model tangan gagal dimuat.";
      throw error;
    }
  }

  detect(video: HTMLVideoElement, now: number): HandFrame {
    if (!this.rec || now - this.lastRun < this.intervalMs || video.videoWidth === 0) return this.last;
    this.lastRun = now;

    const w = this.width;
    const h = Math.round((w * video.videoHeight) / video.videoWidth);
    if (this.small.width !== w || this.small.height !== h) { this.small.width = w; this.small.height = h; }
    this.small.getContext("2d")!.drawImage(video, 0, 0, w, h);

    this.lastTs = Math.max(now, this.lastTs + 1);
    try {
      const res = this.rec.recognizeForVideo(this.small, this.lastTs);
      this.last = this.toHandFrame(res);
    } catch (error) {
      this.error = error instanceof Error ? error.message : "Deteksi tangan gagal.";
      if (this.delegate === "GPU") void this.recoverOnCpu();
      else {
        this.status = "error";
        this.rec?.close();
        this.rec = null;
      }
    }
    return this.last;
  }

  private toHandFrame(result: GestureRecognizerResult): HandFrame {
    const hands = result.landmarks.map((hand) => hand.map((point) => ({ x: point.x, y: point.y })));
    const gestures = hands.map((hand, index) => {
      const category = result.gestures[index]?.[0]?.categoryName;
      if (category && category !== "None") return category;
      return isVictoryLandmark(hand) ? "Victory" : "None";
    });
    return { hands, gestures };
  }

  private async recoverOnCpu() {
    if (this.recovering || !this.makeCpu) return;
    this.recovering = true;
    this.status = "recovering";
    const failedRecognizer = this.rec;
    this.rec = null;
    failedRecognizer?.close();
    try {
      const cpuRecognizer = await this.makeCpu();
      if (this.disposed) {
        cpuRecognizer.close();
        return;
      }
      this.rec = cpuRecognizer;
      this.delegate = "CPU";
      this.status = "ready";
      this.error = null;
    } catch (error) {
      this.status = "error";
      this.error = error instanceof Error ? error.message : "Model tangan gagal dijalankan pada CPU.";
    } finally {
      this.recovering = false;
    }
  }

  close() {
    this.disposed = true;
    this.rec?.close();
    this.rec = null;
  }
}

function isVictoryLandmark(hand: Point[]): boolean {
  if (hand.length < 21) return false;
  const wrist = hand[0];
  const isExtended = (tip: number, pip: number) => {
    const tipDistance = Math.hypot(hand[tip].x - wrist.x, hand[tip].y - wrist.y);
    const pipDistance = Math.hypot(hand[pip].x - wrist.x, hand[pip].y - wrist.y);
    return tipDistance > pipDistance * 1.12;
  };
  return isExtended(8, 6) && isExtended(12, 10) && !isExtended(16, 14) && !isExtended(20, 18);
}
