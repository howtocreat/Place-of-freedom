(() => {
  "use strict";
  const node = typeof module === "object" && module.exports;
  const R = node ? require("./rules.js") : StarRules;
  const C = node ? require("./campaign.js") : StarCampaign;
  const B = node ? require("./battle.js") : StarBattle;
  const results = [];
  const input = { x: 0, y: 0, fire: false, bomb: false };
  const dt = 1 / 120;
  const step = (state, extra) => B.update(state, { ...input, ...extra }, dt);
  const assert = (answer, message = "Assertion failed") => { if (!answer) throw new Error(message); };
  const equal = (actual, expected) => assert(actual === expected, "Expected " + expected + ", got " + actual);
  const near = (actual, expected) => assert(Math.abs(actual - expected) < 0.000001);
  const ship = () => B.create(1).ship;
  const threat = (x, y, r = 4) => ({ x, y, px: x, py: y, r, vx: 0, vy: 0, color: "#fff" });
  const bolt = (x, y, damage, pierce = false) => ({
    x, y, px: x, py: y, vx: 0, vy: 0, r: 3, damage, hit: pierce ? new Set() : null
  });
  const enemy = (hp, id = 50, x = 240) => ({
    id, hp, maxHp: hp, r: 15, type: "sniper", color: "#fff", score: 250, age: 2.3,
    x, y: 161, origin: x - 33 * Math.sin(2.3 * 1.23), shotIn: 9, flash: 0
  });
  function bossBattle(stage) {
    const state = B.create(1);
    state.stage = stage;
    state.scene = "warning";
    state.age = 2.7;
    step(state);
    state.boss.age = 1;
    state.boss.shotIn = 9;
    Object.assign(state.boss, C.bossPosition(state.boss, stage));
    return state;
  }

  function test(en, zh, run) {
    try { run(); results.push({ en, zh }); }
    catch (error) { results.push({ en, zh, error: error.message }); }
  }

  test("Ship clamps at all four arena boundaries", "战机限制在四边以内", () => {
    const low = R.keepInArena(-999, -999);
    const high = R.keepInArena(999, 999);
    equal(low.x, 22); equal(low.y, 28);
    equal(high.x, 458); equal(high.y, 635);
  });
  test("Diagonal movement retains cardinal speed", "对角移动与直线移动等速", () => {
    const start = ship();
    const moved = R.move(start, { x: -1, y: -1 }, 0.1);
    near(Math.hypot(moved.x - start.x, moved.y - start.y), 31);
  });
  test("Pointer movement is speed-limited and stops at the target", "指针跟随有限速且到点即停", () => {
    const start = ship();
    const moved = R.move(start, { x: 0, y: 0, target: { x: start.x + 130, y: start.y } }, 0.1);
    equal(moved.x, start.x + 59);
    equal(R.move(start, { x: 0, y: 0, target: { x: start.x + 1, y: start.y } }, 0.1).x, start.x + 1);
  });
  test("Core contact counts exactly at radius; near misses graze safely", "核心严格按半径判定，擦边安全", () => {
    const p = ship();
    assert(R.hitsCore(p, threat(p.x + R.CORE + 4, p.y)));
    assert(!R.hitsCore(p, threat(p.x + R.CORE + 4.01, p.y)));
    assert(!R.hitsCore(p, threat(p.x + 25, p.y + 12)));
  });
  test("Moving bullets detect a swept hit through the core", "子弹跨步穿过核心时命中", () => {
    const p = ship();
    assert(R.hitsCore(p, { ...threat(p.x + 20, p.y), px: p.x - 20 }));
  });
  test("Ship loses exactly one life and starts two seconds of immunity", "中弹只损失一命并进入两秒无敌", () => {
    const hit = R.takeHit(ship());
    equal(hit.ship.lives, 2);
    equal(hit.ship.invulnerable, 2);
  });
  test("Shield absorbs a bullet and leaves lives intact", "护盾吸收一发子弹，命数不变", () => {
    const state = B.create(1);
    state.ship.shield = true;
    state.hostile.push(threat(state.ship.x, state.ship.y));
    assert(step(state).some(e => e.type === "shield"));
    equal(state.ship.shield, false);
    equal(state.ship.lives, 3);
    equal(state.hostile.length, 0);
  });
  test("Shield absorbs a body collision as well", "护盾也可吸收敌机碰撞", () => {
    const state = B.create(1);
    state.ship = { ...state.ship, y: 161, shield: true };
    state.enemies.push(enemy(100));
    assert(step(state).some(e => e.type === "shield"));
    equal(state.ship.lives, 3);
  });
  test("I-frames reject simultaneous and later hits until expiry", "无敌帧拒绝同帧与随后命中，过期恢复", () => {
    const state = B.create(1);
    const incoming = () => threat(state.ship.x, state.ship.y);
    state.hostile.push(incoming(), incoming());
    step(state);
    state.hostile.push(incoming());
    step(state);
    equal(state.ship.lives, 2);
    state.ship.invulnerable = dt / 2;
    state.hostile.push(incoming());
    step(state);
    equal(state.ship.lives, 1);
  });
  test("Friendly bolt subtracts HP; the killing shot scores once", "己方子弹扣血，击毁只计分一次", () => {
    const state = B.create(1);
    const target = enemy(50);
    state.enemies.push(target);
    state.friendly.push(bolt(target.x, target.y, 22));
    step(state);
    equal(target.hp, 28);
    equal(state.score, 0);
    state.friendly.push(bolt(target.x, target.y, 32), bolt(target.x, target.y, 32));
    step(state);
    equal(state.enemies.length, 0);
    equal(state.score, 250);
    equal(state.chain.count, 1);
  });
  test("A piercing bolt damages each overlapping enemy only once", "贯穿弹对每架重叠敌机只结算一次", () => {
    const state = B.create(1);
    state.enemies.push(enemy(55), enemy(56, 51));
    state.friendly.push(bolt(240, 161, 22, true));
    step(state); step(state);
    equal(state.enemies[0].hp, 33);
    equal(state.enemies[1].hp, 34);
  });
  test("Bomb wipes distant bullets and damages or destroys every live enemy", "炸弹清除远处敌弹并重创全部存活敌机", () => {
    const state = B.create(1);
    const heavy = enemy(160);
    state.enemies.push(heavy, enemy(70, 51, 360));
    state.hostile.push(threat(60, 45), threat(420, 400), threat(122, 602));
    assert(step(state, { bomb: true }).some(e => e.type === "bomb"));
    equal(state.ship.bombs, 1); equal(state.hostile.length, 0);
    equal(heavy.hp, 25); equal(state.enemies.length, 1);
    assert(state.ship.invulnerable > 0.9);
  });
  test("An empty bomb rack leaves the fight untouched", "炸弹耗尽时不会生效", () => {
    const state = B.create(1);
    state.ship.bombs = 0;
    state.enemies.push(enemy(250));
    state.hostile.push(threat(50, 50));
    assert(!step(state, { bomb: true }).some(e => e.type === "bomb"));
    equal(state.ship.bombs, 0); equal(state.hostile.length, 1); equal(state.enemies[0].hp, 250);
  });
  test("Power reaches level four and the red mode reaches five lanes", "火力封顶四级，红弹达五向", () => {
    let p = ship();
    equal(R.weaponStats(p).lanes.length, 1);
    for (let i = 0; i < 7; i++) p = R.upgrade(p, "red");
    equal(p.power, 4); equal(R.weaponStats(p).lanes.length, 5);
  });
  test("Blue capsule switches weapon and shares the firepower level", "蓝胶囊切换武器并共享等级", () => {
    const blue = R.upgrade(R.upgrade(ship(), "red"), "blue");
    equal(blue.power, 3); equal(blue.weapon, "blue");
    assert(R.weaponStats(blue).pierce);
    assert(R.weaponStats(blue).damage > R.weaponStats({ ...blue, weapon: "red" }).damage);
  });
  test("Wing squad caps at two and both wingmen fire", "僚机最多两架且同时开火", () => {
    const state = B.create(1);
    for (let i = 0; i < 4; i++) state.ship = R.upgrade(state.ship, "W");
    equal(state.ship.wings, 2);
    step(state, { fire: true });
    equal(state.friendly.filter(shot => shot.kind === "wing").length, 2);
  });
  test("Bomb capsule adds one reserve to the rack", "炸弹胶囊补充一枚储备", () => {
    const state = B.create(1);
    state.items.push({ kind: "B", x: state.ship.x, y: state.ship.y, age: 0 });
    assert(step(state).some(e => e.type === "pickup"));
    equal(state.ship.bombs, 3);
  });
  test("Star core scores and refreshes the existing chain", "星核加分并延续当前连击", () => {
    const state = B.create(1);
    state.chain = { count: 7, timer: 0.1, multiplier: 2 };
    state.items.push({ kind: "star", x: state.ship.x, y: state.ship.y, age: 0 });
    step(state);
    equal(state.chain.count, 7); equal(state.score, 2600); equal(state.chain.timer, R.COMBO_TIME);
  });
  test("A chain times out without another kill or star", "没有续连时连击按时消失", () => {
    const state = B.create(1);
    state.chain = { count: 7, timer: dt / 2, multiplier: 2 };
    step(state);
    equal(state.chain.count, 0);
    equal(state.chain.multiplier, 1);
  });
  test("Wave timing spawns a formation and queues a warning after the last wave", "波次按时间出场，末波之后触发警报", () => {
    const state = B.create(1);
    state.age = 0.795;
    assert(step(state).some(e => e.type === "wave"));
    equal(state.enemies.length, 1);
    assert(state.pending.length >= 4);
    const { waves } = B.stageData(state);
    state.wave = waves.length;
    state.age = waves.at(-1).at + 5.5;
    assert(step(state).some(e => e.type === "warning"));
    equal(state.scene, "warning");
  });
  test("Boss enters phase II on the exact half-health threshold", "Boss 在半血阈值准确进入二阶段", () => {
    const state = bossBattle(0);
    const boss = state.boss;
    state.friendly.push(bolt(boss.x, boss.y, boss.hp / 2));
    assert(step(state).some(e => e.type === "phase"));
    equal(boss.hp, boss.maxHp / 2); equal(boss.phase, 2);
    state.friendly.push(bolt(boss.x, boss.y, 1));
    assert(!step(state).some(e => e.type === "phase"));
  });
  test("Killing a boss clears hostile projectiles and unlocks the next stage", "击杀 Boss 清除敌弹并进入下一关", () => {
    const state = bossBattle(0);
    state.friendly.push(bolt(state.boss.x, state.boss.y, state.boss.hp));
    state.hostile.push(threat(50, 50));
    const events = step(state);
    assert(events.some(e => e.type === "clear"));
    equal(state.cleared, 1); equal(state.hostile.length, 0);
    equal(state.friendly.length, 0);
    state.age = 2.65;
    step(state);
    equal(state.scene, "waves"); equal(state.stage, 1);
  });
  test("Crown laser warns before applying core damage", "蚀冠主炮先预警，再对核心结算伤害", () => {
    const state = bossBattle(2);
    state.boss.phase = 2;
    state.boss.shotIn = 0;
    assert(step(state).some(e => e.type === "charge"));
    equal(state.laser.x, state.ship.x);
    assert(!state.laser.live);
    equal(state.ship.lives, 3);
    state.laser.age = state.laser.warning - dt / 2;
    assert(step(state).some(e => e.type === "beam"));
    equal(state.ship.lives, 2);
  });
  test("Bomb also interrupts an active boss beam and damages the boss", "炸弹可打断主炮并扣除 Boss 血量", () => {
    const state = bossBattle(2);
    state.laser = { x: state.ship.x, y: 100, width: 45, age: 1.2, warning: 1, duration: 0.6, live: true };
    step(state, { bomb: true });
    equal(state.laser, null);
    equal(state.boss.hp, state.boss.maxHp - 260);
    equal(state.ship.lives, 3);
  });
  test("Third boss grants campaign victory and preserves resources into loop two", "击破第三个 Boss 解锁二周目并保留资源", () => {
    const state = bossBattle(2);
    state.cleared = 2;
    state.ship.bombs = 4;
    state.friendly.push(bolt(state.boss.x, state.boss.y, state.boss.hp));
    step(state);
    state.age = 2.65;
    step(state);
    equal(state.scene, "victory"); equal(state.cleared, 3);
    assert(B.continueEndless(state));
    equal(state.loop, 1); equal(state.stage, 0); equal(state.ship.bombs, 4);
    assert(!B.continueEndless(state));
  });
  test("Endless speeds up hostile bullets and doubles scores", "无尽模式提升弹速并使得分翻倍", () => {
    const base = bossBattle(0);
    const loop = bossBattle(0);
    loop.loop = 1;
    base.boss.shotIn = loop.boss.shotIn = 0;
    step(base); step(loop);
    near(Math.hypot(loop.hostile[0].vx, loop.hostile[0].vy) / Math.hypot(base.hostile[0].vx, base.hostile[0].vy), 1.14);
    equal(R.award({ count: 5 }, 500, 1).points, R.award({ count: 5 }, 500, 0).points * 2);
  });
  test("Later loops roll over without ending the run", "后续无尽周目自动循环", () => {
    const next = R.afterBoss(2, 5, 3);
    equal(next.stage, 0); equal(next.loop, 6); equal(next.victory, false);
  });

  const passes = results.filter(result => !result.error).length;
  if (node) {
    for (const result of results) console.log((result.error ? "FAIL " : "PASS ") + result.en + (result.error ? " — " + result.error : ""));
    console.log(passes + "/" + results.length + " passed");
    if (passes !== results.length) process.exitCode = 1;
  } else {
    const chinese = new URLSearchParams(location.search).get("lang") === "zh-CN";
    const suffix = chinese ? "?lang=zh-CN" : "";
    document.documentElement.lang = chinese ? "zh-CN" : "en";
    const id = name => document.getElementById(name);
    if (chinese) {
      document.title = "星陨 · 战斗测试";
      id("title").textContent = "战斗测试";
      id("back").textContent = "返回星陨";
    }
    id("back").href = "index.html" + suffix;
    id("summary").textContent = passes + " / " + results.length + (chinese ? " 通过" : " passed");
    for (const result of results) {
      const row = document.createElement("li");
      const label = document.createElement("strong");
      row.className = result.error ? "failed" : "passed";
      label.textContent = result.error ? (chinese ? "失败" : "FAIL") : (chinese ? "通过" : "PASS");
      row.append(label, (chinese ? result.zh : result.en) + (result.error ? " — " + result.error : ""));
      id("results").append(row);
    }
  }
})();
