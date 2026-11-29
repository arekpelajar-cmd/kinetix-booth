"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export type CameraStatus = "idle" | "starting" | "ready" | "error";

export function useCamera() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [status, setStatus] = useState<CameraStatus>("idle");
  const [error, setError] = useState<string | null>(null);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setStatus("idle");
  }, []);

  /** Harus dipanggil dari gestur pengguna (tap) agar jalan di iOS Safari. */
  const start = useCallback(async (facing: "user" | "environment" = "user") => {
    setStatus("starting");
    setError(null);
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("Browser tidak mendukung akses kamera atau halaman tidak memakai HTTPS.");
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      const v = videoRef.current;
      if (!v) throw new Error("Pratinjau kamera belum siap. Coba lagi.");
      v.muted = true;
      v.playsInline = true;
      v.srcObject = stream;
      await v.play();
      setStatus("ready");
    } catch (e) {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      const err = e instanceof Error ? e : new Error("Kamera gagal dinyalakan.");
      setError(
        err.name === "NotAllowedError" || err.name === "SecurityError"
          ? "Izin kamera ditolak. Aktifkan izin kamera di pengaturan browser, lalu coba lagi."
          : err.name === "NotFoundError"
            ? "Kamera tidak ditemukan di perangkat ini."
            : err.name === "NotReadableError"
              ? "Kamera sedang dipakai aplikasi lain. Tutup aplikasi tersebut, lalu coba lagi."
              : err.message,
      );
      setStatus("error");
    }
  }, []);

  useEffect(() => () => stop(), [stop]);

  return { videoRef, status, error, start, stop };
}
