"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Download, RotateCcw } from "lucide-react";
import { FRAME_COLORS, LAYOUTS, type LayoutId } from "@/types/booth";
import { composeStrip } from "@/lib/canvas/composeStrip";

interface Props {
  layout: LayoutId;
  photos: (HTMLCanvasElement | null)[];
  onRetake: (index: number) => void;
  onRestart: () => void;
}

export default function StripEditor({ layout, photos, onRetake, onRestart }: Props) {
  const [frameId, setFrameId] = useState<(typeof FRAME_COLORS)[number]["id"]>("white");
  const [place, setPlace] = useState("");
  const previewRef = useRef<HTMLCanvasElement>(null);

  const frame = FRAME_COLORS.find((f) => f.id === frameId)!;
  const caption = useMemo(() => {
    const date = new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
    return [date, place].filter(Boolean).join("\n");
  }, [place]);

  useEffect(() => {
    const out = composeStrip({ layout, photos, bg: frame.bg, fg: frame.fg, caption });
    const view = previewRef.current!;
    view.width = out.width;
    view.height = out.height;
    view.getContext("2d")!.drawImage(out, 0, 0);
  }, [layout, photos, frame, caption]);

  const download = () => {
    const out = composeStrip({ layout, photos, bg: frame.bg, fg: frame.fg, caption });
    const a = document.createElement("a");
    a.href = out.toDataURL("image/png");
    a.download = `kinetix-strip-${Date.now()}.png`;
    a.click();
  };

  return (
    <div className="grid gap-8 md:grid-cols-[minmax(0,320px)_1fr]">
      <canvas ref={previewRef} className="mx-auto w-full max-w-[320px] rounded-md shadow-2xl" />

      <div className="space-y-6">
        <section>
          <h3 className="mb-2 font-display text-lg">Warna bingkai</h3>
          <div className="flex gap-3">
            {FRAME_COLORS.map((f) => (
              <button
                key={f.id}
                onClick={() => setFrameId(f.id)}
                aria-label={f.label}
                title={f.label}
                className={`h-10 w-10 rounded-full border-2 ${frameId === f.id ? "border-lamp" : "border-steel/40"}`}
                style={{ background: f.bg }}
              />
            ))}
          </div>
        </section>

        <section>
          <label htmlFor="place" className="mb-2 block font-display text-lg">Lokasi atau catatan</label>
          <input
            id="place"
            value={place}
            onChange={(e) => setPlace(e.target.value)}
            placeholder="Malang, bareng Dina"
            className="w-full rounded-lg bg-panel px-4 py-3 text-paper outline-none focus:ring-2 focus:ring-lamp"
          />
        </section>

        <section>
          <h3 className="mb-2 font-display text-lg">Ulangi satu foto</h3>
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: LAYOUTS[layout].slots }, (_, i) => (
              <button key={i} onClick={() => onRetake(i)} className="flex items-center gap-2 rounded-full bg-panel px-4 py-2 text-sm">
                <RotateCcw size={14} /> Foto {i + 1}
              </button>
            ))}
          </div>
        </section>

        <div className="flex flex-wrap gap-3">
          <button onClick={download} className="flex items-center gap-2 rounded-full bg-curtain px-6 py-3 font-medium text-white">
            <Download size={18} /> Unduh PNG
          </button>
          <button onClick={onRestart} className="rounded-full bg-panel px-6 py-3">Sesi baru</button>
        </div>
      </div>
    </div>
  );
}
