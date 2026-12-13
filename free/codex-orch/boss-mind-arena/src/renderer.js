(function (game) {
  'use strict';

  const { width: W, height: H, bounds } = game.Engine;
  const TAU = 2 * Math.PI;
  const cyan = '#62e9ee';
  const bright = '#f9fff2';
  const warning = '#ff9e64';
  const lime = '#dfff56';
  const mono = 'Consolas, monospace';
  const random = Math.random;

  function polygon(g, points, fill, stroke, weight = 1) {
    g.beginPath();
    points.forEach(([x, y], index) => index ? g.lineTo(x, y) : g.moveTo(x, y));
    g.closePath();
    if (fill) {
      g.fillStyle = fill;
      g.fill();
    }
    if (stroke) {
      g.lineWidth = weight;
      g.strokeStyle = stroke;
      g.stroke();
    }
  }

  function line(g, x1, y1, x2, y2, color, weight = 1) {
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.strokeStyle = color;
    g.lineWidth = weight;
    g.stroke();
  }

  function ring(g, x, y, radius, color, weight = 1, yScale = 1) {
    g.beginPath();
    g.ellipse(x, y, radius, radius * yScale, 0, 0, TAU);
    g.strokeStyle = color;
    g.lineWidth = weight;
    g.stroke();
  }

  function floorCanvas() {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const g = canvas.getContext('2d');
    const light = g.createRadialGradient(W * 0.49, H * 0.44, 1, W * 0.49, H * 0.44, W * 0.56);
    light.addColorStop(0, '#343e2c');
    light.addColorStop(0.52, '#242e24');
    light.addColorStop(1, '#121913');
    g.fillStyle = light;
    g.fillRect(0, 0, W, H);
    for (let x = 12; x < W; x += 27) line(g, x, 0, x, H, x % 108 === 12 ? '#a8c78926' : '#a8c78913');
    for (let y = 8; y < H; y += 23) line(g, 0, y, W, y, y % 92 === 8 ? '#a8c78926' : '#a8c78913');
    let seed = 5093;
    for (let i = 0; i < 3900; i++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      const x = seed % W;
      const y = (seed >>> 12) % H;
      g.fillStyle = i % 3 ? '#10170e37' : '#d1e5a11e';
      g.fillRect(x, y, i % 4 + 1, 1);
    }

    const cx = W / 2;
    const cy = H / 2 + 4;
    g.save();
    g.translate(cx, cy);
    g.scale(1, 0.82);
    ring(g, 0, 0, 174, '#b1ca8561', 1.1);
    g.setLineDash([4, 7]);
    ring(g, 0, 0, 160, '#b1ca854d');
    g.setLineDash([]);
    ring(g, 0, 0, 119, '#b1ca854d');
    for (let i = 0; i < 48; i++) {
      const a = i / 48 * TAU;
      const major = i % 6 === 0;
      const inner = major ? 163 : 169;
      line(g, Math.cos(a) * inner, Math.sin(a) * inner, Math.cos(a) * 174, Math.sin(a) * 174,
        major ? '#d3e99f8a' : '#d3e99f47', major ? 2 : 1);
    }
    polygon(g, [[0, -98], [139, 0], [0, 98], [-139, 0]], '#10180e44', '#b1ca8561');
    polygon(g, [[0, -70], [99, 0], [0, 70], [-99, 0]], '#aeca6f18', '#c6dc865e', 2);
    polygon(g, [[0, -53], [74, 0], [0, 53], [-74, 0]], '#202a1c', '#b1ca8555');
    polygon(g, [[0, -29], [34, 0], [0, 29], [-34, 0]], '#aeca6f45');
    polygon(g, [[0, -14], [17, 0], [0, 14], [-17, 0]], '#c5e78191');
    line(g, -221, 0, -174, 0, '#c6dc8669');
    line(g, 174, 0, 221, 0, '#c6dc8669');
    line(g, 0, -174, 0, -196, '#c6dc8669');
    line(g, 0, 174, 0, 196, '#c6dc8669');
    g.restore();

    g.fillStyle = '#11171181';
    g.fillRect(0, 0, W, bounds.top - 21);
    g.fillRect(0, bounds.bottom + 17, W, H - bounds.bottom);
    g.strokeStyle = '#b0c78d5c';
    g.lineWidth = 1;
    g.strokeRect(24.5, 34.5, W - 49, H - 60);
    g.strokeStyle = '#a7c68428';
    g.strokeRect(bounds.left + 0.5, bounds.top + 0.5, bounds.right - bounds.left, bounds.bottom - bounds.top);
    for (const x of [48, W - 48]) {
      for (const y of [58, H - 48]) {
        const sx = x > W / 2 ? -1 : 1;
        const sy = y > H / 2 ? -1 : 1;
        line(g, x, y, x + 28 * sx, y, '#d4e89a91', 2);
        line(g, x, y, x, y + 21 * sy, '#d4e89a91', 2);
        for (let i = 0; i < 3; i++) {
          line(g, x + (40 + i * 7) * sx, y, x + (44 + i * 7) * sx, y + 5 * sy, '#c2db8388', 2);
        }
      }
    }
    g.fillStyle = '#b9cba499';
    g.font = 'bold 10px ' + mono;
    g.textAlign = 'left';
    g.fillText('COMBAT GRID', 25, 22);
    g.textAlign = 'right';
    g.fillText('150 SEC', W - 24, 22);
    for (let i = 0; i < 14; i++) {
      const x = 28 + i * 7;
      polygon(g, [[x, H - 14], [x + 3, H - 14], [x + 8, H - 21], [x + 5, H - 21]], '#adca7a59');
    }
    return canvas;
  }

  function telegraphPath(g, attack, range) {
    g.beginPath();
    if (attack.shape === 'ring') {
      g.arc(0, 0, range, 0, TAU);
    } else if (attack.shape === 'arc') {
      g.moveTo(0, 0);
      g.arc(0, 0, range, -attack.spread, attack.spread);
      g.closePath();
    } else {
      g.rect(-12, -attack.spread, range + 12, attack.spread * 2);
    }
  }

  function drawZone(g, attack, percent, impact = false) {
    g.save();
    g.translate(attack.x, attack.y);
    if (attack.shape !== 'ring') g.rotate(attack.angle);
    const color = attack.read ? '#ff9c62' : '#ffc284';
    telegraphPath(g, attack, attack.range);
    if (!impact) {
      g.fillStyle = percent > 0.8 ? '#ff8a4642' : '#ff9e6423';
      g.fill();
      g.save();
      g.clip();
      for (let i = -250; i < attack.range + 260; i += 15) {
        line(g, i, -230, i - 270, 230, '#ffbe8643', 1);
      }
      g.restore();
      telegraphPath(g, attack, attack.range);
      g.strokeStyle = color;
      g.lineWidth = 2;
      g.setLineDash([7, 5]);
      g.stroke();
      g.setLineDash([]);
      telegraphPath(g, attack, Math.max(2, attack.range * percent));
      g.strokeStyle = '#ffd5a6c7';
      g.lineWidth = 1;
      g.stroke();
      line(g, -7, 0, 7, 0, color);
      line(g, 0, -7, 0, 7, color);
    } else {
      g.fillStyle = '#ffad5d66';
      g.strokeStyle = '#fff2ba';
      g.lineWidth = 3;
      g.fill();
      g.stroke();
    }
    g.restore();
  }

  function actor(g, unit, isBoss, color, time, id, phase) {
    const size = isBoss ? 1.32 : 1;
    const flicker = unit.hurt > 0 && Math.floor(unit.hurt * 46) % 2 === 0;
    const bob = Math.sin(time * (isBoss ? 4 : 6.5)) * 2.3;
    const face = Math.cos(unit.angle) >= 0 ? 1 : -1;
    const y = bob - (unit.dash > 0 ? 5 : 0);
    g.save();
    g.translate(unit.x, unit.y);
    g.scale(size, size);
    g.fillStyle = '#060b08a0';
    g.beginPath();
    g.ellipse(0, 8, 38, 16, 0, 0, TAU);
    g.fill();
    ring(g, 0, 8, isBoss ? 35 : 28, color + '95', 1.2, 0.46);
    ring(g, 0, 8, isBoss ? 28 : 22, color + '48', 1, 0.46);
    if (phase === 'recover') ring(g, 0, 8, 39 + Math.sin(time * 14) * 2, lime + 'bb', 2, 0.48);
    g.scale(face, 1);
    g.translate(0, y);
    const ink = '#0b100f';
    const shade = isBoss ? '#303a28' : '#203a3d';
    const plate = isBoss ? '#718264' : '#628a8a';
    const lit = flicker ? bright : color;

    if (isBoss) {
      polygon(g, [[-20, -34], [-43, -22], [-46, 2], [-23, -6], [-5, 6], [18, -5], [39, 3], [34, -27], [14, -35]], '#111b16', '#81947191');
      if (id === 'mirror') {
        polygon(g, [[-21, -38], [-39, -63], [-51, -56], [-47, -39], [-28, -21]], shade, ink, 2);
        polygon(g, [[17, -41], [34, -59], [45, -49], [34, -26], [23, -25]], shade, ink, 2);
        line(g, -45, -55, -29, -39, lit, 2);
        line(g, 39, -49, 29, -39, lit, 2);
      } else if (id === 'gambler') {
        polygon(g, [[-29, -27], [-49, -41], [-43, -60], [-27, -46], [-14, -42]], shade, lit, 1);
        polygon(g, [[19, -33], [35, -53], [49, -34], [31, -19]], shade, lit, 1);
      } else {
        polygon(g, [[-35, -39], [-47, -32], [-45, -9], [-30, 4], [-16, -8], [-20, -30]], '#334052', lit, 1);
        polygon(g, [[29, -40], [39, -30], [39, -8], [29, 1], [16, -13], [16, -31]], '#334052', lit, 1);
      }
      polygon(g, [[-18, -20], [-5, -15], [-6, 8], [-17, 11], [-25, 5]], shade, ink, 2);
      polygon(g, [[7, -18], [22, -18], [25, 3], [15, 11], [7, 8]], shade, ink, 2);
      polygon(g, [[-22, -38], [-12, -46], [16, -44], [26, -34], [19, -15], [8, -7], [-16, -15]], plate, ink, 2);
      polygon(g, [[-14, -36], [7, -36], [15, -25], [4, -12], [-9, -19]], shade, '#9caf728d');
      polygon(g, [[0, -34], [10, -26], [0, -17], [-9, -26]], lit, ink, 1);
      polygon(g, [[-12, -51], [-5, -65], [6, -64], [18, -53], [15, -44], [6, -38], [-7, -42]], flicker ? bright : '#718267', ink, 2);
      polygon(g, [[-5, -57], [13, -56], [17, -50], [6, -46], [-6, -48]], ink);
      line(g, 0, -53, 13, -52, lit, 2);
    } else {
      polygon(g, [[-10, -29], [-24, -26], [-36, -13], [-17, -12], [-8, -19]], '#1e9398', ink, 1);
      line(g, -32, -15, -16, -23, '#95ffff92');
      polygon(g, [[-14, -18], [-3, -12], [-7, 4], [-17, 7], [-20, 1]], shade, ink, 2);
      polygon(g, [[5, -17], [16, -16], [17, 5], [7, 8], [2, 3]], shade, ink, 2);
      polygon(g, [[-16, -34], [-6, -40], [10, -36], [18, -28], [10, -13], [-9, -16]], plate, ink, 2);
      polygon(g, [[-10, -33], [5, -34], [10, -24], [2, -17], [-8, -22]], shade);
      line(g, -5, -29, 6, -27, lit, 2);
      polygon(g, [[-10, -43], [-10, -52], [-3, -58], [9, -56], [17, -49], [13, -41], [5, -36], [-6, -39]],
        flicker ? bright : '#9aaea2', ink, 2);
      polygon(g, [[-6, -49], [11, -50], [16, -46], [10, -42], [-4, -43]], '#112224');
      line(g, 1, -46, 12, -46, lit, 2);
      polygon(g, [[11, -31], [20, -30], [23, -16], [18, -13], [13, -20]], shade, ink, 1);
      polygon(g, [[18, -17], [20, -21], [42, -39], [47, -39], [41, -30], [24, -14]], lit, ink, 1);
      line(g, 17, -22, 26, -12, '#e2fffd', 2);
      if (unit.guard > 0) {
        g.save();
        g.globalAlpha = Math.min(1, unit.guard * 4);
        ring(g, 0, -21, 35, cyan, unit.guard > 0.26 ? 3 : 1);
        ring(g, 0, -21, 40, '#62e9ee55');
        g.restore();
      }
    }
    g.restore();
  }

  function tag(g, unit, text, color, offset, shift = 0) {
    g.font = 'bold 11px ' + mono;
    g.textAlign = 'center';
    g.fillStyle = '#111911da';
    const width = g.measureText(text).width + 18;
    const x = Math.max(width / 2 + 3, Math.min(W - width / 2 - 3, unit.x + shift));
    g.fillRect(x - width / 2, unit.y + offset - 11, width, 16);
    g.fillStyle = color;
    g.fillText(text, x, unit.y + offset);
  }

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.g = canvas.getContext('2d');
      this.floor = floorCanvas();
      this.particles = [];
      this.flashes = [];
      this.time = 0;
      this.shake = 0;
      this.motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    clear() {
      this.particles.length = 0;
      this.flashes.length = 0;
      this.shake = 0;
    }

    burst(event, color, count, power) {
      for (let i = 0; i < count; i++) {
        const a = random() * TAU;
        const speed = (0.28 + random() * 0.72) * power;
        const life = 0.17 + random() * 0.36;
        this.particles.push({ x: event.x, y: event.y - 20, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
          life, max: life, color: i % 4 ? color : bright, size: 1 + random() * 3 });
      }
    }

    handle(event) {
      const { type } = event;
      if (type === 'dash') {
        this.burst(event, cyan, 14, 107);
        this.flashes.push({ ...event, time: 0.26, max: 0.26 });
      } else if (type === 'strike') {
        this.flashes.push({ ...event, time: 0.23, max: 0.23 });
      } else if (type === 'impact') {
        this.flashes.push({ ...event, time: 0.26, max: 0.26 });
        this.shake = Math.max(this.shake, 3.5);
      } else if (type === 'bossHit' || type === 'playerHit' || type === 'parry' || type === 'bait' || type === 'block') {
        const color = type === 'playerHit' ? warning : (type === 'bossHit' ? lime : cyan);
        const heavy = event.heavy || type === 'parry';
        this.burst(event, color, heavy ? 27 : 13, heavy ? 203 : 114);
        this.shake = Math.max(this.shake, heavy ? 9 : 3.5);
        this.flashes.push({ ...event, color, time: 0.67, max: 0.67 });
      }
    }

    draw(match, dt, intro) {
      const g = this.g;
      const scale = Math.min(2, window.devicePixelRatio || 1);
      if (this.canvas.width !== Math.round(W * scale) || this.canvas.height !== Math.round(H * scale)) {
        this.canvas.width = Math.round(W * scale);
        this.canvas.height = Math.round(H * scale);
      }
      g.setTransform(this.canvas.width / W, 0, 0, this.canvas.height / H, 0, 0);
      this.time += dt;
      this.shake = Math.max(0, this.shake - dt * 30);
      g.drawImage(this.floor, 0, 0);
      g.save();
      if (this.motion && !match.paused) g.translate((random() - 0.5) * this.shake, (random() - 0.5) * this.shake);

      const { player: p, boss: b, profile } = match;
      if (!intro && b.phase === 'tell') drawZone(g, b.attack, Math.max(0, 1 - b.timer / b.attack.tell));
      for (const effect of this.flashes) {
        effect.time -= dt;
        if (effect.time <= 0) continue;
        g.save();
        const f = effect.time / effect.max;
        g.globalAlpha = f;
        if (effect.type === 'impact') drawZone(g, effect.attack, 1, true);
        if (effect.type === 'dash') {
          for (let i = 0; i < 4; i++) {
            const y = effect.y - 6 * i - 8;
            line(g, effect.x - Math.cos(effect.angle) * (24 + i * 4), y - Math.sin(effect.angle) * 23,
              effect.x + Math.cos(effect.angle) * 35 * f, y + Math.sin(effect.angle) * 32 * f, '#62e9ee97', 2);
          }
        }
        if (effect.type === 'strike') {
          g.translate(effect.x, effect.y - 15);
          g.rotate(effect.angle);
          g.beginPath();
          g.arc(0, 0, 66 + (1 - f) * 25, -0.89, 0.74);
          g.strokeStyle = '#ccfcff';
          g.lineWidth = f * 8 + 1;
          g.stroke();
          g.beginPath();
          g.arc(0, 0, 78 + (1 - f) * 25, -0.78, 0.61);
          g.strokeStyle = cyan;
          g.lineWidth = 1.5;
          g.stroke();
        }
        g.restore();
      }

      const time = this.motion ? this.time : 0;
      if (p.y < b.y) actor(g, p, false, cyan, time);
      actor(g, b, true, profile.color, time, match.id, b.phase);
      if (p.y >= b.y) actor(g, p, false, cyan, time);
      const crowding = Math.abs(p.x - b.x) < 90 && Math.abs(p.y - b.y) < 48;
      const labelShift = crowding ? (p.x < b.x ? -30 : 30) : 0;
      tag(g, p, 'YOU', cyan, 35, labelShift);
      tag(g, b, profile.name.toUpperCase(), profile.color, 39, -labelShift);

      for (const particle of this.particles) {
        particle.life -= dt;
        if (particle.life <= 0) continue;
        particle.x += particle.vx * dt;
        particle.y += particle.vy * dt;
        particle.vy += 125 * dt;
        g.globalAlpha = particle.life / particle.max;
        g.fillStyle = particle.color;
        g.fillRect(particle.x, particle.y, particle.size, particle.size);
      }
      g.globalAlpha = 1;
      for (const effect of this.flashes) {
        if (effect.time <= 0 || !effect.color) continue;
        const f = effect.time / effect.max;
        const text = { parry: 'PARRY', bait: 'BAITED', block: 'BLOCK' }[effect.type] || '−' + effect.amount;
        g.globalAlpha = Math.min(1, f * 2.8);
        g.font = 'bold ' + (effect.heavy || !effect.amount ? 20 : 15) + 'px ' + mono;
        g.textAlign = 'center';
        g.fillStyle = effect.color;
        g.fillText(text, effect.x, effect.y - 60 - (1 - f) * 40);
      }
      g.restore();
      this.particles = this.particles.filter(particle => particle.life > 0);
      this.flashes = this.flashes.filter(effect => effect.time > 0);
    }
  }

  function timeline(canvas, points, total) {
    const scale = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(canvas.clientWidth * scale));
    const h = Math.max(1, Math.round(canvas.clientHeight * scale));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const g = canvas.getContext('2d');
    g.clearRect(0, 0, w, h);
    for (const at of [0.13, 0.5, 0.9]) line(g, 0, h * at, w, h * at, '#66746360');
    for (let i = 1; i < 5; i++) line(g, w * i / 5, h * 0.13, w * i / 5, h * 0.9, '#66746340');
    if (!points.length) return;
    const x = point => Math.min(w - 2, 2 + point.time / total * (w - 4));
    const y = point => h * (0.9 - point.accuracy * 0.77);
    g.beginPath();
    points.forEach((point, i) => i ? g.lineTo(x(point), y(point)) : g.moveTo(x(point), y(point)));
    g.strokeStyle = lime;
    g.lineWidth = 1.6 * scale;
    g.stroke();
    const first = points[0];
    const last = points.at(-1);
    g.lineTo(x(last), 0.9 * h);
    g.lineTo(x(first), 0.9 * h);
    g.closePath();
    g.fillStyle = '#dfff562b';
    g.fill();
    g.beginPath();
    g.arc(x(last), y(last), 2 * scale, 0, TAU);
    g.fillStyle = lime;
    g.fill();
  }

  game.Render = { Renderer, timeline };
})(BossMind);
