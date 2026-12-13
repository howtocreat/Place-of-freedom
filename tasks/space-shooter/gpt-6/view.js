(() => {
  "use strict";
  const { WIDTH: W, HEIGHT: H, CORE, clamp } = StarRules;
  const TAU = Math.PI * 2;
  const colors = { red: "#ff767f", blue: "#70d9ff", W: "#95e0ff", S: "#8cf5ce", B: "#ffce73", star: "#ffe29a" };

  function create(canvas, reducedMotion) {
    const ctx = canvas.getContext("2d", { alpha: false });
    const particles = [];
    const rings = [];
    const messages = [];
    let shake = 0;
    let glow = 0;
    let time = 0;
    let stage = -1;
    let nebula;
    let planet;
    let seed = 314159;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const stars = Array.from({ length: 153 }, (_, i) => {
      const layer = i < 72 ? 0 : i < 129 ? 1 : 2;
      return { x: random() * W, y: random() * H, v: [12, 34, 76][layer], r: [1, 1.3, 2][layer], alpha: 0.25 + random() * 0.67, layer };
    });

    function layer(width, height) {
      const image = document.createElement("canvas");
      image.width = width;
      image.height = height;
      return [image, image.getContext("2d")];
    }

    function buildSky(index) {
      const spec = StarCampaign.stages[index];
      const [base, mist, rim] = spec.bg;
      let paint;
      [nebula, paint] = layer(W, H);
      const deep = paint.createLinearGradient(0, 0, W, H);
      deep.addColorStop(0, "#080c17");
      deep.addColorStop(0.53, base);
      deep.addColorStop(1, "#070b17");
      paint.fillStyle = deep;
      paint.fillRect(0, 0, W, H);

      let field;
      [field, paint] = layer(W, H);
      paint.save();
      paint.translate(W * 0.52, H * 0.45);
      paint.rotate(-0.57);
      paint.scale(1, 0.56);
      for (let i = 0; i < 25; i++) {
        const x = -280 + random() * 560;
        const y = -110 + random() * 220;
        const r = 39 + random() * 120;
        const cloud = paint.createRadialGradient(x, y, 1, x, y, r);
        cloud.addColorStop(0, (i % 4 ? mist : rim) + "91");
        cloud.addColorStop(0.47, mist + "36");
        cloud.addColorStop(1, mist + "00");
        paint.fillStyle = cloud;
        paint.fillRect(x - r, y - r, r * 2, r * 2);
      }
      paint.restore();
      nebula.clouds = field;

      [planet, paint] = layer(360, 360);
      const x = 180, y = 180, r = 132;
      const halo = paint.createRadialGradient(x, y, r - 5, x, y, r + 48);
      halo.addColorStop(0, rim + "a5");
      halo.addColorStop(0.19, rim + "45");
      halo.addColorStop(1, rim + "00");
      paint.fillStyle = halo;
      paint.fillRect(0, 0, 360, 360);
      paint.save();
      paint.beginPath();
      paint.arc(x, y, r, 0, TAU);
      paint.clip();
      const surface = paint.createRadialGradient(115, 87, 12, 193, 213, 154);
      surface.addColorStop(0, rim);
      surface.addColorStop(0.35, mist);
      surface.addColorStop(0.77, "#101b2a");
      surface.addColorStop(1, "#090d18");
      paint.fillStyle = surface;
      paint.fillRect(0, 0, 360, 360);
      for (let i = 0; i < 98; i++) {
        const px = random() * 290 + 40;
        const py = random() * 280 + 40;
        const pr = 1 + random() * 23;
        const detail = paint.createRadialGradient(px, py, 0, px, py, pr);
        detail.addColorStop(0, (i % 3 ? "#101121" : rim) + "45");
        detail.addColorStop(1, "#12142700");
        paint.fillStyle = detail;
        paint.fillRect(px - pr, py - pr, pr * 2, pr * 2);
      }
      paint.strokeStyle = rim + "5e";
      for (let j = 0; j < 10; j++) {
        const py = 65 + j * 20;
        paint.beginPath();
        paint.moveTo(25, py);
        paint.bezierCurveTo(80, py + 64, 220, py + 69, 330, py + 4);
        paint.stroke();
      }
      paint.restore();
      paint.beginPath();
      paint.arc(x, y, r, 3.22, 5.34);
      paint.strokeStyle = rim + "bc";
      paint.lineWidth = 2;
      paint.stroke();
    }

    function sky(index, attract) {
      if (index !== stage) {
        stage = index;
        buildSky(stage);
      }
      ctx.drawImage(nebula, 0, 0);
      const drift = (time * (attract ? 7 : 23)) % H;
      ctx.drawImage(nebula.clouds, 0, drift);
      ctx.drawImage(nebula.clouds, 0, drift - H);
      ctx.strokeStyle = "#a8bbe414";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 30; x < W; x += 42) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
      for (let y = (time * 10) % 42; y < H; y += 42) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
      ctx.stroke();

      for (const star of stars) {
        const y = (star.y + star.v * time) % H;
        ctx.fillStyle = ["#adbbd4", "#c2deff", "#ffe0bb"][star.layer];
        ctx.globalAlpha = star.alpha;
        ctx.fillRect(star.x, y, star.r, star.layer === 2 ? star.r * 2.5 : star.r);
      }
      ctx.globalAlpha = 1;

      const size = attract ? 320 : 230;
      const x = attract ? 181 : W - 115;
      const y = attract ? -38 : (time * 9) % (H + 260) - 255;
      ctx.globalAlpha = attract ? 0.95 : 0.64;
      ctx.drawImage(planet, x, y, size, size);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = "#b7cae538";
      ctx.beginPath();
      ctx.moveTo(13, 42); ctx.lineTo(13, 13); ctx.lineTo(42, 13);
      ctx.moveTo(W - 42, 13); ctx.lineTo(W - 13, 13); ctx.lineTo(W - 13, 42);
      ctx.moveTo(13, H - 42); ctx.lineTo(13, H - 13); ctx.lineTo(42, H - 13);
      ctx.moveTo(W - 42, H - 13); ctx.lineTo(W - 13, H - 13); ctx.lineTo(W - 13, H - 42);
      ctx.stroke();
    }

    function poly(points, fill, stroke) {
      ctx.beginPath();
      ctx.moveTo(points[0], points[1]);
      for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
    }

    function disc(x, y, radius, fill) {
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, TAU);
      ctx.fillStyle = fill;
      ctx.fill();
    }

    function fighter(x, y, color, scale = 1) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ctx.lineWidth = 1.25;
      const tail = 22 + Math.sin(time * 48) * 6;
      poly([-9, 11, 9, 11, 4, tail + 10, 0, tail + 17, -4, tail + 10], color + "54");
      poly([-5, 11, 5, 11, 0, tail + 8], "#ffe0b5");
      poly([0, -27, 10, -10, 14, -4, 28, 11, 31, 18, 14, 14, 8, 20, 0, 15, -8, 20, -14, 14, -31, 18, -28, 11, -14, -4, -10, -10],
        "#657791", "#c2d1df");
      poly([0, -26, 8, -9, 8, 13, 0, 17, -8, 13, -8, -9], "#d9e9f3", "#e8fcff");
      poly([-29, 15, -12, -2, -14, 10], color);
      poly([29, 15, 12, -2, 14, 10], color);
      poly([0, -13, 5, -4, 4, 8, -4, 8, -5, -4], "#293d55");
      disc(0, 0, 9, color + "45");
      disc(0, 0, CORE, "#fff4dd");
      ctx.restore();
    }

    function drawShip(ship, attract) {
      const pulse = ship.invulnerable > 0 && Math.floor(time * 12) % 2;
      ctx.globalAlpha = pulse ? 0.36 : 1;
      const y = attract ? H - 130 + Math.sin(time * 2) * 6 : ship.y;
      if (ship.wings >= 1) fighter(ship.x - 38, y + 8, "#7ae4ff", 0.43);
      if (ship.wings >= 2) fighter(ship.x + 38, y + 8, "#7ae4ff", 0.43);
      fighter(ship.x, y, ship.weapon === "red" ? "#ff9c79" : "#82dcff", attract ? 1.36 : 1);
      if (ship.shield) {
        ctx.beginPath();
        ctx.arc(ship.x, y, 33 + 1.5 * Math.sin(time * 7), 0, TAU);
        ctx.strokeStyle = "#92fbe4ba";
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    const shapes = {
      scout: [0, 16, 6, 3, 20, -9, 10, -5, 5, -12, 0, -8, -5, -12, -10, -5, -20, -9, -6, 3],
      sniper: [0, 19, 5, 8, 14, 3, 15, -8, 7, -7, 4, -14, -4, -14, -7, -7, -15, -8, -14, 3, -5, 8],
      gunship: [-27, -13, -18, -24, -10, -17, 0, -20, 10, -17, 18, -24, 27, -13, 25, 18, 13, 22, 8, 13, 0, 20, -8, 13, -13, 22, -25, 18],
      interceptor: [0, 20, 7, 8, 16, 4, 19, -16, 9, -6, 0, -10, -9, -6, -19, -16, -16, 4, -7, 8],
      gauntlet: [-15, 38, -25, 26, -64, 29, -70, 8, -62, -36, -48, -45, -29, -28, -11, -40, 11, -40, 29, -28, 48, -45, 62, -36, 70, 8, 64, 29, 25, 26, 15, 38],
      helix: [0, 53, 15, 38, 40, 45, 34, 22, 65, 13, 69, -7, 49, -33, 26, -29, 0, -50, -26, -29, -49, -33, -69, -7, -65, 13, -34, 22, -40, 45, -15, 38],
      crown: [0, 50, 13, 37, 32, 38, 38, 19, 79, 3, 73, -17, 56, -56, 43, -44, 42, -22, 24, -14, 19, -48, 0, -58, -19, -48, -24, -14, -42, -22, -43, -44, -56, -56, -73, -17, -79, 3, -38, 19, -32, 38, -13, 37]
    };

    function vessel(enemy) {
      ctx.save();
      ctx.translate(enemy.x, enemy.y);
      ctx.lineWidth = enemy.boss ? 2 : 1.15;
      const rim = enemy.flash ? "#fffafd" : enemy.color;
      poly(shapes[enemy.type], enemy.flash ? "#f7e5ed" : "#20293c", rim);
      const b = enemy.boss;
      const wide = b ? (enemy.type === "crown" ? 59 : 49) : Math.min(enemy.r, 17);
      const tall = b ? 29 : 10;
      for (const sign of [-1, 1]) {
        ctx.save();
        ctx.scale(sign, 1);
        poly([wide * 0.47, -tall * 0.67, wide * 0.9, -tall, wide, tall * 0.45, wide * 0.5, tall * 0.59],
          enemy.flash ? "#fff6ee" : "#414357", rim + "af");
        poly([wide * 0.53, tall * 0.28, wide * 0.95, tall * 0.18, wide * 0.82, tall * 0.43], rim);
        ctx.restore();
      }
      poly([0, -tall * 1.28, wide * 0.36, -tall * 0.33, wide * 0.23, tall * 0.68, 0, tall, -wide * 0.23, tall * 0.68, -wide * 0.36, -tall * 0.33],
        "#65728a", rim);
      if (b) {
        disc(0, 4, 17, rim + (enemy.phase === 2 ? "70" : "34"));
        disc(0, 4, 11, rim);
        disc(0, 4, 5, "#fff4df");
      } else disc(0, 2, 3, rim);
      ctx.restore();
    }

    function shots(state) {
      for (const shot of state.friendly) {
        const color = shot.kind === "wing" ? "#a5ffd4" : colors[shot.kind];
        const length = shot.kind === "blue" ? 43 : 14;
        ctx.strokeStyle = color + "75";
        ctx.lineWidth = shot.kind === "blue" ? shot.r * 2 : 7;
        ctx.beginPath();
        ctx.moveTo(shot.x, shot.y - 4);
        ctx.lineTo(shot.x - shot.vx / -shot.vy * length, shot.y + length);
        ctx.stroke();
        ctx.strokeStyle = "#fff6e8";
        ctx.lineWidth = shot.kind === "blue" ? 2.8 : 1.5;
        ctx.stroke();
      }
      for (const shot of state.hostile) {
        disc(shot.x, shot.y, shot.r + 2, shot.color + "62");
        disc(shot.x, shot.y, shot.r, shot.color);
        disc(shot.x - 0.7, shot.y - 0.7, shot.r * 0.43, "#fff4dc");
      }
    }

    function drawLaser(laser) {
      const { x, y, width, live, age } = laser;
      const intensity = 0.55 + 0.29 * Math.sin(age * 26);
      ctx.fillStyle = live ? "#ff557bcf" : "rgba(220,35,72," + intensity * 0.6 + ")";
      ctx.fillRect(x - width / 2, y, width, H - y);
      if (live) {
        ctx.fillStyle = "#fff8e7";
        ctx.fillRect(x - width / 4, y, width / 2, H - y);
      } else {
        ctx.strokeStyle = "#ff8aa1";
        ctx.lineWidth = 1.4;
        ctx.setLineDash([9, 6]);
        ctx.beginPath();
        ctx.moveTo(x, y); ctx.lineTo(x, H);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    function pickup(item) {
      const { x, y, kind } = item;
      const color = colors[kind];
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = color;
      const b = 1 + Math.sin(item.age * 8) * 1.5;
      disc(x, y, 18 + b, color + "27");
      ctx.beginPath();
      ctx.roundRect(x - 13, y - 10, 26, 20, 8);
      ctx.fillStyle = "#101a28";
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.font = "bold 14px system-ui";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(kind === "star" ? "★" : kind.length > 1 ? "P" : kind, x, y + 0.4);
    }

    function burst(x, y, color, value, speed) {
      const amount = reducedMotion ? Math.ceil(value / 2) : value;
      for (let i = 0; i < amount && particles.length < 330; i++) {
        const a = random() * TAU;
        const v = (0.21 + random() * 0.79) * speed;
        const ttl = 0.18 + random() * 0.66;
        particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: 0.8 + random() * 3.1, ttl, max: ttl, color: i % 4 === 0 ? "#fff6cc" : color });
      }
    }

    function ring(x, y, color, limit, ttl) {
      if (rings.length < 26) rings.push({ x, y, color, limit, ttl, max: ttl });
    }

    function effect(event) {
      const { type, x, y, color, points } = event;
      if (type === "kill") {
        const heavy = event.boss || event.enemy === "gunship";
        const count = event.boss ? 115 : heavy ? 42 : 19;
        burst(x, y, color, count, heavy ? 255 : 148);
        ring(x, y, color, event.boss ? 240 : heavy ? 73 : 35, event.boss ? 0.85 : 0.43);
        if (event.boss) ring(x, y, "#fff0cb", 155, 0.5);
        if (heavy) shake = Math.max(shake, event.boss ? 13 : 4);
      } else if (type === "bomb") {
        ring(x, y, "#ffe2a3", 805, 0.72);
        ring(x, y, "#8ddcff", 590, 0.59);
        burst(x, y, "#ffcf8f", 72, 310);
        shake = 13;
        glow = 0.32;
      } else if (type === "life" || type === "shield" || type === "phase") {
        burst(x, y, type === "shield" ? "#8cf5ce" : "#ff8c91", 37, 165);
        ring(x, y, type === "shield" ? "#8cf5ce" : "#ff8c91", 82, 0.48);
        if (type === "life") shake = 7;
      } else if (type === "pickup") {
        ring(x, y, colors[event.kind], 52, 0.42);
        burst(x, y, colors[event.kind], 22, 96);
      }
      if (points && messages.length < 24) messages.push({ x, y, text: "+" + points, ttl: 0.71 });
    }

    function effects(dt) {
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.ttl -= dt;
        if (p.ttl <= 0) { particles.splice(i, 1); continue; }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        ctx.globalAlpha = p.ttl / p.max;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, p.size, p.size);
      }
      for (let i = rings.length - 1; i >= 0; i--) {
        const ring = rings[i];
        ring.ttl -= dt;
        if (ring.ttl <= 0) { rings.splice(i, 1); continue; }
        const alpha = ring.ttl / ring.max;
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = ring.color;
        ctx.lineWidth = 1 + alpha * 5;
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, 4 + ring.limit * (1 - alpha * alpha), 0, TAU);
        ctx.stroke();
      }
      for (let i = messages.length - 1; i >= 0; i--) {
        const message = messages[i];
        message.ttl -= dt;
        if (message.ttl <= 0) { messages.splice(i, 1); continue; }
        message.y -= dt * 32;
        ctx.globalAlpha = clamp(message.ttl * 3, 0, 1);
        ctx.fillStyle = "#ffe0aa";
        ctx.font = "700 12px monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(message.text, clamp(message.x, 26, W - 26), message.y);
      }
      ctx.globalAlpha = 1;
    }

    function draw(state, dt, mode) {
      const attract = mode === "title";
      time += reducedMotion && attract ? 0 : dt;
      shake = Math.max(0, shake - dt * 40);
      glow = Math.max(0, glow - dt * 1.45);
      sky(state.stage, attract);
      ctx.save();
      if (shake && !reducedMotion) ctx.translate(Math.sin(time * 142) * shake, Math.sin(time * 107) * shake * 0.57);
      for (const enemy of state.enemies) vessel(enemy);
      if (state.boss?.hp > 0) vessel(state.boss);
      if (state.laser) drawLaser(state.laser);
      shots(state);
      for (const item of state.items) pickup(item);
      if (state.ship.lives > 0) drawShip(state.ship, attract);
      effects(dt);
      ctx.restore();
      if (glow && !reducedMotion) {
        ctx.fillStyle = "rgba(255,216,149," + glow + ")";
        ctx.fillRect(0, 0, W, H);
      }
    }

    function reset() {
      particles.length = rings.length = messages.length = 0;
      glow = shake = 0;
    }

    return { draw, effect, reset };
  }

  window.StarView = { create };
})();
