// Menyalin WASM MediaPipe ke /public dan mengunduh model gestur.
// Gagal tidak menghentikan instalasi: jalankan ulang dengan `npm run setup:mediapipe`.
import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const wasmSrc = join(root, "node_modules/@mediapipe/tasks-vision/wasm");
const outDir = join(root, "public/mediapipe");
const wasmDst = join(outDir, "wasm");
const modelPath = join(outDir, "gesture_recognizer.task");
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task";

mkdirSync(outDir, { recursive: true });

if (existsSync(wasmSrc)) {
  cpSync(wasmSrc, wasmDst, { recursive: true });
  console.log("[mediapipe] WASM disalin ke public/mediapipe/wasm");
} else {
  console.warn("[mediapipe] Folder WASM belum ada (paket belum terpasang?).");
}

if (!existsSync(modelPath)) {
  try {
    const res = await fetch(MODEL_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    writeFileSync(modelPath, Buffer.from(await res.arrayBuffer()));
    console.log("[mediapipe] Model gestur diunduh.");
  } catch (e) {
    console.warn(`[mediapipe] Gagal mengunduh model (${e.message}). Unduh manual dari:\n${MODEL_URL}\nlalu simpan ke public/mediapipe/gesture_recognizer.task`);
  }
}
