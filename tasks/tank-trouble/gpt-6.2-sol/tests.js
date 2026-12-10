(() => {
  "use strict";
  const { Maze, Pathfinding: BFS, Physics: P, Rules: R, Combat, AI } = globalThis.ShellCircuit;
  const results = [];
  function test(name, body) {
    try {
      body();
      results.push({ name, pass: true });
    } catch (error) {
      results.push({ name, pass: false, message: error.message });
    }
  }
  function assert(condition, message = "Unexpected result") {
    if (!condition) throw new Error(message);
  }
  function near(value, expected, tolerance = 0.04) {
    assert(Math.abs(value - expected) <= tolerance, `Expected ${expected}, got ${value}`);
  }
  function seeded(seed) {
    return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  }
  const vertical = { left: 50, right: 54, top: 0, bottom: 200 };
  const horizontal = { left: 0, right: 200, top: 50, bottom: 54 };
  const tank = (id, x, y) => ({ id, x, y, alive: true });
  const still = () => ({});
  const dt = 1 / 120;

  function match(goal = 0) {
    const duel = new Combat.Match([{ id: 0, kind: "human" }, { id: 1, kind: "human" }], goal, seeded(7413));
    duel.round = { phase: "live" };
    duel.maze.walls = [];
    duel.dropAt = Infinity;
    Object.assign(duel.tanks[0], { x: 130, y: 90, angle: 0 });
    Object.assign(duel.tanks[1], { x: 440, y: 300, angle: Math.PI });
    duel.drain();
    return duel;
  }

  test("Every maze is connected and contains loops (150 seeds across five sizes)", () => {
    for (const [cols, rows] of Maze.SIZES) {
      for (let seed = 1; seed <= 30; seed++) {
        const maze = Maze.generate(cols, rows, seeded(seed * 17351));
        assert(Array.from(BFS.search(maze.links, 0).distance).every(distance => distance >= 0), "Disconnected maze");
        const edges = maze.links.reduce((sum, cells) => sum + cells.length, 0) / 2;
        assert(edges > cols * rows - 1, "Expected loops");
      }
    }
  });

  test("Three spawns stay three grid steps apart and clear the wall hull", () => {
    for (const [cols, rows] of Maze.SIZES) {
      for (let seed = 1; seed <= 20; seed++) {
        const random = seeded(seed * 3733);
        const maze = Maze.generate(cols, rows, random);
        const starts = Maze.spawns(maze, 3, random);
        assert(starts.length === 3);
        for (const point of starts) {
          assert(point.angle >= 0 && point.angle < Math.PI * 2);
          for (const other of starts.filter(item => item !== point)) {
            assert(Math.abs(other.x - point.x) + Math.abs(other.y - point.y) >= Maze.CELL * 3);
          }
          for (let angle = 0; angle < Math.PI * 2; angle += 0.52) {
            assert(!P.cast(maze.walls, point, P.move({ x: 0, y: 0 }, P.unit(angle), 18), R.TANK_RADIUS));
          }
        }
      }
    }
  });

  test("BFS returns valid shortest paths and reports unreachable cells", () => {
    const links = [[1, 2], [0, 3], [0, 4], [1, 4], [2, 3], []];
    const tree = BFS.search(links, 0);
    assert(BFS.route(tree, 4).join() === "0,2,4");
    assert(tree.distance[3] === 2 && BFS.route(tree, 5).length === 0);
    const maze = Maze.generate(11, 7, seeded(13));
    const route = BFS.route(BFS.search(maze.links, 0), 76);
    assert(route[0] === 0 && route.at(-1) === 76 && route.length > 1);
    for (let i = 1; i < route.length; i++) assert(maze.links[route[i - 1]].includes(route[i]));
  });

  test("Vertical face reflects only horizontal velocity", () => {
    const result = P.advance([vertical], { x: 20, y: 30 }, { x: 100, y: 35 }, 0.5, 2);
    assert(result.bounces === 1);
    near(result.velocity.x, -100); near(result.velocity.y, 35); near(result.point.x, 26); near(result.point.y, 47.5);
  });

  test("Horizontal face reflects only vertical velocity", () => {
    const result = P.advance([horizontal], { x: 30, y: 20 }, { x: 35, y: 100 }, 0.5, 2);
    assert(result.bounces === 1);
    near(result.velocity.x, 35); near(result.velocity.y, -100); near(result.point.x, 47.5); near(result.point.y, 26);
  });

  test("A fast projectile cannot tunnel through a thin wall or hit beyond it", () => {
    const shot = { owner: 0, age: 0.2, radius: 2 };
    const behind = tank(1, 72, 30);
    const result = P.advance([vertical], { x: 10, y: 30 }, { x: 18000, y: 0 }, 0.008, shot.radius, {
      target: (from, to, elapsed, duration) => R.firstTarget(from, to, elapsed, duration, shot, [behind])
    });
    assert(result.bounces === 1 && result.point.x < 48 && !result.impact);
  });

  test("Equal-time orthogonal contacts reverse both components", () => {
    const result = P.advance([vertical, horizontal], { x: 20, y: 20 }, { x: 100, y: 100 }, 0.48, 2);
    assert(result.bounces === 1, "Contact repeated at the corner");
    near(result.velocity.x, -100); near(result.velocity.y, -100);
    near(result.point.x, 28); near(result.point.y, 28);
  });

  test("A wall endpoint uses its circular contact normal and preserves speed", () => {
    const end = { left: 50, right: 58, top: 50, bottom: 120 };
    const result = P.advance([end], { x: 23, y: 47 }, { x: 100, y: 0 }, 0.45, 5);
    assert(result.bounces === 1 && result.velocity.x < 0 && result.velocity.y < 0);
    near(Math.hypot(result.velocity.x, result.velocity.y), 100);
  });

  test("A tank slides along a wall and can back away from a corner", () => {
    const start = { x: 30, y: 10 };
    const next = P.slide([vertical, horizontal], start, { x: 30, y: 35 }, R.TANK_RADIUS);
    near(next.x, 34); near(next.y, 34);
    const back = P.slide([vertical, horizontal], next, { x: -9, y: -9 }, R.TANK_RADIUS);
    near(back.x, 25); near(back.y, 25);
  });

  test("A muzzle pressed against a wall releases the shell on the near side", () => {
    const muzzle = P.muzzle([vertical], { x: 34, y: 76 }, 0, 23, 3.3);
    assert(muzzle.x < 46.7);
    const result = P.advance([vertical], muzzle, { x: 345, y: 0 }, dt, 3.3);
    assert(result.bounces === 1 && result.point.x < muzzle.x);
  });

  test("Five live normal shells reserve the owner's magazine only", () => {
    const list = Array.from({ length: 5 }, () => ({ kind: "shell", owner: 0, age: 1 }));
    list.push({ kind: "gatling", owner: 0, age: 0 });
    assert(!R.canFire(list, 0) && R.canFire(list, 1));
    list[0].age = 9;
    assert(R.canFire(list, 0) && R.shellCount(list, 0) === 4);
    list[1].spent = true;
    assert(R.shellCount(list, 0) === 3);
  });

  test("Live combat enforces the normal cap and expires shells after nine seconds", () => {
    const duel = match();
    for (let i = 0; i < 6; i++) {
      duel.tanks[0].cooldown = 0;
      duel.arm(duel.tanks[0], { fire: true });
    }
    assert(duel.projectiles.length === 5);
    duel.updateProjectiles(8.99);
    assert(duel.projectiles.length === 5);
    duel.updateProjectiles(0.011);
    assert(duel.projectiles.length === 0 && R.canFire(duel.projectiles, 0));
  });

  test("Owner grace suppresses self-hits while opponents can be hit immediately", () => {
    const own = tank(0, 100, 40);
    const opponent = tank(1, 100, 40);
    const shot = { owner: 0, age: 0.02, radius: 3.3 };
    assert(!R.firstTarget({ x: 75, y: 40 }, { x: 120, y: 40 }, 0, 0.05, shot, [own]));
    assert(R.firstTarget({ x: 75, y: 40 }, { x: 120, y: 40 }, 0, 0.05, shot, [own, opponent]).tank === opponent);
  });

  test("Owner becomes vulnerable at 90 ms, including inside a simulated step", () => {
    const own = tank(0, 100, 40);
    const shot = { owner: 0, age: 0.08, radius: 3.3 };
    const hit = R.firstTarget({ x: 92, y: 40 }, { x: 104, y: 40 }, 0, 0.02, shot, [own]);
    assert(hit?.tank === own); near(hit.t, 0.5, 1e-8);
  });

  test("A returning shell can destroy its shooter after grace ends", () => {
    const duel = match();
    duel.maze.walls = [{ left: 186, right: 194, top: 0, bottom: 150 }];
    duel.launch(duel.tanks[0], "shell", 0);
    for (let i = 0; i < 40; i++) duel.step(dt, still);
    assert(!duel.tanks[0].alive && duel.round.phase === "aftermath");
  });

  test("Last survivor has 2.5 seconds before receiving a point", () => {
    const tanks = [tank(0, 0, 0), { ...tank(1, 0, 0), alive: false }];
    const aftermath = R.checkRound({ phase: "live" }, tanks, 4);
    near(aftermath.deadline, 6.5);
    assert(R.checkRound(aftermath, tanks, 6.499) === null);
    assert(R.checkRound(aftermath, tanks, 6.5).winner === 0);
  });

  test("A residual reflected shell kills the last survivor; no point is awarded", () => {
    const duel = match();
    duel.maze.walls = [{ left: 186, right: 194, top: 0, bottom: 150 }];
    duel.launch(duel.tanks[0], "shell", 0);
    duel.destroy(duel.tanks[1]);
    duel.step(dt, still);
    assert(duel.round.phase === "aftermath");
    for (let i = 0; i < 150; i++) duel.step(dt, still);
    assert(duel.round.phase === "aftermath" && !duel.tanks[0].alive);
    for (let i = 0; i < 155; i++) duel.step(dt, still);
    assert(duel.round.phase === "result" && duel.round.winner === null && duel.scores.every(score => score === 0));
  });

  test("A simultaneous wipeout waits before declaring a draw", () => {
    const duel = match();
    duel.tanks.forEach(driver => duel.destroy(driver));
    duel.step(dt, still);
    assert(duel.round.phase === "aftermath");
    assert(R.checkRound(duel.round, duel.tanks, duel.round.deadline).winner === null);
  });

  test("First-to-five and first-to-ten end the match at their targets", () => {
    for (const goal of [5, 10]) {
      const duel = match(goal);
      duel.scores[0] = goal - 1;
      duel.destroy(duel.tanks[1]);
      duel.step(dt, still);
      for (let i = 0; i < 310; i++) duel.step(dt, still);
      assert(duel.round.matchOver && duel.round.winner === 0 && duel.scores[0] === goal);
    }
  });

  test("Laser previews four bounces and fires on the same trajectory", () => {
    const duel = match();
    duel.maze.walls = [
      { left: 0, right: 8, top: 0, bottom: 480 }, { left: 515, right: 523, top: 0, bottom: 480 },
      { left: 0, right: 523, top: 0, bottom: 8 }, { left: 0, right: 523, top: 472, bottom: 480 }
    ];
    Object.assign(duel.tanks[1], { x: 300, y: 90 });
    const guide = Combat.laserPath(duel.maze.walls, duel.tanks[0]);
    assert(guide.length === 6);
    duel.fireLaser(duel.tanks[0]);
    assert(!duel.tanks[1].alive);
    assert(JSON.stringify(duel.drain().find(event => event.type === "laser").points) === JSON.stringify(guide));
  });

  test("Seeker activates after a delay and can target its owner", () => {
    const duel = match();
    const shot = duel.launch(duel.tanks[0], "homing", 0);
    shot.x = 190;
    shot.angle = Math.PI / 2;
    shot.age = 0.47;
    duel.steerMissile(shot, dt);
    assert(!shot.armed);
    shot.age = 0.49;
    duel.steerMissile(shot, dt);
    assert(shot.armed && shot.angle > Math.PI / 2, "Expected seeker to turn towards its owner");
  });

  test("Frag bomb creates fourteen rebounding shards by remote trigger or fuse", () => {
    for (const automatic of [false, true]) {
      const duel = match();
      const owner = duel.tanks[0];
      owner.weapon = "frag";
      duel.arm(owner, { press: true });
      const shot = owner.remote;
      shot.age = automatic ? 2.999 : 0.4;
      if (automatic) duel.updateProjectiles(dt);
      else {
        owner.cooldown = 0;
        duel.arm(owner, { press: true });
      }
      assert(shot.spent && duel.projectiles.filter(item => item.kind === "shard").length === 14);
    }
  });

  test("Gatling automatically fires a 13-shot burst outside the normal magazine", () => {
    const duel = match();
    const owner = duel.tanks[0];
    owner.weapon = "gatling";
    duel.arm(owner, { press: true });
    for (let i = 0; i < 150; i++) duel.step(dt, still);
    assert(duel.projectiles.filter(item => item.kind === "gatling").length === 13);
    assert(R.shellCount(duel.projectiles, 0) === 0);
  });

  test("Mine arms after a short delay and can kill its owner during aftermath", () => {
    const duel = match();
    duel.tanks[0].weapon = "mine";
    duel.arm(duel.tanks[0], { press: true });
    duel.destroy(duel.tanks[1]);
    for (let i = 0; i < 58; i++) duel.step(dt, still);
    assert(duel.tanks[0].alive);
    for (let i = 0; i < 260; i++) duel.step(dt, still);
    assert(!duel.tanks[0].alive && duel.round.winner === null);
  });

  test("The next round changes dimensions and keeps scores", () => {
    const duel = match();
    duel.scores[0] = 2;
    const previous = duel.maze;
    duel.nextRound();
    assert(duel.scores[0] === 2 && duel.number === 2 && duel.maze.cols !== previous.cols);
    assert(duel.round.phase === "ready" && duel.projectiles.length === 0);
  });

  test("An AI driver moves through the maze and fires in a seeded duel", () => {
    const duel = new Combat.Match([{ id: 0, kind: "human" }, { id: 1, kind: "ai", skill: "hard" }], 0, seeded(3113));
    const bot = duel.tanks[1];
    const entered = new Set();
    let fired = false;
    for (let i = 0; i < 3000; i++) {
      duel.step(dt, (driver, state, live) => driver.kind === "ai" ? AI.driver(driver, state, live) : still());
      entered.add(Maze.cellAt(duel.maze, duel.tanks[1]));
      fired ||= duel.drain().some(event => event.type === "fire");
      if (fired && entered.size >= 3) break;
    }
    assert(bot !== undefined && entered.size >= 3 && fired, "AI did not traverse enough cells and shoot");
  });

  const passed = results.filter(result => result.pass).length;
  const summary = `${passed}/${results.length} checks passed.`;
  if (typeof document === "undefined") {
    for (const result of results) console.log(`${result.pass ? "PASS" : "FAIL"} ${result.name}${result.pass ? "" : ` — ${result.message}`}`);
    console.log(summary);
    if (passed !== results.length) process.exitCode = 1;
    return;
  }
  const list = document.getElementById("results");
  for (const result of results) {
    const item = document.createElement("li");
    item.dataset.pass = result.pass;
    item.textContent = `${result.pass ? "✓" : "✗"} ${result.name}${result.pass ? "" : ` — ${result.message}`}`;
    list.append(item);
  }
  document.getElementById("summary").textContent = summary;
})();
