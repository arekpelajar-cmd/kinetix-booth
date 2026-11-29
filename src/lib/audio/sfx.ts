let ctx: AudioContext | null = null;

export function getAudioContext(): AudioContext {
  if (!ctx) ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
  return ctx;
}

export function resumeAudioContext(): Promise<void> {
  const ac = getAudioContext();
  return ac.state === "suspended" ? ac.resume() : Promise.resolve();
}

/** Suara shutter sintetis: dua letupan noise singkat. */
export function playShutter() {
  const ac = getAudioContext();
  if (ac.state === "suspended") {
    void resumeAudioContext().catch((error: unknown) => console.error("Web Audio gagal dimulai:", error));
  }
  const burst = (at: number, dur: number, vol: number) => {
    const buf = ac.createBuffer(1, Math.max(1, Math.floor(ac.sampleRate * dur)), ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = 1800;
    const gain = ac.createGain();
    gain.gain.value = vol;
    src.connect(filter).connect(gain).connect(ac.destination);
    src.start(ac.currentTime + at);
  };
  burst(0, 0.05, 0.5);
  burst(0.09, 0.07, 0.35);
}

export function playBeep(freq = 880) {
  const ac = getAudioContext();
  if (ac.state === "suspended") {
    void resumeAudioContext().catch((error: unknown) => console.error("Web Audio gagal dimulai:", error));
  }
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.15, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.15);
  o.connect(g).connect(ac.destination);
  o.start();
  o.stop(ac.currentTime + 0.16);
}
