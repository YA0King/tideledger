// Every sound is synthesised live with WebAudio — no audio files, no network.
export class Sound {
  constructor() { this.ctx = null; this.muted = false; this.ambient = null; }
  setMuted(muted) {
    this.muted = muted;
    // The master gain silences everything, ambient water included.
    if (this.master) this.master.gain.value = muted ? 0 : 0.5;
  }
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return true;
  }
  tone(freq, dur, type = 'sine', gain = 0.16, slideTo = null, delay = 0) {
    if (this.muted || !this.ensure()) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }
  noise(dur, gain = 0.12, freq = 900, delay = 0) {
    if (this.muted || !this.ensure()) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = freq; filter.Q.value = 0.8;
    const g = this.ctx.createGain(); g.gain.value = gain;
    src.connect(filter); filter.connect(g); g.connect(this.master);
    src.start(t0);
  }
  cast()   { this.noise(0.35, 0.08, 1600); }
  splash(big = false) { this.noise(big ? 0.5 : 0.28, big ? 0.22 : 0.13, 700); this.tone(320, 0.18, 'sine', 0.05, 140); }
  nibble() { this.tone(880, 0.07, 'triangle', 0.07); }
  bite()   { this.tone(1175, 0.12, 'triangle', 0.16); this.tone(1568, 0.16, 'triangle', 0.14, null, 0.09); }
  hook()   { this.noise(0.2, 0.16, 1100); this.tone(520, 0.14, 'triangle', 0.12, 780); }
  reelTick(){ this.tone(1900, 0.03, 'square', 0.025); }
  strain() { this.tone(140, 0.2, 'sawtooth', 0.05, 110); }
  snap()   { this.noise(0.16, 0.2, 2600); this.tone(900, 0.25, 'sawtooth', 0.08, 180); }
  escape() { this.splash(true); this.tone(440, 0.3, 'triangle', 0.1, 220); }
  coin()   { this.tone(1568, 0.09, 'triangle', 0.12); this.tone(2093, 0.16, 'triangle', 0.12, null, 0.07); }
  buy()    { this.coin(); this.tone(1047, 0.14, 'triangle', 0.1, null, 0.14); }
  fanfare(rare = false) {
    const notes = rare ? [523, 659, 784, 1047, 1319] : [523, 659, 784, 1047];
    notes.forEach((n, i) => this.tone(n, 0.32, 'triangle', 0.13, null, i * 0.11));
  }
  denied() { this.tone(220, 0.16, 'square', 0.06, 185); }
  // Gentle looping water: filtered noise whose gain breathes slowly.
  startAmbient() {
    if (this.ambient || !this.ensure()) return;
    const len = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.03 * w) / 1.03; data[i] = last * 3.2; }
    const src = this.ctx.createBufferSource(); src.buffer = buffer; src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 520;
    const g = this.ctx.createGain(); g.gain.value = 0.05;
    const lfo = this.ctx.createOscillator(); lfo.frequency.value = 0.09;
    const lfoGain = this.ctx.createGain(); lfoGain.gain.value = 0.022;
    lfo.connect(lfoGain); lfoGain.connect(g.gain);
    src.connect(filter); filter.connect(g); g.connect(this.master);
    src.start(); lfo.start();
    this.ambient = { src, lfo };
  }
}
