(function (root) {
  "use strict";

  const P = { ...root.BreakoutPhysics, ...root.BreakoutPaddle };
  const R = root.BreakoutRules;
  const L = root.BreakoutLevels;
  const cases = [];
  const noDrop = () => 0.99;
  const test = (group, title, run) => cases.push({ group, title, run });
  const assert = (condition, message = "结果与预期不符") => {
    if (!condition) throw new Error(message);
  };
  const close = (a, b, tolerance = 1e-5) => assert(Math.abs(a - b) < tolerance, `${a} ≈ ${b}`);
  const brick = (col, row, kind = "normal", hp = 1) => ({
    col, row, x: 100 + col * 58, y: 95 + row * 28, w: 52, h: 21, kind, hp, maxHp: hp, color: "mint",
  });

  function fixture(bricks, balls = []) {
    const state = R.createGame();
    Object.assign(state, {
      phase: "playing", bricks, balls,
      remaining: bricks.filter(item => item.kind !== "metal").length,
    });
    return state;
  }

  function ball(x, y, vx, vy, id = 100) {
    return { x, y, vx, vy, id, r: 6.5, combo: 0, offset: 0, attached: false, magnetic: false, hold: 0 };
  }

  test("碰撞与角度", "挡板左、中、右分别向左、正上、右出射，速度守恒", () => {
    const [left, middle, right] = [0, 50, 100].map(x => P.paddleBounce(x, 50, 100, 480));
    assert(left.vx < 0 && right.vx > 0);
    close(left.vx, -right.vx);
    close(middle.vx, 0);
    assert([left, middle, right].every(result => result.vy < 0));
    close(Math.hypot(left.vx, left.vy), 480);
    close(Math.hypot(middle.vx, middle.vy), 480);
    close(Math.hypot(right.vx, right.vy), 480);
  });

  test("碰撞与角度", "挡板外沿与水平速度均满足最小垂直分量", () => {
    for (const result of [P.paddleBounce(-999, 50, 100, 500), P.limitVertical(500, 0), P.limitVertical(-500, 0.5)]) {
      assert(Math.abs(result.vy) >= Math.hypot(result.vx, result.vy) * P.MIN_VERTICAL - 1e-8);
    }
    assert(P.limitVertical(500, 0.5).vy > 0, "应保留向下的垂直方向");
  });

  test("碰撞与角度", "高速横向运动擦撞侧壁后留在场内", () => {
    const b = ball(39, 300, -8400, -2500);
    const state = fixture([brick(0, 0)], [b]);
    R.step(state, 1 / 30, noDrop);
    assert(b.vx > 0 && b.x > b.r && b.x < R.WIDTH - b.r);
  });

  test("碰撞与角度", "同一子步同时触及顶墙和侧墙时双轴向场内出射", () => {
    const b = ball(29, 29, -4000, -4000);
    const state = fixture([brick(0, 0)], [b]);
    R.step(state, 1 / 120, noDrop);
    assert(b.vx > 0 && b.vy > 0 && b.x > b.r && b.y > b.r);
  });

  test("碰撞与角度", "可跨越整块砖厚度的高速球会命中且反射", () => {
    const target = brick(0, 0);
    const b = ball(125, 210, 0, -9000);
    const state = fixture([target], [b]);
    R.step(state, 1 / 40, noDrop);
    assert(target.hp === 0 && state.phase === "cleared" && b.vy > 0);
  });

  test("碰撞与角度", "高速下坠仍能击中挡板顶面，不会穿过或滞留", () => {
    const b = ball(432, 430, 0, 8500);
    const state = fixture([brick(0, 0)], [b]);
    R.step(state, 1 / 40, noDrop);
    assert(state.lives === 3 && b.vy < 0 && b.vx > 0);
    assert(b.y + b.r < state.paddle.y);
    assert(state.events.filter(event => event.type === "paddle").length === 1);
  });

  test("碰撞与角度", "跨砖缝的对称接触命中两块砖，按主轴只反弹一次", () => {
    const first = brick(0, 0);
    const second = brick(1, 0);
    const b = ball(155, 175, 0, -6900);
    const state = fixture([first, second], [b]);
    R.step(state, 1 / 54, noDrop);
    assert(first.hp === 0 && second.hp === 0 && b.vy > 0);
    close(b.vx, 0);
    close(b.vy, 6900);
  });

  test("碰撞与角度", "扫掠圆角不把落在扩展矩形角落的擦边路径误算为命中", () => {
    const target = { x: 10, y: 10, w: 8, h: 8 };
    const moving = { x: 6, y: 6, r: 5, vx: 2, vy: 0 };
    assert(P.sweepCircleRect(moving, target, 0.45) === null);
    assert(P.sweepCircleRect(moving, target, 1).t < 1);
  });

  test("砖块与计分", "三血加固砖逐次扣血，击破时才更新清除计数", () => {
    const armor = brick(0, 0, "armor", 3);
    const state = fixture([armor]);
    for (const hp of [2, 1, 0]) {
      R.hitBrick(state, armor, null, noDrop);
      assert(armor.hp === hp && state.remaining === Number(hp > 0));
    }
    assert(state.events.filter(event => event.broken).length === 1);
  });

  test("砖块与计分", "铁砖保持完好、反弹、不给分，也没有掉落", () => {
    const metal = brick(0, 0, "metal");
    const b = ball(125, 170, 0, -4500);
    const state = fixture([metal, brick(8, 0)], [b]);
    R.step(state, 1 / 30, () => 0);
    assert(metal.hp === 1 && b.vy > 0 && state.score === 0 && !state.capsules.length);
    assert(state.events.some(event => event.type === "metal"));
  });

  test("砖块与计分", "炸弹触发对角 3×3 与二级连锁，区域外幸存", () => {
    const seed = brick(1, 1, "bomb");
    const second = brick(2, 2, "bomb");
    const extended = brick(3, 3);
    const diagonal = brick(0, 0);
    const metal = brick(1, 2, "metal");
    const armor = brick(0, 1, "armor", 2);
    const outside = brick(4, 4);
    const state = fixture([seed, second, extended, diagonal, metal, armor, outside]);
    R.hitBrick(state, seed, null, noDrop);
    assert([seed, second, extended, diagonal].every(item => item.hp === 0));
    assert(metal.hp === 1 && armor.hp === 1 && outside.hp === 1 && state.remaining === 2);
    assert(state.events.filter(event => event.type === "blast").length === 2);
  });

  test("砖块与计分", "相邻两个爆炸可对共同加固砖各造成一次伤害", () => {
    const first = brick(0, 0, "bomb");
    const second = brick(1, 0, "bomb");
    const armor = brick(0, 1, "armor", 3);
    const state = fixture([first, second, armor]);
    R.hitBrick(state, first, null, noDrop);
    assert(armor.hp === 1 && state.remaining === 1);
  });

  test("砖块与计分", "连击倍率上升且封顶，回板清零", () => {
    const bricks = Array.from({ length: 5 }, (_, index) => brick(index, 0));
    const b = ball(400, 505, 0, 500);
    const state = fixture(bricks, [b]);
    for (const target of bricks.slice(0, 4)) R.hitBrick(state, target, b, noDrop);
    assert(state.score === 500 && state.combo === 4 && R.multiplier(999) === 5);
    R.step(state, 1 / 25, noDrop);
    assert(b.combo === 0 && state.combo === 0);
  });

  test("砖块与计分", "只有击破可破坏砖才按随机抽样生成胶囊", () => {
    const armor = brick(0, 0, "armor", 2);
    const state = fixture([armor]);
    R.hitBrick(state, armor, null, () => 0);
    assert(state.capsules.length === 0);
    R.hitBrick(state, armor, null, () => 0);
    assert(state.capsules.length === 1 && state.capsules[0].key === "expand");
  });

  test("道具", "三球分裂维持速度，反复分裂有九球上限", () => {
    const state = R.createGame();
    R.action(state);
    R.applyPowerup(state, "multi");
    assert(state.balls.length === 3 && new Set(state.balls.map(item => item.vx)).size === 3);
    for (const item of state.balls) close(Math.hypot(item.vx, item.vy), state.speed);
    R.applyPowerup(state, "multi");
    R.applyPowerup(state, "multi");
    assert(state.balls.length === 9 && new Set(state.balls.map(item => item.id)).size === 9);
  });

  test("道具", "挡板接胶囊、扩大、刷新持续时间并在到期后恢复", () => {
    const state = fixture([brick(0, 0)], [ball(670, 360, 90, -320)]);
    const original = state.paddle.w;
    state.capsules.push({ x: state.paddle.x, y: state.paddle.y - 12, key: "expand" });
    R.step(state, 0.04, noDrop);
    assert(state.paddle.w > original && state.capsules.length === 0);
    state.effects.expand = 1;
    R.applyPowerup(state, "expand");
    assert(state.effects.expand === 16);
    state.effects.expand = 0.001;
    R.step(state, 1 / 120, noDrop);
    assert(state.paddle.w === original);
  });

  test("道具", "火球穿透普通砖，撞到铁砖仍反射", () => {
    const normal = brick(0, 2);
    const metal = brick(0, 0, "metal");
    const b = ball(125, 205, 0, -5000);
    const state = fixture([normal, metal, brick(3, 0)], [b]);
    R.applyPowerup(state, "fire");
    R.step(state, 1 / 90, noDrop);
    assert(normal.hp === 0 && b.vy < 0);
    R.step(state, 1 / 100, noDrop);
    assert(metal.hp === 1 && b.vy > 0);
  });

  test("道具", "火球撞加固砖只扣一血，到期后普通砖恢复反弹", () => {
    const armor = brick(0, 2, "armor", 2);
    const normal = brick(4, 2);
    const b = ball(125, 205, 0, -5000);
    const state = fixture([armor, normal, brick(3, 0)], [b]);
    R.applyPowerup(state, "fire");
    R.step(state, 1 / 70, noDrop);
    assert(armor.hp === 1 && b.vy > 0);
    state.effects.fire = 0.001;
    Object.assign(b, { x: normal.x + 25, y: 205, vx: 0, vy: -5000 });
    R.step(state, 1 / 70, noDrop);
    assert(normal.hp === 0 && b.vy > 0);
  });

  test("道具", "激光两端双发、有间隔，射中最近的砖", () => {
    const first = brick(0, 0);
    const second = brick(0, 1);
    const state = fixture([first, second], [ball(680, 240, 10, -100)]);
    R.setPaddle(state, 173);
    R.applyPowerup(state, "laser");
    R.action(state);
    R.action(state);
    assert(state.shots.length === 2 && state.shots[0].x !== state.shots[1].x);
    R.step(state, 0.55, noDrop);
    assert(first.hp === 1 && second.hp === 0);
  });

  test("道具", "磁力吸附随板移动并可重新发射", () => {
    const b = ball(420, 510, 0, 630);
    const state = fixture([brick(0, 0)], [b]);
    R.applyPowerup(state, "magnet");
    R.step(state, 1 / 60, noDrop);
    assert(b.attached && b.magnetic && b.hold === 3);
    R.setPaddle(state, 600);
    close(b.x, 620);
    R.action(state);
    assert(!b.attached && b.vy < 0 && b.vx > 0);
  });

  test("道具", "磁力达到单球吸附时限时自动释放", () => {
    const state = R.createGame();
    R.action(state);
    const b = state.balls[0];
    Object.assign(b, { attached: true, magnetic: true, hold: 0.002 });
    R.applyPowerup(state, "magnet");
    R.step(state, 1 / 120, noDrop);
    assert(!b.attached && b.vy < 0);
  });

  test("道具", "额外生命增加一条且最多九条", () => {
    const state = R.createGame();
    R.applyPowerup(state, "life");
    assert(state.lives === 4);
    for (let index = 0; index < 20; index++) R.applyPowerup(state, "life");
    assert(state.lives === 9);
  });

  test("生命与关卡", "部分球落底不扣命，最后一球落底才扣一条", () => {
    const first = ball(100, 566, 10, 900);
    const second = ball(200, 470, 10, 900, 101);
    const state = fixture([brick(0, 0)], [first, second]);
    R.step(state, 1 / 60, noDrop);
    assert(state.balls.length === 1 && state.phase === "playing" && state.lives === 3);
    R.step(state, 1 / 8, noDrop);
    assert(state.balls.length === 1 && state.balls[0].attached && state.phase === "serve" && state.lives === 2);
    R.step(state, 1 / 8, noDrop);
    assert(state.lives === 2);
  });

  test("生命与关卡", "同子步多球同时落底，只扣一条命", () => {
    const state = fixture([brick(0, 0)], [ball(100, 570, 20, 700), ball(200, 567, 30, 900, 101)]);
    R.step(state, 1 / 60, noDrop);
    assert(state.phase === "serve" && state.lives === 2);
    assert(state.events.filter(event => event.type === "loss").length === 1);
  });

  test("生命与关卡", "失去最后一命时结束，重试恢复三命", () => {
    const state = fixture([brick(0, 0)], [ball(100, 570, 20, 700)]);
    state.lives = 1;
    state.score = 123;
    R.step(state, 1 / 60, noDrop);
    assert(state.phase === "over" && state.lives === 0);
    R.action(state);
    assert(state.phase === "serve" && state.lives === 3 && state.score === 0);
  });

  test("生命与关卡", "可破坏砖清空即通关，忽略尚存的铁砖", () => {
    const target = brick(0, 0);
    const metal = brick(1, 0, "metal");
    const state = fixture([target, metal], [ball(125, 155, 0, -8000)]);
    R.step(state, 1 / 120, noDrop);
    assert(state.phase === "cleared" && target.hp === 0 && metal.hp === 1);
  });

  test("生命与关卡", "最后一砖和最后一球同子步消失时优先判过关", () => {
    const target = brick(0, 0);
    const state = fixture([target], [ball(100, 570, 20, 700)]);
    state.shots.push({ x: target.x, y: target.y + target.h + 1 });
    R.step(state, 1 / 60, noDrop);
    assert(state.phase === "cleared" && state.lives === 3);
  });

  test("生命与关卡", "所有关卡的可破坏砖都有绕开金属砖的入口", () => {
    for (const { name, rows } of L.levels) {
      const width = rows[0].length;
      const visited = new Set();
      const queue = [[-1, -1]];
      // The gaps between adjacent steel bricks are narrower than the ball, including diagonals.
      for (let index = 0; index < queue.length; index++) {
        const [row, col] = queue[index];
        const key = `${row}/${col}`;
        if (row < -1 || row > rows.length || col < -1 || col > width ||
            visited.has(key) || rows[row]?.[col] === "x") continue;
        visited.add(key);
        queue.push([row + 1, col], [row - 1, col], [row, col + 1], [row, col - 1]);
      }
      rows.forEach((row, y) => [...row].forEach((tile, x) => {
        if (tile !== "." && tile !== "x") assert(visited.has(`${y}/${x}`), `${name}：第 ${y + 1} 行、第 ${x + 1} 列被金属砖围住`);
      }));
    }
  });

  test("生命与关卡", "六套不同阵形可直达，最后一关后进入加速二周目", () => {
    assert(L.levels.length >= 6 && new Set(L.levels.map(item => item.rows.join("/"))).size === L.levels.length);
    assert(L.levels.every(item => item.rows.every(row => row.length === 12 && /^[n23xb.]+$/.test(row))));
    const state = R.createGame(5);
    state.lives = 2;
    state.score = 12345;
    state.phase = "cleared";
    R.action(state);
    assert(state.round === 2 && state.level === 0 && state.speed > R.stageSpeed(0, 1));
    assert(state.speed > R.stageSpeed(5, 1) && state.score === 12345 && state.lives === 2);
  });

  const results = cases.map(({ group, title, run }) => {
    try {
      run();
      return { group, title, error: null };
    } catch (error) {
      return { group, title, error: error.message || String(error) };
    }
  });

  if (typeof document === "undefined") {
    for (const result of results) console.log(`${result.error ? "FAIL" : "PASS"} ${result.title}${result.error ? ` — ${result.error}` : ""}`);
    if (results.some(result => result.error)) process.exitCode = 1;
    return;
  }

  const summary = document.getElementById("summary");
  const failed = results.filter(result => result.error).length;
  summary.dataset.failed = String(failed);
  summary.textContent = `${results.length - failed} / ${results.length} 通过`;
  const output = document.getElementById("results");
  let previousGroup;
  let list;
  for (const result of results) {
    if (result.group !== previousGroup) {
      const heading = document.createElement("h2");
      heading.textContent = result.group;
      list = document.createElement("ol");
      output.append(heading, list);
      previousGroup = result.group;
    }
    const row = document.createElement("li");
    if (result.error) row.className = "fail";
    row.textContent = result.error ? `${result.title}：${result.error}` : result.title;
    list.append(row);
  }
})(globalThis);
