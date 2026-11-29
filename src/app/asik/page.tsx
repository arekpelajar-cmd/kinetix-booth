"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Aperture, Circle, Volume2, VolumeX } from "lucide-react";
import CameraStage, { type StageHandles } from "@/components/camera/CameraStage";
import PresetCarousel from "@/components/camera/PresetCarousel";
import ResultModal from "@/components/shared/ResultModal";
import type { BoxFilterId, PresetId, RecordingResult } from "@/types/booth";
import type { CameraStatus } from "@/hooks/useCamera";
import { drawCover } from "@/lib/canvas/drawCover";
import { HandBox, boxFromHand, portalFromTwoHands } from "@/lib/canvas/handBoxRenderer";
import { MotionBlurEngine } from "@/lib/canvas/motionBlurEngine";
import { EFFECT_DEFAULTS, MOBILE_PERFORMANCE, type EffectParameters } from "@/lib/canvas/effectConfig";
import { RetroFx } from "@/lib/canvas/retroFx";
import { CanvasRecorder } from "@/lib/canvas/videoRecorder";
import { SharpFrameSelector } from "@/lib/canvas/sharpFrameSelector";
import { HandTracker } from "@/lib/mediapipe/handTracker";
import { AmbientTrack } from "@/lib/audio/ambient";
import { playShutter } from "@/lib/audio/sfx";
import { hasDismissedHint, saveDismissedHint } from "@/lib/dismissibleHint";

const W = 720, H = 1280;
const REC_MS = 5000;

