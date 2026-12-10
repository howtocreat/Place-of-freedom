"use strict";

function createXiangqiFormats(board) {
  const { RED, BLACK, K, A, E, H, P, x, y, palace, crossed, square, from, to, encode,
    sideIndex, initialKeys, addKey } = board;
  const START = "rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RNBAKABNR w - - 0 1";
  const FEN_LETTERS = " kabnrcp";
  const TEXT = ["", "帅仕相马车炮兵", "将士象马车炮卒"];
  const GLYPHS = ["", "帥仕相傌俥炮兵", "將士象馬車砲卒"];
  const NUMBERS = "〇一二三四五六七八九";

  function parseFEN(fen) {
    const fields = fen.trim().split(/\s+/);
    if (![2, 6].includes(fields.length)) throw new Error("FEN 需含棋盘和行棋方，可附加 - -、无吃子半回合数及回合数。");
    const [diagram, active, castling, enPassant, clock = "0", turn = "1"] = fields;
    if (!/^[wbr]$/.test(active)) throw new Error("行棋方请使用 w（红）或 b（黑）。");
    if (fields.length === 6 && (castling !== "-" || enPassant !== "-")) throw new Error("象棋 FEN 的第三、四栏均为 -。");
    const validNumber = n => /^\d+$/.test(n) && Number.isSafeInteger(Number(n)) && Number(n) <= 1e9;
    if (!validNumber(clock) || !validNumber(turn) || Number(turn) < 1) throw new Error("FEN 回合计数无效。");
    const side = active === "b" ? BLACK : RED;
    const ranks = diagram.split("/");
    if (ranks.length !== 10) throw new Error("棋盘必须有十条横线。");
    const b = new Int8Array(90), kings = [-1, -1, -1];
    const counts = [null, new Uint8Array(8), new Uint8Array(8)];
    const limits = [0, 1, 2, 2, 2, 2, 2, 5];
    const keys = initialKeys(side);
    for (let rank = 0; rank < 10; rank++) {
      let file = 0;
      for (const ch of ranks[rank]) {
        if (/^[1-9]$/.test(ch)) {
          file += Number(ch);
          continue;
        }
        const kind = FEN_LETTERS.indexOf(ch.toLowerCase().replace("h", "n").replace("e", "b"));
        if (kind < 1 || file >= 9) throw new Error("FEN 棋子或横线长度无效。");
        const color = ch === ch.toUpperCase() ? RED : BLACK;
        const index = sideIndex(color);
        if (++counts[index][kind] > limits[kind]) throw new Error("FEN 棋子数量超出标准编制。");
        if ((kind === K || kind === A) && !palace(color, file, rank)) throw new Error("将帅与士仕必须位于各自九宫。");
        if (kind === E && crossed(color, rank)) throw new Error("相象不能过河。");
        const s = square(file++, rank);
        const piece = color * kind;
        b[s] = piece;
        if (kind === K) kings[index] = s;
        addKey(keys, piece, s);
      }
      if (file !== 9) throw new Error("每条横线必须恰好有九个交叉点。");
    }
    if (kings[1] === -1 || kings[2] === -1) throw new Error("红帅与黑将必须各有一枚。");
    return { b, kings, side, ...keys, half: Number(clock), full: Number(turn) };
  }

  function toFEN(pos) {
    const rows = [];
    for (let rank = 0; rank < 10; rank++) {
      let row = "", empty = 0;
      for (let file = 0; file < 9; file++) {
        const piece = pos.b[square(file, rank)];
        if (!piece) {
          empty++;
          continue;
        }
        if (empty) row += empty;
        empty = 0;
        const ch = FEN_LETTERS[Math.abs(piece)];
        row += piece > 0 ? ch.toUpperCase() : ch;
      }
      rows.push(row + (empty || ""));
    }
    return rows.join("/") + (pos.side === RED ? " w" : " b") + " - - " + pos.half + " " + pos.full;
  }

  function notation(pos, move) {
    const origin = from(move), target = to(move), side = pos.side;
    const kind = Math.abs(pos.b[origin]), name = TEXT[sideIndex(side)][kind - 1];
    const fileNumber = file => side === RED ? 9 - file : file + 1;
    const number = value => side === RED ? NUMBERS[value] : "０１２３４５６７８９"[value];
    const file = x[origin], sameFile = [];
    for (let rank = side === RED ? 0 : 9; rank >= 0 && rank <= 9; rank += side) {
      const s = square(file, rank);
      if (pos.b[s] === side * kind) sameFile.push(s);
    }
    let head = name + number(fileNumber(file));
    if (sameFile.length > 1 && kind !== A && kind !== E) {
      const index = sameFile.indexOf(origin);
      const prefix = sameFile.length >= 4 ? NUMBERS[index + 1] : sameFile.length === 3 && index === 1 ? "中" :
        index === 0 ? "前" : index === sameFile.length - 1 ? "后" : NUMBERS[index + 1];
      head = prefix + name;
      if (kind === P) {
        const crowded = [];
        for (let f = side === RED ? 8 : 0; f >= 0 && f <= 8; f -= side) {
          const line = [];
          for (let rank = side === RED ? 0 : 9; rank >= 0 && rank <= 9; rank += side) {
            const s = square(f, rank);
            if (pos.b[s] === side * P) line.push(s);
          }
          if (line.length > 1) crowded.push(...line);
        }
        if (crowded.length > sameFile.length) head = NUMBERS[crowded.indexOf(origin) + 1] + name;
      }
    }
    const dy = y[target] - y[origin];
    const action = dy === 0 ? "平" : dy * side < 0 ? "进" : "退";
    const usesFile = dy === 0 || kind === A || kind === E || kind === H;
    return head + action + number(usesFile ? fileNumber(x[target]) : Math.abs(dy));
  }

  function coordinate(move) {
    const name = s => "abcdefghi"[x[s]] + (9 - y[s]);
    return name(from(move)) + name(to(move));
  }
  function decodeCoordinate(token) {
    if (!/^[a-i][0-9][a-i][0-9]$/.test(token)) return -1;
    const s = offset => square(token.charCodeAt(offset) - 97, 9 - Number(token[offset + 1]));
    return encode(s(0), s(2));
  }

  return { START, GLYPHS, parseFEN, toFEN, notation, coordinate, decodeCoordinate };
}

globalThis.XiangqiFormats = createXiangqiFormats(globalThis.XiangqiPosition);
