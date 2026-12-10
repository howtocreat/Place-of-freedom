(() => {
  "use strict";
  const game = globalThis.ShellCircuit ??= {};
  const { circleTime } = game.Physics;
  const CAPACITY = 5;
  const SHELL_LIFE = 9;
  const OWNER_GRACE = 0.09;
  const AFTERMATH = 2.5;
  const TANK_RADIUS = 16;

  function shellCount(projectiles, owner) {
    return projectiles.filter(shot => shot.kind === "shell" && shot.owner === owner &&
      !shot.spent && shot.age < SHELL_LIFE).length;
  }

  function canFire(projectiles, owner) {
    return shellCount(projectiles, owner) < CAPACITY;
  }

  function firstTarget(from, to, elapsed, duration, shot, tanks) {
    const delta = { x: to.x - from.x, y: to.y - from.y };
    let hit = null;
    for (const tank of tanks) {
      if (!tank.alive) continue;
      const remainingGrace = tank.id === shot.owner ? (shot.grace ?? OWNER_GRACE) - shot.age - elapsed : 0;
      if (remainingGrace > 0 && remainingGrace >= duration) continue;
      const min = remainingGrace > 0 ? remainingGrace / duration : 0;
      const t = circleTime(from, delta, tank, TANK_RADIUS + shot.radius, min);
      if (t <= 1 && (!hit || t < hit.t)) hit = { t, tank };
    }
    return hit;
  }

  function checkRound(round, tanks, time) {
    if (round.phase !== "live" && round.phase !== "aftermath") return null;
    const alive = tanks.filter(tank => tank.alive);
    if (round.phase === "live") {
      if (alive.length > 1) return null;
      return { phase: "aftermath", deadline: time + AFTERMATH };
    }
    if (time + 1e-8 < round.deadline) return null;
    return { phase: "result", winner: alive[0]?.id ?? null };
  }

  game.Rules = { CAPACITY, SHELL_LIFE, OWNER_GRACE, AFTERMATH, TANK_RADIUS, shellCount, canFire, firstTarget, checkRound };
})();
