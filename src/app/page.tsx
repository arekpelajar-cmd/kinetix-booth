import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-5xl flex-col justify-center gap-10 px-6 py-12">
      <header className="max-w-xl">
        <h1 className="font-display text-5xl font-extrabold leading-tight sm:text-6xl">KinetixBooth</h1>
        <p className="mt-4 text-lg text-steel">
          Photobooth di browser dan studio kamera yang membaca gerak tanganmu. Foto dan video tidak dikirim ke server.
        </p>
      </header>

      <div className="grid gap-5 md:grid-cols-2">
        <Link href="/booth" className="group flex gap-6 rounded-3xl bg-curtain p-8 transition hover:-translate-y-1">
          <div className="flex w-16 shrink-0 flex-col gap-2 rounded-md bg-white p-2" aria-hidden>
            {[0, 1, 2].map((i) => <div key={i} className="aspect-[4/3] rounded-sm bg-ink/80" />)}
          </div>
          <div>
            <h2 className="font-display text-2xl font-bold">Mode Photobooth</h2>
            <p className="mt-2 text-white/85">Tiga atau empat pose beruntun, jadi satu strip foto yang bisa kamu unduh.</p>
          </div>
        </Link>

        <Link href="/asik" className="group flex gap-6 rounded-3xl bg-panel p-8 transition hover:-translate-y-1">
          <div className="relative h-24 w-16 shrink-0 rounded-md bg-ink" aria-hidden>
            <div className="absolute left-3 top-6 h-9 w-9 rounded-md border-2 border-white bg-lamp/70" />
          </div>
          <div>
            <h2 className="font-display text-2xl font-bold">Mode Asik</h2>
            <p className="mt-2 text-steel">Acungkan tangan: kotak filter mengikuti, atau tunjukkan peace untuk merekam.</p>
          </div>
        </Link>
      </div>
    </main>
  );
}
