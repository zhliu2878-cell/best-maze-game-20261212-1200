// Every sound is a small synthesized tone; no audio files ride along.
export class LanternAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.ambient = null;
  }

  wake() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.startAmbient();
  }

  startAmbient() {
    if (!this.ctx || this.ambient) return;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.015;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = 55;
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 6;
    lfo.connect(lfoGain).connect(osc.frequency);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start();
    lfo.start();
    this.ambient = { osc, gain };
  }

  tone(freq, seconds, type = 'sine', volume = 0.12, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const start = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  step() { this.tone(140 + Math.random() * 40, 0.06, 'triangle', 0.03); }
  bump() { this.tone(80, 0.09, 'square', 0.04, 55); }
  chalk() { this.tone(900, 0.08, 'sawtooth', 0.02, 500); }
  key() { [660, 880, 1320].forEach((f, i) => this.tone(f, 0.22, 'sine', 0.1, null, i * 0.08)); }
  ember() { this.tone(520, 0.18, 'sine', 0.08, 780); }
  gate() { [220, 330, 440, 660].forEach((f, i) => this.tone(f, 0.4, 'triangle', 0.11, null, i * 0.11)); }
  wisp() { this.tone(1200, 0.35, 'sine', 0.12, 300); }
  dash() { this.tone(300, 0.16, 'sawtooth', 0.04, 700); }
  level() { [392, 523, 659, 784].forEach((f, i) => this.tone(f, 0.35, 'triangle', 0.1, null, i * 0.1)); }
  win() { [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.55, 'sine', 0.11, null, i * 0.13)); }
}
