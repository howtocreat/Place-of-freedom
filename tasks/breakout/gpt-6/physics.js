(function (root) {
  "use strict";

  const EPSILON = 1e-7;
  const SEPARATION = 1e-4;
  const { clamp, limitVertical, paddleBounce } = root.BreakoutPaddle;

  // Test the four flat faces and the four rounded corners of the circle-expanded box.
  function sweepCircleRect(ball, rect, duration) {
    const { x, y, vx, vy, r } = ball;
    const right = rect.x + rect.w;
    const bottom = rect.y + rect.h;
    if (Math.max(x, x + vx * duration) + r < rect.x ||
        Math.min(x, x + vx * duration) - r > right ||
        Math.max(y, y + vy * duration) + r < rect.y ||
        Math.min(y, y + vy * duration) - r > bottom) return null;

    let first = null;
    function candidate(t, nx, ny) {
      if (t < -EPSILON || t > duration + EPSILON || vx * nx + vy * ny >= -EPSILON) return;
      if (!first || t < first.t - EPSILON) first = { t: clamp(t, 0, duration), nx, ny };
    }
    if (vx !== 0) {
      const nx = -Math.sign(vx);
      const t = ((vx > 0 ? rect.x : right) + nx * r - x) / vx;
      const atY = y + vy * t;
      if (atY >= rect.y - EPSILON && atY <= bottom + EPSILON) candidate(t, nx, 0);
    }
    if (vy !== 0) {
      const ny = -Math.sign(vy);
      const t = ((vy > 0 ? rect.y : bottom) + ny * r - y) / vy;
      const atX = x + vx * t;
      if (atX >= rect.x - EPSILON && atX <= right + EPSILON) candidate(t, 0, ny);
    }
    const speedSquared = vx * vx + vy * vy;
    if (speedSquared === 0) return first;
    for (const corner of [
      [rect.x, rect.y, -1, -1], [right, rect.y, 1, -1],
      [rect.x, bottom, -1, 1], [right, bottom, 1, 1],
    ]) {
      const [cx, cy, sideX, sideY] = corner;
      const dx = x - cx;
      const dy = y - cy;
      const along = dx * vx + dy * vy;
      const discriminant = along ** 2 - speedSquared * (dx * dx + dy * dy - r * r);
      if (discriminant < 0) continue;
      const t = (-along - Math.sqrt(discriminant)) / speedSquared;
      const nx = (dx + vx * t) / r;
      const ny = (dy + vy * t) / r;
      if (nx * sideX >= -EPSILON && ny * sideY >= -EPSILON) candidate(t, nx, ny);
    }
    return first;
  }

  function earliestContacts(ball, duration, world) {
    const { x, y, vx, vy, r } = ball;
    let earliest = Infinity;
    let contacts = [];
    function add(t, kind, nx, ny, brick) {
      if (t < -EPSILON || t > duration + EPSILON || t > earliest + EPSILON) return;
      if (t < earliest - EPSILON) contacts = [];
      earliest = Math.min(earliest, t);
      contacts.push({ kind, nx, ny, brick });
    }
    if (vx < 0) add((r - x) / vx, "wall", 1, 0);
    if (vx > 0) add((world.width - r - x) / vx, "wall", -1, 0);
    if (vy < 0) add((r - y) / vy, "wall", 0, 1);
    if (vy > 0) {
      const t = (world.paddle.y - r - y) / vy;
      const reach = world.paddle.w / 2 + r * 0.65;
      if (Math.abs(x + vx * t - world.paddle.x) <= reach) add(t, "paddle", 0, -1);
      add((world.height + r - y) / vy, "bottom", 0, 0);
    }
    for (const brick of world.bricks) {
      if (brick.hp === 0) continue;
      const hit = sweepCircleRect(ball, brick, duration);
      if (hit) add(hit.t, "brick", hit.nx, hit.ny, brick);
    }
    return { t: clamp(earliest, 0, duration), contacts };
  }

  function reflect(ball, solids) {
    const { vx, vy } = ball;
    const walls = solids.filter(hit => hit.kind === "wall");
    const candidates = walls.length ? walls : solids;
    let primary = candidates[0];
    for (const hit of candidates) {
      if (vx * hit.nx + vy * hit.ny < vx * primary.nx + vy * primary.ny - EPSILON) primary = hit;
    }
    let { nx, ny } = primary;
    if (solids.length > 1 && walls.length === 0) {
      // A seam has a single dominant axis. Damage every touched brick but bounce only once.
      if (Math.abs(nx) > Math.abs(ny)) {
        nx = -Math.sign(vx);
        ny = 0;
      } else {
        nx = 0;
        ny = -Math.sign(vy);
      }
    }
    const projection = vx * nx + vy * ny;
    let outX = vx - 2 * projection * nx;
    let outY = vy - 2 * projection * ny;
    for (const wall of walls) {
      if (outX * wall.nx < 0) outX = -outX;
      if (outY * wall.ny < 0) outY = -outY;
    }
    Object.assign(ball, limitVertical(outX, outY, Math.hypot(vx, vy)));
    ball.x += nx * SEPARATION;
    ball.y += ny * SEPARATION;
    return primary;
  }

  function advanceBall(ball, duration, world, handlers) {
    let remaining = duration;
    for (let impact = 0; impact < 18 && remaining > EPSILON; impact++) {
      const { t, contacts } = earliestContacts(ball, remaining, world);
      ball.x += ball.vx * t;
      ball.y += ball.vy * t;
      remaining -= t;
      if (!contacts.length) break;
      if (contacts.some(hit => hit.kind === "bottom")) return false;

      const solids = contacts.filter(hit => {
        if (hit.kind !== "brick") return true;
        if (hit.brick.hp === 0) return false;
        return handlers.brick(ball, hit.brick);
      });
      if (solids.some(hit => hit.kind === "paddle")) {
        const incoming = Math.hypot(ball.vx, ball.vy);
        handlers.paddle(ball);
        if (ball.attached) return true;
        Object.assign(ball, paddleBounce(ball.x, world.paddle.x, world.paddle.w, incoming));
        ball.y = world.paddle.y - ball.r - SEPARATION;
      } else if (solids.length) {
        const hit = reflect(ball, solids);
        if (hit.kind === "wall") {
          ball.x = clamp(ball.x, ball.r, world.width - ball.r);
          ball.y = Math.max(ball.y, ball.r);
        }
      }
    }
    return true;
  }

  root.BreakoutPhysics = { sweepCircleRect, advanceBall };
})(globalThis);
