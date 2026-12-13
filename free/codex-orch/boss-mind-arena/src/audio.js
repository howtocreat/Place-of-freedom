(function (game) {
  'use strict';

  class Synth {
    constructor() {
      this.context = null;
      this.master = null;
      this.noise = null;
      this.muted = false;
      this.nextPulse = 0;
    }

    unlock() {
      if (this.muted) return;
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      if (!this.context) {
        try {
          const context = new Audio();
          const master = context.createGain();
          const compressor = context.createDynamicsCompressor();
          master.gain.value = 0.37;
          master.connect(compressor);
          compressor.connect(context.destination);
          const noise = context.createBuffer(1, Math.ceil(context.sampleRate * 0.35), context.sampleRate);
          const data = noise.getChannelData(0);
          for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
          Object.assign(this, { context, master, noise });
        } catch {
          return;
        }
      }
      if (this.context.state === 'suspended') this.context.resume().catch(() => {});
    }

    setMuted(muted) {
      this.muted = muted;
      if (!this.master) return;
      const time = this.context.currentTime;
      this.master.gain.cancelScheduledValues(time);
      this.master.gain.setTargetAtTime(muted ? 0 : 0.37, time, 0.016);
    }

    get playing() {
      return !this.muted && this.context?.state === 'running';
    }

    tone(from, to, length, amount, type = 'sine', delay = 0) {
      const c = this.context;
      const t = c.currentTime + delay;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(from, t);
      osc.frequency.exponentialRampToValueAtTime(to, t + length);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(amount, t + Math.min(0.018, length / 3));
      gain.gain.exponentialRampToValueAtTime(0.001, t + length);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      osc.stop(t + length);
    }

    hiss(from, to, length, amount) {
      const c = this.context;
      const t = c.currentTime;
      const source = c.createBufferSource();
      const filter = c.createBiquadFilter();
      const gain = c.createGain();
      source.buffer = this.noise;
      filter.type = 'bandpass';
      filter.Q.value = 0.8;
      filter.frequency.setValueAtTime(from, t);
      filter.frequency.exponentialRampToValueAtTime(to, t + length);
      gain.gain.setValueAtTime(amount, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + length);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      source.start(t);
      source.stop(t + length);
    }

    event(event) {
      if (!this.playing) return;
      switch (event.type) {
        case 'dash':
          this.hiss(320, 2650, 0.22, 0.33);
          this.tone(180, 70, 0.18, 0.08, 'triangle');
          break;
        case 'strike':
          this.hiss(3800, 670, 0.15, 0.17);
          break;
        case 'guard':
          this.tone(440, 300, 0.12, 0.048, 'triangle');
          break;
        case 'block':
        case 'parry':
        case 'bait':
          this.tone(972, 725, 0.21, 0.17, 'triangle');
          this.tone(1450, 1070, 0.22, 0.09, 'sine', 0.03);
          this.hiss(5200, 940, 0.11, 0.15);
          break;
        case 'telegraph':
          this.tone(event.attack.read ? 96 : 121, 229, event.attack.tell * 0.91, 0.11, 'triangle');
          this.tone(194, 258, event.attack.tell * 0.82, 0.045, 'sine', 0.06);
          break;
        case 'impact':
          this.tone(111, 46, 0.19, 0.20);
          this.hiss(630, 180, 0.18, 0.14);
          break;
        case 'bossHit':
        case 'playerHit':
          this.tone(event.type === 'playerHit' ? 87 : 142, 49, 0.19, event.heavy ? 0.25 : 0.17, 'triangle');
          this.hiss(1500, 280, 0.13, event.heavy ? 0.28 : 0.17);
          break;
        case 'lock':
          [494, 622, 831].forEach((hz, i) => this.tone(hz, hz, 0.22, 0.11, 'sine', i * 0.075));
          break;
        case 'fight':
          this.tone(117, 233, 0.27, 0.15, 'triangle');
          break;
        case 'end': {
          const notes = event.outcome === 'win' ? [293, 369, 440] : [246, 185, 146];
          notes.forEach((hz, i) => this.tone(hz, hz, 0.34, 0.12, 'triangle', i * 0.10));
          break;
        }
      }
    }

    pulse(match, confidence) {
      if (!this.playing || match.paused || match.result || match.ready) return;
      const now = this.context.currentTime;
      if (now < this.nextPulse) return;
      const danger = 1 - match.player.hp / match.player.maxHp;
      const pressure = Math.max(danger, confidence);
      this.nextPulse = now + 1.04 - pressure * 0.5;
      this.tone(61, 42, 0.21, 0.06 + 0.055 * pressure);
      if (pressure > 0.70) this.tone(57, 38, 0.16, 0.069, 'sine', 0.21);
    }
  }

  game.Audio = Synth;
})(BossMind);
