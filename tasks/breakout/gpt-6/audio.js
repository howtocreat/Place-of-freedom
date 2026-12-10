(function (root) {
  "use strict";

  function createAudio() {
    let context;
    let noise;
    let muted = false;

    function unlock() {
      const AudioContext = root.AudioContext || root.webkitAudioContext;
      if (muted || !AudioContext) return;
      try {
        if (!context) {
          context = new AudioContext();
          noise = context.createBuffer(1, Math.ceil(context.sampleRate * 0.25), context.sampleRate);
          const samples = noise.getChannelData(0);
          for (let index = 0; index < samples.length; index++) samples[index] = Math.random() * 2 - 1;
        }
        if (context.state === "suspended") context.resume().catch(() => {});
      } catch {
        // Audio is optional on browsers that block Web Audio.
      }
    }

    function tone(from, to, length, volume, type = "sine", delay = 0) {
      const start = context.currentTime + delay;
      const note = context.createOscillator();
      const gain = context.createGain();
      note.type = type;
      note.frequency.setValueAtTime(from, start);
      note.frequency.exponentialRampToValueAtTime(to, start + length);
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + length);
      note.connect(gain).connect(context.destination);
      note.start(start);
      note.stop(start + length + 0.01);
    }

    function explosion() {
      const start = context.currentTime;
      const source = context.createBufferSource();
      const filter = context.createBiquadFilter();
      const gain = context.createGain();
      source.buffer = noise;
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(1100, start);
      filter.frequency.exponentialRampToValueAtTime(95, start + 0.2);
      gain.gain.setValueAtTime(0.13, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.23);
      source.connect(filter).connect(gain).connect(context.destination);
      source.start(start);
      tone(108, 37, 0.21, 0.07, "triangle");
    }

    function play(event) {
      if (muted || context?.state !== "running") return;
      switch (event.type) {
        case "serve": tone(285, 485, 0.085, 0.048, "triangle"); break;
        case "paddle": tone(250, 135, 0.075, 0.063, "triangle"); break;
        case "brick": {
          const pitch = 370 * 2 ** (Math.min(event.combo, 22) / 14);
          tone(pitch, pitch * 0.83, 0.075, 0.039, "triangle");
          break;
        }
        case "metal":
          tone(690, 645, 0.15, 0.04);
          tone(1370, 1240, 0.1, 0.017, "triangle");
          break;
        case "blast": explosion(); break;
        case "laser": tone(980, 200, 0.13, 0.031, "sawtooth"); break;
        case "pickup":
          [493, 659, 880].forEach((pitch, index) => tone(pitch, pitch, 0.11, 0.043, "triangle", index * 0.045));
          break;
        case "clear":
          [392, 494, 587, 784].forEach((pitch, index) => tone(pitch, pitch, 0.24, 0.049, "triangle", index * 0.085));
          break;
        case "loss":
          tone(290, 66, 0.36, 0.071, "triangle");
          if (event.over) tone(120, 55, 0.5, 0.044, "sine", 0.14);
          break;
      }
    }

    function setMuted(value) {
      muted = value;
      if (context && muted) context.suspend().catch(() => {});
      if (!muted) unlock();
    }

    return { unlock, play, setMuted };
  }

  root.BreakoutAudio = { createAudio };
})(globalThis);
