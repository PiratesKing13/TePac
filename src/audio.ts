// Every sound is synthesized with the Web Audio API, so there are no audio files to load.

const VOLUME = 0.5;

interface ToneOptions {
  type?: OscillatorType;
  vol?: number;
  /** Frequency to slide to by the end of the note. */
  slide?: number;
  delay?: number;
}

export class Sound {
  muted: boolean;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private bitStep = 0;
  private lastBit = 0;

  constructor(muted: boolean) {
    this.muted = muted;
  }

  /** Browsers only allow audio after a tap or key press, so call this from one. */
  unlock(): void {
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : VOLUME;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(muted ? 0 : VOLUME, this.ctx.currentTime, 0.02);
    }
  }

  start(): void {
    [392, 523, 659, 523, 784, 1047].forEach((f, i) =>
      this.tone(f, 0.14, { type: "square", vol: 0.07, delay: i * 0.11 }));
  }

  bit(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastBit < 0.04) return;
    this.lastBit = now;
    const scale = [784, 880, 1047, 1175, 1319, 1175, 1047, 880];
    this.tone(scale[this.bitStep++ % scale.length], 0.06, { type: "triangle", vol: 0.1 });
  }

  core(): void {
    this.tone(220, 0.35, { type: "sawtooth", vol: 0.06, slide: 880 });
    this.tone(440, 0.3, { type: "square", vol: 0.04, slide: 1760, delay: 0.05 });
  }

  enemy(chain: number): void {
    this.tone(1400, 0.18, { type: "square", vol: 0.07, slide: 180 });
    const f = 523 * Math.pow(1.26, Math.max(0, chain - 1));
    this.tone(f, 0.12, { type: "triangle", vol: 0.12, delay: 0.12 });
    this.tone(f * 1.5, 0.16, { type: "triangle", vol: 0.1, delay: 0.2 });
  }

  bonus(): void {
    this.tone(1319, 0.08, { type: "triangle", vol: 0.12 });
    this.tone(1760, 0.14, { type: "triangle", vol: 0.12, delay: 0.08 });
  }

  extraLife(): void {
    [1047, 1319, 1568, 2093].forEach((f, i) =>
      this.tone(f, 0.12, { type: "triangle", vol: 0.1, delay: i * 0.09 }));
  }

  death(): void {
    this.tone(660, 1.0, { type: "square", vol: 0.07, slide: 55 });
    this.noise(0.6, 0.12, 1200, 0.55);
  }

  clear(): void {
    [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) =>
      this.tone(f, 0.12, { type: "square", vol: 0.06, delay: i * 0.1 }));
  }

  private tone(freq: number, dur: number, o: ToneOptions = {}): void {
    const ctx = this.ctx;
    const out = this.master;
    if (!ctx || !out || this.muted) return;
    const t0 = ctx.currentTime + (o.delay ?? 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = o.type ?? "square";
    osc.frequency.setValueAtTime(freq, t0);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(o.slide, t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(o.vol ?? 0.1, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  private noise(dur: number, vol: number, cutoff: number, delay: number): void {
    const ctx = this.ctx;
    const out = this.master;
    if (!ctx || !out || this.muted) return;
    if (!this.noiseBuffer) {
      this.noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(cutoff, t0);
    filter.frequency.exponentialRampToValueAtTime(100, t0 + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(t0);
    src.stop(t0 + dur);
  }
}
