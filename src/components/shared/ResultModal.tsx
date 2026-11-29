"use client";
import { Download, X } from "lucide-react";
import type { RecordingResult } from "@/types/booth";
import { extFromMime } from "@/lib/canvas/videoRecorder";

interface Props {
  result: RecordingResult | null;
  photoUrl: string | null;
  onClose: () => void;
}

function DownloadLink({ href, name, label }: { href: string; name: string; label: string }) {
  return (
    <a href={href} download={name} className="flex items-center gap-2 rounded-full bg-lamp px-4 py-2 text-sm font-medium text-ink">
      <Download size={16} /> {label}
    </a>
  );
}

export default function ResultModal({ result, photoUrl, onClose }: Props) {
  if (!result && !photoUrl) return null;
  const stamp = Date.now();
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-ink/95 p-4">
      <div className="mx-auto max-w-md space-y-4 pb-10">
        <button onClick={onClose} aria-label="Tutup" className="ml-auto flex h-10 w-10 items-center justify-center rounded-full bg-panel">
          <X size={18} />
        </button>

        {photoUrl && (
          <div className="space-y-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photoUrl} alt="Foto hasil" className="w-full rounded-xl" />
            <DownloadLink href={photoUrl} name={`kinetix-${stamp}.png`} label="Unduh foto" />
          </div>
        )}

        {result && (
          <div className="space-y-3">
            <video src={result.videoUrl} controls loop autoPlay muted playsInline className="w-full rounded-xl" />
            <DownloadLink href={result.videoUrl} name={`kinetix-${stamp}.${extFromMime(result.mime)}`} label="Unduh video" />
            <div className="grid grid-cols-3 gap-2">
              {result.stills.map((s, i) => (
                <div key={s} className="space-y-1">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={s} alt={`Still ${i + 1}`} className="w-full rounded-lg" />
                  <a href={s} download={`kinetix-${stamp}-still${i + 1}.png`} className="block text-center text-xs text-lamp">Unduh</a>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
