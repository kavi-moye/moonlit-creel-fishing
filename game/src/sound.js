// All sound is synthesised with WebAudio — plops, reel clicks, a creaking
// line under tension, and a soft night chorus underneath. No audio files.

export class NightSounds {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.master = null;
    this.reelTimer = 0;
  }

  wake() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startAmbience();
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.master) this.master.gain.value = this.enabled ? 0.5 : 0;
    return this.enabled;
  }

  tone({ freq = 440, end = null, type = 'sine', dur = 0.2, gain = 0.2, delay = 0 }) {
    if (!this.ctx || !this.enabled) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (end) osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), t0 + dur);
    amp.gain.setValueAtTime(0, t0);
    amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise({ dur = 0.3, gain = 0.15, low = 400, high = 2400, delay = 0 }) {
    if (!this.ctx || !this.enabled) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = (low + high) / 2;
    filter.Q.value = 0.6;
    const amp = this.ctx.createGain();
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(amp).connect(this.master);
    src.start(t0);
  }

  startAmbience() {
    // Slow water lap: filtered noise breathing in and out.
    const len = this.ctx.sampleRate * 3;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = last * 0.98 + (Math.random() * 2 - 1) * 0.02;
      data[i] = last * 6;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 520;
    const amp = this.ctx.createGain();
    amp.gain.value = 0.16;
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lfoAmp = this.ctx.createGain();
    lfoAmp.gain.value = 0.07;
    lfo.connect(lfoAmp).connect(amp.gain);
    src.connect(filter).connect(amp).connect(this.master);
    src.start();
    lfo.start();
    this.cricketLoop();
  }

  cricketLoop() {
    if (!this.ctx) return;
    const chirp = () => {
      if (this.enabled && Math.random() < 0.8) {
        const base = 4200 + Math.random() * 600;
        for (let i = 0; i < 3; i++) {
          this.tone({ freq: base, type: 'sine', dur: 0.05, gain: 0.012, delay: i * 0.09 });
        }
      }
      this.cricketTimer = setTimeout(chirp, 1400 + Math.random() * 3200);
    };
    chirp();
  }

  castWhoosh(power) {
    this.noise({ dur: 0.35 + power * 0.3, gain: 0.05 + power * 0.08, low: 900, high: 3200 });
  }

  plop(big = false) {
    this.tone({ freq: big ? 300 : 520, end: 90, type: 'sine', dur: 0.22, gain: big ? 0.3 : 0.18 });
    this.noise({ dur: 0.18, gain: 0.06, low: 500, high: 1800 });
  }

  nibble() {
    this.tone({ freq: 880, end: 660, type: 'triangle', dur: 0.07, gain: 0.05 });
  }

  strike() {
    this.noise({ dur: 0.25, gain: 0.16, low: 1200, high: 4200 });
    this.tone({ freq: 220, end: 440, type: 'triangle', dur: 0.16, gain: 0.12 });
  }

  reelClick(tension) {
    // Called every frame while reeling; clicks pace themselves.
    const now = performance.now();
    const interval = 130 - Math.min(90, tension * 80);
    if (now - this.reelTimer < interval) return;
    this.reelTimer = now;
    this.tone({ freq: 1500 + tension * 900, type: 'square', dur: 0.025, gain: 0.028 });
  }

  lineCreak(tension) {
    if (tension < 0.72 || Math.random() > 0.24) return;
    this.tone({
      freq: 300 + tension * 500 + Math.random() * 80,
      end: 240 + tension * 420, type: 'sawtooth', dur: 0.14, gain: 0.02,
    });
  }

  splash() {
    this.noise({ dur: 0.5, gain: 0.2, low: 400, high: 2600 });
    this.plop(true);
  }

  landed(rare) {
    const notes = rare ? [523, 659, 784, 1047] : [523, 659, 784];
    notes.forEach((freq, i) =>
      this.tone({ freq, type: 'triangle', dur: 0.34, gain: 0.14, delay: i * 0.11 }));
  }

  snapped() {
    this.tone({ freq: 1400, end: 200, type: 'square', dur: 0.18, gain: 0.1 });
    this.noise({ dur: 0.3, gain: 0.1, low: 800, high: 3000, delay: 0.03 });
  }

  coin() {
    this.tone({ freq: 1568, type: 'triangle', dur: 0.12, gain: 0.08 });
    this.tone({ freq: 2093, type: 'triangle', dur: 0.2, gain: 0.08, delay: 0.07 });
  }
}
