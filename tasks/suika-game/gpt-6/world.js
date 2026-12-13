// Shared by index.html, tests.html and the Node checks. No clock or DOM dependencies.
const Orchard = ((R, P) => {
  "use strict";
  const { STEP, WIDTH, START, RADII } = R;
  function create(random = Math.random) {
    return { random, bodies: [], aim: WIDTH / 2, current: R.draw(random), next: R.draw(random),
      score: 0, melons: 0, combo: 0, lastMerge: -Infinity, cooldown: 0, time: 0,
      warning: 0, over: false, resting: 0, events: [] };
  }

  function aim(s, x) {
    s.aim = R.dropPosition(x, s.current);
  }

  function drop(s) {
    if (!R.canDrop(s)) return false;
    const a = P.circle(s.current, s.aim, START, 0, 40);
    s.bodies.push(a);
    s.current = s.next;
    s.next = R.draw(s.random);
    aim(s, s.aim);
    s.cooldown = R.COOLDOWN;
    s.resting = 0;
    return true;
  }

  function merge(s, a, b) {
    const tier = a.tier + 1, x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
    const r = RADII[tier] || a.r;
    let fruit;
    if (tier <= 11) {
      fruit = P.circle(tier, x, y, (a.vx + b.vx) * 0.5, (a.vy + b.vy) * 0.5 - 63);
      fruit.spin = (a.spin + b.spin) * 0.5;
      fruit.angle = (a.angle + b.angle) * 0.5;
      fruit.landed = a.landed || b.landed;
      P.walls(fruit, () => {});
      s.bodies.push(fruit);
    }
    for (const other of s.bodies) {
      if (other === fruit) continue;
      const dx = other.x - x, dy = other.y - y, d = Math.hypot(dx, dy);
      const reach = r + other.r + 44;
      if (d < 0.001 || d >= reach) continue;
      const kick = Math.min(1, (reach - d) / 54) * (tier === 12 ? 165 : 84);
      other.vx += dx / d * kick;
      other.vy += dy / d * kick;
    }
    s.events.push({ kind: "merge", x, y, tier, ...R.award(s, tier) });
  }

  function step(s) {
    s.events.length = 0;
    if (s.over) return;
    s.time += STEP;
    s.cooldown = s.cooldown > STEP + 1e-9 ? s.cooldown - STEP : 0;
    // Only sleep the whole pile after sustained quiet. Dropping always wakes it.
    if (s.resting < 36) {
      const pairs = [];
      P.advance(s.bodies, (a, b) => R.claimPair(a, b, pairs),
        a => s.events.push({ kind: "land", x: a.x, y: a.y, tier: a.tier }));
      if (pairs.length) {
        // Resolve claims in a batch. Newborns enter collision detection next tick.
        s.bodies = s.bodies.filter(b => !b.used);
        for (const [a, b] of pairs) merge(s, a, b);
      }
      const quiet = !pairs.length && s.bodies.every(b => b.landed &&
        Math.abs(b.vx) < 3 && Math.abs(b.vy) < 5 && Math.abs(b.spin) < 0.09);
      s.resting = quiet ? s.resting + 1 : 0;
      if (s.resting === 36) for (const b of s.bodies) b.vx = b.vy = b.spin = 0;
    }
    R.checkLine(s, STEP);
  }

  // A small starting harvest. Settle it with the same solver before first paint.
  function start(random) {
    const s = create(random);
    const seeds = [[4,34,550],[8,132,530],[6,240,545],[7,351,540],[3,412,485],
      [2,49,430],[3,199,402],[5,292,410],[1,420,395]];
    s.bodies = seeds.map(args => P.circle(...args));
    for (let i = 0; i < 600 && s.resting < 36; i++) step(s);
    s.bodies.forEach((b,i) => { b.angle = [-0.3,0.15,-0.16,0.25,0.38,0.15,-0.24,0.22,-0.14][i]; });
    s.time = 0;
    s.events.length = 0;
    return s;
  }
  return { create, start, aim, drop, step };
})(...(typeof module !== "undefined" ?
  [require("./rules.js"), require("./physics.js")] : [OrchardRules, OrchardPhysics]));
if (typeof module !== "undefined") module.exports = Orchard;
