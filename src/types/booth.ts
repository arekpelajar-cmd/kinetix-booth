export type LayoutId = "v3" | "v4" | "grid2x2";
export type ColorFilterId = "normal" | "vintage" | "bw" | "digicam";
export type PresetId = "melankolis" | "handlens" | "portal" | "vhs";
export type BoxFilterId = "invert" | "bw" | "pixel" | "blur" | "thermal";

export interface Point { x: number; y: number }
export interface Rect { x: number; y: number; w: number; h: number }

export interface BoothConfig {
  layout: LayoutId;
  countdown: 3 | 5;
  filter: ColorFilterId;
}

export const LAYOUTS: Record<LayoutId, { label: string; slots: number; cols: number }> = {
  v3: { label: "3 pose vertikal", slots: 3, cols: 1 },
  v4: { label: "4 pose vertikal", slots: 4, cols: 1 },
  grid2x2: { label: "Grid 2×2", slots: 4, cols: 2 },
};

export const COLOR_FILTERS: Record<ColorFilterId, string> = {
  normal: "Normal",
  vintage: "Vintage Film",
  bw: "B&W Kontras",
  digicam: "Digicam 2000s",
};

export const FRAME_COLORS = [
  { id: "white", label: "Putih", bg: "#FFFFFF", fg: "#16151D" },
  { id: "black", label: "Hitam Matte", bg: "#18181B", fg: "#F4F4F5" },
  { id: "cream", label: "Cream", bg: "#F3EAD7", fg: "#3B2F1E" },
  { id: "pastel", label: "Pastel", bg: "#F6D5E2", fg: "#4A2339" },
] as const;

export interface RecordingResult {
  videoUrl: string;
  mime: string;
  stills: string[];
}
