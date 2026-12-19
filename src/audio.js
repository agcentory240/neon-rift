// Звук целиком синтезируется в WebAudio: без внешних файлов.
// SFX + зацикленная synthwave-тема. Всё создаётся лениво, после первого жеста.

const LS_KEY = 'neonrift.muted';

function safeGet(key) {
  try { return localStorage.getItem(key); } catch (_) { return null; }
}
function safeSet(key, val) {
  try { localStorage.setItem(key, val); } catch (_) {}
}

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.comp = null;
    this.noiseBuf = null;
    this.muted = safeGet(LS_KEY) === '1';
    this.musicTimer = null;
    this.musicStep = 0;
    this.nextNoteTime = 0;
    this.stepDur = 60 / 132 / 4;
    this.musicGain = null;
    this.enabled = true;
  }

  ensure() {
    if (!this.enabled) return null;
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return this.ctx;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { this.enabled = false; return null; }
      this.ctx = new AC();
      this.comp = this.ctx.createDynamicsCompressor();
      this.comp.threshold.value = -16;
      this.comp.knee.value = 22;
      this.comp.ratio.value = 5;
      this.comp.attack.value = 0.004;
      this.comp.release.value = 0.25;
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.62;
      this.master.connect(this.comp);
      this.comp.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.0;
      this.musicGain.connect(this.master);

      const len = Math.floor(this.ctx.sampleRate * 1.0);
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return this.ctx;
    } catch (_) {
      this.enabled = false;
      return null;
    }
  }

  setMuted(m) {
    this.muted = m;
    safeSet(LS_KEY, m ? '1' : '0');
    if (this.ctx && this.master) {
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setTargetAtTime(m ? 0 : 0.62, t, 0.05);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  // ---------- примитивы ----------

  tone({ type = 'square', f0 = 440, f1 = null, dur = 0.15, vol = 0.1, when = 0, filter = null, attack = 0.005, music = false }) {
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, f0), t0);
    if (f1 && f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let node = g;
    if (filter) {
      const bi = ctx.createBiquadFilter();
      bi.type = filter.type || 'lowpass';
      bi.frequency.setValueAtTime(filter.f0 || 1200, t0);
      if (filter.f1) bi.frequency.exponentialRampToValueAtTime(Math.max(40, filter.f1), t0 + dur);
      bi.Q.value = filter.q ?? 1;
      g.connect(bi);
      node = bi;
    }
    osc.connect(g);
    node.connect(music ? this.musicGain : this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise({ dur = 0.2, vol = 0.08, f0 = 4000, f1 = null, when = 0, type = 'lowpass', q = 0.8, music = false }) {
    const ctx = this.ensure();
    if (!ctx || !this.noiseBuf) return;
    const t0 = ctx.currentTime + when;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const bi = ctx.createBiquadFilter();
    bi.type = type;
    bi.frequency.setValueAtTime(Math.max(60, f0), t0);
    if (f1) bi.frequency.exponentialRampToValueAtTime(Math.max(60, f1), t0 + dur);
    bi.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(Math.max(0.0002, vol), t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(bi);
    bi.connect(g);
    g.connect(music ? this.musicGain : this.master);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  // ---------- SFX ----------

  sfx(name, opt = {}) {
    if (!this.ctx && !this.ensure()) return;
    switch (name) {
      case 'jump':
        this.tone({ type: 'square', f0: 300, f1: 620, dur: 0.13, vol: 0.05, filter: { type: 'lowpass', f0: 1800 } });
        break;
      case 'djump':
        this.tone({ type: 'triangle', f0: 520, f1: 950, dur: 0.16, vol: 0.05 });
        this.noise({ dur: 0.1, vol: 0.02, f0: 3000, f1: 800 });
        break;
      case 'shoot':
        this.tone({ type: 'sawtooth', f0: 1300, f1: 240, dur: 0.075, vol: 0.032, filter: { type: 'bandpass', f0: 1600, q: 2 } });
        this.noise({ dur: 0.04, vol: 0.018, f0: 5200, type: 'highpass' });
        break;
      case 'hit':
        this.noise({ dur: 0.055, vol: 0.05, f0: 4200, f1: 900, type: 'highpass' });
        this.tone({ type: 'square', f0: 420, f1: 180, dur: 0.05, vol: 0.03 });
        break;
      case 'explode':
        this.noise({ dur: 0.42, vol: 0.13, f0: 2200, f1: 90, q: 1.2 });
        this.tone({ type: 'sine', f0: 150, f1: 40, dur: 0.4, vol: 0.1 });
        break;
      case 'pickup':
        this.tone({ type: 'sine', f0: 760, f1: 1150, dur: 0.1, vol: 0.055 });
        this.tone({ type: 'sine', f0: 1150, f1: 1520, dur: 0.12, vol: 0.04, when: 0.07 });
        break;
      case 'hp':
        this.tone({ type: 'triangle', f0: 520, f1: 780, dur: 0.12, vol: 0.06 });
        this.tone({ type: 'triangle', f0: 780, f1: 1040, dur: 0.16, vol: 0.045, when: 0.09 });
        break;
      case 'hurt':
        this.tone({ type: 'sawtooth', f0: 260, f1: 60, dur: 0.3, vol: 0.11, filter: { type: 'lowpass', f0: 1400, f1: 300 } });
        this.noise({ dur: 0.18, vol: 0.06, f0: 1600, f1: 200 });
        break;
      case 'death':
        this.tone({ type: 'sawtooth', f0: 420, f1: 40, dur: 0.9, vol: 0.12, filter: { type: 'lowpass', f0: 1800, f1: 120 } });
        this.noise({ dur: 0.7, vol: 0.1, f0: 3000, f1: 80 });
        break;
      case 'checkpoint':
        this.tone({ type: 'sine', f0: 660, dur: 0.16, vol: 0.05 });
        this.tone({ type: 'sine', f0: 990, dur: 0.22, vol: 0.045, when: 0.11 });
        break;
      case 'boss':
        this.tone({ type: 'sawtooth', f0: 74, f1: 38, dur: 1.3, vol: 0.16, filter: { type: 'lowpass', f0: 700, f1: 120 } });
        this.noise({ dur: 1.0, vol: 0.08, f0: 900, f1: 120 });
        break;
      case 'win':
        [523, 659, 784, 1046].forEach((f, i) =>
          this.tone({ type: 'triangle', f0: f, dur: 0.3, vol: 0.06, when: i * 0.13 })
        );
        break;
      case 'smg':
        this.tone({ type: 'square', f0: 1500, f1: 420, dur: 0.05, vol: 0.026, filter: { type: 'bandpass', f0: 2200, q: 2 } });
        this.noise({ dur: 0.035, vol: 0.016, f0: 6200, type: 'highpass' });
        break;
      case 'throw':
        this.noise({ dur: 0.18, vol: 0.05, f0: 700, f1: 2400, type: 'bandpass', q: 1.2 });
        break;
      case 'type':
        this.tone({ type: 'square', f0: 820, f1: 760, dur: 0.02, vol: 0.016, filter: { type: 'highpass', f0: 600 } });
        break;
      case 'meow':
        this.tone({ type: 'triangle', f0: 700, f1: 1100, dur: 0.16, vol: 0.06, filter: { type: 'bandpass', f0: 1300, q: 3 } });
        this.tone({ type: 'triangle', f0: 1050, f1: 420, dur: 0.42, vol: 0.08, when: 0.14, filter: { type: 'bandpass', f0: 900, q: 2 } });
        break;
      case 'cry':
        this.tone({ type: 'sine', f0: 640, f1: 520, dur: 0.26, vol: 0.06 });
        this.tone({ type: 'sine', f0: 520, f1: 350, dur: 0.5, vol: 0.07, when: 0.22 });
        this.tone({ type: 'sine', f0: 400, f1: 300, dur: 0.4, vol: 0.05, when: 0.5 });
        break;
      case 'laser':
        this.tone({ type: 'sawtooth', f0: 900, f1: 180, dur: 0.12, vol: 0.03, filter: { type: 'bandpass', f0: 1400, q: 3 } });
        break;
      default:
        break;
    }
  }

  // ---------- музыка ----------

  startMusic() {
    const ctx = this.ensure();
    if (!ctx || this.musicTimer) return;
    this.musicStep = 0;
    this.nextNoteTime = ctx.currentTime + 0.08;
    this.musicGain.gain.cancelScheduledValues(ctx.currentTime);
    this.musicGain.gain.setTargetAtTime(0.9, ctx.currentTime, 0.4);
    this.musicTimer = setInterval(() => this._schedule(), 25);
  }

  stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.ctx && this.musicGain) {
      this.musicGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2);
    }
  }

  _schedule() {
    const ctx = this.ctx;
    if (!ctx) return;
    while (this.nextNoteTime < ctx.currentTime + 0.16) {
      this._playStep(this.musicStep, this.nextNoteTime - ctx.currentTime);
      this.musicStep = (this.musicStep + 1) % 64;
      this.nextNoteTime += this.stepDur;
    }
  }

  _playStep(step, when) {
    // 4 такта по 16 шагов: Am – F – C – G
    const bar = Math.floor(step / 16);
    const s = step % 16;
    const roots = [110.0, 87.31, 130.81, 98.0];

    // бочка
    if (s === 0 || s === 8 || (bar === 3 && s === 14)) {
      this.tone({ type: 'sine', f0: 150, f1: 44, dur: 0.16, vol: 0.22, music: true });
      this.noise({ dur: 0.02, vol: 0.03, f0: 300, music: true });
    }
    // снейр
    if (s === 4 || s === 12) {
      this.noise({ dur: 0.11, vol: 0.055, f0: 2600, f1: 900, type: 'bandpass', q: 1.4, music: true });
    }
    // хэты
    if (s % 2 === 1) {
      this.noise({ dur: 0.025, vol: s % 4 === 3 ? 0.018 : 0.01, f0: 8000, type: 'highpass', music: true });
    }
    // бас — восьмые
    if (s % 2 === 0) {
      const r = roots[bar];
      const oct = s === 6 || s === 14 ? 2 : 1;
      this.tone({
        type: 'sawtooth', f0: r * oct, dur: this.stepDur * 1.7, vol: 0.085, music: true,
        filter: { type: 'lowpass', f0: 520, f1: 220, q: 3 },
      });
    }
    // арпеджио — 16-е
    if (s % 2 === 0) {
      const r = roots[bar];
      const seq = [0, 7, 12, 15, 12, 7, 3, 7];
      const semi = seq[(s / 2) % 8];
      const f = r * Math.pow(2, semi / 12) * 2;
      this.tone({
        type: 'square', f0: f, dur: this.stepDur * 1.1, vol: 0.014, music: true,
        filter: { type: 'lowpass', f0: 3400, q: 1 },
      });
    }
  }
}
