'use strict';

function createChessNotation(core) {
  const { PAWN, KING, ROOK, WHITE, BLACK, CAPTURE, CASTLE, PIECES, name, square, sideIndex,
    from, to, promotion, flags, uci, checked, legal, make, unmake } = core;

  function fromFen(fen, history) {
    const fields = fen.trim().split(/\s+/);
    if (fields.length !== 6) throw new Error('FEN 必须包含六个字段。');
    const [placement, turn, rights, ep, half, full] = fields;
    const rows = placement.split('/');
    if (rows.length !== 8 || !rows.every(row => /^[prnbqkPRNBQK1-8]+$/.test(row))) throw new Error('FEN 棋盘格式无效。');
    if (!/^[wb]$/.test(turn) || !/^(?:-|K?Q?k?q?)$/.test(rights)
      || !/^\d+$/.test(half) || !/^\d+$/.test(full)
      || !Number.isSafeInteger(Number(half)) || !Number.isSafeInteger(Number(full)) || Number(full) < 1) {
      throw new Error('FEN 的行棋方、易位权或回合计数无效。');
    }
    const p = {
      board: new Int8Array(128), kings: [-1, -1], side: turn === 'w' ? WHITE : BLACK,
      rights: 0, ep: ep === '-' ? -1 : square(ep), epFile: -1, half: Number(half), full: Number(full),
      lo: 0, hi: 0, repLo: [], repHi: [], nullPath: 0
    };
    const counts = [new Uint8Array(7), new Uint8Array(7)];
    rows.forEach((row, rank) => {
      let file = 0;
      for (const token of row) {
        if (/[1-8]/.test(token)) {
          file += Number(token);
          continue;
        }
        const type = PIECES.indexOf(token.toLowerCase());
        const side = token === token.toUpperCase() ? WHITE : BLACK;
        const index = sideIndex(side);
        if (file >= 8 || (type === PAWN && (rank === 0 || rank === 7))) throw new Error('FEN 棋子位置无效。');
        const sq = rank * 16 + file++;
        counts[index][type]++;
        if (type === KING) p.kings[index] = sq;
        p.board[sq] = side * type;
      }
      if (file !== 8) throw new Error('FEN 每行必须恰好有八格。');
    });
    if (counts.some(parts => parts[KING] !== 1 || parts[PAWN] > 8 || parts.reduce((a, b) => a + b) > 16)) {
      throw new Error('FEN 每方必须有一个王，且兵或棋子总数不可超限。');
    }
    if (checked(p, -p.side)) throw new Error('FEN 中非行棋方的王正在被将军。');
    for (const [index, rank, rook, side] of [[0, 116, 119, WHITE], [1, 116, 112, WHITE], [2, 4, 7, BLACK], [3, 4, 0, BLACK]]) {
      if (!rights.includes('KQkq'[index])) continue;
      if (p.board[rank] !== side * KING || p.board[rook] !== side * ROOK) throw new Error('FEN 的易位权与棋子位置不符。');
      p.rights |= 1 << index;
    }
    if (ep !== '-') {
      const captured = p.ep + p.side * 16;
      if (p.ep < 0 || (p.ep >> 4) !== (p.side === WHITE ? 2 : 5)
        || p.board[p.ep] || p.board[captured] !== -p.side || p.board[p.ep - p.side * 16] || p.half !== 0) {
        throw new Error('FEN 的吃过路兵目标格无效。');
      }
    }
    core.hashPosition(p, history);
    return p;
  }

  function toFen(p) {
    const rows = [];
    for (let rank = 0; rank < 8; rank++) {
      let row = '', empty = 0;
      for (let file = 0; file < 8; file++) {
        const piece = p.board[rank * 16 + file];
        if (!piece) {
          empty++;
          continue;
        }
        if (empty) row += empty;
        empty = 0;
        const text = PIECES[Math.abs(piece)];
        row += piece > 0 ? text.toUpperCase() : text;
      }
      rows.push(row + (empty || ''));
    }
    const rights = [...'KQkq'].filter((_, index) => p.rights & (1 << index)).join('');
    return [rows.join('/'), p.side === WHITE ? 'w' : 'b', rights || '-', p.ep < 0 ? '-' : name(p.ep), p.half, p.full].join(' ');
  }

  function san(p, move, moves = legal(p)) {
    const start = from(move), end = to(move), rise = promotion(move), f = flags(move);
    const type = Math.abs(p.board[start]);
    let text;
    if (f & CASTLE) {
      text = end > start ? 'O-O' : 'O-O-O';
    } else {
      text = type === PAWN ? ((f & CAPTURE) ? name(start)[0] : '') : PIECES[type].toUpperCase();
      if (type !== PAWN) {
        const peers = moves.filter(other => other !== move && to(other) === end && p.board[from(other)] === p.board[start]);
        if (peers.length) {
          const sharedFile = peers.some(other => (from(other) & 7) === (start & 7));
          const sharedRank = peers.some(other => (from(other) >> 4) === (start >> 4));
          text += sharedFile ? (sharedRank ? name(start) : name(start)[1]) : name(start)[0];
        }
      }
      text += (f & CAPTURE ? 'x' : '') + name(end);
      if (rise) text += '=' + PIECES[rise].toUpperCase();
    }
    const undo = make(p, move, false);
    if (checked(p)) text += legal(p, true).length ? '+' : '#';
    unmake(p, move, undo);
    return text;
  }

  function parseMove(p, notation, moves = legal(p)) {
    const input = notation.trim().replace(/0/g, 'O');
    if (/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(input)) return moves.find(move => uci(move) === input) || 0;
    const normalize = text => text.replace(/[+#?!]+$/, '');
    return moves.find(move => normalize(san(p, move, moves)) === normalize(input)) || 0;
  }

  return { fromFen, toFen, san, parseMove };
}

if (typeof module !== 'undefined') module.exports = { createChessNotation };
