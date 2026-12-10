(() => {
  "use strict";
  const game = globalThis.ShellCircuit;
  const SOUNDS = {
    start: [[440, 690, .12, .085, "sine"]],
    fire: [[195, 66, .12, .14, "triangle"], [285, 112, .035, .07, "square"]],
    bounce: [[1630, 960, .055, .045, "triangle"]],
    laser: [[1700, 330, .27, .14, "sawtooth"], [620, 115, .3, .085, "triangle"]],
    seeker: [[155, 310, .43, .085, "triangle"]],
    deploy: [[237, 184, .1, .09, "square"]],
    pickup: [[510, 760, .12, .095, "sine"], [820, 1240, .15, .1, "triangle", .08]],
    burst: [[105, 29, .39, .21, "sawtooth"], [290, 80, .15, .10, "triangle"]],
    destroy: [[89, 27, .45, .25, "sawtooth"], [202, 55, .26, .18, "triangle"]],
    win: [[390, 390, .14, .1, "triangle"], [522, 522, .16, .1, "triangle", .11],
      [660, 660, .22, .12, "triangle", .23]],
    draw: [[330, 265, .17, .1, "triangle"], [262, 195, .25, .09, "triangle", .16]]
  };

  class Audio {
    constructor() {
      this.muted = false;
      this.last = new Map();
    }

    unlock() {
      try {
        const Context = window.AudioContext || window.webkitAudioContext;
        if (!this.ctx && Context) {
          this.ctx = new Context();
          this.master = this.ctx.createGain();
          this.master.gain.value = this.muted ? 0 : 0.55;
          this.master.connect(this.ctx.destination);
        }
        if (this.ctx?.state === "suspended") this.ctx.resume().catch(() => {});
      } catch {
        this.ctx = null;
      }
    }

    setMuted(muted) {
      this.muted = muted;
      if (this.master) this.master.gain.setTargetAtTime(muted ? 0 : 0.55, this.ctx.currentTime, 0.015);
    }

    event(event) {
      if (!this.ctx || this.muted || this.ctx.state !== "running") return;
      const type = event.type === "result" ? (event.winner === null ? "draw" : "win") : event.type;
      if (!SOUNDS[type]) return;
      const now = this.ctx.currentTime;
      const interval = type === "bounce" ? 0.042 : 0.022;
      if (now - (this.last.get(type) ?? -Infinity) < interval) return;
      this.last.set(type, now);
      for (const [from, to, duration, volume, waveform, delay = 0] of SOUNDS[type]) {
        const oscillator = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const start = now + delay;
        const pitch = type === "bounce" ? 0.89 + 0.22 * Math.random() : 1;
        oscillator.type = waveform;
        oscillator.frequency.setValueAtTime(from * pitch, start);
        oscillator.frequency.exponentialRampToValueAtTime(to * pitch, start + duration);
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(volume, start + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
        oscillator.connect(gain);
        gain.connect(this.master);
        oscillator.start(start);
        oscillator.stop(start + duration + 0.01);
      }
    }
  }

  game.Audio = Audio;
})();
