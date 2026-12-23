// audio.js — synthesized sound only (WebAudio oscillators, no files):
// engine hum pitched by speed, drift hiss, item chimes, countdown beeps,
// a little sunset synth loop for the menu and race.

export class GameAudio {
  constructor() {
    this.ctx = null; this.muted = false; this.musicTimer = 0; this.noteIdx = 0;
  }
  ensure() {
    if (this.ctx || typeof window === 'undefined') return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.engineOsc = this.ctx.createOscillator(); this.engineOsc.type = 'sawtooth';
      this.engineFilter = this.ctx.createBiquadFilter(); this.engineFilter.type = 'lowpass'; this.engineFilter.frequency.value = 700;
      this.engineGain = this.ctx.createGain(); this.engineGain.gain.value = 0;
      this.engineOsc.connect(this.engineFilter).connect(this.engineGain).connect(this.master);
      this.engineOsc.start();
    } catch { this.ctx = null; }
  }
  toggleMute() { this.muted = !this.muted; if (this.master) this.master.gain.value = this.muted ? 0 : 0.5; return this.muted; }
  engine(speedPct, boosting) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.engineOsc.frequency.setTargetAtTime(55 + speedPct * 190 + (boosting ? 40 : 0), t, 0.06);
    this.engineFilter.frequency.setTargetAtTime(500 + speedPct * 1400, t, 0.08);
    this.engineGain.gain.setTargetAtTime(0.015 + speedPct * 0.05, t, 0.1);
  }
  engineOff() { if (this.ctx) this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15); }
  blip(freq, dur = 0.14, type = 'square', vol = 0.16, slideTo = null) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator(); osc.type = type; osc.frequency.value = freq;
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  pickup() { this.blip(880, 0.1, 'square', 0.14); setTimeout(() => this.blip(1318, 0.16, 'square', 0.14), 70); }
  rouletteDone() { this.blip(1568, 0.2, 'triangle', 0.2); }
  boost() { this.blip(320, 0.4, 'sawtooth', 0.12, 980); }
  hit() { this.blip(220, 0.35, 'sawtooth', 0.2, 70); }
  shieldPop() { this.blip(1200, 0.22, 'sine', 0.22, 500); }
  countBeep(final) { this.blip(final ? 1046 : 587, final ? 0.55 : 0.22, 'square', 0.2); }
  lap() { this.blip(784, 0.14, 'triangle', 0.18); setTimeout(() => this.blip(1046, 0.22, 'triangle', 0.18), 110); }
  fanfare() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.blip(f, 0.4, 'triangle', 0.2), i * 150)); }
  // Gentle arpeggio loop, called every frame with dt.
  music(dt, racing) {
    if (!this.ctx || this.muted) return;
    this.musicTimer -= dt;
    if (this.musicTimer > 0) return;
    this.musicTimer = racing ? 0.21 : 0.34;
    const scale = [261.6, 311.1, 392, 466.2, 523.3, 622.3, 784];
    const pattern = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 4, 6, 5, 4, 2, 1];
    const note = scale[pattern[this.noteIdx % pattern.length] % scale.length];
    this.noteIdx++;
    this.blip(note, racing ? 0.2 : 0.32, 'triangle', racing ? 0.045 : 0.07);
    if (this.noteIdx % 8 === 0) this.blip(note / 2, 0.6, 'sine', 0.09);
  }
}
