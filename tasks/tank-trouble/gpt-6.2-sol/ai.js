(() => {
  "use strict";
  const game = globalThis.ShellCircuit;
  const { Maze, Physics: P, Pathfinding: BFS, Rules: R, Combat } = game;
  const DIFFICULTIES = {
    easy: { rethink: 0.34, turn: 0.74, aim: 0.19, range: 260, reaction: 0.32, greed: 1.2 },
    normal: { rethink: 0.19, turn: 0.9, aim: 0.11, range: 440, reaction: 0.12, greed: 1.8 },
    hard: { rethink: 0.11, turn: 1, aim: 0.075, range: 570, reaction: 0.05, greed: 2.2 }
  };

  function aimAt(match, tank, target, settings) {
    const { walls } = match.maze;
    const range = tank.weapon === "laser" ? 1120 : settings.range;
    const direct = Math.atan2(target.y - tank.y, target.x - tank.x);
    const candidates = [direct];
    const radius = 3.3;
    function mirror(tankAxis, targetAxis, plane, low, high, sideValue) {
      if ((tankAxis - plane) * (targetAxis - plane) <= 0) return null;
      const ratio = (plane - tankAxis) / (2 * plane - targetAxis - tankAxis);
      const other = sideValue[0] + (sideValue[1] - sideValue[0]) * ratio;
      return other >= low && other <= high ? other : null;
    }
    for (const wall of walls) {
      const x = tank.x < wall.left ? wall.left - radius : wall.right + radius;
      const y = tank.y < wall.top ? wall.top - radius : wall.bottom + radius;
      if (Math.abs(x - tank.x) < range / 2 && (tank.x <= wall.left || tank.x >= wall.right)) {
        const hit = mirror(tank.x, target.x, x, wall.top, wall.bottom, [tank.y, target.y]);
        if (hit !== null) candidates.push(Math.atan2(hit - tank.y, x - tank.x));
      }
      if (Math.abs(y - tank.y) < range / 2 && (tank.y <= wall.top || tank.y >= wall.bottom)) {
        const hit = mirror(tank.y, target.y, y, wall.left, wall.right, [tank.x, target.x]);
        if (hit !== null) candidates.push(Math.atan2(y - tank.y, hit - tank.x));
      }
    }
    candidates.sort((a, b) => Math.abs(P.angleDelta(tank.angle, a)) - Math.abs(P.angleDelta(tank.angle, b)));
    const others = match.tanks.filter(other => other.alive);
    for (const angle of candidates.slice(0, 22)) {
      const start = P.muzzle(walls, tank, angle, 23, radius);
      const velocity = P.move({ x: 0, y: 0 }, P.unit(angle), 345);
      const shot = { owner: tank.id, age: 0, radius };
      const result = P.advance(walls, start, velocity, range / 345, radius, {
        bounceLimit: 1,
        target: (from, to, elapsed, dt) => R.firstTarget(from, to, elapsed, dt, shot, others)
      });
      if (result.impact && result.impact.tank !== tank) return angle;
    }
    return null;
  }

  function evade(tank, match) {
    const forward = P.unit(tank.angle);
    let threat = null;
    let soonest = 0.62;
    for (const shot of match.projectiles) {
      if (shot.spent || !shot.velocity || P.length(shot, tank) > 260) continue;
      const prediction = P.advance(match.maze.walls, shot, shot.velocity, soonest, shot.radius, {
        bounceLimit: 2,
        target: (from, to, elapsed, duration) => R.firstTarget(from, to, elapsed, duration,
          { ...shot, radius: shot.radius + 5 }, [tank])
      });
      if (!prediction.impact) continue;
      soonest = Math.min(soonest, P.length(shot, prediction.point) / Math.hypot(shot.velocity.x, shot.velocity.y) + 0.08);
      threat = prediction.velocity;
    }
    if (!threat) return null;
    const angle = Math.atan2(threat.y, threat.x) + Math.PI / 2;
    const options = [angle, angle + Math.PI].map(heading => {
      const vector = P.unit(heading);
      const end = P.slide(match.maze.walls, tank, P.move({ x: 0, y: 0 }, vector, 32), R.TANK_RADIUS);
      const space = P.length(tank, end);
      const alignment = forward.x * vector.x + forward.y * vector.y;
      return { heading, space, score: space + Math.abs(alignment) * 16 };
    }).sort((a, b) => b.score - a.score);
    return options[0].space > 9 ? options[0].heading : null;
  }

  function driver(tank, match, canAttack) {
    const { brain } = tank;
    const settings = DIFFICULTIES[tank.skill];
    const enemies = match.tanks.filter(other => other !== tank && other.alive);
    if (brain.thinkAt === undefined || match.time >= brain.thinkAt) {
      brain.thinkAt = match.time + settings.rethink;
      const cell = Maze.cellAt(match.maze, tank);
      const tree = BFS.search(match.maze.links, cell);
      const closest = candidates => candidates.map(item => ({
        item, cost: tree.distance[Maze.cellAt(match.maze, item)] + P.length(tank, item) / 500
      })).sort((a, b) => a.cost - b.cost)[0];
      const enemy = closest(enemies);
      const pickup = !tank.weapon && !tank.burst && (!tank.remote || tank.remote.spent) ? closest(match.pickups) : null;
      brain.hunt = pickup && pickup.cost < (enemy?.cost ?? 0) * settings.greed + 2 ? pickup.item : enemy?.item;
      brain.aim = canAttack && enemy ? aimAt(match, tank, enemy.item, settings) : null;
      brain.dodge = tank.skill === "hard" ? evade(tank, match) : null;
      if (brain.aim === null) brain.fireAt = null;
      else brain.fireAt ??= match.time + settings.reaction;
    }
    const controls = { turn: 0, drive: 0, press: false, fire: false };
    const target = brain.hunt;
    const aiming = brain.aim !== null && !match.pickups.includes(target);
    if (canAttack && tank.remote && !tank.remote.spent && tank.remote.age > 0.28) {
      controls.press = enemies.some(enemy => P.length(enemy, tank.remote) < 116 && P.length(tank, tank.remote) > 61);
    }
    if (canAttack && tank.weapon === "mine" && enemies.some(other => {
      const distance = P.length(tank, other);
      return distance > 55 && distance < 125;
    })) controls.press = true;
    if (brain.dodge !== null) {
      let difference = P.angleDelta(tank.angle, brain.dodge);
      const reverse = Math.abs(difference) > Math.PI / 2;
      if (reverse) difference = P.angleDelta(tank.angle + Math.PI, brain.dodge);
      controls.turn = Math.max(-1, Math.min(1, difference * 4));
      controls.drive = reverse ? -1 : 1;
      return controls;
    }
    if (!target || target.alive === false) {
      if (canAttack) return controls;
      // Keep moving while surviving projectiles decide the round.
      controls.drive = 0.82;
      controls.turn = 0.28;
      return controls;
    }
    const next = Combat.navigationPoint(match.maze, tank, target, R.TANK_RADIUS + 2);
    const heading = aiming ? brain.aim : Math.atan2(next.y - tank.y, next.x - tank.x);
    const error = P.angleDelta(tank.angle, heading);
    controls.turn = Math.max(-settings.turn, Math.min(settings.turn, error * 5.3));
    if (!aiming && Math.abs(error) < 0.82 && P.length(tank, next) > 3) controls.drive = 1 - Math.abs(error) * 0.55;
    if (aiming && Math.abs(error) < settings.aim && match.time >= brain.fireAt) {
      controls.fire = true;
      controls.press = true;
      if (!tank.cooldown && (!tank.weapon || !tank.burst)) brain.fireAt = match.time + settings.reaction;
    }
    // A seeker can take the open route around a corner.
    if (canAttack && tank.weapon === "homing" && enemies.some(other => P.length(other, tank) < 220) &&
      Math.abs(error) < 0.2) controls.press = true;
    return controls;
  }

  game.AI = { driver };
})();
