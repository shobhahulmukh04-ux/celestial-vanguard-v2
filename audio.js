class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  playTone(freq, endFreq, duration, type = 'sine', gainVal = 0.14) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playLaser() { this.playTone(880, 190, 0.16, 'sawtooth', 0.12); }
  playBowShot() { this.playTone(520, 140, 0.22, 'triangle', 0.16); }
  playThunder() { this.playTone(130, 36, 0.55, 'sawtooth', 0.22); }
  playShieldBounce() { this.playTone(740, 1180, 0.14, 'sine', 0.13); }
  playPortal() { this.playTone(320, 680, 0.45, 'sine', 0.14); }
  playRelicPickup() {
    this.playTone(523, 659, 0.18, 'triangle', 0.16);
    setTimeout(() => this.playTone(784, 1046, 0.32, 'triangle', 0.18), 140);
  }
  playUltimate() {
    this.playTone(180, 42, 0.75, 'sawtooth', 0.24);
    this.playTone(440, 880, 0.55, 'sine', 0.16);
  }

  speak(text, pitch = 1.0, rate = 1.02) {
    try {
      if (!('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.pitch = pitch;
      utter.rate = rate;
      utter.volume = 0.9;
      window.speechSynthesis.speak(utter);
    } catch {}
  }

  stopSpeech() {
    try {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    } catch {}
  }
}

export const sfx = new SoundEngine();
