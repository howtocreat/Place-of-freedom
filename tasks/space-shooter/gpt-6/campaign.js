(function (root) {
  "use strict";
  const R = typeof module === "object" && module.exports ? require("./rules.js") : root.StarRules;
  const { WIDTH, clamp } = R;
  const enemies = {
    scout: { hp: 26, r: 14, score: 120, color: "#fa9b68" },
    sniper: { hp: 62, r: 17, score: 250, color: "#ac92fa" },
    gunship: { hp: 145, r: 27, score: 540, color: "#ff697d" },
    interceptor: { hp: 48, r: 17, score: 280, color: "#f8d27e" }
  };
  const stages = [
    {
      id: "belt", boss: "gauntlet", hp: 1090, r: 53, color: "#ffa46e", bg: ["#1c3246", "#48273d", "#d77858"],
      waves: [
        { at: 0.8, groups: [{ type: "scout", n: 5, side: -1, drop: "red" }] },
        { at: 4.1, groups: [{ type: "scout", n: 6, side: 1 }, { type: "sniper", n: 1, x: 240, drop: "W" }] },
        { at: 8.0, groups: [{ type: "interceptor", n: 3, x: 180 }] },
        { at: 11.9, groups: [{ type: "gunship", n: 1, x: 245, drop: "blue" }, { type: "scout", n: 4, side: -1 }] },
        { at: 15.8, groups: [{ type: "sniper", n: 2, x: 240, drop: "S" }, { type: "interceptor", n: 2, x: 270 }] },
        { at: 20.0, groups: [{ type: "gunship", n: 2, x: 240, drop: "B" }, { type: "scout", n: 5, side: 1 }] }
      ]
    },
    {
      id: "nebula", boss: "helix", hp: 1540, r: 57, color: "#ba98ff", bg: ["#22294d", "#4d2362", "#886aba"],
      waves: [
        { at: 0.7, groups: [{ type: "scout", n: 6, side: -1, drop: "red" }, { type: "scout", n: 5, side: 1 }] },
        { at: 4.1, groups: [{ type: "sniper", n: 3, x: 240, drop: "W" }] },
        { at: 7.8, groups: [{ type: "interceptor", n: 4, x: 240 }, { type: "gunship", n: 1, x: 240, drop: "blue" }] },
        { at: 11.8, groups: [{ type: "gunship", n: 2, x: 230, drop: "star" }, { type: "scout", n: 5, side: 1 }] },
        { at: 15.8, groups: [{ type: "interceptor", n: 4, x: 220 }, { type: "sniper", n: 2, x: 255, drop: "S" }] },
        { at: 20.2, groups: [{ type: "gunship", n: 2, x: 240, drop: "B" }, { type: "scout", n: 6, side: -1 }] }
      ]
    },
    {
      id: "eclipse", boss: "crown", hp: 2130, r: 62, color: "#ff738d", bg: ["#23334d", "#5c2433", "#b46857"],
      waves: [
        { at: 0.7, groups: [{ type: "interceptor", n: 5, x: 240 }, { type: "sniper", n: 2, x: 240, drop: "red" }] },
        { at: 3.9, groups: [{ type: "gunship", n: 2, x: 240, drop: "S" }, { type: "scout", n: 6, side: -1 }] },
        { at: 7.7, groups: [{ type: "sniper", n: 3, x: 240, drop: "blue" }, { type: "scout", n: 6, side: 1 }] },
        { at: 11.6, groups: [{ type: "gunship", n: 3, x: 240, drop: "star" }, { type: "interceptor", n: 3, x: 240 }] },
        { at: 15.5, groups: [{ type: "scout", n: 5, side: -1 }, { type: "scout", n: 5, side: 1 }, { type: "sniper", n: 2, x: 240, drop: "W" }] },
        { at: 20.3, groups: [{ type: "gunship", n: 3, x: 240, drop: "B" }, { type: "interceptor", n: 4, x: 240 }] }
      ]
    }
  ];

  function formation(group) {
    return Array.from({ length: group.n }, (_, index) => {
      const flank = (index - (group.n - 1) / 2) * (group.type === "gunship" ? 120 : 76);
      return {
        type: group.type, side: group.side ?? 1,
        x: clamp((group.x ?? WIDTH / 2) + flank, 46, WIDTH - 46),
        delay: index * (group.type === "scout" ? 0.22 : 0.19),
        drop: index === Math.floor(group.n / 2) ? group.drop : null
      };
    });
  }

  function fly(enemy, ship, dt) {
    const { age: t, origin: x, side } = enemy;
    switch (enemy.type) {
      case "scout":
        return { x: WIDTH / 2 + side * (207 * Math.cos(t * 1.26) - 16), y: -29 + 117 * t };
      case "sniper":
        return { x: x + 33 * Math.sin(t * 1.23), y: -38 + Math.min(t * 115, 199) + Math.max(0, t - 3.4) * 164 };
      case "gunship":
        return { x: x + 29 * Math.sin(t * 1.45), y: -49 + Math.min(t * 81, 190) + Math.max(0, t - 4.1) * 112 };
      case "interceptor": {
        const dx = t < 2.1 ? clamp(ship.x - enemy.x, -138, 138) : enemy.dash;
        return { x: clamp(enemy.x + dx * dt, 26, WIDTH - 26), y: enemy.y + (t < 2.1 ? 89 : 290) * dt, dash: dx };
      }
    }
  }

  const aimed = (source, ship) => Math.atan2(ship.y - source.y, ship.x - source.x);
  const fan = (x, y, angle, n, gap, speed, color, r = 4) => Array.from({ length: n }, (_, i) => ({
    x, y, angle: angle + (i - (n - 1) / 2) * gap, speed, color, r
  }));

  function enemyPattern(enemy, ship, stage) {
    const { x, y, type } = enemy;
    const heading = aimed(enemy, ship);
    switch (type) {
      case "scout": return { delay: 1.38, shots: fan(x, y, Math.PI / 2, 1, 0, 170 + stage * 16, "#ff9e6c", 3.5) };
      case "sniper": return { delay: 1.51, shots: fan(x, y, heading, stage ? 3 : 1, 0.12, 226 + stage * 17, "#d4a3ff") };
      case "gunship": return { delay: 1.15, shots: fan(x, y, (heading + Math.PI / 2) / 2, 5 + stage * 2, 0.2, 159 + stage * 13, "#ff728f", 4.4) };
      case "interceptor": return { delay: 1.55, shots: fan(x, y, heading, stage === 2 ? 4 : 2, 0.19, 215, "#ffd079", 3.6) };
    }
  }

  function bossPosition(boss, stage) {
    const t = Math.max(0, boss.age - 1);
    return {
      x: WIDTH / 2 + [88, 123, 93][stage] * Math.sin(t * [0.93, 1.08, 0.76][stage]),
      y: -103 + 230 * Math.min(1, boss.age) + 10 * Math.sin(t * 1.15)
    };
  }

  function bossPattern(boss, ship, stage) {
    const { x, y, phase, volley } = boss;
    const heading = aimed(boss, ship);
    if (stage === 0) {
      if (phase === 1) return { delay: 0.78, shots: fan(x, y + 30, heading, 7, 0.155, 185, "#ffa16d", 4.5) };
      return {
        delay: 0.46,
        shots: [
          ...fan(x - 35, y + 21, heading + 0.31, 5, 0.16, 210, "#ffa16d"),
          ...fan(x + 35, y + 21, heading - 0.31, 5, 0.16, 201, "#ff7594")
        ]
      };
    }
    if (stage === 1) {
      if (phase === 1) return { delay: 0.74, shots: fan(x, y, volley * 0.24, 12, Math.PI / 6, 164, "#cc9aff", 4.4) };
      return {
        delay: 0.17,
        shots: fan(x, y, volley * 0.38, 5, Math.PI * 2 / 5, 202, volley % 2 ? "#cc9aff" : "#74dcff", 4.2)
      };
    }
    if (phase === 1) return {
      delay: 0.64,
      shots: volley % 2 ? fan(x, y + 25, heading, 7, 0.165, 238, "#ff7897") :
        fan(x, y + 25, Math.PI / 2, 13, 0.18, 165, "#ffa475", 4.3)
    };
    return {
      delay: 0.61,
      laser: volley % 4 === 0 ? { x: ship.x, y: y + 30, age: 0, warning: 1.04, duration: 0.58, width: 45 } : null,
      shots: fan(x, y + 20, heading, 9, 0.22, 207, "#ff7897", 4.1)
    };
  }

  const bulletScale = loop => 1 + Math.min(0.64, loop * 0.14);
  const hpScale = loop => 1 + Math.min(0.54, loop * 0.11);
  const campaign = { enemies, stages, formation, fly, enemyPattern, bossPosition, bossPattern, bulletScale, hpScale };
  if (typeof module === "object" && module.exports) module.exports = campaign;
  else root.StarCampaign = campaign;
})(globalThis);
