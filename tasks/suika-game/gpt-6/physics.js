// A circle has mass proportional to area and inertia m*r*r/2.
// The normal points from a to b. A missing b is a fixed wall.
const OrchardPhysics = ((R) => {
  "use strict";
  const G = 1340, MAX_SPEED = 1050, PASSES = 10;
  const { WIDTH, HEIGHT, STEP, RADII, clamp } = R;

  function circle(tier, x, y, vx = 0, vy = 0) {
    const r = RADII[tier];
    return { tier, r, x, y, vx, vy, angle: 0, spin: 0, inv: 1 / (r * r),
      used: false, landed: false, contacts: new Map() };
  }

  function push(c, normal, tangent) {
    const { a, b, nx, ny } = c;
    const jx = normal * nx - tangent * ny, jy = normal * ny + tangent * nx;
    a.vx -= jx * a.inv;
    a.vy -= jy * a.inv;
    a.spin -= 2 * tangent * a.inv / a.r;
    if (b) {
      b.vx += jx * b.inv;
      b.vy += jy * b.inv;
      b.spin -= 2 * tangent * b.inv / b.r;
    }
  }

  function contact(a, b, nx, ny, key, constraints) {
    if (a.contacts.has(key)) return;
    const prev = a.previous.get(key);
    const closing = (a.vx - (b ? b.vx : 0)) * nx + (a.vy - (b ? b.vy : 0)) * ny;
    const bounce = closing > 85 ? closing * (b ? 0.23 : 0.19) : 0;
    const c = { a, b, nx, ny, bounce, sum: a.inv + (b ? b.inv : 0),
      n: prev && !bounce ? prev.n : 0, t: prev && !bounce ? prev.t : 0 };
    a.contacts.set(key, c);
    constraints.push(c);
  }

  function impulse(c) {
    const { a, b, nx, ny, sum } = c;
    const dx = (b ? b.vx : 0) - a.vx, dy = (b ? b.vy : 0) - a.vy;
    const normal = Math.max(0, c.n + (c.bounce - dx * nx - dy * ny) / sum);
    // Surface slip includes rotation. Disk inertia triples effective inverse mass.
    const slip = dy * nx - dx * ny - a.r * a.spin - (b ? b.r * b.spin : 0);
    const limit = normal * (b ? 0.29 : 0.38);
    const tangent = clamp(c.t - slip / (3 * sum), -limit, limit);
    push(c, normal - c.n, tangent - c.t);
    c.n = normal;
    c.t = tangent;
  }

  function walls(a, onLand, constraints) {
    if (a.x <= a.r) {
      a.x = a.r;
      if (constraints) contact(a, null, -1, 0, "left", constraints);
    } else if (a.x >= WIDTH - a.r) {
      a.x = WIDTH - a.r;
      if (constraints) contact(a, null, 1, 0, "right", constraints);
    }
    if (a.y >= HEIGHT - a.r) {
      a.y = HEIGHT - a.r;
      if (!a.landed) onLand(a);
      a.landed = true;
      if (constraints) contact(a, null, 0, 1, "base", constraints);
    }
  }

  const noop = () => {};
  function advance(bodies, onPair = noop, onLand = noop) {
    const constraints = [];
    for (const a of bodies) {
      a.previous = a.contacts;
      a.contacts = new Map();
      a.vx = clamp(a.vx * 0.998, -MAX_SPEED, MAX_SPEED);
      a.vy = clamp(a.vy * 0.999 + G * STEP, -MAX_SPEED, MAX_SPEED);
      a.spin = clamp(a.spin * 0.986, -13, 13);
      a.x += a.vx * STEP;
      a.y += a.vy * STEP;
      a.angle += a.spin * STEP;
      walls(a, onLand, constraints);
    }
    for (let pass = 0; pass < PASSES; pass++) {
      for (let i = 0; i < bodies.length; i++) {
        const a = bodies[i];
        if (a.used) continue;
        for (let j = i + 1; j < bodies.length; j++) {
          const b = bodies[j];
          if (b.used) continue;
          const reach = a.r + b.r, dx = b.x - a.x, dy = b.y - a.y;
          if (Math.abs(dx) > reach || Math.abs(dy) > reach) continue;
          const d2 = dx * dx + dy * dy;
          if (d2 > reach * reach) continue;
          if (a.landed !== b.landed) {
            onLand(a.landed ? b : a);
            a.landed = b.landed = true;
          }
          if (onPair(a, b)) break;
          const d = Math.sqrt(d2);
          // A deterministic normal also resolves perfectly coincident centers.
          const nx = d > 1e-8 ? dx / d : 1, ny = d > 1e-8 ? dy / d : 0;
          contact(a, b, nx, ny, b, constraints);
          const correction = (reach - d) / (a.inv + b.inv);
          a.x -= correction * a.inv * nx;
          a.y -= correction * a.inv * ny;
          b.x += correction * b.inv * nx;
          b.y += correction * b.inv * ny;
        }
      }
      for (const a of bodies) if (!a.used) walls(a, onLand, constraints);
    }
    // Warm-start the sequential impulse solver so a deep stack keeps its support.
    const live = constraints.filter(c => !c.a.used && !c.b?.used);
    for (const c of live) push(c, c.n, c.t);
    for (let pass = 0; pass < PASSES; pass++) for (const c of live) impulse(c);
    for (const a of bodies) a.previous = null;
  }
  return { circle, advance, walls };
})(typeof module !== "undefined" ? require("./rules.js") : OrchardRules);
if (typeof module !== "undefined") module.exports = OrchardPhysics;
