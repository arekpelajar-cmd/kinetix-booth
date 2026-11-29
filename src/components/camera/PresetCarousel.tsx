"use client";
import type { BoxFilterId, PresetId } from "@/types/booth";

const PRESETS: { id: PresetId; icon: string; label: string }[] = [
  { id: "melankolis", icon: "✌️", label: "Melankolis" },
  { id: "handlens", icon: "🔲", label: "Hand Lens" },
  { id: "portal", icon: "👐", label: "Portal" },
  { id: "vhs", icon: "📹", label: "Digicam" },
];

const BOX_FILTERS: { id: BoxFilterId; label: string }[] = [
  { id: "invert", label: "Invert" },
  { id: "bw", label: "B&W" },
  { id: "pixel", label: "Mozaik" },
  { id: "blur", label: "Blur" },
  { id: "thermal", label: "Termal" },
];

interface Props {
  preset: PresetId;
  onPreset: (p: PresetId) => void;
  boxFilter: BoxFilterId;
  onBoxFilter: (f: BoxFilterId) => void;
}

export default function PresetCarousel({ preset, onPreset, boxFilter, onBoxFilter }: Props) {
  const showSub = preset === "handlens" || preset === "portal";
  return (
    <div className="space-y-2">
      {showSub && (
        <div className="flex justify-center gap-2">
          {BOX_FILTERS.map((f) => (
            <button
              key={f.id}
              onClick={() => onBoxFilter(f.id)}
              className={`rounded-full px-3 py-1 text-sm ${boxFilter === f.id ? "bg-lamp text-ink" : "bg-panel text-steel"}`}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}
      <div className="flex snap-x gap-3 overflow-x-auto px-1 pb-1">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            onClick={() => onPreset(p.id)}
            className={`flex min-w-[88px] snap-center flex-col items-center gap-1 rounded-2xl px-4 py-3 text-sm transition ${
              preset === p.id ? "bg-paper text-ink" : "bg-panel text-steel"
            }`}
          >
            <span className="text-2xl">{p.icon}</span>
            {p.label}
          </button>
        ))}
      </div>
    </div>
  );
}
