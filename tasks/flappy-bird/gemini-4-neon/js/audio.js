(function (globalScope) {
  'use strict';

  function createAudioEngine(initialMuted) {
    var ctx = null;
    var masterGain = null;
    var noiseBuffer = null;
    var muted = Boolean(initialMuted);

    function ensureContext() {
      if (muted) return null;
      try {
        if (!ctx) {
          var AudioCtx = globalScope.AudioContext || globalScope.webkitAudioContext;
          if (!AudioCtx) return null;
          ctx = new AudioCtx();
          masterGain = ctx.createGain();
          masterGain.gain.value = 0.72;
          masterGain.connect(ctx.destination);
        }
        if (ctx.state === 'suspended') {
          ctx.resume().catch(function () {});
        }
        return ctx;
      } catch (e) {
        return null;
      }
    }

    function getNoiseBuffer(audioCtx) {
      if (noiseBuffer) return noiseBuffer;
      var length = Math.floor(audioCtx.sampleRate * 0.2);
      var buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
      var data = buffer.getChannelData(0);
      for (var i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      noiseBuffer = buffer;
      return buffer;
    }

    function unlock() {
      if (muted) return;
      ensureContext();
    }

    function setMuted(nextMuted) {
      muted = Boolean(nextMuted);
      if (masterGain && ctx) {
        try {
          masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, ctx.currentTime, 0.015);
        } catch (e) {}
      }
    }

    function isMuted() {
      return muted;
    }

    function playFlap() {
      var audioCtx = ensureContext();
      if (!audioCtx || muted) return;

      var now = audioCtx.currentTime;

      // Soft buoyant chirp
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(245, now);
      osc.frequency.exponentialRampToValueAtTime(510, now + 0.085);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.22, now + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.1);

      // Gentle wing air puff
      var noise = audioCtx.createBufferSource();
      noise.buffer = getNoiseBuffer(audioCtx);
      var filter = audioCtx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(950, now);
      filter.frequency.exponentialRampToValueAtTime(1900, now + 0.06);
      filter.Q.value = 1.6;

      var noiseGain = audioCtx.createGain();
      noiseGain.gain.setValueAtTime(0.001, now);
      noiseGain.gain.linearRampToValueAtTime(0.09, now + 0.01);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.068);

      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(masterGain);
      noise.start(now);
      noise.stop(now + 0.075);
    }

    function playScore() {
      var audioCtx = ensureContext();
      if (!audioCtx || muted) return;

      var now = audioCtx.currentTime;
      var notes = [
        { freq: 987.77, start: 0, dur: 0.085, vol: 0.2 },     // B5
        { freq: 1318.51, start: 0.07, dur: 0.24, vol: 0.22 }  // E6
      ];

      notes.forEach(function (n) {
        var osc = audioCtx.createOscillator();
        var harmonic = audioCtx.createOscillator();
        var gain = audioCtx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(n.freq, now + n.start);

        harmonic.type = 'triangle';
        harmonic.frequency.setValueAtTime(n.freq * 2, now + n.start);

        var hGain = audioCtx.createGain();
        hGain.gain.value = 0.18;

        gain.gain.setValueAtTime(0.001, now + n.start);
        gain.gain.linearRampToValueAtTime(n.vol, now + n.start + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, now + n.start + n.dur);

        osc.connect(gain);
        harmonic.connect(hGain);
        hGain.connect(gain);
        gain.connect(masterGain);

        osc.start(now + n.start);
        harmonic.start(now + n.start);
        osc.stop(now + n.start + n.dur + 0.02);
        harmonic.stop(now + n.start + n.dur + 0.02);
      });
    }

    function playHit() {
      var audioCtx = ensureContext();
      if (!audioCtx || muted) return;

      var now = audioCtx.currentTime;

      // Low impact thud
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(165, now);
      osc.frequency.exponentialRampToValueAtTime(44, now + 0.14);

      var lowpass = audioCtx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.setValueAtTime(620, now);

      gain.gain.setValueAtTime(0.32, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

      osc.connect(lowpass);
      lowpass.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.16);

      // Crisp slap noise
      var noise = audioCtx.createBufferSource();
      noise.buffer = getNoiseBuffer(audioCtx);
      var filter = audioCtx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 720;
      filter.Q.value = 0.85;

      var nGain = audioCtx.createGain();
      nGain.gain.setValueAtTime(0.28, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(masterGain);
      noise.start(now);
      noise.stop(now + 0.09);
    }

    function playTumble() {
      var audioCtx = ensureContext();
      if (!audioCtx || muted) return;

      var now = audioCtx.currentTime + 0.06;
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(430, now);
      osc.frequency.exponentialRampToValueAtTime(135, now + 0.24);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.28);
    }

    function playNewBest() {
      var audioCtx = ensureContext();
      if (!audioCtx || muted) return;

      var now = audioCtx.currentTime + 0.08;
      var notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
      notes.forEach(function (freq, idx) {
        var t = now + idx * 0.075;
        var osc = audioCtx.createOscillator();
        var gain = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);

        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.18, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);

        osc.connect(gain);
        gain.connect(masterGain);
        osc.start(t);
        osc.stop(t + 0.28);
      });
    }

    function playClick() {
      var audioCtx = ensureContext();
      if (!audioCtx || muted) return;

      var now = audioCtx.currentTime;
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(640, now);
      osc.frequency.exponentialRampToValueAtTime(920, now + 0.038);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.042);

      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.045);
    }

    return {
      unlock: unlock,
      setMuted: setMuted,
      isMuted: isMuted,
      playFlap: playFlap,
      playScore: playScore,
      playHit: playHit,
      playTumble: playTumble,
      playNewBest: playNewBest,
      playClick: playClick
    };
  }

  globalScope.FlappyNeon = globalScope.FlappyNeon || {};
  globalScope.FlappyNeon.Audio = {
    createAudioEngine: createAudioEngine
  };
})(typeof window !== 'undefined' ? window : globalThis);
