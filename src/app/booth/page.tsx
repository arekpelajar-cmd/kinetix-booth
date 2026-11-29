"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Camera } from "lucide-react";
import CameraStage, { type StageHandles } from "@/components/camera/CameraStage";
import StripEditor from "@/components/booth/StripEditor";
import { COLOR_FILTERS, LAYOUTS, type BoothConfig, type ColorFilterId, type LayoutId } from "@/types/booth";
import type { CameraStatus } from "@/hooks/useCamera";
import { drawCover } from "@/lib/canvas/drawCover";
import { applyColorFilter, CSS_FILTERS } from "@/lib/canvas/filters";
import { playBeep, playShutter } from "@/lib/audio/sfx";
import { hasDismissedHint, saveDismissedHint } from "@/lib/dismissibleHint";

const PREVIEW_W = 960, PREVIEW_H = 720;
const PHOTO_W = 1280, PHOTO_H = 960;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Stage = "config" | "shooting" | "edit";

export default function BoothPage() {
  const [config, setConfig] = useState<BoothConfig>({ layout: "v3", countdown: 3, filter: "normal" });
  const [stage, setStage] = useState<Stage>("config");
  const [photos, setPhotos] = useState<(HTMLCanvasElement | null)[]>([]);
  const [retakeIdx, setRetakeIdx] = useState<number | null>(null);
  const [count, setCount] = useState<number | null>(null);
  const [slot, setSlot] = useState(0);
  const [flash, setFlash] = useState(false);
  const [showFirstUseHint, setShowFirstUseHint] = useState(false);
  const [camStatus, setCamStatus] = useState<CameraStatus>("idle");
  const handles = useRef<StageHandles | null>(null);
  const alive = useRef(true);

  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => {
    setShowFirstUseHint(!hasDismissedHint("kinetix-booth-hint-dismissed"));
  }, []);

  const onFrame = useCallback((ctx: CanvasRenderingContext2D, video: HTMLVideoElement) => {
    drawCover(ctx, video, video.videoWidth, video.videoHeight, PREVIEW_W, PREVIEW_H, true);
  }, []);

  const capture = useCallback((): HTMLCanvasElement => {
    const video = handles.current!.video;
    const c = document.createElement("canvas");
    c.width = PHOTO_W; c.height = PHOTO_H;
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    drawCover(ctx, video, video.videoWidth, video.videoHeight, PHOTO_W, PHOTO_H, true);
    applyColorFilter(ctx, PHOTO_W, PHOTO_H, config.filter);
    return c;
  }, [config.filter]);

  const runSession = async (indices: number[]) => {
    setStage("shooting");
    const next = retakeIdx === null ? Array<HTMLCanvasElement | null>(LAYOUTS[config.layout].slots).fill(null) : [...photos];
    for (const idx of indices) {
      setSlot(idx);
      for (let n: number = config.countdown; n >= 1; n--) {
        if (!alive.current) return;
        setCount(n); playBeep(n === 1 ? 1175 : 880);
        await sleep(1000);
      }
      setCount(null);
      setFlash(true); playShutter();
      await sleep(120);
      next[idx] = capture();
      await sleep(160);
      setFlash(false);
      await sleep(600);
    }
    if (!alive.current) return;
    setPhotos(next);
    setRetakeIdx(null);
    setStage("edit");
  };

  const start = () => {
    const slots = LAYOUTS[config.layout].slots;
    void runSession(retakeIdx === null ? Array.from({ length: slots }, (_, i) => i) : [retakeIdx]);
  };

  const onStatus = useCallback((s: CameraStatus) => setCamStatus(s), []);

  if (stage === "edit") {
    return (
      <main className="mx-auto max-w-4xl px-6 py-8">
        <h1 className="mb-6 font-display text-3xl font-bold">Strip kamu</h1>
        <StripEditor
          layout={config.layout}
          photos={photos}
          onRetake={(i) => { setRetakeIdx(i); setStage("config"); }}
          onRestart={() => { setPhotos([]); setRetakeIdx(null); setStage("config"); }}
        />
      </main>
    );
  }

  const shooting = stage === "shooting";
  return (
    <main className="mx-auto max-w-5xl px-6 py-6">
      <Link href="/" className="mb-4 inline-flex items-center gap-2 text-steel"><ArrowLeft size={16} /> Beranda</Link>

      <div className="grid gap-8 md:grid-cols-[1fr_320px]">
        <CameraStage
          width={PREVIEW_W}
          height={PREVIEW_H}
          onFrame={onFrame}
          onHandles={(h) => { handles.current = h; }}
          onStatusChange={onStatus}
          canvasStyle={{ filter: CSS_FILTERS[config.filter] }}
          overlay={
            shooting && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-between p-4">
                <span className="rounded-full bg-ink/70 px-4 py-1 text-sm">Foto {slot + 1} dari {LAYOUTS[config.layout].slots}</span>
                {count !== null && <span className="font-display text-9xl font-extrabold drop-shadow-lg">{count}</span>}
                <span />
              </div>
            )
          }
        />

        <aside className="space-y-6">
          {retakeIdx !== null && (
            <p className="rounded-lg bg-panel p-3 text-sm text-lamp">Mengulang foto {retakeIdx + 1}. Foto lain tetap tersimpan.</p>
          )}

          {showFirstUseHint && (
            <aside className="rounded-xl border border-lamp/40 bg-panel p-3 text-sm text-paper" role="note">
              Pilih layout, hitung mundur, dan filter. Tekan Mulai sesi foto untuk mengambil gambar; setelah itu Anda bisa mengulang slot yang dipilih.
              <button
                type="button"
                onClick={() => {
                  saveDismissedHint("kinetix-booth-hint-dismissed");
                  setShowFirstUseHint(false);
                }}
                className="ml-2 font-semibold text-lamp underline"
              >
                Tutup petunjuk
              </button>
            </aside>
          )}

          <fieldset disabled={shooting || retakeIdx !== null} className="space-y-6 disabled:opacity-50">
            <div>
              <h2 className="mb-2 font-display text-lg">Layout</h2>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(LAYOUTS) as LayoutId[]).map((id) => (
                  <Chip key={id} active={config.layout === id} onClick={() => setConfig({ ...config, layout: id })}>{LAYOUTS[id].label}</Chip>
                ))}
              </div>
            </div>
            <div>
              <h2 className="mb-2 font-display text-lg">Hitung mundur</h2>
              <div className="flex gap-2">
                {([3, 5] as const).map((s) => (
                  <Chip key={s} active={config.countdown === s} onClick={() => setConfig({ ...config, countdown: s })}>{s} detik</Chip>
                ))}
              </div>
            </div>
          </fieldset>

          <div>
            <h2 className="mb-2 font-display text-lg">Filter warna</h2>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(COLOR_FILTERS) as ColorFilterId[]).map((id) => (
                <Chip key={id} active={config.filter === id} onClick={() => !shooting && setConfig({ ...config, filter: id })}>{COLOR_FILTERS[id]}</Chip>
              ))}
            </div>
          </div>

          <button
            onClick={start}
            disabled={camStatus !== "ready" || shooting}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-curtain py-4 text-lg font-semibold text-white disabled:opacity-40"
          >
            <Camera size={20} /> {retakeIdx !== null ? `Ulangi foto ${retakeIdx + 1}` : "Mulai sesi foto"}
          </button>
        </aside>
      </div>

      {flash && <div className="fixed inset-0 z-50 bg-white" aria-hidden />}
    </main>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className={`rounded-full px-4 py-2 text-sm ${active ? "bg-paper text-ink" : "bg-panel text-steel"}`}>
      {children}
    </button>
  );
}
