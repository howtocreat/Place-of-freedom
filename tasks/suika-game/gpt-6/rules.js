// All times are in simulation seconds. Index zero is unused for fruit tables.
const OrchardRules = (() => {
  "use strict";
  const WIDTH = 440, HEIGHT = 600, LINE = 112, START = 49;
  const STEP = 1 / 120, FRAME_CAP = 0.075, COOLDOWN = 0.45, GRACE = 2.8;
  const WINDOW = 1.3, SUPER = 2000;
  const RADII = [0, 16, 22, 28, 34, 40, 47, 55, 64, 74, 86, 100];
  const POINTS = [0, 0, 3, 6, 10, 15, 21, 30, 45, 70, 110, 200];
  const clamp = (x, low, high) => Math.min(high, Math.max(low, x));
  const draw = random => 1 + clamp(Math.floor(random() * 5), 0, 4);

  function dropPosition(x, tier) {
    return clamp(x, RADII[tier], WIDTH - RADII[tier]);
  }

  function canDrop(state) {
    const r = RADII[state.current];
    return !state.over && state.cooldown <= 0 && !state.bodies.some(b =>
      (b.x - state.aim) ** 2 + (b.y - START) ** 2 < (r + b.r) ** 2);
  }

  function claimPair(a, b, pairs) {
    if (a.tier !== b.tier || a.used || b.used) return false;
    a.used = b.used = true;
    pairs.push([a, b]);
    return true;
  }

  function award(state, result) {
    state.combo = state.time - state.lastMerge <= WINDOW ? state.combo + 1 : 1;
    state.lastMerge = state.time;
    const multiplier = Math.min(5, state.combo);
    const points = (result === 12 ? SUPER : POINTS[result]) * multiplier;
    state.score += points;
    if (result === 11) state.melons++;
    return { points, multiplier, combo: state.combo };
  }

  function checkLine(state, dt) {
    const danger = state.bodies.some(b => b.landed && b.y - b.r < LINE);
    state.warning = danger ? state.warning + dt : 0;
    if (state.warning >= GRACE - 1e-9) state.over = true;
  }

  return { WIDTH, HEIGHT, LINE, START, STEP, FRAME_CAP, COOLDOWN, GRACE, WINDOW,
    SUPER, RADII, POINTS, clamp, draw, dropPosition, canDrop, claimPair, award, checkLine };
})();
if (typeof module !== "undefined") module.exports = OrchardRules;
