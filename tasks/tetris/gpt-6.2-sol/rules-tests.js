(function () {
  "use strict";

  const node = typeof module !== "undefined" && module.exports;
  const R = node ? require("./rules.js") : window.StacklineRules;
  const results = [];

  function test(name, run) {
    try {
      run();
      results.push({ name, passed: true });
    } catch (error) {
      results.push({ name, passed: false, detail: error.message });
    }
  }

  function equal(actual, expected) {
    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
      throw new Error("Expected " + JSON.stringify(expected) + ", received " + JSON.stringify(actual));
    }
  }

  function position(type, x, y, rotation = 0) {
    return { type, x, y, rotation };
  }

  function gameWith(type = "I", mode = "marathon") {
    const game = new R.Game(mode, () => 0);
    game.spawn(type);
    return game;
  }

  function prepareWell(game, depth) {
    game.board = R.createBoard();
    for (let y = R.HEIGHT - depth; y < R.HEIGHT; y++) {
      game.board[y].fill("J");
      game.board[y][9] = null;
    }
    game.piece = position("I", 7, 10, 1);
  }

  function score(lines, options = {}) {
    return R.scorePlacement({ lines, spin: null, perfect: false, level: 1, combo: -1, backToBack: false, ...options });
  }

  test("Each of 128 sequential bags across queue refills is a permutation of all seven pieces", () => {
    let seed = 86753;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const game = new R.Game("marathon", random);
    const seen = new Set();
    const sorted = R.TYPES.slice().sort();
    let type = game.piece.type;
    for (let bag = 0; bag < 128; bag++) {
      const draw = [];
      for (let i = 0; i < 7; i++) {
        equal(game.next.length, 5);
        draw.push(type);
        const next = game.next[0];
        type = game.takeNext();
        equal(type, next);
      }
      equal(draw.slice().sort(), sorted);
      seen.add(draw.join(""));
    }
    equal(seen.size > 1, true);
  });

  test("The field has 20 visible and four playable hidden rows", () => {
    const board = R.createBoard();
    equal([R.WIDTH, R.HEIGHT, R.HIDDEN_ROWS], [10, 24, 4]);
    equal(R.collides(board, position("T", 3, 0)), false);
    equal(R.collides(board, position("T", 3, -1)), true);
    board[1][4] = "I";
    equal(R.collides(board, position("T", 3, 0)), true);
  });

  test("SRS rotates every shape through all four states in both directions", () => {
    const board = R.createBoard();
    for (const type of R.TYPES) {
      for (const direction of [1, -1]) {
        const start = position(type, 3, 6);
        let piece = start;
        for (let i = 1; i <= 4; i++) {
          const rotated = R.rotate(board, piece, direction);
          equal([rotated.kick, rotated.piece.rotation], [0, (i * direction + 4) % 4]);
          piece = rotated.piece;
          equal(new Set(R.cells(piece).map((cell) => cell.join(","))).size, 4);
          if (type === "O") equal(R.cells(piece), R.cells(start));
        }
        equal(piece, start);
      }
    }
  });

  test("T kicks away from the left wall on both R→0 and R→2", () => {
    const board = R.createBoard();
    const piece = position("T", -1, 10, 1);
    equal(R.collides(board, piece), false);
    equal(R.rotate(board, piece, -1), { piece: position("T", 0, 10), kick: 1 });
    equal(R.rotate(board, piece, 1), { piece: position("T", 0, 10, 2), kick: 1 });
  });

  test("A grounded T kicks up from the floor in both directions", () => {
    const board = R.createBoard();
    const piece = position("T", 3, 22);
    equal(R.rotate(board, piece, 1), { piece: position("T", 2, 21, 1), kick: 2 });
    equal(R.rotate(board, piece, -1), { piece: position("T", 4, 21, 3), kick: 2 });
  });

  test("I uses a two-column kick at the left wall and the right wall", () => {
    const board = R.createBoard();
    equal(R.rotate(board, position("I", -2, 10, 1), -1), { piece: position("I", 0, 10), kick: 1 });
    equal(R.rotate(board, position("I", 8, 10, 3), -1), { piece: position("I", 6, 10, 2), kick: 1 });
  });

  test("I uses distinct two-row floor kicks in both directions", () => {
    const board = R.createBoard();
    const piece = position("I", 3, 22);
    equal(R.rotate(board, piece, 1), { piece: position("I", 4, 20, 1), kick: 4 });
    equal(R.rotate(board, piece, -1), { piece: position("I", 2, 20, 3), kick: 3 });
  });

  test("Clockwise rotation can enter the hidden buffer from the first visible row", () => {
    const game = gameWith("T");
    equal(game.piece.y, 3);
    equal(game.turn(1), true);
    equal(R.cells(game.piece).some(([, y]) => y < R.HIDDEN_ROWS), true);
  });

  test("Rotation fails if all five candidate positions collide", () => {
    const piece = position("T", 4, 11);
    const board = R.createBoard().map((row) => row.fill("L"));
    R.cells(piece).forEach(([x, y]) => { board[y][x] = null; });
    equal(R.collides(board, piece), false);
    equal(R.rotate(board, piece, 1), null);
    equal(R.rotate(board, piece, -1), null);
  });

  test("T-Spin front-corner detection follows all four orientations", () => {
    const corners = [[4, 10], [6, 10], [6, 12], [4, 12]];
    for (let facing = 0; facing < 4; facing++) {
      const piece = position("T", 4, 10, facing);
      const board = R.createBoard();
      corners.forEach(([x, y], index) => {
        if (index !== (facing + 3) % 4) board[y][x] = "L";
      });
      equal(R.spinType(board, piece, 0), "full");
      board[corners[facing][1]][corners[facing][0]] = null;
      equal(R.spinType(board, piece, 0), null);
    }
  });

  test("Three occupied corners can be Mini and the fifth SRS test upgrades it", () => {
    const board = R.createBoard();
    const piece = position("T", 3, 10);
    board[10][3] = board[12][3] = board[12][5] = "J";
    equal(R.spinType(board, piece, 0), "mini");
    equal(R.spinType(board, piece, 4), "full");
    equal(R.spinType(board, piece, null), null);
    equal(R.spinType(board, { ...piece, type: "J" }, 4), null);
  });

  test("A real fifth-kick T-Spin Double scores as full with zero-distance hard drop", () => {
    const game = gameWith("T");
    game.piece = position("T", 4, 10);
    game.board[10][4] = "J";
    game.board[12].fill("Z");
    game.board[13].fill("Z");
    game.board[12][4] = null;
    game.board[13][4] = game.board[13][5] = null;
    game.board[14][3] = game.board[15][4] = "Z";
    equal(R.collides(game.board, game.piece), false);
    equal(game.turn(1), true);
    equal(game.lastKick, 4);
    game.hardDrop();
    equal([game.lines, game.score, game.events.find((event) => event.type === "lock").spin], [2, 1200, "full"]);
  });

  for (let count = 1; count <= 4; count++) {
    test("Clear " + count + " row(s), drop cells above the gaps, and keep row order", () => {
      const board = R.createBoard();
      for (let y = 0; y < count; y++) board[R.HEIGHT - 1 - y * 2].fill("O");
      const top = R.HEIGHT - count * 2;
      board[top][0] = "I";
      if (count > 1) board[R.HEIGHT - 2][1] = "T";
      const result = R.clearRows(board);
      equal([result.board.length, result.cleared.length, result.perfect], [R.HEIGHT, count, false]);
      equal(result.board[top + count][0], "I");
      if (count > 1) equal(result.board[R.HEIGHT - 1][1], "T");
      equal(board[R.HEIGHT - 1][0], "O");
    });
  }

  test("Perfect clear checks all rows, including the hidden buffer", () => {
    const board = R.createBoard();
    equal(R.clearRows(board).perfect, false);
    board[R.HEIGHT - 1].fill("O");
    equal(R.clearRows(board).perfect, true);
    board[0][0] = "S";
    equal(R.clearRows(board).perfect, false);
  });

  test("Normal and T-Spin line awards use the level before the clear", () => {
    equal([1, 2, 3, 4].map((lines) => score(lines, { level: 2 }).points), [200, 600, 1000, 1600]);
    equal([0, 1, 2, 3].map((lines) => score(lines, { spin: "full" }).points), [400, 800, 1200, 1600]);
    equal([0, 1, 2].map((lines) => score(lines, { spin: "mini" }).points), [100, 200, 400]);
  });

  test("Back-to-back begins on a difficult clear, survives a miss and breaks on an ordinary clear", () => {
    const tetris = score(4);
    const miss = score(0, { ...tetris, spin: "mini" });
    const spin = score(1, { ...miss, spin: "full" });
    const single = score(1, spin);
    equal([tetris.points, tetris.boosted, miss.backToBack, miss.combo], [800, false, true, -1]);
    equal([spin.points, spin.boosted, single.backToBack], [1200, true, false]);
    equal(score(1, { spin: "mini", backToBack: true }).points, 300);
  });

  test("Consecutive clears add level-scaled Combo points and an empty lock resets the chain", () => {
    const a = score(1, { level: 3 });
    const b = score(2, { ...a, level: 3 });
    const c = score(1, { ...b, level: 3 });
    equal([a.combo, a.points, b.combo, b.points, c.combo, c.points], [0, 300, 1, 1050, 2, 600]);
    equal(score(0, c).combo, -1);
  });

  test("Perfect clear adds its own bonus, including a back-to-back four-line clear", () => {
    equal([1, 2, 3, 4].map((lines) => score(lines, { perfect: true }).points), [900, 1500, 2300, 2800]);
    equal(score(4, { perfect: true, backToBack: true, combo: 0 }).points, 4450);
  });

  test("First Hold consumes Next, a second is blocked, and a later swap keeps the queue", () => {
    const game = gameWith("I");
    const next = game.next[0];
    game.turn(1);
    equal([game.hold(), game.held, game.piece.type], [true, "I", next]);
    equal(game.piece.rotation, 0);
    equal(game.hold(), false);
    game.hardDrop();
    const active = game.piece.type;
    const queue = game.next;
    equal([game.hold(), game.held, game.piece.type], [true, active, "I"]);
    equal(game.next, queue);
  });

  test("The ghost agrees with hard drop, and only player-controlled descent awards drop points", () => {
    const game = gameWith("I");
    game.advance(1000);
    equal(game.score, 0);
    game.setSoftDrop(true);
    game.advance(70);
    equal(game.score, 3);
    game.setSoftDrop(false);
    const piece = game.piece;
    const target = R.landing(game.board, piece);
    game.hardDrop();
    equal(game.score, 3 + 2 * (target.y - piece.y));
    equal(R.cells(target).every(([x, y]) => game.board[y][x] === "I"), true);
  });

  test("Ground contact locks at 500 ms and blocked moves do not extend it", () => {
    const game = gameWith("O");
    game.piece = position("O", -1, 22);
    game.advance(499);
    equal(game.move(-1), false);
    equal(game.held, null);
    equal(game.board[23][0], null);
    game.advance(1);
    equal(game.board[23][0], "O");
  });

  test("Lock delay resets on successful movement and stops resetting after 15 moves", () => {
    const game = gameWith("O");
    game.piece = position("O", 3, 22);
    for (let i = 0; i < R.LOCK_RESETS; i++) {
      game.advance(490);
      equal(game.move(i % 2 ? -1 : 1), true);
      equal(game.lockTime, 0);
    }
    game.advance(450);
    equal(game.turn(1), true);
    equal(game.lockTime, 450);
    game.advance(50);
    equal(game.board[23].filter(Boolean).length, 2);
  });

  test("Spawn overlap causes block-out, including when Hold brings in a piece", () => {
    const game = gameWith("O");
    game.board[3][3] = "Z";
    game.held = "I";
    equal(game.hold(), true);
    equal([game.over, game.piece], ["block-out", null]);
  });

  test("A lock entirely above the visible field causes lock-out", () => {
    const game = gameWith("I");
    game.board[4][3] = "Z";
    game.spawn("I");
    game.advance(R.LOCK_DELAY);
    equal([game.over, game.board[3][3]], ["lock-out", "I"]);
  });

  test("A partially hidden lock can survive if the next spawn is clear", () => {
    const game = gameWith("O");
    game.board[5][0] = "Z";
    game.piece = position("O", -1, 3);
    game.advance(R.LOCK_DELAY);
    equal([game.over, game.board[3][0], game.board[4][0]], [null, "O", "O"]);
  });

  test("Marathon levels up on the tenth line and advances gravity at the new speed", () => {
    const game = gameWith("I");
    game.lines = 9;
    prepareWell(game, 4);
    game.hardDrop();
    equal([game.lines, game.level, game.events.find((event) => event.type === "lock").award.points], [13, 2, 2800]);
    const y = game.piece.y;
    game.advance(R.gravityInterval(2) - 1);
    equal(game.piece.y, y);
    game.advance(1);
    equal(game.piece.y, y + 1);
  });

  test("Sprint stops on reaching 40 lines and holds the finish time steady", () => {
    const game = gameWith("I", "sprint");
    game.lines = 38;
    game.advance(1350);
    prepareWell(game, 4);
    game.hardDrop();
    game.advance(1000);
    equal([game.over, game.elapsed, game.lines, game.level], ["sprint", 1350, 42, 1]);
  });

  test("Ultra stops at exactly 120 seconds even when an update crosses the deadline", () => {
    const game = gameWith("O", "ultra");
    game.elapsed = R.ULTRA_TIME - 1;
    game.advance(150);
    equal([game.over, game.elapsed, game.piece], ["time", R.ULTRA_TIME, null]);
  });

  const passed = results.filter((result) => result.passed).length;
  const summary = passed + " / " + results.length + " passed";
  if (node) {
    results.forEach(({ name, passed, detail }) => console.log((passed ? "PASS " : "FAIL ") + name + (detail ? " — " + detail : "")));
    console.log(summary);
    process.exitCode = passed === results.length ? 0 : 1;
  } else {
    const heading = document.getElementById("test-summary");
    heading.textContent = summary;
    heading.dataset.result = passed === results.length ? "pass" : "fail";
    const list = document.getElementById("test-results");
    for (const result of results) {
      const item = document.createElement("li");
      const label = document.createElement("b");
      item.dataset.result = result.passed ? "pass" : "fail";
      label.textContent = result.passed ? "PASS" : "FAIL";
      item.append(label, result.name + (result.detail ? " — " + result.detail : ""));
      list.append(item);
    }
  }
}());
