"use strict";

function createXiangqiSearch(rules) {
  const { RED, K, A, E, H, R, C, P, x, y, rays, horsesOut, crossed, sideIndex, from, to } = rules;
  const MATE = 30000, DECISIVE = 29000, INF = 32000, MAX_PLY = 64;
  const values = [0, 10000, 112, 117, 414, 925, 442, 92];
  const pst = Array.from({ length: 8 }, () => new Int16Array(90));
  for (let s = 0; s < 90; s++) {
    const file = x[s], rank = y[s], advance = 9 - rank, center = 4 - Math.abs(4 - file);
    pst[K][s] = (file === 4 ? 11 : 1) - advance * 7;
    pst[A][s] = (file === 4 ? 13 : 8) - advance;
    pst[E][s] = (file === 4 ? 14 : center * 2) - Math.max(0, advance - 2) * 2;
    pst[H][s] = center * 11 + [-14, 4, 22, 12, 17, 23, 25, 29, 17, 4][advance];
    pst[R][s] = advance * 4 + (file === 3 || file === 5 ? 15 : center * 2) - (file === 0 || file === 8 ? 8 : 0);
    pst[C][s] = center * 5 + (file === 4 && advance >= 2 && advance <= 6 ? 22 : 0)
      + (advance === 2 ? 9 : 0) - Math.max(0, advance - 6) * 7;
    pst[P][s] = advance < 5 ? advance * 4 + center * 2 :
      [54, 70, 91, 94, 59][advance - 5] + center * 9 + (advance >= 7 && center >= 3 ? 27 : 0);
  }

  function evaluate(pos, detailed) {
    const b = pos.b;
    let score = 0, phase = 0, redH = 0, blackH = 0, redC = 0, blackC = 0;
    let redGuards = 0, blackGuards = 0, redRook = -1, blackRook = -1;
    for (let s = 0; s < 90; s++) {
      const piece = b[s];
      if (!piece) continue;
      const side = piece > 0 ? RED : -RED, kind = piece * side;
      const relative = side === RED ? s : 89 - s;
      let value = (kind === K ? 0 : values[kind]) + pst[kind][relative];
      if (kind === H) {
        phase += 2;
        if (side === RED) redH++; else blackH++;
        if (detailed) {
          const jumps = horsesOut[s];
          let mobility = 0;
          for (let i = 0; i < jumps.length; i += 2) if (!b[jumps[i + 1]] && b[jumps[i]] * side <= 0) mobility++;
          value += (mobility - 4) * 5;
        }
      } else if (kind === C) {
        phase += 2;
        if (side === RED) redC++; else blackC++;
        if (detailed) {
          const enemyKing = pos.kings[sideIndex(-side)];
          if (x[s] === x[enemyKing]) {
            const delta = s < enemyKing ? 9 : -9;
            let screens = 0;
            for (let i = s + delta; i !== enemyKing && i >= 0 && i < 90; i += delta) if (b[i]) screens++;
            if (!screens) value += 38;
            else if (screens === 1) value += 23;
          }
        }
      } else if (kind === R) {
        phase += 3;
        if (detailed) {
          const other = side === RED ? redRook : blackRook;
          if (side === RED) redRook = s; else blackRook = s;
          let mobility = 0;
          for (const line of rays[s]) {
            for (const target of line) {
              if (target === other) value += 35;
              if (b[target]) break;
              mobility++;
            }
          }
          value += mobility * 3;
        }
      } else if (kind === E || kind === A) {
        if (side === RED) redGuards++; else blackGuards++;
      }
      score += side * value;
    }
    const end = Math.max(0, 27 - phase);
    if (detailed) {
      const shelter = (guards, cannons) => guards * guards * 3 + guards * cannons * 4;
      score += shelter(redGuards, redC) - shelter(blackGuards, blackC);
      score += Math.trunc(end * (redH - blackH) * 1.6);
      score += Math.trunc(end * (redC * (redGuards - 2) - blackC * (blackGuards - 2)) * 0.5);
    }
    return score * pos.side + 8;
  }

  const openings = [
    ["中炮对屏风马", "h2e2 h9g7 h0g2 b9c7 i0h0 a9b9 b0c2 i9h9"],
    ["中炮对屏风马", "b2e2 b9c7 b0c2 h9g7 a0b0 i9h9 h0g2 a9b9"],
    ["顺炮", "h2e2 h7e7 h0g2 h9g7 i0h0 i9h9 b0c2 b9c7"],
    ["反宫马", "h2e2 b9c7 h0g2 h7f7 i0h0 h9g7 b0c2 i9h9"],
    ["飞相局", "c0e2 h7e7 b0c2 h9g7 h0g2 b9c7 i0h0 i9h9"],
    ["仙人指路", "c3c4 h7f7 h2e2 h9g7 h0g2 b9c7 i0h0 i9h9"]
  ];
  const book = new Map();
  const bookKey = pos => pos.hash + "/" + pos.lock;
  for (const [name, line] of openings) {
    const pos = rules.parseFEN(rules.START);
    for (const token of line.split(" ")) {
      const move = rules.decodeCoordinate(token);
      if (!rules.legalMoves(pos).includes(move)) throw new Error("开局库着法非法 · " + name + " " + token);
      const key = bookKey(pos);
      if (!book.has(key)) book.set(key, []);
      book.get(key).push({ move, name });
      rules.make(pos, move);
    }
  }

  const levels = {
    novice: { depth: 2, ms: 280, varied: true },
    club: { depth: 3, ms: 700, quiescence: true },
    expert: { depth: 16, ms: 1000, quiescence: true, table: true, book: true, detailed: true, extensions: 1 },
    master: { depth: 24, ms: 2900, quiescence: true, table: true, book: true, detailed: true, extensions: 2, pruning: true }
  };
  const EXACT = 1, LOWER = 2, UPPER = 3;

  function* search(request) {
    const profile = levels[request.level] || levels.master;
    const rng = request.seed === undefined ? Math.random : (() => {
      let state = request.seed >>> 0;
      return () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
    })();
    const pos = rules.parseFEN(request.fen);
    const entries = request.history?.length ? request.history.slice() : [rules.mark(pos)];
    const initial = entries.length - 1;
    const started = performance.now(), budget = request.ms ?? profile.ms;
    const rootMoves = rules.legalMoves(pos);
    const rootOutcome = rules.outcome(pos, entries, rootMoves);
    const result = (move, depth, score, extra) => ({ move, depth, score, nodes,
      ms: Math.round(performance.now() - started), ...extra });
    let nodes = 0;
    if (rootOutcome) return result(-1, 0, 0, { outcome: rootOutcome });
    if (profile.book && request.book !== false && pos.full <= 4 && pos.half < 12) {
      const candidates = book.get(bookKey(pos))?.filter(entry => rootMoves.includes(entry.move));
      if (candidates?.length) {
        const choice = candidates[Math.floor(rng() * candidates.length)];
        return result(choice.move, 0, null, { book: choice.name });
      }
    }

    const STOP = {};
    const mask = (1 << 17) - 1;
    const keys = profile.table ? new Int32Array(mask + 1) : null;
    const locks = profile.table ? new Int32Array(mask + 1) : null;
    const contexts = profile.table ? new Int32Array(mask + 1) : null;
    const scores = profile.table ? new Int16Array(mask + 1) : null;
    const depths = profile.table ? new Uint8Array(mask + 1) : null;
    const types = profile.table ? new Uint8Array(mask + 1) : null;
    const choices = profile.table ? new Uint16Array(mask + 1) : null;
    const moveHistory = [null, new Int32Array(1 << 14), new Int32Array(1 << 14)];
    const stack = Array.from({ length: MAX_PLY + 1 }, () => ({
      moves: [], ranks: [], undo: {}, entry: {}, killers: [-1, -1]
    }));
    function hashContext(prior, entry) {
      if (entry.reset) return 0;
      return Math.imul(prior ^ entry.hash, 0x01000193) ^ entry.lock ^ (entry.check ? 0x71bd927d : 0);
    }
    let rootContext = 0;
    for (const entry of entries) rootContext = hashContext(rootContext, entry);
    const endScore = (ruling, ply) => ruling.winner === 0 ? 0 :
      ruling.winner === pos.side ? MATE - ply : -MATE + ply;

    function* tick() {
      // The fallback can pause the entire recursive stack at this checkpoint.
      yield;
      if (performance.now() - started >= budget) throw STOP;
    }

    function rankMoves(frame, tt, history, capturesOnly) {
      const list = rules.pseudoMoves(pos, capturesOnly, frame.moves), ranks = frame.ranks;
      for (let i = 0; i < list.length; i++) {
        const move = list[i], capture = pos.b[to(move)];
        ranks[i] = move === tt ? 2000000 : capture ?
          1000000 + values[Math.abs(capture)] * 12 - values[Math.abs(pos.b[from(move)])] :
          move === frame.killers[0] ? 950000 : move === frame.killers[1] ? 940000 : history[move];
      }
      return list;
    }

    function nextMove(frame, index) {
      const { moves, ranks } = frame;
      let best = index;
      for (let j = index + 1; j < moves.length; j++) if (ranks[j] > ranks[best]) best = j;
      if (best !== index) {
        const move = moves[index], rank = ranks[index];
        moves[index] = moves[best]; ranks[index] = ranks[best];
        moves[best] = move; ranks[best] = rank;
      }
      return moves[index];
    }

    function* quiescence(alpha, beta, ply, qDepth, checked, path, virtual) {
      if ((++nodes & 31) === 0) yield* tick();
      const frame = stack[ply], side = pos.side;
      const ruling = virtual ? null : rules.repetition(entries, path) ||
        (pos.half >= 120 ? { winner: 0 } : null);
      if (ruling) return rules.legalMoves(pos, true, frame.moves) ? endScore(ruling, ply) : -MATE + ply;
      const staticScore = evaluate(pos, profile.detailed);
      if (ply >= MAX_PLY || qDepth >= 18 || (!checked && qDepth >= 10)) {
        return rules.legalMoves(pos, true, frame.moves) ? staticScore : -MATE + ply;
      }
      let best = checked ? -INF : staticScore;
      if (!checked && staticScore >= beta) {
        return rules.legalMoves(pos, true, frame.moves) ? staticScore : -MATE + ply;
      }
      if (!checked && staticScore > alpha) alpha = staticScore;
      const moves = rankMoves(frame, -1, moveHistory[sideIndex(side)], !checked);
      let count = 0;
      for (let i = 0; i < moves.length; i++) {
        const move = nextMove(frame, i);
        rules.make(pos, move, frame.undo);
        if (rules.inCheck(pos, side)) {
          rules.unmake(pos, move, frame.undo);
          continue;
        }
        count++;
        const check = rules.inCheck(pos);
        entries[path + 1] = rules.mark(pos, move, frame.undo, check, frame.entry);
        const score = -(yield* quiescence(-beta, -alpha, ply + 1, qDepth + 1, check, path + 1, virtual));
        rules.unmake(pos, move, frame.undo);
        if (score > best) best = score;
        if (score > alpha) alpha = score;
        if (alpha >= beta) return best;
      }
      if (!count && (checked || !rules.legalMoves(pos, true, frame.moves))) return -MATE + ply;
      return best;
    }

    function* negamax(depth, alpha, beta, ply, path, context, extensions, virtual = false) {
      if ((++nodes & 31) === 0) yield* tick();
      const frame = stack[ply], side = pos.side, checked = rules.inCheck(pos);
      const ruling = virtual ? null : rules.repetition(entries, path) ||
        (pos.half >= 120 ? { winner: 0 } : null);
      if (ruling) return rules.legalMoves(pos, true, frame.moves) ? endScore(ruling, ply) : -MATE + ply;
      if (checked && extensions > 0 && depth <= 6 && ply < MAX_PLY - 1) {
        extensions--;
        depth++;
      }
      if (depth <= 0 || ply >= MAX_PLY - 1) {
        if (profile.quiescence) return yield* quiescence(alpha, beta, ply, 0, checked, path, virtual);
        return rules.legalMoves(pos, true, frame.moves) ? evaluate(pos, false) : -MATE + ply;
      }

      const pv = beta - alpha > 1, originalAlpha = alpha;
      const index = pos.hash & mask;
      const identity = profile.table && keys[index] === pos.hash && locks[index] === pos.lock && types[index];
      const signature = context ^ Math.imul(pos.half, 0x9e3779b9) ^ (extensions << 26);
      const tt = identity ? choices[index] : -1;
      if (identity && !pv && !virtual && contexts[index] === signature && depths[index] >= depth) {
        const stored = scores[index];
        const score = stored > DECISIVE ? stored - ply : stored < -DECISIVE ? stored + ply : stored;
        if (types[index] === EXACT || (types[index] === LOWER && score >= beta) || (types[index] === UPPER && score <= alpha)) return score;
      }
      if (profile.pruning && !virtual && !pv && !checked && depth >= 3 && Math.abs(beta) < DECISIVE &&
          pos.half < 110 && pos.b.some(piece => piece * side === R || piece * side === H || piece * side === C) &&
          evaluate(pos, true) >= beta && rules.legalMoves(pos, true, frame.moves)) {
        rules.nullTurn(pos);
        const score = -(yield* negamax(depth - 1 - (depth >= 6 ? 3 : 2), -beta, 1 - beta,
          ply + 1, path, 0, extensions, true));
        rules.nullTurn(pos);
        if (score >= beta && Math.abs(score) < DECISIVE) return score;
      }

      const history = moveHistory[sideIndex(side)], moves = rankMoves(frame, tt, history, false);
      let best = -INF, bestMove = -1, count = 0;
      for (let i = 0; i < moves.length; i++) {
        const move = nextMove(frame, i);
        rules.make(pos, move, frame.undo);
        if (rules.inCheck(pos, side)) {
          rules.unmake(pos, move, frame.undo);
          continue;
        }
        const check = rules.inCheck(pos);
        const entry = rules.mark(pos, move, frame.undo, check, frame.entry);
        entries[path + 1] = entry;
        const childContext = hashContext(context, entry);
        const reduction = profile.pruning && depth >= 3 && count >= (pv ? 5 : 3) && !checked && !check &&
          !frame.undo.capture && frame.ranks[i] < 940000 ? (depth >= 6 && count >= 9 ? 2 : 1) : 0;
        let score;
        if (!count) {
          score = -(yield* negamax(depth - 1, -beta, -alpha, ply + 1, path + 1, childContext, extensions, virtual));
        } else {
          score = -(yield* negamax(depth - 1 - reduction, -alpha - 1, -alpha, ply + 1, path + 1, childContext, extensions, virtual));
          if (reduction && score > alpha) {
            score = -(yield* negamax(depth - 1, -alpha - 1, -alpha, ply + 1, path + 1, childContext, extensions, virtual));
          }
          if (score > alpha && score < beta) {
            score = -(yield* negamax(depth - 1, -beta, -alpha, ply + 1, path + 1, childContext, extensions, virtual));
          }
        }
        count++;
        rules.unmake(pos, move, frame.undo);
        if (score > best) { best = score; bestMove = move; }
        if (score > alpha) alpha = score;
        if (alpha >= beta) {
          if (!frame.undo.capture) {
            if (move !== frame.killers[0]) {
              frame.killers[1] = frame.killers[0];
              frame.killers[0] = move;
            }
            history[move] += depth * depth * (1 - history[move] / 24000);
          }
          break;
        }
      }
      if (!count) return -MATE + ply;
      if (profile.table && !virtual && (!identity || depth + 2 >= depths[index] || contexts[index] !== signature)) {
        keys[index] = pos.hash;
        locks[index] = pos.lock;
        contexts[index] = signature;
        scores[index] = best > DECISIVE ? best + ply : best < -DECISIVE ? best - ply : best;
        depths[index] = depth;
        types[index] = best >= beta ? LOWER : best <= originalAlpha ? UPPER : EXACT;
        choices[index] = bestMove;
      }
      return best;
    }

    const roots = rootMoves.map(move => ({ move, score: -INF }));
    let selected = rootMoves[0], score = 0, completed = 0, varied = [];
    const undo = {}, rootEntry = {};
    const sidePoints = moveHistory[sideIndex(pos.side)];
    const materialOrder = move => pos.b[to(move)] ? 1000 + values[Math.abs(pos.b[to(move)])] : sidePoints[move];
    roots.sort((a, b) => materialOrder(b.move) - materialOrder(a.move));
    try {
      for (let depth = 1; depth <= (request.depth ?? profile.depth); depth++) {
        let alpha = -INF, iterationMove = roots[0].move;
        const extensions = profile.extensions || 0;
        for (const root of roots) {
          rules.make(pos, root.move, undo);
          entries[initial + 1] = rules.mark(pos, root.move, undo, rules.inCheck(pos), rootEntry);
          const context = hashContext(rootContext, rootEntry);
          const window = profile.varied ? INF : -alpha;
          const value = -(yield* negamax(depth - 1, -INF, window, 1, initial + 1, context, extensions));
          rules.unmake(pos, root.move, undo);
          root.score = value;
          if (value > alpha) { alpha = value; iterationMove = root.move; }
        }
        selected = iterationMove;
        score = alpha;
        completed = depth;
        roots.sort((a, b) => (b.move === selected) - (a.move === selected) || b.score - a.score);
        if (profile.varied) varied = roots.map(root => ({ ...root }));
        if (score > DECISIVE || score < -DECISIVE || performance.now() - started > budget * 0.92) break;
      }
    } catch (error) {
      if (error !== STOP) throw error;
    }
    if (profile.varied && Math.abs(score) < DECISIVE && varied.length) {
      const options = varied.slice(0, 7).filter(root => root.score >= score - 125);
      const weights = options.map(root => Math.exp((root.score - score) / 63));
      let roll = rng() * weights.reduce((sum, weight) => sum + weight, 0);
      for (let i = 0; i < options.length; i++) {
        roll -= weights[i];
        if (roll <= 0) { selected = options[i].move; score = options[i].score; break; }
      }
    }
    return result(selected, completed, score);
  }

  return { search, levels, evaluate, openings, MATE };
}

globalThis.XiangqiSearch = createXiangqiSearch(globalThis.XiangqiRules);
