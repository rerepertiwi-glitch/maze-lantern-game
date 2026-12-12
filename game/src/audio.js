// Synthesised sound only — no audio files, no network. Every cue is a few
// oscillators shaped by an envelope: footsteps, shard chimes, the dawn bell.
export class LanternAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.stepFlip = false;
  }

  ensureStarted() {
    if (this.ctx || typeof window === "undefined") return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) this.ctx = new AC();
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  tone(freq, seconds, { type = "sine", gain = 0.12, delay = 0, slideTo = null } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + seconds);
    amp.gain.setValueAtTime(0, t0);
    amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(amp).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.05);
  }

  footstep(inPuddle) {
    this.stepFlip = !this.stepFlip;
    const base = this.stepFlip ? 150 : 128;
    this.tone(inPuddle ? base * 1.7 : base, 0.07, { type: "triangle", gain: 0.035, slideTo: base * 0.7 });
  }

  wallBump() {
    this.tone(82, 0.09, { type: "triangle", gain: 0.05, slideTo: 58 });
  }

  pickupShard(count) {
    const scale = [880, 1108, 1318];
    const root = scale[Math.min(count - 1, 2)] || 880;
    this.tone(root, 0.5, { gain: 0.1 });
    this.tone(root * 1.5, 0.6, { gain: 0.07, delay: 0.07 });
    this.tone(root * 2, 0.8, { gain: 0.05, delay: 0.14 });
  }

  pickupTool() {
    this.tone(660, 0.18, { type: "triangle", gain: 0.08 });
    this.tone(990, 0.28, { type: "triangle", gain: 0.07, delay: 0.08 });
  }

  dawnBell() {
    for (const [mult, gain] of [[1, 0.14], [2.02, 0.07], [2.94, 0.045], [4.2, 0.025]]) {
      this.tone(523 * mult, 1.6, { gain });
    }
  }

  mothBite() {
    this.tone(240, 0.22, { type: "sawtooth", gain: 0.045, slideTo: 110 });
  }

  gateLocked() {
    this.tone(196, 0.25, { type: "square", gain: 0.035 });
    this.tone(185, 0.35, { type: "square", gain: 0.035, delay: 0.12 });
  }

  levelWon() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.7, { gain: 0.09, delay: i * 0.13 }));
    this.tone(1318, 1.1, { gain: 0.08, delay: 0.55 });
  }

  oilOut() {
    this.tone(392, 1.2, { gain: 0.09, slideTo: 98 });
  }
}
