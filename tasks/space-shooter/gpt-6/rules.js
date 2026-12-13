(function (root) {
  "use strict";

  const WIDTH = 480;
  const HEIGHT = 660;
  const CORE = 4;
  const MAX_POWER = 4;
  const COMBO_TIME = 4.25;
  const RED_LANES = [[0], [-0.14, 0, 0.14], [-0.21, 0, 0.21], [-0.31, -0.15, 0, 0.15, 0.31]];

  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  const keepInArena = (x, y) => ({ x: clamp(x, 22, WIDTH - 22), y: clamp(y, 28, HEIGHT - 25) });

  function move(ship, input, dt) {
    const length = Math.hypot(input.x, input.y);
    if (length) {
      const distance = 310 * dt / length;
      return keepInArena(ship.x + input.x * distance, ship.y + input.y * distance);
    }
    if (input.target) {
      const dx = input.target.x - ship.x;
      const dy = input.target.y - ship.y;
      const factor = Math.min(1, (590 * dt) / (Math.hypot(dx, dy) || 1));
      return keepInArena(ship.x + dx * factor, ship.y + dy * factor);
    }
    return keepInArena(ship.x, ship.y);
  }

  function sweptCircle(x0, y0, x1, y1, x, y, radius) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const d2 = dx * dx + dy * dy;
    const fraction = d2 ? clamp(((x - x0) * dx + (y - y0) * dy) / d2, 0, 1) : 0;
    return (x0 + dx * fraction - x) ** 2 + (y0 + dy * fraction - y) ** 2 <= radius ** 2;
  }

  function hitsCore(ship, threat) {
    return sweptCircle(threat.px ?? threat.x, threat.py ?? threat.y, threat.x, threat.y, ship.x, ship.y, CORE + threat.r);
  }

  function takeHit(ship) {
    if (ship.lives <= 0 || ship.invulnerable > 0) return { ship, result: "immune" };
    if (ship.shield) return { ship: { ...ship, shield: false, invulnerable: 0.55 }, result: "shield" };
    return { ship: { ...ship, lives: ship.lives - 1, invulnerable: 2 }, result: "life" };
  }

  function upgrade(ship, kind) {
    switch (kind) {
      case "red":
      case "blue":
        return { ...ship, power: Math.min(MAX_POWER, ship.power + 1), weapon: kind };
      case "W": return { ...ship, wings: Math.min(2, ship.wings + 1) };
      case "S": return { ...ship, shield: true };
      case "B": return { ...ship, bombs: ship.bombs + 1 };
      default: return ship;
    }
  }

  function weaponStats(ship) {
    const level = ship.power - 1;
    return ship.weapon === "red"
      ? { lanes: RED_LANES[level], cooldown: [0.135, 0.13, 0.112, 0.105][level], damage: [22, 23, 26, 28][level], pierce: false }
      : { lanes: [0], cooldown: 0.107, damage: [22, 28, 35, 43][level], pierce: true };
  }

  function damage(target, amount) {
    const hp = Math.max(0, target.hp - amount);
    return {
      hp,
      dead: hp === 0 && target.hp > 0,
      phase: target.boss && hp <= target.maxHp / 2 ? 2 : target.phase
    };
  }

  function bulletDamage(bullet, target) {
    if (target.hp <= 0 || bullet.hit?.has(target.id)) return null;
    const hit = sweptCircle(bullet.px, bullet.py, bullet.x, bullet.y, target.x, target.y, bullet.r + target.r);
    return hit ? damage(target, bullet.damage) : null;
  }

  function bomb(ship, enemies, boss) {
    if (ship.bombs < 1) return null;
    return {
      ship: { ...ship, bombs: ship.bombs - 1, invulnerable: Math.max(1.05, ship.invulnerable) },
      bullets: [],
      enemies: enemies.filter(enemy => enemy.hp > 0).map(enemy => [enemy, damage(enemy, 135)]),
      boss: boss?.hp > 0 ? damage(boss, 260) : null
    };
  }

  function award(chain, base, loop, category = "kill") {
    const count = category === "kill" ? chain.count + 1 : chain.count;
    const multiplier = 1 + Math.min(4, Math.floor(count / 6));
    const points = base * multiplier * (loop > 0 ? 2 : 1);
    return { count, multiplier, points, timer: count ? COMBO_TIME : 0 };
  }

  function nextWave(waves, index, age) {
    if (index < waves.length) return age >= waves[index].at ? "spawn" : "wait";
    return age >= waves.at(-1).at + 5.5 ? "warning" : "wait";
  }

  function afterBoss(stage, loop, stageCount) {
    const last = stage + 1 === stageCount;
    return { stage: last ? 0 : stage + 1, loop: last ? loop + 1 : loop, victory: last && loop === 0 };
  }

  const rules = {
    WIDTH, HEIGHT, CORE, MAX_POWER, COMBO_TIME, clamp, keepInArena, move, sweptCircle, hitsCore,
    takeHit, upgrade, weaponStats, damage, bulletDamage, bomb, award, nextWave, afterBoss
  };
  if (typeof module === "object" && module.exports) module.exports = rules;
  else root.StarRules = rules;
})(globalThis);
