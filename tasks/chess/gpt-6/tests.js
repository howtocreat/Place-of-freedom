'use strict';

function chessTests(core, engine) {
  const suite = [];
  const test = (name, run) => suite.push({ name, run });
  function equal(actual, expected) {
    if (actual !== expected) throw new Error('预期 ' + expected + '，实际 ' + actual);
  }
  const has = (p, move) => Boolean(core.parseMove(p, move));
  function play(p, move) {
    const legal = core.parseMove(p, move);
    if (!legal) throw new Error('测试着法不合法：' + move);
    return core.make(p, legal);
  }
  const position = fen => core.fromFen(fen);
  const castle = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1';
  const ep = '7k/8/8/5pPK/8/8/8/8 w - f6 0 1';
  const pinnedEp = '7k/8/8/r4pPK/8/8/8/8 w - f6 0 1';
  const promote = '4k3/P7/8/8/8/8/8/4K3 w - - 0 1';
  const mateInOne = '7k/5Q2/6K1/8/8/8/8/8 w - - 0 1';
  const mateInTwo = '4K2k/1Q6/8/8/8/8/8/8 w - - 0 1';
  const looseQueen = '6k1/8/8/8/3q4/8/8/3R2K1 w - - 0 1';
  const poisonedRook = '6k1/8/2p5/3r4/8/8/8/3Q2K1 w - - 0 1';
  const solve = (p, options) => engine.finish(engine.search(p, { level: 'casual', ...options }));

  for (const [name, fen, counts] of [
    ['初始局面', core.START, [20, 400, 8902, 197281]],
    ['Kiwipete（易位与复杂吃子）', 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', [48, 2039, 97862]],
    ['残局（吃过路兵）', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', [14, 191, 2812, 43238]],
    ['战术局面（易位与升变）', 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', [6, 264, 9467]]
  ]) {
    test('Perft · ' + name + ' · ' + counts.join(' / '), () => {
      const p = position(fen);
      counts.forEach((expected, i) => equal(core.perft(p, i + 1), expected));
      equal(core.toFen(p), fen);
    });
  }

  test('绝对牵制 · 车可沿牵制线走，但不能横移', () => {
    const p = position('k3r3/8/8/8/8/8/4R3/4K3 w - - 0 1');
    equal(has(p, 'e2f2'), false);
    equal(has(p, 'e2e8'), true);
  });
  test('王不能进入相邻敌王的攻击格', () => {
    equal(has(position('8/8/8/8/4k3/8/4K3/8 w - - 0 1'), 'e2e3'), false);
  });
  test('短易位和长易位 · 王车落点与 SAN', () => {
    for (const [notation, king, rook] of [['O-O', 'g1', 'f1'], ['O-O-O', 'c1', 'd1']]) {
      const p = position(castle);
      const move = core.parseMove(p, notation);
      equal(core.san(p, move), notation);
      core.make(p, move);
      equal(p.board[core.square(king)], core.KING);
      equal(p.board[core.square(rook)], core.ROOK);
      equal(p.rights, 12);
    }
  });
  test('易位 · 被将军、经过受攻击格、落点受攻击均禁止', () => {
    for (const fen of [
      '1k2r3/8/8/8/8/8/8/R3K2R w KQ - 0 1',
      '1k3r2/8/8/8/8/8/8/R3K2R w KQ - 0 1',
      '1k4r1/8/8/8/8/8/8/R3K2R w KQ - 0 1'
    ]) equal(has(position(fen), 'O-O'), false);
    equal(has(position('1k2r3/8/8/8/8/8/8/R3K2R w KQ - 0 1'), 'O-O-O'), false);
  });
  test('长易位 · 仅车经过的 b1 可以被攻击', () => {
    const p = position('1r2k3/8/8/8/8/8/8/R3K2R w KQ - 0 1');
    equal(has(p, 'O-O-O'), true);
  });
  test('易位 · 王车返回原位也无法恢复权利', () => {
    const p = position(castle);
    for (const move of ['h1h2', 'a8a7', 'h2h1', 'a7a8']) play(p, move);
    equal(has(p, 'O-O'), false);
    equal(has(p, 'O-O-O'), true);
    equal(has(p, 'e8c8'), false);
    play(p, 'e1e2');
    play(p, 'e8e7');
    play(p, 'e2e1');
    equal(has(p, 'e7e8'), true);
    play(p, 'e7e8');
    equal(p.rights, 0);
  });
  test('角落的车被吃时取消对应易位权', () => {
    const p = position(castle);
    play(p, 'a1a8');
    equal(p.rights, 5);
  });
  test('吃过路兵 · 只有紧接双步的下一手有效', () => {
    const p = position('7k/5p2/8/6PK/8/8/8/8 b - - 0 1');
    play(p, 'f7f5');
    equal(core.toFen(p), ep.replace('0 1', '0 2'));
    const move = core.parseMove(p, 'gxf6');
    equal(core.flags(move), core.CAPTURE | core.EP);
    const restore = core.make(p, move);
    equal(p.board[core.square('f5')], 0);
    equal(p.board[core.square('f6')], core.PAWN);
    core.unmake(p, move, restore);
    for (const step of ['h5h4', 'h8g8']) play(p, step);
    equal(has(p, 'g5f6'), false);
  });
  test('吃过路兵 · 横向抽走两兵时须检查己王', () => {
    equal(has(position(pinnedEp), 'g5f6'), false);
    equal(core.key(position(pinnedEp)), core.key(position(pinnedEp.replace('f6', '-'))));
    equal(core.key(position(ep)) === core.key(position(ep.replace('f6', '-'))), false);
  });
  test('四种升变 · SAN 包含后缀和将军', () => {
    const p = position(promote);
    equal(core.legal(p).filter(move => core.promotion(move)).length, 4);
    equal(core.san(p, core.parseMove(p, 'a7a8q')), 'a8=Q+');
    for (const [letter, type] of [['q', core.QUEEN], ['r', core.ROOK], ['b', core.BISHOP], ['n', core.KNIGHT]]) {
      const move = core.parseMove(p, 'a7a8' + letter);
      const restore = core.make(p, move);
      equal(p.board[core.square('a8')], type);
      core.unmake(p, move, restore);
      equal(core.toFen(p), promote);
    }
  });
  test('SAN · 同类棋子歧义和简写', () => {
    const p = position('4k3/8/8/8/8/8/8/1N2KN2 w - - 0 1');
    equal(core.san(p, core.parseMove(p, 'b1d2')), 'Nbd2');
    equal(core.san(p, core.parseMove(p, 'f1d2')), 'Nfd2');
    equal(core.parseMove(p, 'Nd2'), 0);
    equal(core.uci(core.parseMove(position(core.START), 'Nf3')), 'g1f3');
  });
  test('将杀 · SAN 出现 #，且超过 100 半回合时仍先判杀', () => {
    const p = position(mateInOne.replace('0 1', '99 50'));
    const move = core.parseMove(p, 'f7g7');
    equal(core.san(p, move), 'Qg7#');
    core.make(p, move);
    equal(core.outcome(p).reason, 'mate');
    equal(core.outcome(p).winner, core.WHITE);
  });
  test('逼和 · 未被将军且没有合法着法', () => {
    equal(core.outcome(position(mateInOne.replace(' w ', ' b '))).reason, 'stalemate');
  });
  test('三次重复 · 第二次继续，第三次和棋', () => {
    const p = position(core.START);
    const first = core.key(p);
    for (let cycle = 0; cycle < 2; cycle++) {
      for (const move of ['g1f3', 'g8f6', 'f3g1', 'f6g8']) play(p, move);
      equal(core.key(p), first);
      equal(core.repetition(p), cycle + 2);
      equal(core.outcome(p)?.reason || '-', cycle ? 'repetition' : '-');
    }
  });
  test('Zobrist · 行棋方、易位权与增量哈希重建', () => {
    equal(core.key(position(castle)) === core.key(position(castle.replace(' w ', ' b '))), false);
    equal(core.key(position(castle)) === core.key(position(castle.replace('KQkq', 'Qkq'))), false);
    for (const fen of [castle, ep, promote, core.START]) {
      const p = position(fen);
      const startingHash = core.key(p);
      for (const move of core.legal(p)) {
        const restore = core.make(p, move);
        equal(core.key(p), core.key(position(core.toFen(p))));
        core.unmake(p, move, restore);
        equal(core.key(p), startingHash);
        equal(p.repLo.length, 1);
      }
    }
  });
  test('五十回合 · 100 半回合触发，兵步和吃子归零', () => {
    const p = position('4k3/8/8/8/8/8/8/R3K3 w - - 99 50');
    equal(core.outcome(p), null);
    play(p, 'a1a2');
    equal(core.outcome(p).reason, 'fifty');
    const pawn = position('4k3/8/8/8/8/8/P7/4K3 w - - 99 50');
    play(pawn, 'a2a4');
    equal(pawn.half, 0);
    const capture = position('4k3/8/8/8/8/r7/8/R3K3 w - - 99 50');
    play(capture, 'a1a3');
    equal(capture.half, 0);
  });
  test('子力不足 · 裸王、单象、单马和同色格象', () => {
    for (const fen of [
      '4k3/8/8/8/8/8/8/4K3 w - - 0 1',
      '4k3/8/8/8/8/8/8/2B1K3 w - - 0 1',
      '4k3/8/8/8/8/8/8/1N2K3 w - - 0 1',
      '4k3/8/8/8/5b2/8/8/2B1K3 w - - 0 1'
    ]) equal(core.outcome(position(fen)).reason, 'material');
    equal(core.outcome(position('4k3/8/8/8/4b3/8/8/2B1K3 w - - 0 1')), null);
    equal(core.outcome(position('4k3/8/8/8/8/8/8/1NN1K3 w - - 0 1')), null);
  });
  test('FEN · 往返与无效王、移位车、过路兵字段', () => {
    for (const fen of [core.START, castle, ep, pinnedEp, promote]) equal(core.toFen(position(fen)), fen);
    for (const fen of [
      '8/8/8/8/8/8/8/4K3 w - - 0 1',
      '4k3/8/8/8/8/8/8/4K3 w K - 0 1',
      '4k3/8/8/8/8/8/8/4K3 w - g6 0 1'
    ]) {
      let invalid = false;
      try { position(fen); } catch { invalid = true; }
      equal(invalid, true);
    }
  });
  test('AI · 一步将杀', () => {
    const p = position(mateInOne);
    const result = solve(p);
    equal(result.score, engine.MATE - 1);
    play(p, core.uci(result.move));
    equal(core.outcome(p).reason, 'mate');
  });
  test('AI · 找到唯一二步杀 Kf7', () => {
    const p = position(mateInTwo);
    const result = solve(p);
    equal(core.uci(result.move), 'e8f7');
    equal(result.score, engine.MATE - 3);
    play(p, core.uci(result.move));
    for (const reply of core.legal(p)) {
      const undo = core.make(p, reply);
      equal(solve(p, { depth: 1 }).score, engine.MATE - 1);
      core.unmake(p, reply, undo);
    }
  });
  test('AI · 四档都吃掉白送的后', () => {
    for (const level of Object.keys(engine.levels)) {
      equal(core.uci(solve(position(looseQueen), { level, depth: 3, book: false }).move), 'd1d4');
    }
  });
  test('AI · 静态搜索拒绝被小兵保护的诱饵车', () => {
    const p = position(poisonedRook);
    const result = solve(p, { depth: 1 });
    equal(core.uci(result.move) === 'd1d5', false);
    play(p, core.uci(result.move));
    equal(core.legal(p).some(move => Math.abs(core.captured(p, move)) === core.QUEEN && Math.abs(p.board[core.from(move)]) === core.PAWN), false);
  });
  test('AI · 四种一手开局均可匹配开局库', () => {
    for (const first of ['e4', 'd4', 'c4', 'Nf3']) {
      const p = position(core.START);
      play(p, first);
      const result = solve(p, { level: 'master', random: () => .25 });
      equal(result.depth, 0);
      equal(core.legal(p).includes(result.move), true);
      equal(Boolean(result.label), true);
    }
  });
  test('AI · 中途取消搜索恢复原局面与哈希历史', () => {
    const p = position(core.START);
    const key = core.key(p);
    const search = engine.search(p, { level: 'master', book: false });
    for (let i = 0; i < 4; i++) search.next();
    search.return();
    equal(core.toFen(p), core.START);
    equal(core.key(p), key);
    equal(p.repLo.length, 1);
  });

  return suite;
}

const chessBenchmarkFen = 'r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 4 7';

function chessMatch(core, engine, white, black, cap = 24) {
  const p = core.fromFen(chessBenchmarkFen);
  let seed = 1937;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  const notation = [];
  const samples = { [white]: [], [black]: [] };
  const start = performance.now();
  for (let ply = 0; ply < cap && !core.outcome(p); ply++) {
    const level = p.side === core.WHITE ? white : black;
    const found = engine.finish(engine.search(p, { level, random }));
    if (!found || !core.legal(p).includes(found.move)) throw new Error('Search returned an illegal move.');
    notation.push(core.san(p, found.move));
    samples[level].push(found.depth);
    core.make(p, found.move);
  }
  const material = [0, 1, 3, 3, 5, 9, 0];
  const balance = core.SQUARES.reduce((sum, sq) => sum + Math.sign(p.board[sq]) * material[Math.abs(p.board[sq])], 0);
  return {
    white, black, plies: notation.length, outcome: core.outcome(p), balance, evaluation: engine.evaluate(p),
    depth: Object.fromEntries(Object.entries(samples).map(([level, values]) =>
      [level, values.length ? [Math.min(...values), Math.max(...values)] : []])),
    notation: notation.join(' '), seconds: +((performance.now() - start) / 1000).toFixed(1)
  };
}

if (typeof module !== 'undefined') {
  module.exports = { chessTests, chessBenchmarkFen };
  if (require.main === module) {
    const { ChessCore } = require('./core.js');
    const { createChessBook } = require('./book.js');
    const { createChessEngine } = require('./engine.js');
    const engine = createChessEngine(ChessCore, createChessBook(ChessCore));
    if (process.argv[2] === '--matches') {
      const pair = process.argv.slice(3);
      if (pair.length && (pair.length !== 2 || !pair.every(level => level in engine.levels) || pair[0] === pair[1])) {
        throw new Error('Supply two distinct levels: beginner, casual, expert, master.');
      }
      const pairs = pair.length ? [pair] : [['beginner', 'casual'], ['casual', 'expert'], ['expert', 'master'], ['master', 'beginner']];
      for (const [white, black] of pairs) {
        for (const side of [[white, black], [black, white]]) console.log(JSON.stringify(chessMatch(ChessCore, engine, ...side)));
      }
    } else {
      const suite = chessTests(ChessCore, engine);
      let failures = 0;
      for (const { name, run } of suite) {
        try { run(); console.log('PASS ' + name); }
        catch (error) { failures++; console.error('FAIL ' + name + '\n  ' + error.message); }
      }
      console.log((suite.length - failures) + '/' + suite.length + ' passed');
      process.exitCode = Number(failures > 0);
    }
  }
}
