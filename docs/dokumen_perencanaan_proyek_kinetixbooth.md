# Blueprint & Perencanaan Proyek: KinetixBooth
**Web Photobooth & Real-Time Gesture Trend Studio** — *Revisi 2*

> **Status dokumen:** revisi dari draf awal. Perubahan utama: nama proyek final, MVP dipersempit, risiko teknis baru ditambahkan (rolling buffer, audio, iOS, hosting model, privasi), aturan crop & koordinat diperjelas, dan semua preset Mode Asik kini punya jadwal.

---

## 1. Ringkasan Eksekutif & Konsep Produk
* **Nama Proyek:** **KinetixBooth** (nama final; "SnapVibe" dihapus).
* **Kategori:** Web Camera App / Interactive Creative Tool (*zero-install*, *browser-based*).
* **Deskripsi:** Aplikasi web yang menggabungkan **Mode Photobooth** (sesi foto beruntun menjadi *photo strip* PNG) dengan **Mode Asik** (studio kamera berbasis pelacakan tangan AI *real-time* untuk efek tren media sosial).
* **Arsitektur (*Client-Side First*):** seluruh pemrosesan video, *hand tracking*, *motion blur*, dan penyusunan strip berjalan di browser. Foto tidak meninggalkan perangkat kecuali pengguna memakai fitur share (v2). Biaya server mendekati nol.
* **Deployment:** Vercel (HTTPS otomatis, wajib untuk `getUserMedia`).

### Cakupan Versi
| Versi | Isi |
| :--- | :--- |
| **v1 (MVP)** | Photobooth strip statis (PNG, retake selektif, warna bingkai, teks tanggal/lokasi); Mode Asik: Hand Lens Box, Melankolis Blur, Two-Hand Portal, Digicam/VHS; foto, video 5 detik 9:16, dan 3 *still frame* terpilih berdasarkan ketajaman. |
| **v2** | Live Strip (video strip bergerak), stiker *drag-and-drop*, template bingkai PNG, QR Share (Supabase). |

---

## 2. Tech Stack & Pustaka Utama

| Lapisan | Teknologi | Fungsi |
| :--- | :--- | :--- |
| Framework | Next.js (App Router), React, TypeScript | Halaman, state, *type safety*. |
| Styling | Tailwind CSS, Lucide Icons | UI responsif dan ringan. |
| Computer Vision | `@mediapipe/tasks-vision` (`GestureRecognizer`) | Gestur *Victory* ✌️ dan 21 titik sendi tangan. Model dan WASM **di-host sendiri** di `/public/mediapipe`. |
| Rendering | HTML5 Canvas 2D | *Mirror*, *center-crop*, blur transisi, clipping kotak/poligon, *lerp*. |
| Perekaman | `canvas.captureStream()` + `MediaRecorder` | Video hasil filter tanpa server. |
| Audio | Web Audio API | *Shutter* sintetis (tanpa aset) dan pencampuran audio latar ke rekaman. |
| Cloud (v2) | Supabase Storage + `qrcode.react` | Transfer hasil dari laptop ke ponsel. |

---

## 3. Struktur Menu & Alur Pengguna

### A. Halaman Utama (`/`)
Dua pilihan: **Mode Photobooth** dan **Mode Asik**. Kamera baru diminta setelah pengguna menekan tombol di dalam halaman tujuan (syarat gestur pengguna di iOS Safari).

### B. Mode Photobooth (`/booth`)
1. **Konfigurasi:** layout (3 pose vertikal, 4 pose vertikal, grid 2×2), hitung mundur (3 atau 5 detik), filter warna (*Normal*, *Vintage Film*, *B&W Kontras*, *Digicam 2000s*).
2. **Pemotretan:** *countdown* visual, kilatan layar putih (*virtual ring-light*), suara *shutter*; rasio foto **4:3**.
3. **Editor & Ekspor (v1):** *selective retake* per slot, warna bingkai (Putih, Hitam *Matte*, *Cream*, *Pastel*), teks tanggal & lokasi, unduh PNG.
4. **Ditunda ke v2:** stiker, template PNG, Live Strip.

> **Catatan Live Strip (v2):** klip "1,5 detik sebelum jepretan" membutuhkan *rolling buffer* (merekam terus-menerus dan memotong bagian akhir). `MediaRecorder` tidak mendukung ini secara native. Rencana: simpan frame beresolusi rendah dalam *ring buffer* `ImageBitmap`, lalu render ulang ke canvas saat ekspor.

### C. Mode Asik (`/asik`)
Preset dipilih lewat *carousel* di bawah layar. Canvas keluaran berukuran **720×1280 (9:16)**.

