'use strict';

function createChessEngine(core, pickBook) {
  const { PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, SQUARES, CAPTURE, CASTLE } = core;
  const VALUE = [0, 100, 320, 335, 505, 950, 20000];
  const MG = [0, 100, 322, 338, 504, 950, 0];
  const EG = [0, 123, 312, 350, 536, 941, 0];
  const PHASE = [0, 0, 1, 1, 2, 4, 0];
  const MAX_PHASE = 24;
  const MATE = 32000, MATE_BAND = 31000, INF = 33000, MAX_PLY = 88;
  const EXACT = 1, LOWER = 2, UPPER = 3;
  const TIMED_OUT = Symbol('search time expired');
  const levels = {
    beginner: { depth: 2, ms: 1100, noise: 45, book: false, prune: false },
    casual: { depth: 3, ms: 1700, noise: 0, book: false, prune: false },
    expert: { depth: 40, ms: 1000, noise: 0, book: true, prune: true },
    master: { depth: 50, ms: 3050, noise: 0, book: true, prune: true }
  };

  const middle = Array.from({ length: 7 }, () => new Int16Array(128));
  const ending = Array.from({ length: 7 }, () => new Int16Array(128));
  for (const sq of SQUARES) {
    const file = sq & 7, rank = sq >> 4, advance = 6 - rank;
    const centerFile = 7 - Math.abs(2 * file - 7), centerRank = 7 - Math.abs(2 * rank - 7);
    const center = centerFile + centerRank;
    middle[PAWN][sq] = advance * 5 + centerFile * (advance > 0 ? 3 : 0) - (advance === 0 && (file === 3 || file === 4) ? 14 : 0);
    ending[PAWN][sq] = advance * 10 + centerFile;
    middle[KNIGHT][sq] = center * 7 - 43 - (centerFile === 0 ? 18 : 0) - (rank === 7 ? 13 : 0);
    ending[KNIGHT][sq] = center * 5 - 32;
    middle[BISHOP][sq] = center * 3 - 16 + (rank < 7 ? 10 : 0);
    ending[BISHOP][sq] = center * 3 - 17;
    middle[ROOK][sq] = (rank === 1 ? 21 : 0) + centerFile * 2 + (rank === 7 ? 5 : 0);
    ending[ROOK][sq] = (rank === 1 ? 13 : 0) + centerFile;
    middle[QUEEN][sq] = center * 2 - 10 - (rank < 5 ? (5 - rank) * 9 : 0);
    ending[QUEEN][sq] = center * 4 - 17;
    middle[KING][sq] = -center * 5 - (7 - rank) * 8 + ((file === 6 || file === 2) && rank === 7 ? 34 : 0);
    ending[KING][sq] = center * 7 - 45;
  }
  const pawnFiles = new Int8Array(20);
  const pawnFront = new Int8Array(20);
  const pawnSquares = new Int8Array(16);
  const rookSquares = new Int8Array(20);
  const knightOffsets = [-33, -31, -18, -14, 14, 18, 31, 33];
  const bishopOffsets = [-17, -15, 15, 17];

  function evaluate(p) {
    const { board } = p;
    let mg = 0, eg = 0, phase = 0, bishopsW = 0, bishopsB = 0, pawnCount = 0, rookCount = 0;
    pawnFiles.fill(0);
    pawnFront.fill(-1);
    for (const sq of SQUARES) {
      const piece = board[sq];
      if (!piece) continue;
      const side = piece > 0 ? 1 : -1, type = piece * side;
      const relative = side > 0 ? sq : sq ^ 112;
      const file = (sq & 7) + (side > 0 ? 1 : 11);
      mg += side * (MG[type] + middle[type][relative]);
      eg += side * (EG[type] + ending[type][relative]);
      phase += PHASE[type];
      if (type === PAWN) {
        pawnSquares[pawnCount++] = sq;
        pawnFiles[file]++;
        pawnFront[file] = Math.max(pawnFront[file], 7 - (relative >> 4));
      } else if (type === ROOK) {
        rookSquares[rookCount++] = sq;
      } else if (type === BISHOP || type === KNIGHT) {
        let mobility = 0;
        if (type === BISHOP) {
          if (side > 0) bishopsW++;
          else bishopsB++;
          for (const delta of bishopOffsets) {
            for (let target = sq + delta; !(target & 0x88); target += delta) {
              if (board[target] * side > 0) break;
              mobility++;
              if (board[target]) break;
            }
          }
        } else {
          for (const delta of knightOffsets) {
            const target = sq + delta;
            if (!(target & 0x88) && board[target] * side <= 0) mobility++;
          }
        }
        mg += side * mobility * 4;
        eg += side * mobility * 2;
      }
    }
    const bishopPair = Number(bishopsW > 1) - Number(bishopsB > 1);
    mg += bishopPair * 28;
    eg += bishopPair * 45;
    for (let i = 0; i < pawnCount; i++) {
      const sq = pawnSquares[i], side = board[sq];
      const file = (sq & 7) + (side > 0 ? 1 : 11);
      const enemy = file + (side > 0 ? 10 : -10);
      const advance = side > 0 ? 7 - (sq >> 4) : sq >> 4;
      const isolated = !pawnFiles[file - 1] && !pawnFiles[file + 1];
      const doubled = pawnFiles[file] > 1;
      mg -= side * ((isolated ? 13 : 0) + (doubled ? 9 : 0));
      eg -= side * ((isolated ? 11 : 0) + (doubled ? 16 : 0));
      if (pawnFront[enemy - 1] < 7 - advance && pawnFront[enemy + 1] < 7 - advance
        && pawnFront[enemy] < 7 - advance && pawnFront[file] === advance) {
        mg += side * advance * advance * 2;
        eg += side * advance * advance * 4;
      }
      const guard = sq + side * 16;
      if ((!((guard - 1) & 0x88) && board[guard - 1] === side)
        || (!((guard + 1) & 0x88) && board[guard + 1] === side)) {
        mg += side * 9;
        eg += side * 11;
      }
    }
    for (let i = 0; i < rookCount; i++) {
      const sq = rookSquares[i], side = Math.sign(board[sq]);
      const file = (sq & 7) + (side > 0 ? 1 : 11);
      if (pawnFiles[file]) continue;
      const enemy = file + (side > 0 ? 10 : -10);
      mg += side * (pawnFiles[enemy] ? 15 : 25);
      eg += side * (pawnFiles[enemy] ? 8 : 15);
    }
    for (let index = 0; index < 2; index++) {
      const side = index === 0 ? 1 : -1, king = p.kings[index], file = king & 7;
      for (let offset = -1; offset <= 1; offset++) {
        if (file + offset < 0 || file + offset > 7) continue;
        const shield = king - side * 16 + offset;
        if (board[shield] === side) mg += side * 14;
        else if (board[shield - side * 16] === side) mg += side * 6;
        else if (!pawnFiles[file + offset + (side > 0 ? 1 : 11)]) mg -= side * 14;
      }
    }
    if (pawnCount === 0 && phase <= 6 && Math.abs(eg) > 385) {
      const loser = p.kings[eg > 0 ? 1 : 0], winner = p.kings[eg > 0 ? 0 : 1];
      const edge = Math.min(loser & 7, 7 - (loser & 7), loser >> 4, 7 - (loser >> 4));
      const distance = Math.abs((loser & 7) - (winner & 7)) + Math.abs((loser >> 4) - (winner >> 4));
      eg += Math.sign(eg) * (144 - 30 * edge - 6 * distance);
    }
    phase = Math.min(phase, MAX_PHASE);
    return Math.round((mg * phase + eg * (MAX_PHASE - phase)) / MAX_PHASE);
  }

  function search(p, options = {}) {
    return run(p, options);
  }

  function* run(p, options) {
    const settings = levels[options.level] || levels.master;
    const random = options.random || Math.random;
    const started = performance.now();
    const deadline = started + (options.ms ?? settings.ms);
    const limit = Math.min(MAX_PLY - 2, options.depth ?? settings.depth);
    const rootMoves = core.legal(p);
    if (core.outcome(p, rootMoves)) return null;
    if ((options.book ?? settings.book) && pickBook) {
      const entry = pickBook(p, random);
      if (entry) return { ...entry, depth: 0, score: null, nodes: 0, elapsed: performance.now() - started };
    }
    const mask = (1 << 17) - 1;
    const ttLo = new Int32Array(mask + 1), ttHi = new Int32Array(mask + 1);
    const ttContext = new Int32Array(mask + 1);
    const ttMove = new Int32Array(mask + 1), ttScore = new Int16Array(mask + 1);
    const ttDepth = new Uint8Array(mask + 1), ttFlag = new Uint8Array(mask + 1);
    const killers = new Int32Array(MAX_PLY * 2);
    const history = new Int16Array(2 * 128 * 128);
    let nodes = 0, qnodes = 0;
    const tune = { nullCuts: 0, reductions: 0, ttHits: 0 };

    function historyIndex(move) {
      return ((p.side === 1 ? 0 : 1) << 14) | (core.from(move) << 7) | core.to(move);
    }

    function ranked(moves, best, ply) {
      const scored = moves.map(move => {
        let priority;
        const promo = core.promotion(move);
        if (move === best) priority = 2000000;
        else if (core.flags(move) & CAPTURE) {
          priority = 1000000 + VALUE[Math.abs(core.captured(p, move))] * 16
            - VALUE[Math.abs(p.board[core.from(move)])] + (promo ? VALUE[promo] : 0);
        } else if (promo) priority = 900000 + VALUE[promo];
        else if (move === killers[ply * 2]) priority = 800000;
        else if (move === killers[ply * 2 + 1]) priority = 799000;
        else priority = history[historyIndex(move)];
        return { move, priority };
      });
      return scored.sort((a, b) => b.priority - a.priority);
    }

    // Same board can have different draw rights. Reuse its move for ordering,
    // but require the reversible-position history and clock for score cutoffs.
    function context() {
      let hash = Math.imul(p.half, 0x9e3779b1);
      const last = p.repLo.length - 1;
      for (let i = last - 1, stop = Math.max(0, last - p.half); i >= stop; i--) {
        hash = (hash + Math.imul(p.repLo[i] ^ (p.repHi[i] >>> 11), p.repHi[i] | 1)) | 0;
      }
      return p.nullPath ? ~hash : hash;
    }

    const storeScore = (score, ply) => score > MATE_BAND ? score + ply : score < -MATE_BAND ? score - ply : score;
    const loadScore = (score, ply) => score > MATE_BAND ? score - ply : score < -MATE_BAND ? score + ply : score;
    const quiet = move => !(core.flags(move) & CAPTURE) && !core.promotion(move);

    function* quiesce(alpha, beta, ply) {
      qnodes++;
      if ((++nodes & 127) === 0) {
        if (performance.now() >= deadline) throw TIMED_OUT;
        yield { type: 'slice' };
      }
      const inCheck = core.checked(p);
      const draws = core.drawReason(p);
      if (draws || ply >= MAX_PLY - 1) {
        if (!core.legal(p, true).length) return inCheck ? ply - MATE : 0;
        return draws ? 0 : p.side * evaluate(p);
      }
      let best = -INF;
      if (!inCheck) {
        best = p.side * evaluate(p);
        if (best >= beta) return core.legal(p, true).length ? best : 0;
        alpha = Math.max(alpha, best);
      }
      let played = 0;
      for (const { move } of ranked(core.pseudo(p, !inCheck), 0, ply)) {
        const undo = core.make(p, move);
        let score;
        try {
          if (core.checked(p, -p.side)) continue;
          played++;
          score = -(yield* quiesce(-beta, -alpha, ply + 1));
        } finally {
          core.unmake(p, move, undo);
        }
        best = Math.max(best, score);
        if (score >= beta) return score;
        alpha = Math.max(alpha, score);
      }
      if (!played && (inCheck || !core.legal(p, true).length)) return inCheck ? ply - MATE : 0;
      return best;
    }

    function* negamax(depth, alpha, beta, ply, pv, allowNull = true) {
      if (depth <= 0 || ply >= MAX_PLY - 1) return yield* quiesce(alpha, beta, ply);
      if ((++nodes & 127) === 0) {
        if (performance.now() >= deadline) throw TIMED_OUT;
        yield { type: 'slice' };
      }
      const inCheck = core.checked(p);
      if (core.drawReason(p)) return inCheck && !core.legal(p, true).length ? ply - MATE : 0;
      alpha = Math.max(alpha, ply - MATE);
      beta = Math.min(beta, MATE - ply - 1);
      if (alpha >= beta) return alpha;
      const alphaStart = alpha;
      const index = (p.lo ^ (p.hi >>> 15)) & mask;
      const match = ttFlag[index] && ttLo[index] === p.lo && ttHi[index] === p.hi;
      const stamp = context();
      if (match) {
        tune.ttHits++;
        if (!pv && ttContext[index] === stamp && ttDepth[index] >= depth) {
          const score = loadScore(ttScore[index], ply);
          if (ttFlag[index] === EXACT || (ttFlag[index] === LOWER && score >= beta)
            || (ttFlag[index] === UPPER && score <= alpha)) return score;
        }
      }
      if (settings.prune && !inCheck && !pv && allowNull && !p.nullPath && depth >= 3
        && p.half < 90 && Math.abs(beta) < MATE_BAND && p.side * evaluate(p) >= beta) {
        const ownHeavy = SQUARES.some(sq => p.board[sq] === p.side * QUEEN || p.board[sq] === p.side * ROOK);
        const enemyHeavy = SQUARES.some(sq => p.board[sq] === -p.side * QUEEN || p.board[sq] === -p.side * ROOK);
        if (ownHeavy && enemyHeavy && core.legal(p, true).length) {
          const undo = core.makeNull(p);
          let score;
          try {
            score = -(yield* negamax(depth - 3 - Number(depth >= 7), -beta, 1 - beta, ply + 1, false, false));
          } finally {
            core.unmakeNull(p, undo);
          }
          if (score >= beta && score < MATE_BAND) {
            tune.nullCuts++;
            return score;
          }
        }
      }
      let played = 0, best = -INF, bestMove = 0;
      const searchedQuiet = [];
      for (const { move } of ranked(core.pseudo(p), match ? ttMove[index] : 0, ply)) {
        const undo = core.make(p, move);
        let score;
        try {
          if (core.checked(p, -p.side)) continue;
          played++;
          const givesCheck = core.checked(p);
          const extension = givesCheck && pv && depth >= 2 && ply < 7 ? 1 : 0;
          const next = depth - 1 + extension;
          if (played === 1) {
            score = -(yield* negamax(next, -beta, -alpha, ply + 1, pv));
          } else {
            const reduce = settings.prune && depth >= 3 && played >= (pv ? 6 : 4)
              && !inCheck && !givesCheck && quiet(move) && !(core.flags(move) & CASTLE)
              && move !== killers[ply * 2] && (!match || move !== ttMove[index]);
            const reduction = reduce ? (depth >= 6 && played >= 9 ? 2 : 1) : 0;
            if (reduction) tune.reductions++;
            score = -(yield* negamax(next - reduction, -alpha - 1, -alpha, ply + 1, false));
            if (reduction && score > alpha) score = -(yield* negamax(next, -alpha - 1, -alpha, ply + 1, false));
            if (score > alpha && score < beta) score = -(yield* negamax(next, -beta, -alpha, ply + 1, pv));
          }
        } finally {
          core.unmake(p, move, undo);
        }
        if (score > best) {
          best = score;
          bestMove = move;
        }
        alpha = Math.max(alpha, score);
        if (score >= beta) {
          if (quiet(move)) {
            if (move !== killers[ply * 2]) {
              killers[ply * 2 + 1] = killers[ply * 2];
              killers[ply * 2] = move;
            }
            const bonus = Math.min(1500, depth * depth * 34);
            const here = historyIndex(move);
            history[here] += bonus - Math.trunc(history[here] * bonus / 16000);
            for (const other of searchedQuiet) {
              const there = historyIndex(other);
              history[there] -= bonus + Math.trunc(history[there] * bonus / 16000);
            }
          }
          break;
        }
        if (quiet(move)) searchedQuiet.push(move);
      }
      if (!played) return inCheck ? ply - MATE : 0;
      const flag = best >= beta ? LOWER : best <= alphaStart ? UPPER : EXACT;
      if (!match || depth + 1 >= ttDepth[index] || flag === EXACT) {
        ttLo[index] = p.lo;
        ttHi[index] = p.hi;
        ttContext[index] = stamp;
        ttMove[index] = bestMove;
        ttDepth[index] = depth;
        ttFlag[index] = flag;
        ttScore[index] = storeScore(best, ply);
      }
      return best;
    }

    let choice = { move: ranked(rootMoves, 0, 0)[0].move, depth: 0, score: null };
    const novice = options.noise ?? settings.noise;
    try {
      for (let depth = 1; depth <= limit; depth++) {
        if (performance.now() >= deadline) break;
        let best = -INF;
        const candidates = [];
        for (const { move } of ranked(rootMoves, choice.move, 0)) {
          const undo = core.make(p, move);
          let score;
          try {
            if (novice || !candidates.length) {
              score = -(yield* negamax(depth - 1, -INF, INF, 1, true));
            } else {
              score = -(yield* negamax(depth - 1, -best - 1, -best, 1, false));
              if (score > best) score = -(yield* negamax(depth - 1, -INF, -best, 1, true));
            }
          } finally {
            core.unmake(p, move, undo);
          }
          best = Math.max(best, score);
          candidates.push({ move, score });
          if (score === MATE - 1) break;
          if (performance.now() >= deadline) throw TIMED_OUT;
        }
        const pool = (novice && Math.abs(best) < MATE_BAND)
          ? candidates.filter(option => option.score >= best - novice) : candidates.filter(option => option.score === best);
        let selected = pool[0], quality = -Infinity;
        for (const option of pool) {
          const noisyScore = option.score + (novice && Math.abs(best) < MATE_BAND ? random() * novice : 0);
          if (noisyScore <= quality) continue;
          selected = option;
          quality = noisyScore;
        }
        choice = { ...selected, depth };
        yield { type: 'depth', ...choice, nodes };
        if (Math.abs(best) >= MATE_BAND) break;
      }
    } catch (error) {
      if (error !== TIMED_OUT) throw error;
    }
    return { ...choice, nodes, qnodes, ...tune, elapsed: performance.now() - started };
  }

  function finish(iterator) {
    let next = iterator.next();
    while (!next.done) next = iterator.next();
    return next.value;
  }

  return { evaluate, search, finish, levels, MATE, MATE_BAND };
}

if (typeof module !== 'undefined') module.exports = { createChessEngine };
