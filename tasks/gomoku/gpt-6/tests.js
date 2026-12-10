(() => {
  "use strict";

  const { BLACK, WHITE, EMPTY, CELLS, CENTER, index, label } = Gomoku.Board;
  const { FREE, RESTRICTED, Game, assess } = Gomoku.Rules;
  const { choose } = Gomoku.Search;
  const { KIND } = Gomoku.Patterns;
  const { Position } = Gomoku.Candidates;

  const tests = [];
  const test = (name, run) => tests.push({ name, run });
  const check = (condition, message = "断言失败") => {
    if (!condition) throw new Error(message);
  };
  const equal = (actual, expected) => check(actual === expected, `预期 ${expected}，得到 ${actual}`);
  const at = ([x, y]) => index(x, y);

  function setup(black = [], white = []) {
    const board = new Uint8Array(CELLS);
    for (const point of black) board[at(point)] = BLACK;
    for (const point of white) board[at(point)] = WHITE;
    return board;
  }

  function playLine(dx, dy) {
    const game = new Game();
    for (let i = 0; i < 5; i++) {
      equal(game.play(5 + i * dx, 7 + i * dy).reason, undefined);
      if (i < 4) game.play(2 * i, 0);
    }
    equal(game.result?.winner, BLACK);
    equal(game.result?.chains[0].length, 5);
    equal(game.play(0, 1).reason, "finished");
  }

  for (const [name, dx, dy] of [["横向", 1, 0], ["竖向", 0, 1],
    ["右下斜向", 1, 1], ["右上斜向", 1, -1]]) {
    test(`${name}五连获胜，终局拒绝落子`, () => playLine(dx, dy));
  }

  test("越界、非整数和重复落子都不消耗回合", () => {
    const game = new Game();
    for (const [x, y] of [[-1, 7], [15, 7], [0, 15], [0.5, 7]]) {
      equal(game.play(x, y).reason, "bounds");
    }
    game.playAt(CENTER);
    equal(game.playAt(CENTER).reason, "occupied");
    equal(game.turn, WHITE);
    equal(game.history.length, 1);
  });

  test("双方悔棋恢复黑方回合、落点和历史", () => {
    const game = new Game();
    game.play(7, 7);
    game.play(8, 7);
    equal(game.undo(2), 2);
    equal(game.turn, BLACK);
    equal(game.history.length, 0);
    check(game.board.every(value => value === EMPTY));
  });

  test("终局悔棋清除结果并恢复获胜方回合", () => {
    const game = new Game();
    for (let i = 0; i < 4; i++) {
      game.play(5 + i, 7);
      game.play(2 * i, 0);
    }
    game.play(9, 7);
    equal(game.undo(), 1);
    equal(game.result, null);
    equal(game.turn, BLACK);
    equal(game.board[index(9, 7)], EMPTY);
  });

  test("225 手无连五时判和，悔棋恢复最后一手", () => {
    const game = new Game();
    const points = [[], []];
    for (let y = 0; y < 15; y++) {
      for (let x = 0; x < 15; x++) {
        points[Math.floor(((x + 2 * y) % 4) / 2)].push(index(x, y));
      }
    }
    const moves = [...points[0], ...points[1]];
    for (let turn = 0; turn < CELLS; turn++) {
      const point = moves[(turn % 2) * points[0].length + (turn >> 1)];
      equal(game.playAt(point).reason, undefined);
    }
    equal(game.result?.winner, EMPTY);
    equal(game.undo(), 1);
    equal(game.result, null);
    equal(game.turn, BLACK);
  });

  test("自由规则长连获胜，禁手黑长连拒绝，白长连获胜", () => {
    const stones = [[4, 7], [5, 7], [6, 7], [8, 7], [9, 7]];
    equal(assess(setup(stones), CENTER, BLACK, RESTRICTED).reason, "overline");
    equal(assess(setup(stones), CENTER, BLACK, FREE).win, true);
    equal(assess(setup([], stones), CENTER, WHITE, RESTRICTED).win, true);
  });

  const doubleThree = [[6, 7], [8, 7], [7, 6], [7, 8]];
  const doubleFour = [[4, 7], [5, 7], [6, 7], [7, 4], [7, 5], [7, 6]];
  const fourThree = [[4, 7], [5, 7], [6, 7], [7, 5], [7, 6]];
  const wall = [[3, 7]];

  test("黑方交叉双活三、交叉双四均为禁手", () => {
    equal(assess(setup(doubleThree), CENTER, BLACK, RESTRICTED).reason, "doubleThree");
    equal(assess(setup(doubleFour), CENTER, BLACK, RESTRICTED).reason, "doubleFour");
  });

  test("同轴两组四为禁手，单一活四的双端仍只算一组", () => {
    const split = [[3, 7], [5, 7], [6, 7], [9, 7]];
    equal(assess(setup(split), CENTER, BLACK, RESTRICTED).reason, "doubleFour");
    equal(assess(setup([[4, 7], [5, 7], [6, 7]]), CENTER, BLACK, RESTRICTED).reason, null);
  });

  test("三只能延伸至长连禁点时不计真活三", () => {
    const fake = [...doubleThree, [9, 3], [9, 4], [9, 5], [9, 6], [9, 8]];
    const profile = assess(setup(fake, [[4, 7]]), CENTER, BLACK, RESTRICTED);
    check(profile.openThree >= 2);
    equal(profile.reason, null);
  });

  test("三只能延伸至四四禁点时不计真活三", () => {
    const fake = [...doubleThree, [9, 4], [9, 5], [9, 6]];
    const profile = assess(setup(fake, [[4, 7]]), CENTER, BLACK, RESTRICTED);
    check(profile.openThree >= 2);
    equal(profile.reason, null);
  });

  test("合法恰好五优先于双四，同步长连优先于恰好五", () => {
    const exactFive = [[3, 7], [4, 7], [5, 7], [6, 7], [7, 4], [7, 5], [7, 6],
      [4, 4], [5, 5], [6, 6]];
    equal(assess(setup(exactFive), CENTER, BLACK, RESTRICTED).reason, null);
    equal(assess(setup(exactFive), CENTER, BLACK, RESTRICTED).win, true);
    exactFive.push([7, 8], [7, 9]);
    equal(assess(setup(exactFive), CENTER, BLACK, RESTRICTED).reason, "overline");
  });

  test("黑棋禁手点击保留空点和黑方回合", () => {
    const game = new Game(RESTRICTED);
    game.board.set(setup(doubleThree));
    equal(game.playAt(CENTER).reason, "doubleThree");
    equal(game.board[CENTER], EMPTY);
    equal(game.turn, BLACK);
  });

  test("棋型按断点与两端区分成五、活四、冲四、活三、眠三、活二、眠二", () => {
    const examples = [
      [KIND.five, [3, 4, 5, 6], []],
      [KIND.openFour, [4, 5, 6], []],
      [KIND.four, [4, 5, 8], []],
      [KIND.openThree, [5, 8], []],
      [KIND.closedThree, [4, 5], [3]],
      [KIND.openTwo, [6], []],
      [KIND.closedTwo, [6], [5]]
    ];
    for (const [kind, mine, theirs] of examples) {
      const row = points => points.map(x => [x, 7]);
      equal(assess(setup(row(mine), row(theirs)), CENTER, BLACK, FREE).shapes[0].kind, kind);
    }
  });

  test("棋型识别双活三、冲四活三与双冲四", () => {
    equal(assess(setup(doubleThree), CENTER, BLACK, FREE).doubleThree, true);
    equal(assess(setup(fourThree, wall), CENTER, BLACK, FREE).fourThree, true);
    const fork = assess(setup(doubleFour, [[3, 7], [7, 3]]), CENTER, BLACK, FREE);
    equal(fork.doubleFour, true);
    equal(fork.openFour, false);
  });

  test("搜索落子及回滚恢复邻域、棋盘和 Zobrist 键", () => {
    const initial = setup([[7, 7]], [[8, 7]]);
    const state = new Position(initial, FREE);
    const key = state.key(BLACK);
    const near = state.near.join(",");
    state.change(index(7, 8), BLACK, 1);
    state.change(index(8, 8), WHITE, 1);
    check(state.key(BLACK) !== key && state.key(WHITE) !== state.key(BLACK));
    state.change(index(8, 8), WHITE, -1);
    state.change(index(7, 8), BLACK, -1);
    equal(state.key(BLACK), key);
    equal(state.near.join(","), near);
    equal(state.board.join(","), initial.join(","));
    equal(state.pieces, 2);
  });

  const fixtures = [
    { name: "己方一步成五，优先于对方冲四", board: setup(
      [[4, 7], [5, 7], [6, 7], [7, 7], [3, 5]],
      [[3, 7], [4, 5], [5, 5], [6, 5], [7, 5]]), solutions: [[8, 7]], required: true },
    { name: "对手单端冲四必封", board: setup([[3, 7]],
      [[4, 7], [5, 7], [6, 7], [7, 7]]), solutions: [[8, 7]], required: true },
    { name: "对手双端活四先封一端，已无单步解", board: setup([],
      [[5, 7], [6, 7], [7, 7], [8, 7]]), solutions: [[4, 7], [9, 7]], required: true },
    { name: "对手跳空冲四必填", board: setup([[8, 8]],
      [[4, 7], [5, 7], [7, 7], [8, 7]]), solutions: [[6, 7]], required: true },
    { name: "对手活三需提前断开", board: setup(
      [[5, 5], [6, 5], [8, 8]], [[6, 7], [7, 7], [8, 7]]), solutions: [[5, 7], [9, 7]] },
    { name: "己方交叉双活三", board: setup(doubleThree, [[5, 5], [9, 9]]), solutions: [[7, 7]] },
    { name: "己方冲四活三，五手 VCF", board: setup(fourThree, wall), solutions: [[7, 7]] },
    { name: "对手也有活三时先发制胜", board: setup(fourThree, [...wall, [10, 10], [11, 10], [12, 10]]),
      solutions: [[7, 7]], random: 0.23 },
    { name: "禁止黑棋双四，另选合法点", board: setup(doubleFour, [[3, 7], [7, 3]]),
      rule: RESTRICTED },
    { name: "安静中盘搜索，检查合法性及耗时", board: setup(
      [[7, 7], [9, 7], [8, 9], [6, 8], [10, 6]],
      [[7, 8], [8, 7], [6, 6], [9, 9], [5, 8]]) }
  ];

  async function solve(fixture, difficulty) {
    const rule = fixture.rule || FREE;
    const before = fixture.board.join(",");
    const result = await choose(fixture.board, BLACK, rule, difficulty, { random: () => fixture.random ?? 0.84 });
    equal(fixture.board.join(","), before);
    equal(assess(fixture.board, result.at, BLACK, rule).reason, null);
    return { ...result, name: fixture.name, hit: fixture.solutions?.map(at).includes(result.at) };
  }

  for (const fixture of fixtures.filter(fixture => fixture.required)) {
    test(`三档 AI · ${fixture.name}`, async () => {
      for (const difficulty of Object.keys(Gomoku.Search.LEVELS)) {
        check((await solve(fixture, difficulty)).hit, `${difficulty} 错过必下点`);
      }
    });
  }

  test("进阶提前防活三，并识别己方双活三与冲四活三", async () => {
    for (const fixture of fixtures.slice(4, 7)) {
      check((await solve(fixture, "advanced")).hit, fixture.name);
    }
  });

  test("大师用 VCF 证出冲四活三五手杀", async () => {
    const result = await solve(fixtures[6], "master");
    check(result.hit, label(result.at));
    equal(result.method, "vcf");
    equal(result.mate, 5);
  });

  test("进阶与大师遇到对手活三时能识别更快的己方杀招", async () => {
    for (const difficulty of ["advanced", "master"]) {
      const result = await solve(fixtures[7], difficulty);
      check(result.hit, `${difficulty} 落在 ${label(result.at)}`);
    }
  });

  test("三档 AI 在禁手局面只选合法落点", async () => {
    for (const difficulty of Object.keys(Gomoku.Search.LEVELS)) {
      const result = await solve(fixtures[8], difficulty);
      check(result.at !== CENTER, "AI 试图落在四四禁手点");
    }
  });

  test("大师能在异步时间片中取消旧局搜索", async () => {
    const controller = new AbortController();
    const work = choose(fixtures.at(-1).board, BLACK, FREE, "master",
      { signal: controller.signal, slice: 0 });
    setTimeout(() => controller.abort(), 0);
    equal(await work, null);
  });

  test("三档 AI 在空盘落天元", async () => {
    for (const difficulty of Object.keys(Gomoku.Search.LEVELS)) {
      const result = await choose(setup(), WHITE, FREE, difficulty);
      equal(result.at, CENTER);
    }
  });

  async function run() {
    const results = [];
    for (const { name, run: exercise } of tests) {
      let error = "";
      try {
        await exercise();
      } catch (failure) {
        error = failure.message;
      }
      const result = { name, error };
      results.push(result);
      reportCase(result);
    }

    const benchmark = [];
    for (const difficulty of Object.keys(Gomoku.Search.LEVELS)) {
      const rows = [];
      for (const fixture of fixtures) rows.push(await solve(fixture, difficulty));
      const tactical = rows.filter(row => row.hit !== undefined);
      const times = rows.map(row => row.elapsed).sort((a, b) => a - b);
      const result = {
        difficulty, hits: tactical.filter(row => row.hit).length, cases: tactical.length,
        median: (times[Math.floor((times.length - 1) / 2)] + times[Math.floor(times.length / 2)]) / 2,
        max: times.at(-1),
        depth: Math.max(...rows.map(row => row.method === "search" ? row.depth : 0)),
        vcf: rows.filter(row => row.method === "vcf").length, rows
      };
      benchmark.push(result);
      reportBenchmark(result);
    }
    return { results, benchmark };
  }

  const isBrowser = typeof document !== "undefined";
  const names = { beginner: "入门", advanced: "进阶", master: "大师" };
  function reportCase({ name, error }) {
    if (!isBrowser) {
      console.log(error ? `FAIL ${name} · ${error}` : `PASS ${name}`);
      return;
    }
    const li = document.createElement("li");
    li.className = error ? "failed" : "passed";
    li.textContent = error ? `失败 · ${name} · ${error}` : `通过 · ${name}`;
    document.querySelector("#test-results").append(li);
  }

  function reportBenchmark(result) {
    const { difficulty, hits, cases, median, max, depth, vcf, rows } = result;
    const values = [names[difficulty], `${hits}/${cases}`, `${median.toFixed(1)} ms`,
      `${max.toFixed(1)} ms`, depth || "评估", vcf];
    const detail = rows.map(row =>
      `  ${row.hit === undefined ? "·" : row.hit ? "✓" : "×"} ${row.name} · ${label(row.at)} · ${row.elapsed.toFixed(1)} ms · ${row.method} d${row.depth} · ${row.nodes} 节点 · TT ${row.hits} · VCF ${row.vcfNodes}`).join("\n");
    if (!isBrowser) {
      console.log(values.join(" | ") + "\n" + detail);
      return;
    }
    const tr = document.createElement("tr");
    for (const value of values) tr.insertCell().textContent = value;
    document.querySelector("#benchmark").append(tr);
    document.querySelector("#benchmark-details").textContent += `${names[difficulty]}\n${detail}\n\n`;
  }

  globalThis.gomokuTestRun = run().then(report => {
    const passed = report.results.filter(result => !result.error).length;
    const summary = `${passed}/${report.results.length} 项通过`;
    if (isBrowser) {
      document.querySelector("#test-summary").textContent = summary;
      document.body.dataset.tests = passed === report.results.length ? "pass" : "fail";
    } else {
      console.log(summary);
      if (passed !== report.results.length) process.exitCode = 1;
    }
    return report;
  }).catch(error => {
    if (isBrowser) {
      document.querySelector("#test-summary").textContent = `测试中断 · ${error.message}`;
      document.body.dataset.tests = "error";
    } else {
      console.error(error);
      process.exitCode = 1;
    }
  });
})();

