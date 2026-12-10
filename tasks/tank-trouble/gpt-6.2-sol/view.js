(() => {
  "use strict";
  const game = globalThis.ShellCircuit;
  const { Maze, Physics: P, Combat } = game;
  const PALETTES = {
    light: { outside: "#e2e7e1", grid: "#cdd6ce", floor: "#f8faf5", alternate: "#f2f6ef",
      dot: "#d2dbd0", wall: "#34423b", edge: "#697b70", frame: "#a7b5aa",
      shot: "#263431", track: "#4a5c52", tankLight: "#f5f8eb", ring: "#2e5c45" },
    dark: { outside: "#152221", grid: "#253834", floor: "#243531", alternate: "#22312d",
      dot: "#3b564c", wall: "#819b8b", edge: "#aac0af", frame: "#496258",
      shot: "#f4f3d9", track: "#a0b5a5", tankLight: "#f0f9ec", ring: "#9ee2b7" }
  };

  function rounded(ctx, x, y, w, h, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  }

  function circle(ctx, x, y, radius, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  function polyline(ctx, points, color, width, dash = []) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (const p of points.slice(1)) ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function weaponIcon(ctx, kind, x, y, scale, dark = false) {
    const ink = Combat.WEAPONS[kind].color;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = dark ? "#e8f0e9" : "#fffdf7";
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-6, -9);
    ctx.lineTo(6, -9);
    ctx.lineTo(9, -6);
    ctx.lineTo(9, 6);
    ctx.lineTo(6, 9);
    ctx.lineTo(-6, 9);
    ctx.lineTo(-9, 6);
    ctx.lineTo(-9, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.beginPath();
    if (kind === "laser") {
      ctx.moveTo(2, -6); ctx.lineTo(-4, 1); ctx.lineTo(0, 1);
      ctx.lineTo(-2, 6); ctx.lineTo(5, -2); ctx.lineTo(1, -2); ctx.closePath(); ctx.fill();
    } else if (kind === "homing") {
      ctx.moveTo(5, -5); ctx.quadraticCurveTo(6, 1, 0, 4);
      ctx.lineTo(-4, 4); ctx.lineTo(-4, 0); ctx.quadraticCurveTo(-1, -6, 5, -5); ctx.fill();
      circle(ctx, 2, -2, 1.1, "#fff");
      ctx.fillStyle = ink; ctx.fillRect(-6, 3, 3, 2);
    } else if (kind === "frag") {
      circle(ctx, -1, 1, 3.8, ink);
      polyline(ctx, [{ x: 0, y: -2 }, { x: 2, y: -5 }, { x: 5, y: -5 }], ink, 1.5);
    } else if (kind === "gatling") {
      for (const dy of [-3, 0, 3]) ctx.fillRect(-5 + Math.abs(dy) / 3, dy - 0.7, 10 - Math.abs(dy) / 3, 1.4);
    } else {
      ctx.ellipse(0, 1, 5.5, 3.4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(-1.5, -4, 3, 3);
      ctx.fillStyle = "#fff"; ctx.fillRect(-1, 0, 2, 2);
    }
    ctx.restore();
  }

  function tankShape(ctx, tank, maze, palette, outlined, clock) {
    const barrel = P.length(tank, P.muzzle(maze.walls, tank, tank.angle, 23, 3));
    ctx.save();
    ctx.translate(tank.x, tank.y);
    ctx.rotate(tank.angle);
    if (outlined) {
      ctx.strokeStyle = tank.color;
      ctx.lineWidth = 1.6;
      ctx.globalAlpha = 0.55 + Math.sin(clock * 7) * 0.18;
      ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    const base = "#26332e";
    rounded(ctx, -14, -14, 27, 9, 2.5, base);
    rounded(ctx, -14, 5, 27, 9, 2.5, base);
    for (let x = -11; x <= 10; x += 4) {
      ctx.fillStyle = "#637169";
      ctx.fillRect(x, -13, 1, 5);
      ctx.fillRect(x, 8, 1, 5);
    }
    rounded(ctx, -11, -10, 23, 20, 4, tank.color);
    rounded(ctx, -8, -8, 18, 2, 1, "#ffffff63");
    rounded(ctx, -9, 6, 17, 2, 1, "#111a2866");
    const weapon = tank.weapon || (tank.burst ? "gatling" : null);
    const barrelColor = weapon ? Combat.WEAPONS[weapon].color : tank.color;
    const reach = Math.max(8, barrel - 1);
    rounded(ctx, 4, -4.1, reach - 3, 8.2, 2, base);
    if (weapon === "gatling") {
      for (const dy of [-4, 0, 4]) rounded(ctx, 7, dy - 1.2, reach - 6, 2.4, 1, "#76dfb3");
    } else if (weapon === "homing") {
      rounded(ctx, 6, -5.6, reach - 5, 11.2, 2, "#28578c");
      rounded(ctx, reach - 4, -4.5, 4, 9, 1.5, "#92c5ff");
    } else if (weapon === "frag") {
      rounded(ctx, 7, -5.2, reach - 6, 10.4, 2, "#c4791a");
      rounded(ctx, reach - 5, -6.3, 4, 12.6, 1, base);
    } else {
      rounded(ctx, 7, -2.5, reach - 6, 5, 1, barrelColor);
      if (weapon === "laser") rounded(ctx, reach - 5, -3.5, 4, 7, 1, "#ff8790");
    }
    circle(ctx, -1, 0, 7.3, base);
    circle(ctx, -1, 0, 5.6, barrelColor);
    circle(ctx, -2.6, -1.8, 1.65, palette.tankLight);
    if (weapon === "mine") rounded(ctx, -13, -5, 6, 10, 2, "#9977cb");
    ctx.restore();
    ctx.font = "bold 10px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    rounded(ctx, tank.x - 9, tank.y - 27, 18, 12, 2.5, palette.floor);
    ctx.fillStyle = palette.ring;
    ctx.fillText(`P${tank.id + 1}`, tank.x, tank.y - 21);
  }

  class ArenaView {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.effects = [];
      this.dark = false;
      this.reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
      new ResizeObserver(() => this.resize()).observe(canvas);
      this.resize();
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      this.ratio = Math.min(devicePixelRatio || 1, 2.5);
      this.width = rect.width;
      this.height = rect.height;
      this.canvas.width = Math.max(1, Math.round(rect.width * this.ratio));
      this.canvas.height = Math.max(1, Math.round(rect.height * this.ratio));
    }

    accept(event) {
      const push = (type, life, properties) => this.effects.push({ ...properties, type, life, age: 0 });
      if (event.type === "round") this.effects = [];
      if (event.type === "track" && !this.reduced) push("track", 3.2, event);
      if (event.type === "laser") push("laser", 0.28, event);
      if (event.type === "fire") push("flash", 0.13, event);
      if (event.type === "destroy" || event.type === "burst" || event.type === "pickup") {
        const color = event.color ?? Combat.WEAPONS[event.kind].color;
        push("wave", 0.53, { ...event, color, size: event.type === "pickup" ? 28 : 54 });
      }
      const counts = { fire: 2, bounce: 4, destroy: 24, burst: 18, pickup: 8 };
      const count = this.reduced ? Math.min(3, counts[event.type] || 0) : counts[event.type] || 0;
      for (let i = 0; i < count; i++) {
        const spray = (Math.random() - 0.5) * 1.65;
        const angle = event.type === "fire" ? event.angle + Math.PI / 2 + spray :
          event.type === "bounce" ? Math.atan2(event.velocity.y, event.velocity.x) + spray :
            Math.random() * Math.PI * 2;
        const casing = event.type === "fire" && i === 0 && event.kind !== "homing";
        push("particle", 0.15 + Math.random() * (casing ? 0.9 : 0.52), {
          ...event, angle, casing, speed: 32 + Math.random() * 117,
          size: event.type === "destroy" ? 2 + Math.random() * 4 : 1.4 + Math.random() * 2,
          color: casing ? "#bd903d" : event.color ?? (i % 2 ? "#edbd65" : "#e98145")
        });
      }
    }

    animate(dt) {
      for (const effect of this.effects) effect.age += dt;
      this.effects = this.effects.filter(effect => effect.age < effect.life);
    }

    draw(state) {
      const { ctx, width, height, ratio } = this;
      if (!width || !height) return;
      const palette = this.dark ? PALETTES.dark : PALETTES.light;
      const { maze, tanks, pickups, projectiles, time, round } = state;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.fillStyle = palette.outside;
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = palette.grid;
      for (let y = 9; y < height; y += 15) {
        for (let x = 9; x < width; x += 15) ctx.fillRect(x, y, 1, 1);
      }
      const inset = width < 600 ? 46 : 76;
      const scale = Math.min((width - inset) / maze.width, (height - 58) / maze.height);
      if (scale <= 0) return;
      ctx.translate(Math.round((width - maze.width * scale) / 2), Math.round((height - maze.height * scale) / 2));
      ctx.scale(scale, scale);
      this.board(maze, palette);
      for (const effect of this.effects) if (effect.type === "track") this.effect(effect, palette);
      for (const pickup of pickups) {
        circle(ctx, pickup.x, pickup.y, 20, palette.floor);
        ctx.strokeStyle = Combat.WEAPONS[pickup.kind].color;
        ctx.globalAlpha = 0.3 + (this.reduced ? 0 : Math.sin(time * 6) * 0.14);
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(pickup.x, pickup.y, 19, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1;
        weaponIcon(ctx, pickup.kind, pickup.x, pickup.y, 1.45, this.dark);
      }
      for (const tank of tanks) {
        if (!tank.alive) continue;
        if (tank.weapon === "laser") {
          ctx.globalAlpha = 0.82;
          polyline(ctx, Combat.laserPath(maze.walls, tank), "#f04450", 1.9, [6, 5]);
          ctx.globalAlpha = 1;
        }
        tankShape(ctx, tank, maze, palette, round.phase === "ready" || round.phase === "preview", time);
      }
      for (const shot of projectiles) this.projectile(shot, palette);
      for (const effect of this.effects) if (effect.type !== "track") this.effect(effect, palette);
    }

    board(maze, palette) {
      const ctx = this.ctx;
      const { width, height } = maze;
      ctx.fillStyle = this.dark ? "#0b1414" : "#bdc8be";
      ctx.fillRect(-4, 2, width + 9, height + 10);
      ctx.fillStyle = palette.floor;
      ctx.fillRect(0, 0, width, height);
      const size = Maze.CELL;
      for (let y = 0; y < maze.rows; y++) {
        for (let x = 0; x < maze.cols; x++) {
          if ((x + y) % 2) {
            ctx.fillStyle = palette.alternate;
            ctx.fillRect(x * size, y * size, size, size);
          }
          ctx.fillStyle = palette.dot;
          ctx.fillRect((x + 0.5) * size - 1.3, (y + 0.5) * size - 1.3, 2.6, 2.6);
        }
      }
      for (const wall of maze.walls) {
        const wide = wall.right - wall.left;
        const tall = wall.bottom - wall.top;
        ctx.fillStyle = palette.wall;
        ctx.fillRect(wall.left, wall.top, wide, tall);
        ctx.fillStyle = palette.edge;
        if (wide > tall) ctx.fillRect(wall.left + 2, wall.top + 0.6, wide - 4, 1.2);
        else ctx.fillRect(wall.left + 0.6, wall.top + 2, 1.2, tall - 4);
      }
      ctx.font = "bold 11px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = palette.ring;
      for (let x = 0; x < maze.cols; x++) ctx.fillText(String.fromCharCode(65 + x), (x + 0.5) * size, -14);
      for (let y = 0; y < maze.rows; y++) ctx.fillText(String(y + 1), -14, (y + 0.5) * size);
    }

    projectile(shot, palette) {
      const ctx = this.ctx;
      if (shot.kind === "mine") {
        if (shot.age < 0.74) weaponIcon(ctx, "mine", shot.x, shot.y, 0.8, this.dark);
        return;
      }
      if (!this.reduced && shot.life - shot.age < 1 && Math.floor(shot.age * 15) % 2) ctx.globalAlpha = 0.3;
      if (shot.kind === "homing") {
        ctx.save();
        ctx.translate(shot.x, shot.y);
        ctx.rotate(shot.angle);
        rounded(ctx, -10, -3, 15, 6, 2, "#5aa4ff");
        circle(ctx, 3, 0, 2.7, "#e4f3ff");
        circle(ctx, -10, 0, shot.armed ? 3 : 1.5, "#ec843c");
        ctx.restore();
      } else {
        const color = shot.kind === "shell" ? palette.shot : shot.kind === "frag" || shot.kind === "shard" ? "#bc651a" : "#428f69";
        circle(ctx, shot.x, shot.y, shot.radius + 1.2, palette.floor);
        circle(ctx, shot.x, shot.y, shot.radius, color);
        circle(ctx, shot.x - 0.9, shot.y - 1, Math.max(0.6, shot.radius * 0.26), "#ffffffa0");
      }
      ctx.globalAlpha = 1;
    }

    effect(effect, palette) {
      const ctx = this.ctx;
      const t = effect.age / effect.life;
      ctx.save();
      if (effect.type === "laser") {
        ctx.globalAlpha = (1 - t) * 0.9;
        polyline(ctx, effect.points, "#fd334c", 12 * (1 - t) + 1);
        polyline(ctx, effect.points, "#fff1ec", 3.7 * (1 - t) + 0.4);
      } else {
        ctx.translate(effect.x, effect.y);
        if (effect.type === "track") {
          ctx.rotate(effect.angle);
          ctx.globalAlpha = 0.19 * (1 - t);
          ctx.fillStyle = palette.track;
          ctx.fillRect(-8, -13, 3, 5); ctx.fillRect(-8, 8, 3, 5);
        } else if (effect.type === "wave") {
          ctx.globalAlpha = (1 - t) * 0.65;
          ctx.strokeStyle = effect.color;
          ctx.lineWidth = 3.6 * (1 - t) + 0.6;
          ctx.beginPath(); ctx.arc(0, 0, 5 + t * effect.size, 0, Math.PI * 2); ctx.stroke();
          if (t < 0.35) circle(ctx, 0, 0, 5 + t * 32, "#f0b259");
        } else if (effect.type === "flash") {
          ctx.rotate(effect.angle);
          ctx.globalAlpha = 1 - t;
          ctx.fillStyle = "#f6b640";
          ctx.beginPath();
          ctx.moveTo(-3, -5); ctx.lineTo(16 * (1 - t), 0); ctx.lineTo(-3, 5); ctx.closePath(); ctx.fill();
          circle(ctx, 1, 0, 3, "#fff5bb");
        } else {
          ctx.rotate(effect.angle);
          ctx.translate(effect.speed * effect.age * (1 - t * 0.36), 0);
          ctx.rotate(effect.age * 15);
          ctx.globalAlpha = 1 - t;
          rounded(ctx, 0, 0, effect.size * (effect.casing ? 2.3 : 1.45), effect.size, 0.7, effect.color);
        }
      }
      ctx.restore();
    }
  }

  game.View = { ArenaView, weaponIcon };
})();
