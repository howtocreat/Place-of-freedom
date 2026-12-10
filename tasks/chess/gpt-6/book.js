'use strict';

function createChessBook(core) {
  const lines = [
    ['西西里防御 · 开放变例', 'e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6', 4],
    ['西西里防御 · 纳道尔夫变例', 'e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6', 2],
    ['西西里防御 · 反西西里', 'e2e4 c7c5 g1f3 b8c6 f1b5 g7g6', 2],
    ['意大利开局', 'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6', 4],
    ['意大利开局 · 双马防御', 'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 d2d3 f8c5', 2],
    ['西班牙开局', 'e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6', 4],
    ['苏格兰开局', 'e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 g8f6', 2],
    ['俄罗斯防御', 'e2e4 e7e5 g1f3 g8f6 f3e5 d7d6 e5f3 f6e4', 1],
    ['法兰西防御 · 维纳维尔变例', 'e2e4 e7e6 d2d4 d7d5 b1c3 f8b4 e4e5 c7c5', 3],
    ['法兰西防御 · 进兵变例', 'e2e4 e7e6 d2d4 d7d5 e4e5 c7c5 c2c3 b8c6', 2],
    ['卡罗–康防御', 'e2e4 c7c6 d2d4 d7d5 b1c3 d5e4 c3e4 c8f5', 3],
    ['斯堪的纳维亚防御', 'e2e4 d7d5 e4d5 d8d5 b1c3 d5a5 d2d4 g8f6', 1],
    ['后翼弃兵 · 拒绝弃兵', 'd2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5 f8e7', 4],
    ['后翼弃兵 · 接受弃兵', 'd2d4 d7d5 c2c4 d5c4 g1f3 g8f6 e2e3 e7e6', 2],
    ['斯拉夫防御', 'd2d4 d7d5 c2c4 c7c6 g1f3 g8f6 b1c3 d5c4', 3],
    ['王翼印度防御', 'd2d4 g8f6 c2c4 g7g6 b1c3 f8g7 e2e4 d7d6', 3],
    ['尼姆佐印度防御', 'd2d4 g8f6 c2c4 e7e6 b1c3 f8b4 e2e3 e8g8', 3],
    ['格林菲尔德防御', 'd2d4 g8f6 c2c4 g7g6 b1c3 d7d5 c4d5 f6d5', 2],
    ['伦敦体系', 'd2d4 d7d5 c1f4 g8f6 e2e3 c7c5 c2c3 b8c6', 2],
    ['英格兰开局 · 对称变例', 'c2c4 c7c5 b1c3 b8c6 g2g3 g7g6 f1g2 f8g7', 2],
    ['英格兰开局 · 逆西西里', 'c2c4 e7e5 b1c3 g8f6 g2g3 d7d5 c4d5 f6d5', 2],
    ['列蒂开局', 'g1f3 d7d5 c2c4 c7c6 g2g3 g8f6 f1g2 c8f5', 2],
    ['列蒂开局 · 印度体系', 'g1f3 g8f6 c2c4 e7e6 g2g3 d7d5 f1g2 f8e7', 2]
  ];
  const positions = new Map();
  for (const [label, line, weight] of lines) {
    const p = core.fromFen(core.START);
    for (const notation of line.split(' ').slice(0, 8)) {
      const move = core.parseMove(p, notation);
      if (!move) throw new Error('非法开局谱着法 ' + notation);
      const key = core.key(p);
      if (!positions.has(key)) positions.set(key, []);
      const entries = positions.get(key);
      const previous = entries.find(entry => entry.move === move);
      if (previous) previous.weight += weight;
      else entries.push({ move, weight, label });
      core.make(p, move);
    }
  }
  return function pick(p, random) {
    if (p.full > 4) return null;
    const entries = positions.get(core.key(p));
    if (!entries) return null;
    let choice = random() * entries.reduce((sum, entry) => sum + entry.weight, 0);
    for (const entry of entries) {
      choice -= entry.weight;
      if (choice < 0) return entry;
    }
    return entries[entries.length - 1];
  };
}

if (typeof module !== 'undefined') module.exports = { createChessBook };
