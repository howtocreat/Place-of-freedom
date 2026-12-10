(function (root) {
  "use strict";

  const levels = [
    { name: "彩虹阵", label: "RAINBOW", rows: [
      "nnnnnnnnnnnn", "nnnnnnnnnnnn", "nnnnnnnnnnnn", "nnnnnnnnnnnn", ".nnnnnnnnnn.",
    ] },
    { name: "城墙通道", label: "RAMPART", rows: [
      "nnn..22..nnn", "n2n..xx..n2n", "x.xnnnnnnx.x", "n.n222222n.n", ".n..xxxx..n.", "nnn......nnn",
    ] },
    { name: "双塔阵列", label: "TWIN TOWERS", rows: [
      ".n2n....n2n.", "nn3n....n3nn", "xnnx....xnnx", ".n2n.bb.n2n.", ".nnn.nn.nnn.", "nxxn....nxxn", "nn2n....n2nn",
    ] },
    { name: "菱形核心", label: "DIAMOND", rows: [
      ".....nn.....", "....n22n....", "...n2xx2n...", "..n2xb2x2n..", "...n22x2n...", "....n33n....", ".....nn.....", "n..........n",
    ] },
    { name: "连锁炸药阵", label: "CHAIN REACTOR", rows: [
      "n2n..nn..n2n", ".b2b....b2b.", "nnbnb..bnbnn", ".n.bnbbnb.n.", "nnn..bb..nnn", "n.2..nn..2.n",
    ] },
    { name: "钢铁迷宫", label: "STEEL MAZE", rows: [
      ".nn....nn...", ".x..nn..x.nn", "nn.xx.3.x..x", "x.n..23.n2nn", "x.nx....xx..", "nn.x.nx...bn", ".2...nxn.x2.", "nnn..x.n.nnn",
    ] },
  ];

  function buildBricks(level) {
    const colors = ["coral", "orange", "gold", "mint", "blue", "purple"];
    const bricks = [];
    levels[level].rows.forEach((row, rowIndex) => {
      [...row].forEach((value, col) => {
        if (value === ".") return;
        const kind = { x: "metal", b: "bomb", 2: "armor", 3: "armor" }[value] || "normal";
        const maxHp = kind === "armor" ? Number(value) : 1;
        bricks.push({
          x: 55 + col * 58, y: 91 + rowIndex * 28, w: 52, h: 21,
          row: rowIndex, col, kind, maxHp, hp: maxHp, color: colors[rowIndex % colors.length],
        });
      });
    });
    return bricks;
  }

  root.BreakoutLevels = { levels, buildBricks };
})(globalThis);
