(() => {
  "use strict";
  const game = globalThis.ShellCircuit ??= {};
  const EPS = 1e-7;
  const SKIN = 0.015;
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const unit = angle => ({ x: Math.cos(angle), y: Math.sin(angle) });
  const move = (point, vector, distance) => ({ x: point.x + vector.x * distance, y: point.y + vector.y * distance });
  const length = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
  const angleDelta = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

  // Intersection of a swept point and a circle, including a starting overlap.
  function circleTime(p, d, center, radius, min = 0) {
    const x = p.x + d.x * min - center.x;
    const y = p.y + d.y * min - center.y;
    const c = x * x + y * y - radius * radius;
    if (c <= 0) return min;
    const speed = dot(d, d);
    const projection = x * d.x + y * d.y;
    const discriminant = projection * projection - speed * c;
    if (speed < EPS || projection >= 0 || discriminant < 0) return Infinity;
    return min + c / (-projection + Math.sqrt(discriminant));
  }

  function cast(walls, p, d, radius) {
    const minX = Math.min(p.x, p.x + d.x) - radius;
    const maxX = Math.max(p.x, p.x + d.x) + radius;
    const minY = Math.min(p.y, p.y + d.y) - radius;
    const maxY = Math.max(p.y, p.y + d.y) + radius;
    let t = Infinity;
    let normals = [];
    function contact(time, x, y) {
      if (time < -EPS || time > 1 || time > t + EPS || d.x * x + d.y * y >= -EPS) return;
      if (time < t - EPS) normals = [];
      t = Math.min(t, Math.max(0, time));
      if (!normals.some(normal => normal.x * x + normal.y * y > 0.99999)) normals.push({ x, y });
    }
    for (const wall of walls) {
      const { left, right, top, bottom } = wall;
      if (maxX < left || minX > right || maxY < top || minY > bottom) continue;
      if (Math.abs(d.x) > EPS) {
        const side = d.x > 0 ? -1 : 1;
        const time = ((side < 0 ? left : right) + side * radius - p.x) / d.x;
        const y = p.y + time * d.y;
        if (y >= top && y <= bottom) contact(time, side, 0);
      }
      if (Math.abs(d.y) > EPS) {
        const side = d.y > 0 ? -1 : 1;
        const time = ((side < 0 ? top : bottom) + side * radius - p.y) / d.y;
        const x = p.x + time * d.x;
        if (x >= left && x <= right) contact(time, 0, side);
      }
      if (radius <= 0) continue;
      // Face tests cover the straight portions. Corners use the true circular hull.
      for (const x of [left, right]) {
        for (const y of [top, bottom]) {
          const time = circleTime(p, d, { x, y }, radius);
          if (time > 1 || time > t + EPS) continue;
          const dx = p.x + d.x * time - x;
          const dy = p.y + d.y * time - y;
          const norm = Math.hypot(dx, dy);
          if (norm < EPS || (x === left ? dx > EPS : dx < -EPS) || (y === top ? dy > EPS : dy < -EPS)) continue;
          contact(time, dx / norm, dy / norm);
        }
      }
    }
    return normals.length ? { t, normals } : null;
  }

  function resolve(vector, normals, restitution) {
    let result = vector;
    for (const normal of normals) {
      const inward = dot(result, normal);
      if (inward < 0) result = move(result, normal, -(1 + restitution) * inward);
    }
    return result;
  }

  function push(point, normals) {
    for (const normal of normals) point = move(point, normal, SKIN);
    return point;
  }

  function slide(walls, start, displacement, radius) {
    let point = { x: start.x, y: start.y };
    let remaining = displacement;
    for (let i = 0; i < 5 && dot(remaining, remaining) > EPS; i++) {
      const hit = cast(walls, point, remaining, radius);
      if (!hit) return move(point, remaining, 1);
      point = push(move(point, remaining, hit.t), hit.normals);
      remaining = resolve({ x: remaining.x * (1 - hit.t), y: remaining.y * (1 - hit.t) }, hit.normals, 0);
    }
    return point;
  }

  function clear(walls, from, to, radius = 0) {
    return !cast(walls, from, { x: to.x - from.x, y: to.y - from.y }, radius);
  }

  function muzzle(walls, from, angle, distance, radius) {
    const direction = unit(angle);
    const hit = cast(walls, from, move({ x: 0, y: 0 }, direction, distance), radius);
    return move(from, direction, hit ? Math.max(0, distance * hit.t - SKIN) : distance);
  }

  // The target callback sees each wall-clipped segment in chronological order.
  function advance(walls, start, velocity, time, radius, options = {}) {
    const { target, onBounce, bounceLimit = Infinity } = options;
    let point = { x: start.x, y: start.y };
    let elapsed = 0;
    let bounces = 0;
    for (let i = 0; i < 40 && elapsed < time - EPS; i++) {
      const remaining = time - elapsed;
      const displacement = { x: velocity.x * remaining, y: velocity.y * remaining };
      const wall = cast(walls, point, displacement, radius);
      const fraction = wall?.t ?? 1;
      const duration = remaining * fraction;
      const end = move(point, displacement, fraction);
      const impact = target?.(point, end, elapsed, duration);
      if (impact && (!wall || impact.t < 1 - EPS)) {
        return { point: move(point, velocity, duration * impact.t), velocity, impact, bounces };
      }
      point = end;
      elapsed += duration;
      if (!wall || bounces === bounceLimit) break;
      velocity = resolve(velocity, wall.normals, 1);
      point = push(point, wall.normals);
      bounces++;
      onBounce?.(end, velocity, wall.normals);
    }
    return { point, velocity, bounces };
  }

  function trace(walls, start, angle, distance, radius, reflections) {
    const points = [start];
    const result = advance(walls, start, unit(angle), distance, radius, {
      bounceLimit: reflections, onBounce: point => points.push(point)
    });
    points.push(result.point);
    return points;
  }

  game.Physics = { unit, move, length, angleDelta, circleTime, cast, slide, clear, muzzle, advance, trace };
})();
