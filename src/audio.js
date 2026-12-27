// Tiny WebAudio sound effects (synthesized blips, no files).
// Audio starts locked; the first user tap unlocks it (iOS requirement).

export class Sfx {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.last = new Map();
    this.noiseBuf = null;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.55;
    const comp = this.ctx.createDynamicsCompressor();
    this.master.connect(comp);
    comp.connect(this.ctx.destination);
    // Silent buffer kick for older iOS.
    const b = this.ctx.createBuffer(1, 1, 22050);
    const s = this.ctx.createBufferSource();
    s.buffer = b; s.connect(this.ctx.destination); s.start(0);
    const len = this.ctx.sampleRate * 0.5;
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.55, this.ctx.currentTime, 0.02);
  }

  ok(name, gap) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return false;
    const now = this.ctx.currentTime;
    if (now - (this.last.get(name) || -1) < gap) return false;
    this.last.set(name, now);
    return true;
  }

  tone(type, f0, f1, dur, vol, delay = 0) {
    const c = this.ctx, t = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  noise(dur, vol, filterType, freq, q = 1, delay = 0, freqEnd) {
    const c = this.ctx, t = c.currentTime + delay;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf;
    f.type = filterType; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master);
    s.start(t, Math.random() * 0.3); s.stop(t + dur + 0.02);
  }

  play(name) {
    switch (name) {
      case 'arrow': if (this.ok(name, 0.06)) this.noise(0.07, 0.18, 'bandpass', 2600, 2, 0, 1200); break;
      case 'bolt': if (this.ok(name, 0.08)) { this.tone('square', 220, 90, 0.08, 0.08); this.noise(0.05, 0.15, 'highpass', 3000); } break;
      case 'fireball': if (this.ok(name, 0.1)) this.noise(0.28, 0.22, 'lowpass', 400, 1, 0, 2400); break;
      case 'explode': if (this.ok(name, 0.08)) { this.noise(0.35, 0.35, 'lowpass', 900, 1, 0, 120); this.tone('sine', 120, 40, 0.3, 0.25); } break;
      case 'melee': if (this.ok(name, 0.07)) { this.tone('triangle', 1250, 700, 0.06, 0.07); this.noise(0.05, 0.12, 'highpass', 2500); } break;
      case 'hit': if (this.ok(name, 0.05)) this.noise(0.05, 0.12, 'lowpass', 900); break;
      case 'death': if (this.ok(name, 0.06)) this.tone('square', 380, 110, 0.14, 0.06); break;
      case 'coin': if (this.ok(name, 0.07)) { this.tone('sine', 988, 988, 0.06, 0.12); this.tone('sine', 1319, 1319, 0.12, 0.12, 0.055); } break;
      case 'gate': if (this.ok(name, 0.12)) { this.tone('sine', 95, 45, 0.35, 0.45); this.noise(0.25, 0.3, 'lowpass', 500, 1, 0, 100); } break;
      case 'place': if (this.ok(name, 0.05)) { this.tone('sine', 280, 620, 0.09, 0.2); this.noise(0.08, 0.1, 'lowpass', 700); } break;
      case 'upgrade': if (this.ok(name, 0.2)) [523, 659, 784, 1047].forEach((f, i) => this.tone('triangle', f, f, 0.12, 0.14, i * 0.07)); break;
      case 'sell': if (this.ok(name, 0.2)) [784, 659, 988].forEach((f, i) => this.tone('sine', f, f, 0.08, 0.12, i * 0.06)); break;
      case 'error': if (this.ok(name, 0.2)) this.tone('square', 140, 110, 0.14, 0.08); break;
      case 'tap': if (this.ok(name, 0.04)) this.tone('sine', 660, 520, 0.04, 0.08); break;
      case 'waveStart': if (this.ok(name, 0.5)) { this.tone('sawtooth', 196, 196, 0.32, 0.09); this.tone('sawtooth', 262, 262, 0.5, 0.1, 0.28); this.tone('sawtooth', 131, 131, 0.8, 0.06, 0); } break;
      case 'boss': if (this.ok(name, 1)) { this.tone('sawtooth', 110, 98, 0.9, 0.12); this.tone('sawtooth', 116, 104, 0.9, 0.08, 0.05); } break;
      case 'waveClear': if (this.ok(name, 0.5)) [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone('triangle', f, f, 0.16, 0.13, i * 0.08)); break;
      case 'unitDeath': if (this.ok(name, 0.15)) this.tone('triangle', 330, 130, 0.3, 0.12); break;
      case 'gameOver': if (this.ok(name, 1)) [392, 349, 311, 262].forEach((f, i) => this.tone('triangle', f, f * 0.98, 0.35, 0.16, i * 0.28)); break;
      default: break;
    }
  }

  onEvents(events) {
    if (!this.ctx || this.muted) return;
    for (const ev of events) {
      switch (ev.type) {
        case 'shoot':
          if (ev.kind === 'arrow' || ev.kind === 'towerArrow' || ev.kind === 'enemyArrow') this.play('arrow');
          else if (ev.kind === 'bolt') this.play('bolt');
          else this.play('fireball');
          break;
        case 'hit': if (ev.kind === 'melee') this.play('melee'); else if (ev.kind !== 'fire') this.play('hit'); break;
        case 'explode': this.play('explode'); break;
        case 'death': this.play('death'); this.play('coin'); break;
        case 'gateHit': this.play('gate'); break;
        case 'place': this.play('place'); break;
        case 'upgrade': this.play('upgrade'); break;
        case 'sell': this.play('sell'); break;
        case 'waveStart': this.play('waveStart'); break;
        case 'boss': this.play('boss'); break;
        case 'waveClear': this.play('waveClear'); break;
        case 'unitDeath': this.play('unitDeath'); break;
        case 'gameOver': this.play('gameOver'); break;
        default: break;
      }
    }
  }
}
