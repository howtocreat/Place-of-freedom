const OrchardAudio = (() => {
  "use strict";
  let ctx, gain, muted = false;
  function unlock() {
    if (muted) return;
    try {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        gain = ctx.createGain();
        gain.connect(ctx.destination);
      }
      if (ctx.state === "suspended") ctx.resume().catch(()=>{});
    } catch { /* Audio is optional. */ }
  }
  function silence(value) {
    muted = value;
    if (!muted) unlock();
    if (gain) gain.gain.value = muted ? 0 : 1;
  }
  function note(from,to,duration,volume,delay = 0, type = "sine") {
    if (!gain || muted || ctx.state !== "running") return;
    const osc = ctx.createOscillator(), env = ctx.createGain(), time = ctx.currentTime+delay;
    osc.type = type;
    osc.frequency.setValueAtTime(from,time);
    osc.frequency.exponentialRampToValueAtTime(to,time+duration*0.62);
    env.gain.setValueAtTime(0.0001,time);
    env.gain.linearRampToValueAtTime(volume,time+0.008);
    env.gain.exponentialRampToValueAtTime(0.0001,time+duration);
    osc.connect(env).connect(gain);
    osc.start(time); osc.stop(time+duration+0.01);
  }
  function event(e) {
    if (e.kind === "land") return note(270-e.tier*12,90,0.13,0.085);
    const f = 238 * 2**((e.tier*1.65+e.multiplier*2)/12);
    note(f*0.55,f*1.42,0.2,0.17);
    note(f*1.1,f*1.55,0.16,0.048,0.05);
    if (e.tier >= 11) {
      [523,659,784,1047,1319,1568].forEach((hz,i)=>note(hz,hz,0.6,0.06,0.06+i*0.07,"triangle"));
    }
  }
  return { unlock, silence, event, tick:()=>note(990,850,0.095,0.072,0,"triangle") };
})();
