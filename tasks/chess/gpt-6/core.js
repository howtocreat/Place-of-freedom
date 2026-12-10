'use strict';

function createChessCore(hashFactory, notationFactory) {
  const PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;
  const WHITE = 1, BLACK = -1;
  const CAPTURE = 1, EP = 2, CASTLE = 4, DOUBLE = 8;
  const WK = 1, WQ = 2, BK = 4, BQ = 8;
  const KNIGHTS = [-33, -31, -18, -14, 14, 18, 31, 33];
  const DIAGONALS = [-17, -15, 15, 17];
  const STRAIGHTS = [-16, -1, 1, 16];
  const KINGS = DIAGONALS.concat(STRAIGHTS);
  const PIECES = ' pnbrqk';
  const FILES = 'abcdefgh';
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const SQUARES = Array.from({ length: 64 }, (_, index) => (index & 7) + ((index >> 3) << 4));
  const sideIndex = side => side === WHITE ? 0 : 1;
  const name = square => FILES[square & 7] + (8 - (square >> 4));
  const square = name => /^[a-h][1-8]$/.test(name) ? FILES.indexOf(name[0]) + ((8 - Number(name[1])) << 4) : -1;
  const encode = (from, to, promotion = 0, flags = 0) => from | (to << 7) | (promotion << 14) | (flags << 17);
  const from = move => move & 127;
  const to = move => (move >> 7) & 127;
  const promotion = move => (move >> 14) & 7;
  const flags = move => move >> 17;
  const uci = move => name(from(move)) + name(to(move)) + (promotion(move) ? PIECES[promotion(move)] : '');
  const castleMask = new Uint8Array(128).fill(15);
  castleMask[116] &= ~(WK | WQ);
  castleMask[119] &= ~WK;
  castleMask[112] &= ~WQ;
  castleMask[4] &= ~(BK | BQ);
  castleMask[7] &= ~BK;
  castleMask[0] &= ~BQ;

  const { xor, pieceKey, key, CASTLE_KEY, EP_KEY, SIDE_KEY } = hashFactory();

  function attacked(board, target, by) {
    const pawnOrigin = target + by * 16;
    const left = pawnOrigin - 1, right = pawnOrigin + 1;
    if ((!(left & 0x88) && board[left] === by) || (!(right & 0x88) && board[right] === by)) return true;
    for (const delta of KNIGHTS) {
      const sq = target + delta;
      if (!(sq & 0x88) && board[sq] === by * KNIGHT) return true;
    }
    for (let i = 0; i < KINGS.length; i++) {
      const delta = KINGS[i];
      for (let sq = target + delta; !(sq & 0x88); sq += delta) {
        const piece = board[sq];
        if (!piece) continue;
        if (piece === by * QUEEN || piece === by * (i < 4 ? BISHOP : ROOK)
          || (sq === target + delta && piece === by * KING)) return true;
        break;
      }
    }
    return false;
  }

  const checked = (p, side = p.side) => attacked(p.board, p.kings[sideIndex(side)], -side);

  // Repetition identity includes en passant only if a legal capture actually exists.
  function effectiveEp(p) {
    if (p.ep < 0) return -1;
    const { board, ep, side } = p;
    const captured = ep + side * 16;
    for (const start of [captured - 1, captured + 1]) {
      if ((start & 0x88) || board[start] !== side) continue;
      board[start] = board[captured] = 0;
      board[ep] = side;
      const legal = !checked(p);
      board[ep] = 0;
      board[start] = side;
      board[captured] = -side;
      if (legal) return ep & 7;
    }
    return -1;
  }

  function hashPosition(p, history) {
    p.lo = p.hi = 0;
    for (const sq of SQUARES) {
      if (p.board[sq]) xor(p, pieceKey(p.board[sq], sq));
    }
    p.epFile = effectiveEp(p);
    xor(p, CASTLE_KEY + p.rights);
    if (p.epFile >= 0) xor(p, EP_KEY + p.epFile);
    if (p.side === BLACK) xor(p, SIDE_KEY);
    p.repLo = history ? history.lo.slice() : [p.lo];
    p.repHi = history ? history.hi.slice() : [p.hi];
  }

  function addPawn(moves, start, end, moveFlags) {
    if ((end >> 4) === 0 || (end >> 4) === 7) {
      for (const type of [QUEEN, KNIGHT, ROOK, BISHOP]) moves.push(encode(start, end, type, moveFlags));
    } else {
      moves.push(encode(start, end, 0, moveFlags));
    }
  }

  function pseudo(p, tactical = false) {
    const { board, side } = p;
    const moves = [];
    const forward = -side * 16;
    for (const start of SQUARES) {
      const type = board[start] * side;
      if (type <= 0) continue;
      if (type === PAWN) {
        const next = start + forward;
        const rank = start >> 4;
        if (!board[next] && (!tactical || rank === (side === WHITE ? 1 : 6))) {
          addPawn(moves, start, next, 0);
          if (rank === (side === WHITE ? 6 : 1) && !board[next + forward]) moves.push(encode(start, next + forward, 0, DOUBLE));
        }
        for (const target of [next - 1, next + 1]) {
          if (target & 0x88) continue;
          if (target === p.ep) moves.push(encode(start, target, 0, EP | CAPTURE));
          else if (board[target] * side < 0 && Math.abs(board[target]) !== KING) addPawn(moves, start, target, CAPTURE);
        }
        continue;
      }
      const offsets = type === KNIGHT ? KNIGHTS : type === BISHOP ? DIAGONALS : type === ROOK ? STRAIGHTS : KINGS;
      const sliding = type >= BISHOP && type <= QUEEN;
      for (const offset of offsets) {
        for (let target = start + offset; !(target & 0x88); target += offset) {
          const piece = board[target];
          if (piece * side > 0) break;
          if (piece && Math.abs(piece) !== KING) moves.push(encode(start, target, 0, CAPTURE));
          if (!piece && !tactical) moves.push(encode(start, target));
          if (piece || !sliding) break;
        }
      }
    }
    const rights = side === WHITE ? p.rights & 3 : p.rights >> 2;
    if (!tactical && rights && !checked(p)) {
      const start = p.kings[sideIndex(side)];
      if ((rights & 1) && !board[start + 1] && !board[start + 2] && !attacked(board, start + 1, -side)) {
        moves.push(encode(start, start + 2, 0, CASTLE));
      }
      if ((rights & 2) && !board[start - 1] && !board[start - 2] && !board[start - 3] && !attacked(board, start - 1, -side)) {
        moves.push(encode(start, start - 2, 0, CASTLE));
      }
    }
    return moves;
  }

  const captured = (p, move) => p.board[to(move) + ((flags(move) & EP) ? p.side * 16 : 0)];
  function make(p, move, track = true) {
    const start = from(move), end = to(move), rise = promotion(move), f = flags(move);
    const { board, side } = p;
    const piece = board[start];
    const victimSquare = (f & EP) ? end + side * 16 : end;
    const victim = board[victimSquare];
    const undo = { victim, half: p.half, rights: p.rights, ep: p.ep, epFile: p.epFile, lo: p.lo, hi: p.hi, track };
    if (p.epFile >= 0) xor(p, EP_KEY + p.epFile);
    xor(p, CASTLE_KEY + p.rights);
    xor(p, pieceKey(piece, start));
    if (victim) xor(p, pieceKey(victim, victimSquare));
    board[start] = board[victimSquare] = 0;
    board[end] = rise ? side * rise : piece;
    xor(p, pieceKey(board[end], end));
    if (Math.abs(piece) === KING) p.kings[sideIndex(side)] = end;
    if (f & CASTLE) {
      const rookStart = end > start ? start + 3 : start - 4;
      const rookEnd = (start + end) >> 1;
      board[rookStart] = 0;
      board[rookEnd] = side * ROOK;
      xor(p, pieceKey(side * ROOK, rookStart));
      xor(p, pieceKey(side * ROOK, rookEnd));
    }
    p.rights &= castleMask[start] & castleMask[end];
    p.ep = (f & DOUBLE) ? (start + end) >> 1 : -1;
    p.half = (victim || Math.abs(piece) === PAWN) ? 0 : p.half + 1;
    if (side === BLACK) p.full++;
    p.side = -side;
    p.epFile = effectiveEp(p);
    if (p.epFile >= 0) xor(p, EP_KEY + p.epFile);
    xor(p, CASTLE_KEY + p.rights);
    xor(p, SIDE_KEY);
    if (track) {
      p.repLo.push(p.lo);
      p.repHi.push(p.hi);
    }
    return undo;
  }

  function unmake(p, move, undo) {
    const start = from(move), end = to(move), f = flags(move);
    const side = p.side = -p.side;
    const { board } = p;
    const piece = promotion(move) ? side : board[end];
    board[start] = piece;
    board[end] = 0;
    board[end + ((f & EP) ? side * 16 : 0)] = undo.victim;
    if (Math.abs(piece) === KING) p.kings[sideIndex(side)] = start;
    if (f & CASTLE) {
      board[(start + end) >> 1] = 0;
      board[end > start ? start + 3 : start - 4] = side * ROOK;
    }
    p.half = undo.half;
    if (side === BLACK) p.full--;
    p.rights = undo.rights;
    p.ep = undo.ep;
    p.epFile = undo.epFile;
    p.lo = undo.lo;
    p.hi = undo.hi;
    if (undo.track) {
      p.repLo.pop();
      p.repHi.pop();
    }
  }

  function makeNull(p) {
    const undo = { ep: p.ep, epFile: p.epFile, lo: p.lo, hi: p.hi };
    if (p.epFile >= 0) xor(p, EP_KEY + p.epFile);
    p.ep = p.epFile = -1;
    p.side = -p.side;
    p.nullPath++;
    xor(p, SIDE_KEY);
    return undo;
  }

  function unmakeNull(p, undo) {
    p.side = -p.side;
    p.nullPath--;
    Object.assign(p, undo);
  }

  function legal(p, firstOnly = false) {
    const result = [];
    for (const move of pseudo(p)) {
      const undo = make(p, move, false);
      const safe = !checked(p, -p.side);
      unmake(p, move, undo);
      if (!safe) continue;
      result.push(move);
      if (firstOnly) break;
    }
    return result;
  }

  function repetition(p) {
    if (p.nullPath) return 1;
    let count = 1;
    const last = p.repLo.length - 1;
    for (let i = last - 4; i >= 0 && i >= last - p.half; i -= 2) {
      if (p.lo === p.repLo[i] && p.hi === p.repHi[i]) count++;
    }
    return count;
  }

  function insufficient(p) {
    let bishops = 0, knights = 0, color = -1;
    for (const sq of SQUARES) {
      const type = Math.abs(p.board[sq]);
      if (type === KNIGHT) knights++;
      else if (type === BISHOP) {
        const current = ((sq >> 4) + sq) & 1;
        if (color !== -1 && color !== current) return false;
        color = current;
        bishops++;
      } else if (type !== KING && type) return false;
    }
    return (bishops + knights < 2) || knights === 0;
  }

  function drawReason(p) {
    if (!p.nullPath && p.half >= 100) return 'fifty';
    if (repetition(p) >= 3) return 'repetition';
    if (insufficient(p)) return 'material';
    return null;
  }

  function outcome(p, moves = legal(p)) {
    if (!moves.length) return checked(p) ? { reason: 'mate', winner: -p.side } : { reason: 'stalemate', winner: 0 };
    const draw = drawReason(p);
    return draw ? { reason: draw, winner: 0 } : null;
  }

  function perft(p, depth) {
    if (depth === 0) return 1;
    let nodes = 0;
    for (const move of pseudo(p)) {
      const undo = make(p, move, false);
      if (!checked(p, -p.side)) nodes += depth === 1 ? 1 : perft(p, depth - 1);
      unmake(p, move, undo);
    }
    return nodes;
  }

  const rules = {
    PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, WHITE, BLACK, CAPTURE, EP, CASTLE, DOUBLE,
    SQUARES, START, from, to, promotion, flags, uci, square, name, checked, attacked, key,
    PIECES, sideIndex, hashPosition,
    pseudo, make, unmake, makeNull, unmakeNull, legal, captured, repetition, insufficient, drawReason, outcome, perft
  };
  return { ...rules, ...notationFactory(rules) };
}

const ChessCore = typeof module !== 'undefined'
  ? createChessCore(require('./hash.js').createChessHash, require('./notation.js').createChessNotation)
  : createChessCore(createChessHash, createChessNotation);
if (typeof module !== 'undefined') module.exports = { ChessCore, createChessCore };