1. **✌️ Melankolis Blur** — selama gestur Victory ditahan, seluruh layar memburam dengan transisi halus; setelah dilepas, layar jernih kembali dengan penahan ±250 ms agar efek tidak berkedip. Gestur tidak memulai rekaman. Pengguna menekan **Rekam 5 detik** secara eksplisit. Audio latar opsional mengalir ke speaker dan rekaman, dengan kontrol mute/volume serta pesan bila aset tidak ditemukan.
2. **🔲 Hand Lens Box** — kotak persegi bersudut halus mengikuti tangan; area di dalamnya difilter: `Invert` | `B&W` | `Mozaik` | `Blur` | `Termal`. Kotak memudar halus saat tangan hilang.
3. **👐 Two-Hand Portal** — convex hull dari kedua ibu jari (landmark 4) dan telunjuk (landmark 8) membentuk poligon yang tidak menyilang, dengan garis tepi putih tipis. Bentuknya dapat menjadi segitiga.
4. **📹 Digicam 2000s / Retro VHS** — *highlight bloom*, *scanline*, stempel tanggal digital.

* **Output hibrida:**
  * **Tap:** 1 foto instan.
  * **Rekam 5 detik:** 1 video 9:16 (720×1280 pada resolusi awal) + 3 *still frame* paling tajam. Skor ketajaman memakai variansi Laplacian pada versi kecil frame; kandidat dipisahkan secara waktu agar tidak kembar.

---

## 4. Aturan Teknis Penting

### 4.1 Crop & rasio
Video kamera (16:9 atau 4:3) di-*center-crop* ke rasio target (4:3 untuk Photobooth, 9:16 untuk Asik). Pada ponsel potret, kamera sudah memberi frame mendekati potret sehingga kehilangan area minimal.

### 4.2 Pemetaan koordinat tangan
Rumus sederhana `x_mirror = 1 − x_raw` hanya benar jika tidak ada *crop*. Karena ada *center-crop*, gunakan transformasi penuh:

$$x_{canvas} = W_{dst}\left(1 - \frac{x_{raw}\,W_{src} - s_x}{c_w}\right), \qquad y_{canvas} = H_{dst}\,\frac{y_{raw}\,H_{src} - s_y}{c_h}$$

dengan $(s_x, s_y, c_w, c_h)$ adalah area sumber yang di-*crop*. Implementasi: `coverTransform()` di `lib/canvas/drawCover.ts`.

### 4.3 Anti-jitter dan penyetelan efek
*Lerp* faktor awal 0,25 pada posisi dan ukuran kotak, ditambah *fade* masuk/keluar. Nilai efek terpusat di `src/lib/canvas/effectConfig.ts`: faktor blur, durasi transisi, lerp kotak, interval deteksi tangan, dan ambang FPS. Panel opsional `/asik?debug=1` menyediakan slider untuk empat parameter efek, FPS, status/jumlah tangan, dan gestur terdeteksi. Jika deteksi GPU gagal saat berjalan, pelacakan mencoba pulih menggunakan CPU.

### 4.4 Format video
Urutan pilihan MIME melalui `MediaRecorder.isTypeSupported()`: `video/mp4;codecs=avc1` → `video/mp4` → `video/webm;codecs=vp9` → `vp8` → `video/webm`. Ekstensi unduhan mengikuti `mimeType` aktual dari `MediaRecorder`.

### 4.5 Audio pada rekaman
`captureStream()` hanya membawa gambar. Audio latar diputar lewat `AudioContext`, dialirkan ke `MediaStreamAudioDestinationNode`, lalu *audio track*-nya digabung ke stream canvas sebelum `MediaRecorder` dimulai. Jika berkas audio tidak ada, UI memberi tahu pengguna dan rekaman berjalan tanpa suara. Audio hanya dimulai setelah aksi pengguna dan memiliki kontrol mute/volume. Jika tab disembunyikan saat merekam, rekaman dibatalkan dan UI meminta pengguna memulai ulang.

### 4.6 Performa
* Deteksi MediaPipe berjalan tiap ~90 ms pada kanvas kecil (lebar 320 px), terpisah dari *loop* render (`requestAnimationFrame`).
* Jika rata-rata FPS render turun di bawah 24 selama jendela 2 detik, resolusi kanvas keluaran diturunkan bertahap dengan rasio tetap. Loop render tidak dibuat ulang saat state UI berubah.
* Pratinjau filter warna Photobooth memakai CSS `filter` (cepat dan didukung Safari); filter piksel hanya diterapkan pada foto akhir.
* Filter kotak Mode Asik memakai manipulasi piksel / *downscale-upscale*, bukan `ctx.filter` (tidak didukung Safari lama).
* Izin kamera ditolak, model MediaPipe gagal dimuat, dan browser tanpa dukungan `MediaRecorder` menampilkan pesan serta tindakan pemulihan. Filter yang tidak memakai gestur tetap bisa digunakan saat model gagal.
* Petunjuk penggunaan pertama pada tiap mode dapat ditutup dan pilihan disimpan di browser.

