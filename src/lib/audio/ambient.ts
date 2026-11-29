import { getAudioContext, resumeAudioContext } from "./sfx";

/** Audio latar yang diputar ke speaker sekaligus dialirkan ke rekaman. */
export class AmbientTrack {
  private buffer: AudioBuffer | null = null;
  private src: AudioBufferSourceNode | null = null;
  private dest: MediaStreamAudioDestinationNode | null = null;
  private gain: GainNode | null = null;
  private volume = 0.8;

  async load(url: string): Promise<boolean> {
    this.buffer = null;
    try {
      const res = await fetch(url);
      if (!res.ok) return false;
      const ac = getAudioContext();
      this.buffer = await ac.decodeAudioData(await res.arrayBuffer());
      return true;
    } catch {
      return false;
    }
  }

  /** Mengembalikan stream audio untuk direkam, atau null jika audio tidak tersedia. */
  async start(): Promise<MediaStream | null> {
    if (!this.buffer) return null;
    const ac = getAudioContext();
    this.dest = ac.createMediaStreamDestination();
    this.src = ac.createBufferSource();
    this.src.buffer = this.buffer;
    this.src.loop = true;
    this.gain = ac.createGain();
    this.gain.gain.value = this.volume;
    this.src.connect(this.gain);
    this.gain.connect(this.dest);
    this.gain.connect(ac.destination);
    this.src.start();
    await resumeAudioContext();
    return this.dest.stream;
  }

  setVolume(volume: number) {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.gain) this.gain.gain.setTargetAtTime(this.volume, this.gain.context.currentTime, 0.02);
  }

  stop() {
    try {
      this.src?.stop();
    } catch {
      /* sudah berhenti */
    }
    this.src = null;
    this.dest?.stream.getTracks().forEach((track) => track.stop());
    this.dest = null;
    this.gain = null;
  }
}
