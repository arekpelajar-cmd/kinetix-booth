"use client";
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { Camera } from "lucide-react";
import { useCamera, type CameraStatus } from "@/hooks/useCamera";

export interface StageHandles {
  canvas: HTMLCanvasElement;
  video: HTMLVideoElement;
}

interface Props {
  width: number;
  height: number;
  resolutionScale?: number;
  /** Dipanggil tiap frame; bertanggung jawab menggambar ke kanvas. */
  onFrame: (ctx: CanvasRenderingContext2D, video: HTMLVideoElement, now: number) => void;
  onHandles?: (h: StageHandles) => void;
  onStatusChange?: (s: CameraStatus) => void;
  canvasStyle?: CSSProperties;
  overlay?: ReactNode;
}

export default function CameraStage({ width, height, resolutionScale = 1, onFrame, onHandles, onStatusChange, canvasStyle, overlay }: Props) {
  const { videoRef, status, error, start } = useCamera();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef(onFrame);
  frameRef.current = onFrame;

  useEffect(() => {
    if (canvasRef.current && videoRef.current) onHandles?.({ canvas: canvasRef.current, video: videoRef.current });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { onStatusChange?.(status); }, [status, onStatusChange]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const outputWidth = Math.max(1, Math.round(width * resolutionScale));
    canvas.width = outputWidth;
    canvas.height = Math.max(1, Math.round(outputWidth * height / width));
  }, [width, height, resolutionScale]);

  useEffect(() => {
    if (status !== "ready") return;
    const canvas = canvasRef.current!;
    const video = videoRef.current!;
    const ctx = canvas.getContext("2d")!;
    let raf = 0;
    const loop = (now: number) => {
      if (video.videoWidth > 0) frameRef.current(ctx, video, now);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [status, videoRef]);

  return (
    <div
      className="relative mx-auto w-full overflow-hidden rounded-2xl bg-black"
      style={{ aspectRatio: `${width} / ${height}`, maxWidth: `calc(72vh * ${width / height})` }}
    >
      <video ref={videoRef} autoPlay playsInline muted className="pointer-events-none absolute h-px w-px opacity-0" />
      <canvas ref={canvasRef} width={width} height={height} className="h-full w-full" style={canvasStyle} />

      {status !== "ready" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-ink/90 p-6 text-center">
          {status === "error" && <p className="max-w-xs text-sm text-lamp">{error}</p>}
          <button
            onClick={() => start("user")}
            disabled={status === "starting"}
            className="flex items-center gap-2 rounded-full bg-curtain px-6 py-3 font-medium text-white transition active:scale-95 disabled:opacity-60"
          >
            <Camera size={18} />
            {status === "starting" ? "Menyalakan kamera…" : status === "error" ? "Coba lagi" : "Nyalakan kamera"}
          </button>
        </div>
      )}
      {status === "ready" && overlay}
    </div>
  );
}
