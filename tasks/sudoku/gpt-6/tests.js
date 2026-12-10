(function (global) {
  "use strict";

  const node = typeof module === "object" && module.exports;
  const rules = node ? require("./rules.js") : global.SudokuRules;
  const solver = node ? require("./solver.js") : global.SudokuSolver;
  const logic = node ? require("./logic.js") : global.SudokuLogic;
  const generator = node ? require("./generator.js") : global.SudokuGenerator;
  const positions = node ? require("./position.js") : global.SudokuPosition;
  const history = node ? require("./history.js") : global.SudokuHistory;

  const empty = () => Array(81).fill(0);
  const boardOf = (text) => [...text].map(Number);
  const classic = boardOf("530070000600195000098000060800060003400803001700020006060000280000419005000080079");
  const answer = boardOf("534678912672195348198342567859761423426853791713924856961537284287419635345286179");
  const tests = [];
  const test = (label, run) => tests.push({ label, run });

  function assert(condition, description) {
    if (!condition) throw new Error(description);
  }

  function same(actual, expected, description) {
    assert(JSON.stringify(actual) === JSON.stringify(expected), description);
  }

  function randomFrom(seed) {
    return () => {
      seed = (seed + 0x6D2B79F5) | 0;
      let mixed = Math.imul(seed ^ (seed >>> 15), seed | 1);
      mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
      return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Independent reference counter with its own unit construction and set-based candidates.
  const referencePeers = Array.from({ length: 81 }, (_, index) => {
    const row = Math.floor(index / 9);
    const column = index % 9;
    return Array.from({ length: 81 }, (_, peer) => peer).filter((peer) => {
      const peerRow = Math.floor(peer / 9);
      const peerColumn = peer % 9;
      return peer !== index && (row === peerRow || column === peerColumn ||
        (Math.floor(row / 3) === Math.floor(peerRow / 3) && Math.floor(column / 3) === Math.floor(peerColumn / 3)));
    });
  });

  function referenceCount(input) {
    const board = input.slice();
    const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    let count = 0;
    if (board.some((digit, index) => digit && referencePeers[index].some((peer) => board[peer] === digit))) return 0;

    function visit() {
      let cell = -1;
      let choices = digits;
      for (let i = 0; i < board.length; i++) {
        if (board[i]) continue;
        const used = new Set(referencePeers[i].map((index) => board[index]));
        const available = digits.filter((digit) => !used.has(digit));
        if (!available.length) return;
        if (cell === -1 || available.length < choices.length) {
          cell = i;
          choices = available;
          if (available.length === 1) break;
        }
      }
      if (cell === -1) {
        count++;
        return;
      }
      for (const digit of choices) {
        board[cell] = digit;
        visit();
        if (count === 2) break;
      }
      board[cell] = 0;
    }

    visit();
    return count;
  }

  [
    ["行", [0, 4, 8]],
    ["列", [0, 36, 72]],
    ["宫", [0, 10, 20]]
  ].forEach(([unit, indices]) => {
    test(unit + "内重复时标记所有涉事格", () => {
      const board = empty();
      indices.forEach((index) => { board[index] = 3; });
      board[50] = 3;
      same([...rules.conflicts(board)].sort((a, b) => a - b), indices, "冲突位置不符");
    });
  });

  test("经典题求解与输入保持", () => {
    const input = classic.slice();
    same(solver.solve(input), answer, "求解结果与已知正确终盘不符");
    same(input, classic, "求解时修改了输入");
  });

  test("唯一解恰好计为 1", () => {
    assert(solver.countSolutions(classic) === 1 && referenceCount(classic) === 1, "经典题应为唯一解");
  });

  test("多解时在第 2 个解停止", () => {
    const board = empty();
    assert(solver.countSolutions(board) === 2 && referenceCount(board) === 2, "空盘应返回计数上限 2");
    same(board, empty(), "多解搜索修改了输入");
  });

  test("无立即冲突的无解题计为 0", () => {
    const impossible = classic.slice();
    impossible[2] = 1;
    assert(rules.conflicts(impossible).size === 0, "构造题不应有立即冲突");
    assert(solver.countSolutions(impossible) === 0 && referenceCount(impossible) === 0 &&
      solver.solve(impossible) === null, "无解题被判有解");
  });

  test("非法题面和重复线索无法求解", () => {
    const duplicate = classic.slice();
    duplicate[2] = 5;
    const sparse = classic.slice();
    delete sparse[0];
    for (const invalid of [duplicate, sparse, [10], null]) {
      assert(solver.countSolutions(invalid) === 0 && solver.solve(invalid) === null, "接受了非法题面");
    }
  });

  for (const [offset, [level, difficulty]] of Object.entries(generator.DIFFICULTIES).entries()) {
    test(difficulty.label + "随机生成符合线索数、逻辑分级与严格唯一解", () => {
      const puzzles = new Set();
      const solutions = new Set();
      const timings = [];
      for (let i = 0; i < 24; i++) {
        const seed = 94001 + offset * 1009 + i * 17;
        const started = performance.now();
        const result = generator.generate(level, randomFrom(seed));
        timings.push(performance.now() - started);
        const { puzzle, solution, clues } = result;
        assert(result.difficulty === level && puzzle.filter(Boolean).length === clues &&
          clues >= difficulty.min && clues <= difficulty.max, "线索数不符合难度范围，种子 " + seed);
        assert(rules.isComplete(solution) && rules.conflicts(puzzle).size === 0, "盘面不合法");
        assert(puzzle.every((digit, index) => !digit || digit === solution[index]), "题面与终盘不一致");
        assert(solver.countSolutions(puzzle) === 1 && referenceCount(puzzle) === 1, "独立求解器未验证到唯一解");
        assert(generator.logicBand(logic.analyze(puzzle)) === level, "逻辑技巧不符合所选难度");
        same(solver.solve(puzzle), solution, "回溯求出的终盘与生成终盘不一致");
        puzzles.add(puzzle.join(""));
        const firstRow = solution.slice(0, 9);
        solutions.add(solution.map((digit) => firstRow.indexOf(digit) + 1).join(""));
      }
      assert(puzzles.size === 24 && solutions.size === 24, "题面重复，或终盘只更换了数字编号");
      timings.sort((a, b) => a - b);
      return "24 题 · 生成中位数 " + timings[12].toFixed(1) + " ms · 最慢 " + timings.at(-1).toFixed(1) + " ms";
    });
  }

  test("提示优先返回可直接推理的正确填数", () => {
    const move = logic.findHint(classic);
    assert(move && !classic[move.index] && answer[move.index] === move.digit &&
      move.technique === 1, "经典题应从唯一候选开始");
    assert(logic.findHint(answer) === null, "已完成盘不应有提示");
  });

  test("填数同步清除行、列、宫笔记，撤销与重做还原整步", () => {
    const puzzle = empty();
    const initial = positions.start(puzzle);
    initial.notes[0] = rules.bit(5);
    const peers = [3, 27, 10];
    for (const index of [...peers, 40]) initial.notes[index] = rules.bit(3) | rules.bit(5);
    const next = positions.enter(initial, puzzle, 0, 5);
    assert(next.board[0] === 5 && next.notes[0] === 0, "填数格状态错误");
    assert(peers.every((index) => next.notes[index] === rules.bit(3)), "有关候选未精确清除");
    assert(next.notes[40] === initial.notes[40], "无关笔记被清除");
    const stack = history.record(history.empty(), initial, next, 0);
    const undone = history.travel(stack, next, "undo");
    same(undone.position, initial, "撤销未还原联动笔记");
    same(history.travel(undone.history, undone.position, "redo").position, next, "重做未同步恢复");
  });

  test("候选辅助覆盖空格，重复执行仍可撤销上次有效操作", () => {
    const initial = positions.start(classic);
    const next = positions.fillCandidates(initial);
    assert(next.notes[2] === (rules.bit(1) | rules.bit(2) | rules.bit(4)), "经典题首个空格候选应为 1、2、4");
    assert(next.notes[0] === 0 && initial.notes[2] === 0, "改动了线索或传入笔记");
    const stack = history.record(history.empty(), initial, next, 2);
    assert(history.record(stack, next, positions.fillCandidates(next), 2) === stack, "无操作不应留下撤销记录");
    same(history.travel(stack, next, "undo").position, initial, "自动候选无法撤销");
  });

  test("草稿开关、擦除、题面保护与历史分支", () => {
    const initial = positions.start(classic);
    assert(positions.enter(initial, classic, 0, 1) === initial, "修改了给定数字");
    const first = positions.enter(initial, classic, 2, 1, true);
    const second = positions.enter(first, classic, 2, 2, true);
    const erased = positions.enter(second, classic, 2, 0, true);
    assert(first.notes[2] === 1 && second.notes[2] === 3 && erased.notes[2] === 0, "草稿或擦除状态不对");
    same(positions.enter(first, classic, 2, 1, true), initial, "再次输入应关闭该草稿");
    const a = history.record(history.empty(), initial, first, 2);
    const b = history.record(a, first, second, 2);
    const undone = history.travel(b, second, "undo");
    const branch = history.record(undone.history, first, erased, 2);
    assert(branch.undo.length === 2 && branch.redo.length === 0, "新编辑未清空重做分支");
  });

  test("操作历史连续撤销和重做 300 步", () => {
    const puzzle = empty();
    const initial = positions.start(puzzle);
    let state = initial;
    let stack = history.empty();
    for (let step = 0; step < 300; step++) {
      const next = positions.enter(state, puzzle, step % 81, (step % 9) + 1, true);
      stack = history.record(stack, state, next, step % 81);
      state = next;
    }
    const final = state;
    assert(stack.undo.length === 300, "历史被提前截断");
    for (const direction of ["undo", "redo"]) {
      for (let step = 0; step < 300; step++) {
        const next = history.travel(stack, state, direction);
        state = next.position;
        stack = next.history;
      }
      same(state, direction === "undo" ? initial : final, "长历史回放不一致");
    }
  });

  test("填完且无冲突才判胜", () => {
    const puzzle = answer.slice();
    puzzle[80] = 0;
    const initial = positions.start(puzzle);
    assert(!rules.isComplete(initial.board), "未填满却判胜");
    const wrong = positions.enter(initial, puzzle, 80, 8);
    assert(!rules.isComplete(wrong.board), "有冲突却判胜");
    assert(rules.isComplete(positions.enter(initial, puzzle, 80, answer[80]).board), "正确填完未判胜");
  });

  function execute({ label, run }) {
    try {
      return { label, ok: true, detail: run() };
    } catch (error) {
      return { label, ok: false, detail: error.message };
    }
  }

  if (node) {
    const results = tests.map(execute);
    for (const { label, ok, detail } of results) console.log((ok ? "PASS " : "FAIL ") + label + (detail ? " · " + detail : ""));
    const passed = results.filter((result) => result.ok).length;
    console.log(passed + "/" + results.length + " passed");
    process.exitCode = passed === results.length ? 0 : 1;
  } else {
    const list = document.getElementById("test-results");
    const summary = document.getElementById("test-summary");
    let index = 0;
    let passed = 0;
    function runNext() {
      const { label, ok, detail } = execute(tests[index++]);
      const item = document.createElement("li");
      item.textContent = (ok ? "通过 · " : "失败 · ") + label;
      item.classList.toggle("failed", !ok);
      if (detail) {
        const note = document.createElement("small");
        note.textContent = detail;
        item.append(note);
      }
      list.append(item);
      passed += Number(ok);
      summary.textContent = passed + " / " + tests.length + " 项通过";
      if (index < tests.length) setTimeout(runNext, 0);
      else summary.dataset.complete = "true";
    }
    setTimeout(runNext, 0);
  }
})(globalThis);
