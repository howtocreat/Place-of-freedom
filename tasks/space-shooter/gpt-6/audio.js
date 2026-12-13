(() => {
  "use strict";

  function create() {
    let context;
    let master;
    let noise;
    let muted = false;
    const last = Object.create(null);

    function unlock() {
      try {
        if (!context) {
          const Audio = window.AudioContext || window.webkitAudioContext;
          if (!Audio) return;
          context = new Audio();
          master = context.createGain();
          master.gain.value = muted ? 0 : 0.36;
          master.connect(context.destination);
          noise = context.createBuffer(1, context.sampleRate * 0.7, context.sampleRate);
          const samples = noise.getChannelData(0);
          for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
        }
        if (context.state !== "running") context.resume().catch(() => {});
      } catch {
        context = null;
      }
    }

    function setMuted(next) {
      muted = next;
      if (master) master.gain.setTargetAtTime(muted ? 0 : 0.36, context.currentTime, 0.015);
    }

    function tone(shape, from, to, duration, volume, offset = 0) {
      const t = context.currentTime + offset;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = shape;
      osc.frequency.setValueAtTime(from, t);
      osc.frequency.exponentialRampToValueAtTime(to, t + duration);
      gain.gain.setValueAtTime(volume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
      osc.connect(gain).connect(master);
      osc.start(t);
      osc.stop(t + duration);
    }

    function rumble(duration, frequency, volume) {
      const t = context.currentTime;
      const source = context.createBufferSource();
      const filter = context.createBiquadFilter();
      const gain = context.createGain();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(frequency, t);
      filter.frequency.exponentialRampToValueAtTime(58, t + duration);
      gain.gain.setValueAtTime(volume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
      source.buffer = noise;
      source.connect(filter).connect(gain).connect(master);
      source.start(t);
      source.stop(t + duration);
    }

    function play(event) {
      if (muted || context?.state !== "running") return;
      const { type } = event;
      if (context.currentTime - (last[type] ?? -1) < (type === "fire" ? 0.19 : 0.076)) return;
      last[type] = context.currentTime;
      switch (type) {
        case "fire":
          if (event.weapon === "blue") tone("sine", 1120, 260, 0.14, 0.090);
          else tone("triangle", 480, 130, 0.078, 0.12);
          break;
        case "hit": tone("sine", 280, 190, 0.047, 0.068); break;
        case "kill":
          rumble(event.boss ? 0.65 : 0.19, event.boss ? 1750 : 680, event.boss ? 0.65 : 0.20);
          break;
        case "life": tone("sawtooth", 188, 40, 0.34, 0.19); break;
        case "shield": tone("triangle", 290, 1450, 0.28, 0.17); break;
        case "warning":
          for (let i = 0; i < 4; i++) tone("sawtooth", 360, 660, 0.33, 0.19, i * 0.52);
          break;
        case "phase": tone("triangle", 580, 96, 0.41, 0.22); break;
        case "charge": tone("triangle", 120, 640, 0.76, 0.18); break;
        case "beam": rumble(0.42, 1780, 0.36); break;
        case "pickup":
          [540, 740, 1050].forEach((note, i) => tone("triangle", note, note * 1.04, 0.13, 0.16, i * 0.061));
          break;
        case "bomb":
          rumble(0.64, 2400, 0.75);
          tone("sine", 124, 32, 0.62, 0.42);
          break;
        case "clear":
          [330, 440, 554, 660].forEach((note, i) => tone("triangle", note, note * 1.02, i === 3 ? 0.42 : 0.17, 0.22, i * 0.135));
          break;
      }
    }
    return { unlock, setMuted, play };
  }

  window.StarAudio = { create };
})();
