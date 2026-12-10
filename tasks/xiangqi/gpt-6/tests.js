"use strict";

(() => {
  const browser = typeof document !== "undefined";
  if (!browser) {
    require("./position.js");
    require("./formats.js");
    require("./rules.js");
    require("./search.js");
    require("./engine-client.js");
  }
  const R = globalThis.XiangqiRules, S = globalThis.XiangqiSearch;
  const cases = [], benchmarks = [];
  const test = (name, fn) => cases.push({ name, fn });
  const assert = (condition, note = "条件未满足") => { if (!condition) throw new Error(note); };
  const equal = (actual, expected) => assert(actual === expected, "期望 " + expected + "，实际 " + actual);
  const mv = R.decodeCoordinate;
  const has = (pos, coordinate) => R.legalMoves(pos).includes(mv(coordinate));
  const outcome = (pos, history = [R.mark(pos)]) => R.outcome(pos, history);

  function fixture(pieces, side = "w", half = 0) {
    const cells = Array.from({ length: 10 }, () => Array(9).fill(" "));
    for (const item of pieces.split(" ")) cells[9 - Number(item[2])][item.charCodeAt(1) - 97] = item[0];
    const board = cells.map(row => row.join("").replace(/ +/g, run => run.length)).join("/");
    return R.parseFEN(board + " " + side + " - - " + half + " 1");
  }

  function sequence(pos, moves, history = [R.mark(pos)]) {
    for (const name of moves.split(" ").filter(Boolean)) {
      assert(has(pos, name), "题目中的着法应合法 " + name);
      const move = mv(name), undo = R.make(pos, move);
      history.push(R.mark(pos, move, undo, R.inCheck(pos)));
    }
    return history;
  }

  async function solve(pos, options = {}, transport = {}) {
    const request = { fen: R.toFEN(pos), level: "master", book: false, seed: 7, ...options };
    if (browser || transport.forceSlice) {
      const since = performance.now();
      const result = await globalThis.requestXiangqiMove(request, transport).promise;
      return { ...result, wall: Math.round(performance.now() - since) };
    }
    const it = S.search(request);
    let next;
    do { next = it.next(); } while (!next.done);
    return { ...next.value, wall: next.value.ms, transport: "node" };
  }

  function perft(pos, depth) {
    if (!depth) return 1;
    let nodes = 0;
    for (const move of R.legalMoves(pos)) {
      const undo = R.make(pos, move);
      nodes += perft(pos, depth - 1);
      R.unmake(pos, move, undo);
    }
    return nodes;
  }

  test("标准开局走法树与 Zobrist 还原", () => {
    const pos = R.parseFEN(R.START), hash = pos.hash, lock = pos.lock;
    equal(perft(pos, 1), 44);
    equal(perft(pos, 2), 1920);
    equal(perft(pos, 3), 79666);
    equal(R.toFEN(pos), R.START);
    equal(pos.hash, hash);
    equal(pos.lock, lock);
    const black = R.parseFEN(R.START.replace(" w ", " b "));
    assert(black.hash !== hash && black.lock !== lock);
    return "逐层叶节点 44 / 1,920 / 79,666";
  });
  for (const [label, stop, targets] of [
    ["上", "Pe5", ["d6", "f6"]], ["下", "Pe3", ["d2", "f2"]],
    ["左", "Pd4", ["c3", "c5"]], ["右", "Pf4", ["g3", "g5"]]
  ]) {
    test("马腿 · " + label + "方有阻挡及解除阻挡", () => {
      for (const target of targets) {
        assert(has(fixture("kd9 Kf0 Ne4"), "e4" + target));
        assert(!has(fixture("kd9 Kf0 Ne4 " + stop), "e4" + target));
      }
    });
  }
  test("相象 · 塞眼与红黑双方河界", () => {
    assert(has(fixture("kd9 Kf0 Ec0"), "c0e2"));
    assert(!has(fixture("kd9 Kf0 Ec0 Pd1"), "c0e2"));
    assert(!has(fixture("kd9 Kf0 Ec4"), "c4e6"));
    assert(has(fixture("kd9 Kf0 bc9", "b"), "c9e7"));
    assert(!has(fixture("kd9 Kf0 bc9 pd8", "b"), "c9e7"));
    assert(!has(fixture("kd9 Kf0 bc5", "b"), "c5e3"));
  });
  test("帅将与士仕 · 步型和九宫边界", () => {
    const red = fixture("kd9 Kf0 Ae1");
    assert(has(red, "f0e0") && has(red, "f0f1") && !has(red, "f0g0") && !has(red, "f0e1"));
    assert(has(red, "e1d2") && !has(red, "e1d1"));
    const black = fixture("kf7 Kd0 ae8", "b");
    assert(has(black, "f7f8") && !has(black, "f7f6") && !has(black, "f7e8"));
    assert(has(black, "e8d7") && !has(black, "e8e7"));
  });
  test("车 · 直进、吃子、自子阻挡与不可越子", () => {
    const pos = fixture("kd9 Kf0 Ra1 Pa5 pa7 rc1");
    assert(has(pos, "a1a4") && has(pos, "a1c1"));
    for (const off of ["a1a5", "a1a7", "a1d1", "a1b2"]) assert(!has(pos, off));
  });
  test("炮 · 空走与零、一、双炮架", () => {
    assert(has(fixture("kd9 Kf0 Ca2 ra7"), "a2a6"));
    assert(!has(fixture("kd9 Kf0 Ca2 ra7"), "a2a7"));
    assert(has(fixture("kd9 Kf0 Ca2 Pa4 ra7"), "a2a7"));
    assert(!has(fixture("kd9 Kf0 Ca2 pa4 Pa5 ra7"), "a2a7"));
    assert(!has(fixture("kd9 Kf0 Ca2 Pa4"), "a2a6"));
  });
  test("红兵 · 过河前后与底线", () => {
    const before = fixture("kd9 Kf0 Pa4"), after = fixture("kd9 Kf0 Pa5"), end = fixture("kd9 Kf0 Pa9");
    assert(has(before, "a4a5") && !has(before, "a4b4") && !has(before, "a4a3"));
    assert(has(after, "a5a6") && has(after, "a5b5") && !has(after, "a5a4"));
    assert(has(end, "a9b9") && !has(end, "a9a8"));
  });
  test("黑卒 · 过河前后与底线", () => {
    const before = fixture("kd9 Kf0 pa5", "b"), after = fixture("kd9 Kf0 pa4", "b"), end = fixture("kd9 Kf0 pa0", "b");
    assert(has(before, "a5a4") && !has(before, "a5b5") && !has(before, "a5a6"));
    assert(has(after, "a4a3") && has(after, "a4b4") && !has(after, "a4a5"));
    assert(has(end, "a0b0") && !has(end, "a0a1"));
  });
  test("将帅照面 · 将帅走入及移走遮挡均非法", () => {
    assert(R.kingsFace(fixture("ke9 Ke0")));
    assert(!has(fixture("ke9 Kd0"), "d0e0"));
    assert(!has(fixture("kd9 Ke0", "b"), "d9e9"));
    const pinned = fixture("ke9 Ke0 Re4");
    assert(!has(pinned, "e4f4") && has(pinned, "e4e5"));
  });
  test("禁止送将 · 车牵制与炮架反例", () => {
    assert(!has(fixture("ke9 Kd0 rd8 Rd2"), "d2c2"));
    assert(!has(fixture("ke9 Kd0 cd7 Ra4"), "a4d4"));
    assert(has(fixture("ke9 Kd0 cd7 Pd6 Ra4"), "a4d4"));
    assert(R.inCheck(fixture("ke9 Kd0 nb1")));
    assert(!R.inCheck(fixture("ke9 Kd0 nb1 Pc1")));
  });

  const whiteFace = () => fixture("kf9 Ke0 Ri7 pa6");
  const doubleCannon = () => fixture("ke9 Kd0 Ce7 Cf5 Nh8");
  const horseMate = () => fixture("ke9 Kd0 Nd6 Pg9 Pe7 pa6 pe6");
  const endgame = () => fixture("ke9 Kd0 Ra2 ra7");
  const foundRook = () => fixture("ke9 Kd0 Ra2 ra7 nh9");
  const response = () => fixture("ke9 Kd0 rd4 Ra2");
  const defendedCannon = () => fixture("kd9 Kf0 Ra2 ca7 rb7 pg6 Ne3 nh9 Ch2");
  test("绝杀 · 将死判负并保留双方将帅", () => {
    const pos = whiteFace(), history = sequence(pos, "i7f7");
    equal(outcome(pos, history)?.reason, "mate");
    equal(outcome(pos, history)?.winner, R.RED);
    equal(pos.b[pos.kings[2]], -R.K);
    assert(!R.kingsFace(pos));
    assert(!has(pos, "f9e9"));
  });
  test("困毙 · 未被将军且无合法着法，判轮走方负", () => {
    const pos = fixture("ke9 Kd0 Nh8 Pe7", "b");
    assert(!R.inCheck(pos));
    equal(R.legalMoves(pos).length, 0);
    equal(outcome(pos)?.reason, "stalemate");
    equal(outcome(pos)?.winner, R.RED);
  });
  const longCycle = "e9d9 e7d7 d9e9 d7e7";
  test("单方长将 · 实际走两轮，第三次重复判红负", () => {
    const pos = fixture("ke9 Kf0 Re7", "b"), history = sequence(pos, longCycle);
    equal(outcome(pos, history), null);
    sequence(pos, longCycle, history);
    equal(outcome(pos, history)?.reason, "perpetual");
    equal(outcome(pos, history)?.winner, R.BLACK);
  });
  test("三次无将重复 · 两轮马进退判和", () => {
    const pos = R.parseFEN(R.START), cycle = "h0g2 h9g7 g2h0 g7h9";
    const history = sequence(pos, cycle);
    equal(outcome(pos, history), null);
    sequence(pos, cycle, history);
    equal(outcome(pos, history)?.winner, 0);
    equal(outcome(pos, history)?.reason, "repetition");
  });
  test("120 半回合 · 兵步仍计数，吃子清零，绝杀优先", () => {
    const pos = fixture("ke9 Kd0 Pa3", "w", 119), history = sequence(pos, "a3a4");
    equal(pos.half, 120);
    equal(outcome(pos, history)?.reason, "noCapture");
    const capture = fixture("ke9 Kd0 Ra2 ra7", "w", 119);
    sequence(capture, "a2a7");
    equal(capture.half, 0);
    const mate = whiteFace();
    mate.half = 119;
    const end = sequence(mate, "i7f7");
    equal(outcome(mate, end)?.reason, "mate");
  });
  test("FEN · 别名、短格式、计数往返与非法输入", () => {
    const current = R.parseFEN(R.START.replaceAll("n", "h").replaceAll("b", "e").replaceAll("N", "H").replaceAll("B", "E"));
    equal(R.toFEN(current), R.START);
    const short = R.parseFEN(R.START.split(" ").slice(0, 2).join(" "));
    equal(R.toFEN(short), R.START);
    const mixed = R.parseFEN(R.START.replace(" w - - 0 1", " b - - 13 9"));
    equal(R.toFEN(mixed), R.START.replace(" w - - 0 1", " b - - 13 9"));
    for (const fen of ["9/9 w", R.START.replace(" w ", " x "), R.START.replace(" 0 1", " -1 1"), R.START.replace("RNB", "KKK")]) {
      let rejected = false;
      try { R.parseFEN(fen); } catch { rejected = true; }
      assert(rejected, "未拒绝非法 FEN");
    }
  });
  test("记谱 · 炮二平五、马八进七、车九平八与黑方数字", () => {
    const pos = R.parseFEN(R.START);
    equal(R.notation(pos, mv("h2e2")), "炮二平五");
    equal(R.notation(pos, mv("b0c2")), "马八进七");
    sequence(pos, "b0c2 h9g7");
    equal(R.notation(pos, mv("a0b0")), "车九平八");
    sequence(pos, "h2e2");
    equal(R.notation(pos, mv("b9c7")), "马２进３");
  });
  test("记谱 · 前后同线车炮、中兵及两列多兵", () => {
    const pos = fixture("ke9 Kd0 Ra3 Ra1 Ch5 Ch2 Pc7 Pc6 Pc5");
    equal(R.notation(pos, mv("a3b3")), "前车平八");
    equal(R.notation(pos, mv("a1b1")), "后车平八");
    equal(R.notation(pos, mv("h2g2")), "后炮平三");
    equal(R.notation(pos, mv("c6d6")), "中兵平六");
    const multi = fixture("ke9 Kd0 Pf8 Pf6 Pd8 Pd6");
    equal(R.notation(multi, mv("f8e8")), "一兵平五");
    equal(R.notation(multi, mv("d6e6")), "四兵平五");
    const black = fixture("ke9 Kd0 rc7 rc5", "b");
    equal(R.notation(black, mv("c5b5")), "前车平２");
  });
  test("开局库 · 六条线路逐着回放，五个开局族", async () => {
    const names = new Set();
    for (const [name, line] of S.openings) {
      names.add(name);
      equal(line.split(" ").length, 8);
      sequence(R.parseFEN(R.START), line);
    }
    equal(names.size, 5);
    const answer = await solve(R.parseFEN(R.START), { book: true });
    assert(names.has(answer.book));
    equal(answer.depth, 0);
  });
  for (const [label, makePosition, coordinate] of [
    ["白脸将一步杀", whiteFace, "i7f7"], ["重炮一步杀", doubleCannon, "f5e5"], ["卧槽马一步杀", horseMate, "d6c8"]
  ]) {
    test("AI 战术 · " + label, async () => {
      const pos = makePosition();
      const answer = await solve(pos);
      equal(R.coordinate(answer.move), coordinate);
      const note = R.notation(pos, answer.move);
      const history = sequence(pos, coordinate);
      equal(outcome(pos, history)?.reason, "mate");
      return note + " · " + coordinate + " · 深度 " + answer.depth;
    });
  }
  test("AI 战术 · 被将军只有一着能解将", async () => {
    const pos = response();
    assert(R.inCheck(pos));
    equal(R.legalMoves(pos).length, 1);
    const answer = await solve(pos);
    equal(R.coordinate(answer.move), "a2d2");
    sequence(pos, "a2d2");
    assert(!R.inCheck(pos, R.RED));
    return "车九平六";
  });
  test("AI 战术 · 吃掉白送的车", async () => {
    const pos = foundRook(), answer = await solve(pos, { level: "club" });
    equal(R.coordinate(answer.move), "a2a7");
    return R.notation(pos, answer.move);
  });
  test("AI 战术 · 识破炮饵，先以车将军", async () => {
    const pos = defendedCannon(), bait = defendedCannon();
    sequence(bait, "a2a7 b7a7");
    equal(bait.b[R.to(mv("b7a7"))], -R.R);
    const answer = await solve(pos, { level: "club" });
    equal(R.coordinate(answer.move), "a2d2");
    sequence(pos, "a2d2");
    assert(R.inCheck(pos));
    return "车九平六 · 保住车并取得先手";
  });
  test("AI 战术 · 车帅残局五半回合内有强制胜着", async () => {
    const pos = endgame(), answer = await solve(pos);
    assert(answer.score >= S.MATE - 5);
    equal(R.coordinate(answer.move), "a2a7");
    function forced(pos, ply) {
      const moves = R.legalMoves(pos);
      if (!moves.length) return pos.side === R.BLACK;
      if (!ply) return false;
      const redTurn = pos.side === R.RED;
      for (const move of moves) {
        const undo = R.make(pos, move);
        const win = forced(pos, ply - 1);
        R.unmake(pos, move, undo);
        if (win === redTurn) return win;
      }
      return !redTurn;
    }
    sequence(pos, "a2a7");
    assert(forced(pos, 4), "全宽穷举未确认杀着");
    return "车九进五 · 搜索与独立全宽穷举均验证";
  });
  test("AI 历史 · 避免立刻触发第三次重复长将", async () => {
    const pos = fixture("ke9 Kf0 Re7", "b");
    const history = sequence(pos, longCycle + " e9d9 e7d7 d9e9");
    const closing = mv("d7e7");
    assert(R.legalMoves(pos).includes(closing));
    const answer = await solve(pos, { history, depth: 3 });
    assert(answer.move !== closing && R.legalMoves(pos).includes(answer.move));
    sequence(pos, "d7e7", history);
    equal(outcome(pos, history)?.winner, R.BLACK);
    return "避开 " + R.coordinate(closing) + "，选择 " + R.coordinate(answer.move);
  });

  const middleLine = "h2e2 h9g7 h0g2 b9c7 i0h0 a9b9 b0c2 i9h9 a0b0 b7a7 c3c4 c6c5 h0h4 h7i7";
  const middlegame = () => {
    const pos = R.parseFEN(R.START);
    sequence(pos, middleLine);
    return pos;
  };
  test("主线程切片 · Worker 不可用时自动降级", async () => {
    const slices = [];
    let beats = 0;
    const heartbeat = setInterval(() => beats++, 4);
    const options = { onSlice: duration => slices.push(duration) };
    const originalWorker = globalThis.Worker;
    if (browser) globalThis.Worker = class { constructor() { throw new Error("测试模拟 Worker 被禁止"); } };
    else options.forceSlice = true;
    let result;
    try {
      const pos = middlegame();
      const job = solve(pos, { ms: 360 }, options);
      globalThis.Worker = originalWorker;
      result = await job;
      equal(result.transport, "slice");
      assert(R.legalMoves(pos).includes(result.move));
      assert(slices.length > 1 && beats > 1, "搜索期间事件循环未推进");
    } finally {
      globalThis.Worker = originalWorker;
      clearInterval(heartbeat);
    }
    return slices.length + " 次让出，心跳 " + beats + " 次，最长一次 " + Math.max(...slices).toFixed(1) + " 毫秒";
  });
  test("后台任务 · 取消后丢弃着法", async () => {
    const job = globalThis.requestXiangqiMove({ fen: R.START, book: false, level: "master" }, { forceSlice: true });
    job.cancel();
    equal(await job.promise, null);
  });

  const levelNames = { novice: "入门", club: "进阶", expert: "高手", master: "大师" };
  for (const level of Object.keys(levelNames)) {
    benchmarks.push({
      name: levelNames[level],
      fn: async () => {
        const pos = middlegame();
        const middle = await solve(pos, { level });
        assert(R.legalMoves(pos).includes(middle.move));
        const tactics = [];
        for (const [name, sample, criterion] of [
          ["重炮", doubleCannon, answer => answer.move === mv("f5e5")],
          ["解将", response, answer => answer.move === mv("a2d2")],
          ["白送车", foundRook, answer => answer.move === mv("a2a7")],
          ["炮饵", defendedCannon, answer => answer.move === mv("a2d2")],
          ["短杀", endgame, answer => answer.move === mv("a2a7") && answer.score >= S.MATE - 5]
        ]) {
          const answer = await solve(sample(), { level, ms: Math.min(600, S.levels[level].ms) });
          if (criterion(answer)) tactics.push(name);
        }
        const move = R.notation(pos, middle.move);
        return { depth: middle.depth, time: middle.ms, wall: middle.wall, nodes: middle.nodes,
          move, transport: middle.transport, tactics,
          detail: move + " · 深度 " + middle.depth + " · " + middle.nodes.toLocaleString("en-US") +
            " 节点 · 引擎 " + middle.ms + " 毫秒 / 端到端 " + middle.wall + " 毫秒 (" + middle.transport + ")" +
            " · 战术 " + tactics.length + "/5〔" + tactics.join("、") + "〕" };
      }
    });
  }

  async function run(onReport) {
    const reports = [];
    for (const [group, list] of [["cases", cases], ["bench", benchmarks]]) {
      for (const item of list) {
        let record;
        try {
          const result = await item.fn();
          const data = typeof result === "string" ? { detail: result } : result;
          record = { group, name: item.name, ok: true, ...data };
        } catch (error) {
          record = { group, name: item.name, ok: false, detail: error.message };
        }
        reports.push(record);
        onReport(record);
      }
    }
    return reports;
  }
  if (browser) {
    const button = document.getElementById("rerun"), summary = document.getElementById("summary");
    const start = () => {
      button.disabled = true;
      summary.textContent = "运行中";
      document.getElementById("cases").replaceChildren();
      document.getElementById("bench").replaceChildren();
      globalThis.xiangqiTestResults = run(record => {
        const li = document.createElement("li"), status = document.createElement("strong"), name = document.createElement("span");
        status.textContent = record.ok ? "通过" : "失败";
        name.textContent = record.name;
        li.className = record.ok ? "" : "failed";
        li.append(status, name);
        if (record.detail) {
          const small = document.createElement("small");
          small.textContent = record.detail;
          li.append(small);
        }
        document.getElementById(record.group).append(li);
      }).then(records => {
        button.disabled = false;
        const failed = records.filter(record => !record.ok).length;
        summary.textContent = (records.length - failed) + " 项通过 · " + failed + " 项失败";
        return records;
      });
    };
    button.addEventListener("click", start);
    start();
  } else {
    run(record => console.log((record.ok ? "PASS" : "FAIL") + " " + record.name + (record.detail ? " · " + record.detail : "")))
      .then(records => {
        const failed = records.filter(record => !record.ok).length;
        console.log((records.length - failed) + "/" + records.length + " passed");
        process.exitCode = failed ? 1 : 0;
      });
  }
})();
