"use strict";

function createXiangqiPosition() {
  const RED = 1, BLACK = -1;
  const K = 1, A = 2, E = 3, H = 4, R = 5, C = 6, P = 7;
  const x = Array.from({ length: 90 }, (_, square) => square % 9);
  const y = Array.from({ length: 90 }, (_, square) => Math.floor(square / 9));
  const palace = (side, file, rank) => file >= 3 && file <= 5 && (side === RED ? rank >= 7 : rank <= 2);
  const crossed = (side, rank) => side === RED ? rank < 5 : rank >= 5;
  const inside = (file, rank) => file >= 0 && file < 9 && rank >= 0 && rank < 10;
  const square = (file, rank) => rank * 9 + file;
  const from = move => move & 127;
  const to = move => move >>> 7;
  const encode = (origin, target) => origin | (target << 7);
  const sideIndex = side => side === RED ? 1 : 2;

  // Two reproducible 32-bit Zobrist keys. Array slot zero represents an empty square.
  let seed = 0xb8e1afed;
  function randomWord() {
    seed = (seed + 0x9e3779b9) | 0;
    let n = Math.imul(seed ^ (seed >>> 16), 0x21f0aaad);
    n = Math.imul(n ^ (n >>> 15), 0x735a2d97);
    return n ^ (n >>> 15);
  }
  const h1 = new Int32Array(15 * 90);
  const h2 = new Int32Array(15 * 90);
  const changeSide1 = randomWord(), changeSide2 = randomWord();
  for (let i = 90; i < h1.length; i++) {
    h1[i] = randomWord();
    h2[i] = randomWord();
  }
  const keySlot = (piece, s) => (piece < 0 ? 7 - piece : piece) * 90 + s;

  function initialKeys(side) {
    return { hash: side === BLACK ? changeSide1 : 0, lock: side === BLACK ? changeSide2 : 0 };
  }

  function addKey(keys, piece, s) {
    const slot = keySlot(piece, s);
    keys.hash ^= h1[slot];
    keys.lock ^= h2[slot];
  }

  function make(pos, move, undo = {}) {
    const origin = from(move), target = to(move), b = pos.b;
    const piece = b[origin], capture = b[target];
    undo.capture = capture;
    undo.half = pos.half;
    const slotFrom = keySlot(piece, origin), slotTo = keySlot(piece, target);
    const slotTake = capture ? keySlot(capture, target) : 0;
    pos.hash ^= h1[slotFrom] ^ h1[slotTo] ^ h1[slotTake] ^ changeSide1;
    pos.lock ^= h2[slotFrom] ^ h2[slotTo] ^ h2[slotTake] ^ changeSide2;
    if (Math.abs(piece) === K) pos.kings[sideIndex(pos.side)] = target;
    if (pos.side === BLACK) pos.full++;
    pos.half = capture ? 0 : pos.half + 1;
    pos.side = -pos.side;
    b[origin] = 0;
    b[target] = piece;
    return undo;
  }

  function unmake(pos, move, undo) {
    const origin = from(move), target = to(move), b = pos.b;
    const piece = b[target], capture = undo.capture;
    const slotFrom = keySlot(piece, origin), slotTo = keySlot(piece, target);
    const slotTake = capture ? keySlot(capture, target) : 0;
    pos.hash ^= h1[slotFrom] ^ h1[slotTo] ^ h1[slotTake] ^ changeSide1;
    pos.lock ^= h2[slotFrom] ^ h2[slotTo] ^ h2[slotTake] ^ changeSide2;
    pos.side = -pos.side;
    if (Math.abs(piece) === K) pos.kings[sideIndex(pos.side)] = origin;
    if (pos.side === BLACK) pos.full--;
    pos.half = undo.half;
    b[origin] = piece;
    b[target] = capture;
  }

  function nullTurn(pos) {
    pos.side = -pos.side;
    pos.hash ^= changeSide1;
    pos.lock ^= changeSide2;
  }

  return { RED, BLACK, K, A, E, H, R, C, P, x, y, palace, crossed, inside, square,
    from, to, encode, sideIndex, initialKeys, addKey, make, unmake, nullTurn };
}

globalThis.XiangqiPosition = createXiangqiPosition();
