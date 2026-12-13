(function () {
  "use strict";
  const P = typeof module !== "undefined" ? require("./rules.js") : window.Pairs;
  const results = [];
  const grid = (...strings) => P.pad(strings.map(row => Array.from(row, Number)));
  function check(ok, reason = "Assertion failed") {
    if (!ok) throw new Error(reason);
  }
  function eq(actual, expected) {
    check(JSON.stringify(actual) === JSON.stringify(expected),
      JSON.stringify(actual) + " ≠ " + JSON.stringify(expected));
  }
  function test(name, run) {
    try { run(); results.push({ name, pass: true }); }
    catch (error) { results.push({ name, pass: false, error: error.message }); }
  }
  function seeded(seed) {
    return () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  }
  const identity = () => 0.99999;
  const values = board => board.flat().filter(Boolean).sort((a, b) => a - b);

  // Independent oracle: expand rays one straight segment at a time.
  function segments(board, a, b) {
    const queue = [[...a, 0]], seen = board.map(row => row.map(() => false));
    for (const [r, c, count] of queue) {
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        let y = r + dr, x = c + dc;
        while (board[y]?.[x] !== undefined) {
          if (y === b[0] && x === b[1]) return count + 1;
          if (board[y][x]) break;
          if (!seen[y][x]) {
            queue.push([y, x, count + 1]);
            seen[y][x] = true;
          }
          y += dr;
          x += dc;
        }
      }
    }
    return Infinity;
  }

  test("Padding · 一圈空白", () => eq(grid("12"), [[0,0,0,0],[0,1,2,0],[0,0,0,0]]));
  test("Straight · 0 折直连", () => {
    eq(P.path(grid("1001"), [1,1], [1,4]), [[1,1],[1,4]]);
    eq(P.path(grid("1","1"), [2,1], [1,1]), [[2,1],[1,1]]);
  });
  test("Blocked · 四周封堵", () => eq(P.path(grid("22222","21212","22222"), [2,2], [2,4]), null));
  test("L · 单拐点", () => eq(P.path(grid("10","21"), [1,1], [2,2]), [[1,1],[1,2],[2,2]]));
  test("U · 内侧双拐点", () => eq(P.path(grid("000","121","222"), [2,1], [2,3]), [[2,1],[1,1],[1,3],[2,3]]));
  test("Z · 内侧双拐点", () => eq(P.path(grid("102","202","201"), [1,1], [3,3]), [[1,1],[1,2],[3,2],[3,3]]));
  for (const route of [
    [[1,1],[0,1],[0,3],[1,3]], [[3,1],[4,1],[4,3],[3,3]],
    [[1,1],[1,0],[3,0],[3,1]], [[1,3],[1,4],[3,4],[3,3]]
  ]) {
    test("Outside · 外框 " + route[1].join(", "), () =>
      eq(P.path(grid("121","222","121"), route[0], route[3]), route));
  }
  const dead = grid("12","21");
  test("Three turns · 确有三折路径但拒绝", () => {
    eq(segments(dead, [1,1], [2,2]), 4);
    eq(P.path(dead, [1,1], [2,2]), null);
  });
  test("Different, blank, same cell · 异类、空格、原位", () => {
    for (const b of [[1,2],[1,1],[1,0],[0,1],[8,3]]) eq(P.path(dead, [1,1], b), null);
    eq(P.removePair(dead, [1,1], [1,2], "still"), null);
  });
  test("Exhaustive · 3×3 全部 4,608 种端点与障碍配置，核对最少折数和路径", () => {
    const at = n => [1 + Math.floor(n / 3), 1 + n % 3];
    for (let i = 0; i < 9; i++) for (let j = i + 1; j < 9; j++) {
      for (let mask = 0; mask < 128; mask++) {
        const board = grid("000","000","000");
        let bit = 0;
        for (let k = 0; k < 9; k++) {
          const [r, c] = at(k);
          board[r][c] = k === i || k === j ? 1 : (mask >> bit++ & 1) * 2;
        }
        const route = P.path(board, at(i), at(j)), n = segments(board, at(i), at(j));
        eq(route?.length ?? 0, n <= 3 ? n + 1 : 0);
        if (!route) continue;
        eq(route[0], at(i));
        eq(route.at(-1), at(j));
        for (let t = 1; t < route.length; t++) {
          let [r, c] = route[t - 1];
          const [y, x] = route[t];
          check((r === y) !== (c === x));
          while (r !== y || c !== x) {
            r += Math.sign(y - r);
            c += Math.sign(x - c);
            if (r !== at(j)[0] || c !== at(j)[1]) eq(board[r][c], 0);
          }
        }
      }
    }
  });
  test("Opening · 首次发牌即为死局时自动修复", () => {
    // Turn [1,1,2,2] into [1,2,2,1], then leave the shuffle unchanged.
    let first = true;
    const opening = P.deal(2,2,2,() => {
      if (!first) return identity();
      first = false;
      return .49;
    });
    check(opening.reshuffled && !opening.won && P.findPair(opening.board));
    eq(values(opening.board), [1,1,2,2]);
  });
  test("Deadlock · 无解且随机顺序不变时强制配对", () => {
    eq(P.findPair(dead), null);
    const fixed = P.ensureMove(dead, identity);
    check(fixed.reshuffled && !fixed.won && P.findPair(fixed.board));
    eq(values(fixed.board), values(dead));
    eq(dead, grid("12","21"));
  });
  test("Sparse shuffle · 空洞、图案多重集与解", () => {
    const original = grid("0010","2000","0001","0020");
    const rng = seeded(42);
    for (let i = 0; i < 100; i++) {
      const b = P.shuffle(original, rng);
      eq(P.occupied(b), P.occupied(original));
      eq(values(b), values(original));
      check(P.findPair(b));
    }
  });
  test("Recovery after motion · 位移后死局自动修复", () => {
    const result = P.removePair(grid("12","21","33"), [3,1], [3,2], "down", identity);
    check(result.reshuffled && P.findPair(result.board));
    eq(P.occupied(result.board), [[2,1],[2,2],[3,1],[3,2]]);
  });
  test("Win · 清盘且不触发重排", () => {
    const result = P.removePair(grid("11"), [1,1], [1,2], "left");
    check(result.won && !result.reshuffled);
    eq(result.board, grid("00"));
  });
  const source = ["1002","0300","4005","0060"];
  const expected = {
    still: source, down: ["0000","0000","1002","4365"], up: ["1362","4005","0000","0000"],
    left: ["1200","3000","4500","6000"], center: ["0000","1302","4065","0000"],
    split: ["1002","3000","4005","0006"]
  };
  for (const kind of P.stages) {
    test("Gravity · " + kind + " · 方向、相对次序、数量、输入不变", () => {
      const input = grid(...source), shifted = P.gravity(input, kind);
      eq(shifted.board, grid(...expected[kind]));
      eq(values(shifted.board), values(input));
      eq(input, grid(...source));
      for (const { from: [r,c], to: [y,x] } of shifted.moves) eq(shifted.board[y][x], input[r][c]);
    });
  }
  test("Combo · 3.5 秒边界、倍率封顶、加时与上限", () => {
    const s = { score: 0, time: 7000, limit: 10000, combo: 0 };
    Object.assign(s, P.reward(s, 0));
    eq([s.score,s.combo,s.time], [100,1,9000]);
    Object.assign(s, P.reward(s, 3500));
    eq([s.score,s.combo,s.time], [300,2,10000]);
    eq(P.reward(s, 7001).combo, 1);
    eq(P.reward({ ...s, combo: 20 }, 3600).points, 800);
  });
  test("Freeze · 跨越冻结结束和超时的长帧", () => {
    const s = { elapsed: 0, time: 5000, frozen: 8000, combo: 2, last: 0 };
    eq(P.tick(s, 3501), { elapsed: 3501, time: 5000, frozen: 4499, combo: 0 });
    eq(P.tick(s, 8500).time, 4500);
    eq(P.tick(s, 20000), { elapsed: 13000, time: 0, frozen: 0, combo: 0 });
  });
  test("Simulation · 60 局随机完整清盘（六种位移、两种尺寸）", () => {
    const rng = seeded(971);
    for (const kind of P.stages) for (let n = 0; n < 10; n++) {
      const [rows, cols] = n % 2 ? [10,14] : [8,10];
      let state = P.deal(rows, cols, 12, rng);
      for (let left = rows * cols; left; left -= 2) {
        check(!state.won);
        const pair = P.findPair(state.board);
        check(pair);
        state = P.removePair(state.board, pair[0], pair.at(-1), kind, rng);
        eq(P.occupied(state.board).length, left - 2);
      }
      check(state.won && !state.reshuffled);
    }
  });
  const summary = results.filter(t => t.pass).length + " / " + results.length;
  if (typeof module !== "undefined") {
    console.log(summary, results.filter(t => !t.pass));
    if (results.some(t => !t.pass)) process.exitCode = 1;
  } else {
    document.querySelector("strong").textContent = summary;
    for (const result of results) {
      const item = document.createElement("li");
      item.className = result.pass ? "pass" : "fail";
      item.textContent = (result.pass ? "PASS   " : "FAIL   ") + result.name + (result.error ? " — " + result.error : "");
      document.querySelector("ol").append(item);
    }
  }
})();
