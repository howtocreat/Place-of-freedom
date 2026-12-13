(function (root) {
  "use strict";
  const node = typeof module === "object" && module.exports;
  const R = node ? require("./rules.js") : root.StarRules;
  const C = node ? require("./campaign.js") : root.StarCampaign;
  const { WIDTH, HEIGHT } = R;
  const drops = ["red", "blue", "W", "S", "B", "star", "star"];
  const MAX_FRIENDLY = 270;
  const MAX_HOSTILE = 600;

  function create(seed = Date.now()) {
    return {
      seed: seed >>> 0, score: 0, cleared: 0, bestCombo: 0, stage: 0, loop: 0,
      scene: "waves", age: 0, wave: 0, uid: 0, pending: [],
      ship: {
        x: WIDTH / 2, y: HEIGHT - 75, lives: 3, bombs: 2, power: 1, weapon: "red",
        wings: 0, shield: false, invulnerable: 0
      },
      cooldown: 0, chain: { count: 0, multiplier: 1, timer: 0 },
      enemies: [], hostile: [], friendly: [], items: [], boss: null, laser: null, events: []
    };
  }

  function random(state) {
    state.seed = (Math.imul(state.seed, 1664525) + 1013904223) >>> 0;
    return state.seed / 4294967296;
  }

  function stageData(state) { return C.stages[state.stage]; }

  function addPoints(state, base, category) {
    const gain = R.award(state.chain, base, state.loop, category);
    state.chain = gain;
    state.score += gain.points;
    state.bestCombo = Math.max(state.bestCombo, gain.count);
    return gain.points;
  }

  function spawnEnemy(state, entry) {
    const spec = C.enemies[entry.type];
    const hp = Math.round(spec.hp * (1 + state.stage * 0.12) * C.hpScale(state.loop));
    state.enemies.push({
      ...spec, ...entry, hp, maxHp: hp, id: ++state.uid, origin: entry.x, y: -48,
      age: 0, flash: 0, shotIn: 0.94 + random(state) * 0.42, dash: 0
    });
  }

  function spawnBoss(state) {
    state.scene = "boss";
    state.age = 0;
    const spec = stageData(state);
    const hp = Math.round(spec.hp * C.hpScale(state.loop));
    state.boss = {
      id: ++state.uid, boss: true, type: spec.boss, flash: 0, r: spec.r, color: spec.color, hp, maxHp: hp,
      x: WIDTH / 2, y: -103, age: 0, shotIn: 1.25, phase: 1, volley: 0
    };
    state.events.push({ type: "boss", boss: state.boss.type, hp: state.boss.hp });
  }

  function beginStage(state, stage, loop) {
    state.stage = stage;
    state.loop = loop;
    state.scene = "waves";
    state.age = 0;
    state.wave = 0;
    state.pending = [];
    state.friendly = [];
    state.hostile = [];
    state.enemies = [];
    state.boss = null;
    state.items = [];
    state.laser = null;
    state.ship.invulnerable = Math.max(state.ship.invulnerable, 1);
    state.events.push({ type: "stage", stage, loop });
  }

  function continueEndless(state) {
    if (state.scene !== "victory") return false;
    state.events = [];
    beginStage(state, state.next.stage, state.next.loop);
    return true;
  }

  function finishBoss(state) {
    state.cleared++;
    state.next = R.afterBoss(state.stage, state.loop, C.stages.length);
    state.scene = "clear";
    state.age = 0;
    state.hostile = [];
    state.friendly = [];
    state.laser = null;
    state.events.push({ type: "clear", stage: state.stage });
  }

  function applyDamage(state, enemy, hit) {
    const phaseChanged = enemy.phase !== hit.phase;
    enemy.hp = hit.hp;
    enemy.phase = hit.phase;
    enemy.flash = 0.08;
    if (hit.dead) {
      const points = addPoints(state, enemy.boss ? 5000 + state.stage * 2500 : enemy.score, "kill");
      state.events.push({ type: "kill", enemy: enemy.type, x: enemy.x, y: enemy.y, color: enemy.color, points, boss: !!enemy.boss });
      if (enemy.boss) {
        finishBoss(state);
      } else {
        const odds = { scout: 0.07, sniper: 0.16, gunship: 0.28, interceptor: 0.13 };
        const kind = enemy.drop || (random(state) < odds[enemy.type] ? drops[Math.floor(random(state) * drops.length)] : null);
        if (kind) state.items.push({ kind, x: R.clamp(enemy.x, 24, WIDTH - 24), y: enemy.y, age: 0 });
      }
    } else if (phaseChanged) {
      enemy.shotIn = 0.28;
      enemy.volley = 0;
      state.events.push({ type: "phase", x: enemy.x, y: enemy.y });
    } else {
      state.events.push({ type: "hit", x: enemy.x, y: enemy.y });
    }
  }

  function launch(state, shots) {
    const speedScale = C.bulletScale(state.loop);
    for (const shot of shots) {
      if (state.hostile.length >= MAX_HOSTILE) break;
      const { x, y, angle, speed, color, r } = shot;
      state.hostile.push({
        x, y, px: x, py: y, r, color,
        vx: Math.cos(angle) * speed * speedScale, vy: Math.sin(angle) * speed * speedScale
      });
    }
  }

  function flight(state, dt) {
    for (const enemy of state.enemies) {
      enemy.age += dt;
      enemy.flash = Math.max(0, enemy.flash - dt);
      enemy.px = enemy.x;
      enemy.py = enemy.y;
      Object.assign(enemy, C.fly(enemy, state.ship, dt));
      enemy.shotIn -= dt;
      if (enemy.shotIn <= 0 && enemy.y > 25 && enemy.y < HEIGHT - 90) {
        const attack = C.enemyPattern(enemy, state.ship, state.stage);
        launch(state, attack.shots);
        enemy.shotIn = attack.delay;
      }
    }

    const boss = state.boss;
    if (state.scene !== "boss" || !boss) return;
    boss.age += dt;
    boss.flash = Math.max(0, boss.flash - dt);
    boss.px = boss.x;
    boss.py = boss.y;
    Object.assign(boss, C.bossPosition(boss, state.stage));
    boss.shotIn -= dt;
    if (boss.shotIn > 0) return;
    const attack = C.bossPattern(boss, state.ship, state.stage);
    if (attack.laser) {
      state.laser = attack.laser;
      state.events.push({ type: "charge" });
    }
    launch(state, attack.shots);
    boss.shotIn = attack.delay;
    boss.volley++;
  }

  function shoot(state) {
    const { ship } = state;
    if (state.friendly.length >= MAX_FRIENDLY) return;
    const specs = R.weaponStats(ship);
    const push = (x, y, angle, damage, kind, pierce) => {
      const speed = pierce ? 980 : 815;
      state.friendly.push({
        x, y, px: x, py: y, vx: Math.sin(angle) * speed, vy: -Math.cos(angle) * speed,
        r: pierce ? 4 + ship.power * 0.5 : 3, damage, kind, hit: pierce ? new Set() : null
      });
    };
    for (const angle of specs.lanes) push(ship.x, ship.y - 21, angle, specs.damage, ship.weapon, specs.pierce);
    if (ship.wings >= 1) push(ship.x - 30, ship.y - 3, -0.028, 10, "wing", false);
    if (ship.wings >= 2) push(ship.x + 30, ship.y - 3, 0.028, 10, "wing", false);
    state.cooldown = specs.cooldown;
    state.events.push({ type: "fire", weapon: ship.weapon });
  }

  function triggerBomb(state) {
    const result = R.bomb(state.ship, state.enemies, state.boss);
    if (!result) return;
    state.ship = result.ship;
    state.hostile = result.bullets;
    state.laser = null;
    state.events.push({ type: "bomb", x: state.ship.x, y: state.ship.y });
    for (const [enemy, hit] of result.enemies) applyDamage(state, enemy, hit);
    if (result.boss) applyDamage(state, state.boss, result.boss);
  }

  function hitShip(state) {
    const response = R.takeHit(state.ship);
    state.ship = response.ship;
    if (response.result === "immune") return;
    state.events.push({ type: response.result, x: state.ship.x, y: state.ship.y });
    if (response.result === "life") {
      state.ship.power = Math.max(1, state.ship.power - 1);
      state.chain = { count: 0, multiplier: 1, timer: 0 };
    }
    if (!state.ship.lives) {
      state.scene = "over";
      state.events.push({ type: "over" });
    }
  }

  function flyBullet(bullet, dt) {
    bullet.px = bullet.x;
    bullet.py = bullet.y;
    bullet.x += bullet.vx * dt;
    bullet.y += bullet.vy * dt;
    return bullet.y > -48 && bullet.y < HEIGHT + 48 && bullet.x > -44 && bullet.x < WIDTH + 44;
  }

  function fight(state, dt) {
    const targets = state.boss?.age >= 0.7 ? [state.boss, ...state.enemies] : state.enemies;
    state.friendly = state.friendly.filter(bullet => {
      if (!flyBullet(bullet, dt)) return false;
      for (const target of targets) {
        const hit = R.bulletDamage(bullet, target);
        if (!hit) continue;
        applyDamage(state, target, hit);
        if (!bullet.hit) return false;
        bullet.hit.add(target.id);
      }
      return true;
    });
    if (state.scene === "clear") {
      state.friendly = [];
      return;
    }

    state.hostile = state.hostile.filter(bullet => {
      if (!flyBullet(bullet, dt)) return false;
      if (!R.hitsCore(state.ship, bullet)) return true;
      hitShip(state);
      return false;
    });
    for (const enemy of targets) {
      if (enemy.hp > 0 && R.hitsCore(state.ship, enemy)) hitShip(state);
    }
    if (state.laser) {
      const laser = state.laser;
      laser.age += dt;
      if (laser.age >= laser.warning + laser.duration) state.laser = null;
      else if (laser.age >= laser.warning) {
        if (!laser.live) {
          laser.live = true;
          state.events.push({ type: "beam" });
        }
        if (state.ship.y >= laser.y && Math.abs(state.ship.x - laser.x) <= laser.width / 2 + R.CORE) hitShip(state);
      }
    }
  }

  function collect(state, dt) {
    state.items = state.items.filter(item => {
      item.age += dt;
      item.y += dt * 74;
      if (item.y > HEIGHT + 22) return false;
      const dx = state.ship.x - item.x;
      const dy = state.ship.y - item.y;
      if (dx * dx + dy * dy > 27 ** 2) return true;
      const points = item.kind === "star" ? addPoints(state, 1300, "star") : 0;
      state.ship = R.upgrade(state.ship, item.kind);
      state.events.push({ type: "pickup", ...item, points });
      return false;
    });
  }

  function update(state, input, dt) {
    state.events = [];
    if (state.scene === "over" || state.scene === "victory") return state.events;

    state.age += dt;
    state.ship.invulnerable = Math.max(0, state.ship.invulnerable - dt);
    Object.assign(state.ship, R.move(state.ship, input, dt));
    state.chain.timer = Math.max(0, state.chain.timer - dt);
    if (!state.chain.timer && state.chain.count) state.chain = { count: 0, multiplier: 1, timer: 0 };

    if (state.scene === "clear") {
      collect(state, dt);
      if (state.age >= 2.65) {
        if (state.next.victory) state.scene = "victory";
        else beginStage(state, state.next.stage, state.next.loop);
      }
      return state.events;
    }

    if (state.scene === "waves") {
      const { waves } = stageData(state);
      const step = R.nextWave(waves, state.wave, state.age);
      if (step === "spawn") {
        const wave = waves[state.wave++];
        for (const group of wave.groups) {
          state.pending.push(...C.formation(group).map(entry => ({ ...entry, at: wave.at + entry.delay })));
        }
        state.events.push({ type: "wave", wave: state.wave });
      } else if (step === "warning") {
        state.scene = "warning";
        state.age = 0;
        state.pending = [];
        state.enemies = [];
        state.hostile = [];
        state.events.push({ type: "warning" });
      }
      state.pending = state.pending.filter(entry => {
        if (state.age < entry.at) return true;
        spawnEnemy(state, entry);
        return false;
      });
    } else if (state.scene === "warning" && state.age >= 2.7) {
      spawnBoss(state);
    }

    state.cooldown = Math.max(0, state.cooldown - dt);
    if (input.fire && state.cooldown <= 0) shoot(state);
    if (input.bomb) triggerBomb(state);
    if (state.scene !== "clear") {
      flight(state, dt);
      fight(state, dt);
    }
    state.enemies = state.enemies.filter(enemy => enemy.hp > 0 && enemy.y < HEIGHT + 60);
    if (state.scene !== "over") collect(state, dt);
    return state.events;
  }

  const battle = { create, update, stageData, continueEndless };
  if (node) module.exports = battle;
  else root.StarBattle = battle;
})(globalThis);
