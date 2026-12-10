(() => {
  "use strict";

  let context;
  let strike;
  const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;

  function unlock(enabled) {
    if (!enabled || !Audio) return;
    try {
      if (!context) {
        context = new Audio();
        strike = context.createBuffer(1, Math.floor(context.sampleRate * 0.075), context.sampleRate);
        const samples = strike.getChannelData(0);
        for (let i = 0; i < samples.length; i++) {
          samples[i] = (Math.random() * 2 - 1) * Math.exp(-i / (0.010 * context.sampleRate));
        }
      }
      if (context.state !== "running") context.resume().catch(() => {});
    } catch {
      context = null;
    }
  }

  function tone(hz, when, duration, volume, endHz = hz) {
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.frequency.setValueAtTime(hz, when);
    oscillator.frequency.exponentialRampToValueAtTime(endHz, when + duration);
    envelope.gain.setValueAtTime(volume, when);
    envelope.gain.exponentialRampToValueAtTime(0.001, when + duration);
    oscillator.connect(envelope).connect(context.destination);
    oscillator.start(when);
    oscillator.stop(when + duration);
  }

  function play(sound, enabled) {
    if (!enabled || !context || context.state === "closed") return;
    const now = context.currentTime;
    if (sound === "place") {
      const noise = context.createBufferSource();
      const filter = context.createBiquadFilter();
      const gain = context.createGain();
      noise.buffer = strike;
      filter.type = "bandpass";
      filter.frequency.value = 1500;
      filter.Q.value = 0.65;
      gain.gain.value = 0.18;
      noise.connect(filter).connect(gain).connect(context.destination);
      noise.start(now);
      tone(770, now, 0.06, 0.1, 480);
    } else if (sound === "undo") {
      tone(520, now, 0.09, 0.075, 305);
    } else {
      const motif = sound === "loss" ? [392, 330, 262] : sound === "draw" ? [330, 392] : [392, 523, 659];
      motif.forEach((hz, i) => tone(hz, now + i * 0.09, 0.24, 0.08));
    }
  }

  globalThis.Gomoku.Audio = { unlock, play };
})();