export default function AsikPage() {
  const [preset, setPreset] = useState<PresetId>("handlens");
  const [boxFilter, setBoxFilter] = useState<BoxFilterId>("invert");
  const [camStatus, setCamStatus] = useState<CameraStatus>("idle");
  const [model, setModel] = useState<"loading" | "ready" | "error">("loading");
  const [ambientStatus, setAmbientStatus] = useState<"loading" | "ready" | "missing">("loading");
  const [audioVolume, setAudioVolume] = useState(0.8);
  const [audioMuted, setAudioMuted] = useState(false);
  const [debugEnabled, setDebugEnabled] = useState(false);
  const [showFirstUseHint, setShowFirstUseHint] = useState(false);
  const [tuning, setTuning] = useState<EffectParameters>({ ...EFFECT_DEFAULTS });
  const [resolutionStep, setResolutionStep] = useState(0);
  const [renderFps, setRenderFps] = useState(0);
  const [handDiagnostics, setHandDiagnostics] = useState({ status: "loading", hands: 0, gestures: "—" });
  const [recLeft, setRecLeft] = useState<number | null>(null);
  const [recError, setRecError] = useState<string | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [result, setResult] = useState<RecordingResult | null>(null);

  // Nilai yang dibaca di dalam loop render disimpan di ref agar loop tidak dibuat ulang.
  const presetRef = useRef(preset);
  const boxFilterRef = useRef(boxFilter);
  const tuningRef = useRef(tuning);
  const debugEnabledRef = useRef(debugEnabled);
  const renderWindow = useRef({ startedAt: 0, frames: 0 });
  const lastDiagnosticsAt = useRef(0);
  const resolutionStepRef = useRef(0);
  presetRef.current = preset;
  boxFilterRef.current = boxFilter;
  tuningRef.current = tuning;
  debugEnabledRef.current = debugEnabled;

  const handles = useRef<StageHandles | null>(null);
  const base = useRef<HTMLCanvasElement | null>(null);
  const tracker = useRef<HandTracker | null>(null);
  const handBox = useRef<HandBox | null>(null);
  const blur = useRef<MotionBlurEngine | null>(null);
  const retro = useRef<RetroFx | null>(null);
  const recorder = useRef(new CanvasRecorder());
  const ambient = useRef<AmbientTrack | null>(null);
  const recording = useRef(false);
  const finishTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tickTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const sampleTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  // Lazy load model MediaPipe hanya di halaman ini.
  useEffect(() => {
    let active = true;
    setDebugEnabled(new URLSearchParams(window.location.search).get("debug") === "1");
    setShowFirstUseHint(!hasDismissedHint("kinetix-asik-hint-dismissed"));
    const t = new HandTracker();
    tracker.current = t;
    handBox.current = new HandBox();
    blur.current = new MotionBlurEngine();
    retro.current = new RetroFx();
    base.current = document.createElement("canvas");
    base.current.width = W; base.current.height = H;
    const track = new AmbientTrack();
    ambient.current = track;
    void track.load("/audio/ambient.mp3").then((loaded) => {
      if (active) setAmbientStatus(loaded ? "ready" : "missing");
    });
    t.init().then(() => {
      if (active) setModel("ready");
    }).catch(() => {
      if (active) setModel("error");
    });
    return () => {
      active = false;
      t.close();
      track.stop();
    };
  }, []);

  useEffect(() => {
    ambient.current?.setVolume(audioMuted ? 0 : audioVolume);
  }, [audioMuted, audioVolume]);

  useEffect(() => {
    tracker.current?.setIntervalMs(tuning.handDetectionIntervalMs);
    handBox.current?.setSmoothing(tuning.boxLerp);
  }, [tuning.boxLerp, tuning.handDetectionIntervalMs]);

  useEffect(() => {
    if (!result) return;
    return () => URL.revokeObjectURL(result.videoUrl);
  }, [result]);

  const abortRecording = useCallback((message: string) => {
    if (!recording.current) return;
    recording.current = false;
    if (finishTimer.current) clearTimeout(finishTimer.current);
    if (tickTimer.current) clearInterval(tickTimer.current);
    if (sampleTimer.current) clearInterval(sampleTimer.current);
    finishTimer.current = null;
    tickTimer.current = null;
    sampleTimer.current = null;
    const abortError = recorder.current.abort();
    ambient.current?.stop();
    setRecLeft(null);
    setRecError(abortError ? `${message} ${abortError.message}` : message);
  }, []);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden) {
        abortRecording("Perekaman dihentikan karena tab disembunyikan. Kembali ke halaman ini, lalu tekan Rekam 5 detik lagi.");
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [abortRecording]);

  useEffect(() => () => {
    if (finishTimer.current) clearTimeout(finishTimer.current);
    if (tickTimer.current) clearInterval(tickTimer.current);
    if (sampleTimer.current) clearInterval(sampleTimer.current);
    recorder.current.abort();
    ambient.current?.stop();
  }, []);

  const takePhoto = useCallback(() => {
    const c = handles.current?.canvas;
    if (!c) return;
    playShutter();
    setPhotoUrl(c.toDataURL("image/png"));
  }, []);

  const startRecording = useCallback(async () => {
    const c = handles.current?.canvas;
    if (!c || recording.current) return;
    recording.current = true;
    setRecError(null);
    const frameSelector = new SharpFrameSelector();

    try {
      let audio: MediaStream | null = null;
      if (presetRef.current === "melankolis" && ambientStatus === "ready") {
        try {
          audio = await ambient.current?.start() ?? null;
        } catch (error) {
          ambient.current?.stop();
          const detail = error instanceof Error ? ` (${error.message})` : "";
          setRecError(`Audio latar gagal dimulai; rekaman tetap berjalan tanpa suara.${detail}`);
        }
      }
      recorder.current.start(c, { fps: 30, audio });
    } catch (e) {
      recording.current = false;
      ambient.current?.stop();
      setRecError(e instanceof Error ? e.message : "Perekaman video gagal disiapkan.");
      return;
    }

    const t0 = performance.now();
    setRecLeft(REC_MS / 1000);
    tickTimer.current = setInterval(() => setRecLeft(Math.max(0, Math.ceil((REC_MS - (performance.now() - t0)) / 1000))), 200);
    sampleTimer.current = setInterval(() => frameSelector.capture(c, performance.now() - t0), 180);

    finishTimer.current = setTimeout(async () => {
      if (tickTimer.current) clearInterval(tickTimer.current);
      if (sampleTimer.current) clearInterval(sampleTimer.current);
      tickTimer.current = null;
      sampleTimer.current = null;
      recording.current = false;
      ambient.current?.stop();
      try {
        const { blob, mime } = await recorder.current.stop();
        setResult({ videoUrl: URL.createObjectURL(blob), mime, stills: frameSelector.select() });
      } catch (error) {
        setRecError(error instanceof Error ? error.message : "Perekaman video gagal. Coba rekam lagi.");
      } finally {
        finishTimer.current = null;
        setRecLeft(null);
      }
    }, REC_MS);
  }, [ambientStatus]);

  const onFrame = useCallback((ctx: CanvasRenderingContext2D, video: HTMLVideoElement, now: number) => {
    const b = base.current!;
    const bctx = b.getContext("2d")!;
    const width = ctx.canvas.width;
    const height = ctx.canvas.height;
    if (b.width !== width || b.height !== height) {
      b.width = width;
      b.height = height;
    }
    drawCover(bctx, video, video.videoWidth, video.videoHeight, width, height, true);

    const sample = renderWindow.current;
    if (!sample.startedAt) sample.startedAt = now;
    sample.frames++;
    const elapsed = now - sample.startedAt;
    if (elapsed >= MOBILE_PERFORMANCE.sampleIntervalMs) {
      const fps = sample.frames * 1000 / elapsed;
      setRenderFps(Math.round(fps));
      if (fps < MOBILE_PERFORMANCE.targetFps && resolutionStepRef.current < MOBILE_PERFORMANCE.resolutionScales.length - 1) {
        resolutionStepRef.current++;
        setResolutionStep(resolutionStepRef.current);
      }
      sample.startedAt = now;
      sample.frames = 0;
    }

    const p = presetRef.current;
    const hf = tracker.current?.detect(video, now) ?? { hands: [], gestures: [] };
    if (debugEnabledRef.current && now - lastDiagnosticsAt.current > 250) {
      lastDiagnosticsAt.current = now;
      setHandDiagnostics({
        status: tracker.current?.status ?? "loading",
        hands: hf.hands.length,
        gestures: hf.gestures.length ? hf.gestures.join(", ") : "—",
      });
    }
    const vw = video.videoWidth, vh = video.videoHeight;

    if (p === "melankolis") {
      blur.current!.render(ctx, b, now, hf.gestures.includes("Victory"), tuningRef.current);
      return;
    }

    if (p === "vhs") {
      retro.current!.render(ctx, b, now);
      return;
    }

    ctx.drawImage(b, 0, 0);
    let target = null;
    let portalPoints = null;
    if (p === "handlens" && hf.hands[0]) target = boxFromHand(hf.hands[0], vw, vh, width, height);
    if (p === "portal" && hf.hands.length >= 2) {
      const portal = portalFromTwoHands(hf.hands[0], hf.hands[1], vw, vh, width, height);
      target = portal.bounds;
      portalPoints = portal.points;
    }
    handBox.current?.setTarget(target, portalPoints);
    handBox.current?.draw(ctx, b, boxFilterRef.current);
  }, []);

  const onStatus = useCallback((s: CameraStatus) => setCamStatus(s), []);
  const onPreset = (id: PresetId) => { setPreset(id); blur.current?.reset(); };
  const updateTuning = <K extends keyof EffectParameters,>(key: K, value: number) => {
    setTuning((current) => ({ ...current, [key]: value }));
  };

  const hint: Record<PresetId, string> = {
    melankolis: "Tahan tanda damai ✌️ untuk memburamkan layar. Tekan Rekam 5 detik untuk menyimpan.",
    handlens: "Angkat satu tangan. Kotak filter akan mengikuti.",
    portal: "Angkat kedua tangan. Ibu jari dan telunjuk membentuk portal.",
    vhs: "Filter kamera saku 2000-an. Tekan rekam atau foto.",
  };

  return (
    <main className="mx-auto max-w-md space-y-4 px-4 py-4">
      <Link href="/" className="inline-flex items-center gap-2 text-steel"><ArrowLeft size={16} /> Beranda</Link>

      <CameraStage
        width={W}
        height={H}
        resolutionScale={MOBILE_PERFORMANCE.resolutionScales[resolutionStep]}
        onFrame={onFrame}
        onHandles={(h) => { handles.current = h; }}
        onStatusChange={onStatus}
        overlay={
          <>
            {model === "loading" && <span className="absolute left-3 top-3 rounded-full bg-ink/70 px-3 py-1 text-xs">Memuat model tangan…</span>}
            {model === "error" && (
              <span className="absolute left-3 right-3 top-3 rounded-lg bg-curtain/90 px-3 py-2 text-xs">
                Model tangan gagal dimuat. Jalankan <code>npm run setup:mediapipe</code>. Filter non-gestur tetap bisa dipakai.
              </span>
            )}
            {recLeft !== null && (
              <span className="absolute right-3 top-3 flex items-center gap-2 rounded-full bg-curtain px-3 py-1 text-sm font-medium">
                <Circle size={10} fill="currentColor" /> {recLeft}
              </span>
            )}
          </>
        }
      />

      {showFirstUseHint && (
        <aside className="rounded-xl border border-lamp/40 bg-panel p-3 text-sm text-paper" role="note">
          Izinkan kamera, pilih efek, lalu tekan Ambil foto atau Rekam 5 detik. Gestur ✌️ hanya mengatur blur; gestur tidak memulai rekaman.
          <button
            type="button"
            onClick={() => {
              saveDismissedHint("kinetix-asik-hint-dismissed");
              setShowFirstUseHint(false);
            }}
            className="ml-2 font-semibold text-lamp underline"
          >
            Tutup petunjuk
          </button>
        </aside>
      )}

      <p className="text-center text-sm text-steel">{hint[preset]}</p>

      {preset === "melankolis" && (
        <div className="space-y-2 rounded-xl bg-panel p-3">
          {ambientStatus === "missing" && (
            <p role="status" className="text-center text-sm text-lamp">Audio latar tidak ditemukan, rekaman tanpa suara</p>
          )}
          {ambientStatus === "loading" && <p className="text-center text-xs text-steel">Memuat audio latar…</p>}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setAudioMuted((muted) => !muted)}
              aria-label={audioMuted ? "Nyalakan audio latar" : "Bisukan audio latar"}
              className="flex items-center gap-2 rounded-full bg-ink px-3 py-2 text-sm"
            >
              {audioMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
              {audioMuted ? "Nyalakan audio" : "Bisukan audio"}
            </button>
            <label className="flex flex-1 items-center gap-2 text-xs text-steel">
              Volume
              <input
                aria-label="Atur volume audio latar"
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={audioVolume}
                onChange={(event) => setAudioVolume(Number(event.target.value))}
                className="min-w-0 flex-1 accent-lamp"
              />
            </label>
          </div>
        </div>
      )}

      <PresetCarousel preset={preset} onPreset={onPreset} boxFilter={boxFilter} onBoxFilter={setBoxFilter} />

      {debugEnabled && (
        <section aria-label="Panel debug efek" className="space-y-3 rounded-xl border border-lamp/40 bg-panel p-4">
          <h2 className="font-semibold">Penyetelan efek</h2>
          <p className="text-sm text-steel">FPS render: {renderFps}</p>
          <p className="text-sm text-steel">
            Deteksi tangan: {handDiagnostics.status} · {handDiagnostics.hands} tangan · Gestur: {handDiagnostics.gestures}
          </p>
          {tracker.current?.error && <p className="break-words text-xs text-lamp">Detail MediaPipe: {tracker.current.error}</p>}
          <DebugSlider label="Faktor blur" value={tuning.blurFactor} min={3} max={24} step={1} onChange={(v) => updateTuning("blurFactor", v)} />
          <DebugSlider label="Transisi blur (ms)" value={tuning.blurTransitionMs} min={80} max={700} step={10} onChange={(v) => updateTuning("blurTransitionMs", v)} />
          <DebugSlider label="Lerp kotak" value={tuning.boxLerp} min={0.05} max={0.8} step={0.05} onChange={(v) => updateTuning("boxLerp", v)} />
          <DebugSlider label="Interval deteksi tangan (ms)" value={tuning.handDetectionIntervalMs} min={40} max={300} step={10} onChange={(v) => updateTuning("handDetectionIntervalMs", v)} />
        </section>
      )}

      <div className="flex items-center justify-center gap-6">
        <button
          onClick={takePhoto}
          disabled={camStatus !== "ready"}
          aria-label="Ambil foto"
          className="flex h-16 w-16 items-center justify-center rounded-full bg-paper text-ink disabled:opacity-40"
        >
          <Aperture size={28} />
        </button>
        <button
          onClick={() => void startRecording()}
          disabled={camStatus !== "ready" || recLeft !== null || (preset === "melankolis" && ambientStatus === "loading")}
          className="rounded-full bg-curtain px-6 py-4 font-semibold text-white disabled:opacity-40"
        >
          {preset === "melankolis" && ambientStatus === "loading" ? "Memuat audio…" : "Rekam 5 detik"}
        </button>
      </div>

      {recError && <p role="alert" className="rounded-lg bg-curtain/90 px-4 py-3 text-center text-sm text-lamp">{recError}</p>}

      <ResultModal result={result} photoUrl={photoUrl} onClose={() => { setResult(null); setPhotoUrl(null); }} />
    </main>
  );
}

function DebugSlider({ label, value, min, max, step, onChange }: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="flex items-center gap-3 text-sm">
      <span className="min-w-44 text-steel">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="min-w-0 flex-1 accent-lamp" />
      <output className="w-12 text-right tabular-nums">{value}</output>
    </label>
  );
}