---

## 5. Struktur Direktori

```text
kinetix-booth/
├── docs/dokumen_perencanaan_proyek_kinetixbooth.md
├── scripts/setup-mediapipe.mjs        # salin WASM + unduh model gestur
├── public/
│   ├── mediapipe/                     # WASM + gesture_recognizer.task (dihasilkan skrip)
│   ├── audio/                         # ambient.mp3 (opsional, bebas hak cipta)
│   ├── frames/  stickers/             # v2
└── src/
    ├── app/
    │   ├── layout.tsx  globals.css
    │   ├── page.tsx                   # Landing
    │   ├── booth/page.tsx             # Photobooth
    │   └── asik/page.tsx              # Mode Asik
    ├── components/
    │   ├── camera/{CameraStage,PresetCarousel}.tsx
    │   ├── booth/StripEditor.tsx
    │   └── shared/ResultModal.tsx
    ├── hooks/useCamera.ts
    ├── lib/
    │   ├── mediapipe/handTracker.ts
    │   ├── canvas/{drawCover,effectConfig,filters,motionBlurEngine,handBoxRenderer,retroFx,composeStrip,videoRecorder,sharpFrameSelector}.ts
    │   ├── audio/{sfx,ambient}.ts
    │   └── dismissibleHint.ts
    └── types/booth.ts
```

---

## 6. Roadmap

| Fase | Target | Pekerjaan |
| :--- | :--- | :--- |
| **0 — Setup** | Repo siap jalan | Next.js + Tailwind; skrip MediaPipe; uji `getUserMedia` di **iPhone dan Android sejak hari pertama**. |
| **1 — Kamera** | Tangkapan dasar | `useCamera`, *mirror*, *center-crop*, jepret + unduh PNG. |
| **2A — Photobooth** | Strip statis | Sesi 3–4 pose, *countdown*, flash, *shutter*, retake, warna bingkai, teks, PNG. |
| **3A — Asik inti** | Hand Lens Box | MediaPipe, `HandBox` + *lerp*, filter kotak, perekaman + 3 *still*. |
| **3B — Asik tren** | Melankolis & lainnya | Victory-triggered blur, audio, Two-Hand Portal, Digicam/VHS. |
| **4 — Optimasi** | Mobile & rilis | FPS ponsel, uji lintas browser, deploy Vercel. |
| **v2** | Pelengkap | Live Strip, stiker, template, QR Share. |

---

## 7. Mitigasi Risiko

| Risiko | Mitigasi |
| :--- | :--- |
| FPS turun di ponsel menengah | Pisahkan loop deteksi dan render; kanvas deteksi kecil; turunkan resolusi kanvas bertahap jika rata-rata FPS < 24 selama 2 detik. |
| Koordinat terbalik / meleset | `coverTransform()` (bagian 4.2). |
| Kotak bergetar | *Lerp* 0,25 + *fade*. |
| MIME video berbeda per browser | Pemilihan MIME bertingkat (4.4). |
| iOS Safari | `playsInline` + `muted`; kamera & audio dimulai dari tap; hindari `ctx.filter`; uji perangkat nyata sejak awal. |
| Gestur Victory berkedip | Tahan kondisi aktif sekitar 250 ms saat dilepas dan haluskan transisi blur. |
| Model MediaPipe besar | *Lazy load* hanya di `/asik`, di-host sendiri, *loading state* jelas, cache browser. |
| Hak cipta audio | Hanya audio berlisensi bebas; catat sumber & lisensi di `public/audio/README.md`. Nama artis hanya sebagai inspirasi visual, bukan di UI. |
| Privasi (v2) | *Signed URL* kedaluwarsa, bucket tidak dapat di-*list*, *cron* / *edge function* untuk hapus 24 jam (bukan fitur bawaan Storage), catatan kebijakan privasi. |
| Izin kamera ditolak | Pesan galat jelas + petunjuk membuka pengaturan izin. |
| Tab disembunyikan saat merekam | Hentikan rekaman, bersihkan timer/stream, dan beri tahu pengguna untuk merekam ulang. |

---

## 8. Checklist
- [x] Inisialisasi repositori Next.js (TypeScript + Tailwind).
- [x] Skrip penyiapan MediaPipe (`npm install` menjalankannya otomatis).
- [x] Kerangka Photobooth dan Mode Asik.
- [ ] Siapkan `public/audio/ambient.mp3` (bebas hak cipta, ±5 detik atau diulang).
- [ ] Uji izin kamera, audio, rekaman, unduhan, serta perubahan resolusi di iPhone Safari dan Chrome Android.
- [ ] Rancang 2–3 bingkai PNG untuk v2.
- [ ] Deploy ke Vercel.
