(function () {
  "use strict";

  const rules = globalThis.TileRules;
  const results = [];
  const values = board => board.map(tile => tile?.value ?? 0);

  function test(name, check) {
    try {
      check();
      results.push({ name, pass: true });
    } catch (error) {
      results.push({ name, pass: false, detail: error.message });
    }
  }

  function assert(condition, message = "断言失败") {
    if (!condition) throw new Error(message);
  }

  function equal(actual, expected) {
    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
      throw new Error(`预期 ${JSON.stringify(expected)}，实际 ${JSON.stringify(actual)}`);
    }
  }

  function fixture(rows, extra = {}) {
    const state = rules.createState(rows.length);
    rows.flat().forEach((value, index) => {
      if (value) state.board[index] = { id: state.nextId++, value };
      state.peak = Math.max(state.peak, value);
    });
    return { state: { ...state, ...extra }, history: [] };
  }

  function firstRow(row) {
    return fixture([row, ...Array.from({ length: row.length - 1 }, () => Array(row.length).fill(0))]);
  }

  for (const [input, expected, gain] of [
    [[2, 2, 4, 0], [4, 4, 0, 0], 4],
    [[2, 2, 2, 2], [4, 4, 0, 0], 8],
    [[4, 2, 2, 0], [4, 4, 0, 0], 4],
    [[2, 0, 2, 2], [4, 2, 0, 0], 4],
    [[2, 2, 2, 2, 2], [4, 4, 2, 0, 0], 8],
  ]) {
    test(`向左 [${input}] → [${expected}]（${gain} 分）`, () => {
      const result = rules.slide(firstRow(input).state, "left");
      equal(values(result.board).slice(0, input.length), expected);
      equal(result.gain, gain);
    });
  }

  const changingBoard = fixture([[0, 2, 2, 4], [2, 2, 0, 4], [0, 0, 4, 4], [2, 0, 0, 0]]);
  for (const [direction, expected, gain] of [
    ["left", [[4, 4, 0, 0], [4, 4, 0, 0], [8, 0, 0, 0], [2, 0, 0, 0]], 16],
    ["right", [[0, 0, 4, 4], [0, 0, 4, 4], [0, 0, 0, 8], [0, 0, 0, 2]], 16],
    ["up", [[4, 4, 2, 8], [0, 0, 4, 4], [0, 0, 0, 0], [0, 0, 0, 0]], 16],
    ["down", [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 2, 4], [4, 4, 4, 8]], 16],
  ]) {
    test(`四方向移动与得分 · ${direction}`, () => {
      const result = rules.slide(changingBoard.state, direction);
      const turn = rules.playTurn(changingBoard, direction, 0, 0);
      equal(values(result.board), expected.flat());
      equal(result.gain, gain);
      equal(turn.game.state.score, gain);
    });
  }

  for (const size of [4, 5]) {
    test(`${size}×${size} 开局恰好两块且编号唯一`, () => {
      const { state, history } = rules.newGame(size, [0, 0, 0, .9]);
      equal(state.board.length, size ** 2);
      equal(state.board.filter(Boolean), [{ id: 1, value: 2 }, { id: 2, value: 4 }]);
      equal([state.score, state.moves, state.peak, state.nextId, history.length], [0, 0, 0, 3, 0]);
    });
  }

  test("二与四的生成阈值为 90%", () => {
    const state = rules.createState(4);
    equal(rules.spawn(state, 0, .89999).spawned.value, 2);
    equal(rules.spawn(state, 0, .9).spawned.value, 4);
  });

  test("刷出的 4 不计入最大合成，只有合并更新该统计", () => {
    const start = firstRow([0, 2, 2, 0]);
    start.state.peak = 0;
    const spawned = rules.spawn(start.state, 0, .95);
    equal(spawned.state.peak, 0);
    equal(rules.playTurn(start, "left", .99, .95).game.state.peak, 4);
  });

  test("随机索引只命中空格并覆盖首尾", () => {
    const { state } = firstRow([2, 0, 4, 0]);
    const empty = state.board.flatMap((tile, index) => tile ? [] : [index]);
    const hits = empty.map((_, index) => rules.spawn(state, (index + .5) / empty.length, 0).spawned.index);
    equal(hits, empty);
  });

  test("满盘调用生成函数时保持原盘", () => {
    const { state } = fixture(Array.from({ length: 4 }, () => [2, 4, 8, 16]));
    const result = rules.spawn(state, 0, .99);
    assert(result.state === state);
    equal(result.spawned, null);
  });

  test("有效滑动只刷一块，步数加一", () => {
    const start = firstRow([0, 2, 4, 0]);
    const turn = rules.playTurn(start, "left", 0, .9);
    equal(values(turn.game.state.board).slice(0, 4), [2, 4, 4, 0]);
    equal(turn.game.state.board.filter(Boolean).length, 3);
    equal([turn.game.state.score, turn.game.state.moves, turn.game.history.length], [0, 1, 1]);
  });

  test("无效移动不刷块、不计步、不入撤销栈", () => {
    const start = firstRow([2, 4, 0, 0]);
    const before = JSON.stringify(start);
    equal(rules.playTurn(start, "left", .7, .94), null);
    equal(JSON.stringify(start), before);
  });

  test("合并记录两块的原格与目标格，并为产物分配新编号", () => {
    const start = firstRow([0, 2, 0, 2]);
    const turn = rules.playTurn(start, "left", .99, 0);
    equal(turn.motions, [{ id: 1, from: 1, to: 0 }, { id: 2, from: 3, to: 0 }]);
    equal(turn.merges, [{ id: 3, value: 4, index: 0 }]);
    equal(turn.spawned, { id: 4, value: 2, index: 15 });
  });

  test("仅滑动的方块保留对象和编号", () => {
    const { state } = firstRow([0, 0, 8, 0]);
    const result = rules.slide(state, "left");
    assert(result.board[0] === state.board[2]);
  });

  const nearWin = firstRow([1024, 0, 1024, 0]);
  test("合成 2048 触发胜利，暂停其他移动", () => {
    const { game } = rules.playTurn(nearWin, "left", .99, 0);
    equal([game.state.phase, game.state.endless, game.state.score, game.state.peak], ["won", false, 2048, 2048]);
    equal(rules.playTurn(game, "right", .99, 0), null);
    equal(game.state.board.filter(Boolean).length, 2);
  });

  test("胜利后继续无尽且可再次合成 2048", () => {
    const { game } = rules.playTurn(nearWin, "left", .99, 0);
    const continued = rules.continueGame(game);
    equal([continued.state.phase, continued.state.endless], ["playing", true]);
    equal(continued.state.board, game.state.board);
    assert(rules.playTurn(continued, "right", 0, 0));
    const anotherPair = { ...nearWin, state: { ...nearWin.state, endless: true } };
    equal(rules.playTurn(anotherPair, "left", .99, 0).game.state.phase, "playing");
  });

  test("无尽模式可合成 4096 和 8192", () => {
    const start = firstRow([2048, 2048, 4096, 0]);
    start.state.endless = true;
    const first = rules.playTurn(start, "left", .99, 0).game;
    const second = rules.playTurn(first, "left", .99, 0).game;
    equal([first.state.peak, second.state.peak, second.state.score, second.state.phase], [4096, 8192, 12288, "playing"]);
  });

  const deadRows = [[2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 2]];
  test("满盘有横向相邻同值方块，仍可移动", () => {
    const full = fixture([[2, 2, 8, 16], ...deadRows.slice(1)]);
    assert(rules.canMove(full.state));
  });

  test("满盘只有纵向合并，仍可移动", () => {
    const full = fixture([[4, 8, 16, 32], ...deadRows.slice(1)]);
    assert(rules.canMove(full.state));
  });

  test("满盘无可合并方块即判负，跨行同值不相邻", () => {
    assert(!rules.canMove(fixture(deadRows).state));
  });

  test("最后一块生成后即时进入失败状态", () => {
    const start = fixture([[0, 2, 4, 2], ...deadRows.slice(1)]);
    const turn = rules.playTurn(start, "left", 0, .9);
    equal(values(turn.game.state.board), deadRows.flat());
    equal(turn.game.state.phase, "lost");
  });

  test("同一步胜利优先，无尽续玩后才显示满盘失败", () => {
    const start = fixture([[1024, 1024, 2, 4], ...deadRows.slice(0, 3)]);
    const won = rules.playTurn(start, "left", 0, 0).game;
    equal(won.state.phase, "won");
    assert(!rules.canMove(won.state));
    equal(rules.continueGame(won).state.phase, "lost");
  });

  test("撤销完整恢复编号、方块、分数、步数、最大块与胜利状态", () => {
    const withScore = { ...nearWin, state: { ...nearWin.state, score: 128, moves: 19 } };
    const initial = JSON.stringify(withScore);
    const { game } = rules.playTurn(withScore, "left", .99, 0);
    const restored = rules.undo(rules.continueGame(game));
    equal(JSON.stringify(restored), initial);
    equal(JSON.stringify(withScore), initial);
  });

  test("失败状态也可撤销", () => {
    const start = fixture([[0, 2, 4, 2], ...deadRows.slice(1)]);
    const turn = rules.playTurn(start, "left", 0, .9);
    equal(rules.undo(turn.game), start);
  });

  test("历史保留最近 32 步且能连续精确撤回", () => {
    let game = rules.newGame(5, [0, 0, .99, 0]);
    const snapshots = [game.state];
    for (let step = 0; step < 39; step++) {
      const options = ["left", "down", "right", "up"].map(name => rules.playTurn(game, name, 0, 0));
      const turn = options.filter(Boolean).sort((a, b) => b.gain - a.gain)[0];
      assert(turn, `第 ${step + 1} 步没有可用方向`);
      game = turn.game;
      snapshots.push(game.state);
    }
    equal(game.history.length, 32);
    for (let i = 1; i <= 32; i++) {
      game = rules.undo(game);
      equal(game.state, snapshots[39 - i]);
    }
    equal(game.history.length, 0);
    equal(rules.undo(game), game);
  });

  const passed = results.filter(result => result.pass).length;
  const summary = `${passed} / ${results.length} 项通过`;
  if (typeof document === "undefined") {
    console.log(summary);
    for (const result of results) {
      if (!result.pass) console.error(`失败 · ${result.name} · ${result.detail}`);
    }
    if (passed !== results.length) process.exitCode = 1;
  } else {
    document.getElementById("test-summary").textContent = summary;
    const list = document.getElementById("test-results");
    for (const { name, pass, detail } of results) {
      const item = document.createElement("li");
      item.dataset.pass = pass;
      item.textContent = pass ? `通过 · ${name}` : `失败 · ${name} · ${detail}`;
      list.append(item);
    }
  }
})();
