// src/sound.js
export class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  _ensure() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _tone(freq, endFreq, dur, type = 'sine', vol = 0.12, delay = 0) {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  playSummon(isMahoraga = false) {
    if (isMahoraga) {
      // 法輪「ガコン」＋重低音降臨鐘
      this._tone(120, 48, 0.45, 'sawtooth', 0.18, 0);
      this._tone(520, 390, 0.22, 'triangle', 0.16, 0.08);
      this._tone(880, 660, 0.65, 'sine', 0.14, 0.14);
    } else {
      this._tone(160, 440, 0.22, 'triangle', 0.13);
      this._tone(95, 55, 0.28, 'sine', 0.14, 0.03);
    }
  }

  playAttack(typeId) {
    switch (typeId) {
      case 'dog':
        this._tone(240, 90, 0.12, 'sawtooth', 0.09);
        break;
      case 'toad':
        this._tone(180, 320, 0.14, 'triangle', 0.1);
        break;
      case 'nue':
        this._tone(1100, 380, 0.16, 'sawtooth', 0.08);
        this._tone(1600, 640, 0.1, 'square', 0.05, 0.04);
        break;
      case 'elephant':
        this._tone(280, 110, 0.25, 'sawtooth', 0.11);
        break;
      case 'deer':
        this._tone(660, 990, 0.3, 'sine', 0.08);
        break;
      case 'serpent':
        this._tone(520, 140, 0.16, 'sawtooth', 0.1);
        this._tone(1200, 420, 0.12, 'triangle', 0.06, 0.03);
        break;
      case 'ox':
        this._tone(150, 52, 0.28, 'sawtooth', 0.14);
        this._tone(260, 95, 0.18, 'triangle', 0.1, 0.04);
        break;
      case 'mahoraga':
        this._tone(420, 110, 0.34, 'sawtooth', 0.16);
        this._tone(920, 460, 0.25, 'triangle', 0.11, 0.05);
        break;
      default:
        this._tone(340, 220, 0.1, 'sine', 0.06);
    }
  }

  playKill() {
    this._tone(460, 720, 0.11, 'triangle', 0.07);
  }

  playUnitDown() {
    this._tone(260, 75, 0.28, 'sawtooth', 0.11);
  }

  playBaseHit() {
    this._tone(130, 42, 0.45, 'sawtooth', 0.2);
  }
}