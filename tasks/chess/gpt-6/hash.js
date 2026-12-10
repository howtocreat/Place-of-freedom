'use strict';

function createChessHash() {
  // Deterministic independent 32-bit halves avoid BigInt work at every search node.
  let seed = 0x947a2c1b;
  function randomKey() {
    seed = (seed + 0x6d2b79f5) | 0;
    let n = Math.imul(seed ^ (seed >>> 15), seed | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return n ^ (n >>> 14);
  }
  const CASTLE_KEY = 12 * 128, EP_KEY = CASTLE_KEY + 16, SIDE_KEY = EP_KEY + 8;
  const keysLo = new Int32Array(SIDE_KEY + 1).map(randomKey);
  const keysHi = new Int32Array(SIDE_KEY + 1).map(randomKey);
  const pieceKey = (piece, sq) => (piece > 0 ? piece - 1 : 5 - piece) * 128 + sq;
  function xor(p, index) {
    p.lo ^= keysLo[index];
    p.hi ^= keysHi[index];
  }
  const key = p => (p.lo >>> 0).toString(16) + ':' + (p.hi >>> 0).toString(16);

  return { xor, pieceKey, key, CASTLE_KEY, EP_KEY, SIDE_KEY };
}

if (typeof module !== 'undefined') module.exports = { createChessHash };
