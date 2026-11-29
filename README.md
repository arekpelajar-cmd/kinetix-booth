# KinetixBooth

Photobooth web dan studio kamera gestur tangan. Pemrosesan foto, video, audio, dan MediaPipe berjalan di browser; aplikasi tidak mengirim hasil ke backend.
Rencana teknis: [`docs/dokumen_perencanaan_proyek_kinetixbooth.md`](docs/dokumen_perencanaan_proyek_kinetixbooth.md).

## Menjalankan

```bash
npm install          # juga menyalin WASM MediaPipe dan mengunduh model gestur
npm run dev          # http://localhost:3000
```

Kamera memerlukan HTTPS atau `localhost`. Untuk menguji di ponsel, jalankan `next dev --experimental-https` atau gunakan deployment HTTPS.
Jika model gestur gagal disiapkan, jalankan `npm run setup:mediapipe`; filter yang tidak memerlukan gestur tetap dapat digunakan.

## Fitur

| Area | Status |
| :--- | :--- |
| Photobooth: sesi foto, hitung mundur, retake, bingkai, PNG | Siap diuji |
| Asik: Hand Lens, Two-Hand Portal, Melankolis Blur, Digicam | Siap diuji; verifikasi perangkat nyata diperlukan |
| Filter kotak | Invert, B&W, Mozaik, Blur, Termal |
| Rekaman Asik | Video 5 detik 9:16 dan 3 still terpilih berdasarkan ketajaman |
| Audio latar | Opsional: letakkan audio berlisensi sesuai di `public/audio/ambient.mp3` |
| Live Strip, stiker, template, QR Share | Rencana v2 |

Melankolis memburamkan seluruh layar selama gestur ✌️ ditahan dan kembali jernih dengan transisi halus setelah dilepas. Gestur tidak memulai rekaman; tekan **Rekam 5 detik** untuk merekam. Jika audio tidak tersedia, aplikasi memberi tahu dan merekam tanpa suara. Gunakan tombol mute dan volume untuk mengatur audio latar.

Izin kamera yang ditolak, kegagalan MediaPipe, browser tanpa dukungan perekaman, dan tab yang disembunyikan saat merekam menampilkan langkah pemulihan.

## Debug dan penyetelan

Buka `/asik?debug=1` untuk menampilkan FPS render, status/jumlah tangan dan gestur yang terdeteksi, serta slider faktor blur, durasi transisi, lerp kotak, dan interval deteksi tangan. Jika akselerasi GPU gagal saat deteksi, aplikasi mencoba beralih ke CPU. Nilai awal ada di `src/lib/canvas/effectConfig.ts`. Render menurunkan resolusi kanvas secara bertahap jika FPS rata-rata berada di bawah 24 selama jendela 2 detik.

## Verifikasi

Jalankan `npm run typecheck` dan `npm run build`. Uji kamera, audio, dan MediaRecorder secara langsung pada iPhone Safari serta Chrome Android karena dukungan media bergantung pada perangkat dan browser.

Lihat bagian 5 dokumen perencanaan untuk struktur. Logika inti ada di `src/lib/canvas`, `src/lib/mediapipe`, dan `src/lib/audio`.
