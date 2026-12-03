// Neon Harbor Nights — synthesized WebAudio: engine hum that follows speed,
// tire skid, boost sweep, rain patter, countdown beeps and a finish chime.
// No audio files: everything is oscillators and filtered noise.
export class RaceAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this._engine = null;
    this._skid = null;
    this._rain = null;
  }

  /** Create the context on a user gesture (autoplay policy). Safe to call twice. */
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const ctx = this.ctx;

    // Engine: sawtooth + detuned square through a low-pass filter.
    const engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 900;
    engineFilter.Q.value = 2;
    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.value = 70;
    const osc2 = ctx.createOscillator();
    osc2.type = 'square';
    osc2.frequency.value = 35;
    const osc2Gain = ctx.createGain();
    osc2Gain.gain.value = 0.4;
    osc1.connect(engineFilter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(ctx.destination);
    osc1.start();
    osc2.start();
    this._engine = { osc1, osc2, gain: engineGain, filter: engineFilter };

    // Skid: looped white noise through a band-pass.
    const skidGain = ctx.createGain();
    skidGain.gain.value = 0;
    const skidFilter = ctx.createBiquadFilter();
    skidFilter.type = 'bandpass';
    skidFilter.frequency.value = 950;
    skidFilter.Q.value = 0.8;
    const skidSrc = ctx.createBufferSource();
    skidSrc.buffer = this._noiseBuffer(1);
    skidSrc.loop = true;
    skidSrc.connect(skidFilter);
    skidFilter.connect(skidGain);
    skidGain.connect(ctx.destination);
    skidSrc.start();
    this._skid = { gain: skidGain };

    // Rain: looped noise through a gentle low-pass, always quiet.
    const rainGain = ctx.createGain();
    rainGain.gain.value = 0.028;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'lowpass';
    rainFilter.frequency.value = 1400;
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = this._noiseBuffer(2);
    rainSrc.loop = true;
    rainSrc.connect(rainFilter);
    rainFilter.connect(rainGain);
    rainGain.connect(ctx.destination);
    rainSrc.start();
    this._rain = { gain: rainGain };
  }

  _noiseBuffer(seconds) {
    const ctx = this.ctx;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.ctx) void this.ctx.resume();
  }

  /** Per-frame engine/skid update from the car's state. */
  update(speed, drifting, racing) {
    if (!this.ctx || !this._engine) return;
    const t = this.ctx.currentTime;
    const frac = Math.min(1, Math.abs(speed) / 62);
    const vol = this.muted ? 0 : (racing ? 0.05 + frac * 0.085 : 0.03);
    this._engine.gain.gain.setTargetAtTime(vol, t, 0.08);
    const freq = 62 + frac * 210 + (drifting ? 26 : 0);
    this._engine.osc1.frequency.setTargetAtTime(freq, t, 0.06);
    this._engine.osc2.frequency.setTargetAtTime(freq / 2, t, 0.06);
    this._engine.filter.frequency.setTargetAtTime(700 + frac * 2400, t, 0.1);
    const skidVol = this.muted || !drifting ? 0 : 0.075;
    this._skid.gain.gain.setTargetAtTime(skidVol, t, 0.05);
    this._rain.gain.gain.setTargetAtTime(this.muted ? 0 : 0.028, t, 0.2);
  }

  /** Short beep: countdown ticks (660 Hz) and the GO tone (990 Hz). */
  beep(freq = 660, duration = 0.14, volume = 0.16) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  /** Rising sweep when a boost pad (or SPACE) fires. */
  boostSweep() {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(920, ctx.currentTime + 0.5);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.55);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.55);
  }

  /** Little finish fanfare: four rising notes. */
  finishChime() {
    if (!this.ctx || this.muted) return;
    [523, 659, 784, 1046].forEach((freq, i) => {
      window.setTimeout(() => this.beep(freq, 0.3, 0.18), i * 130);
    });
  }
}
