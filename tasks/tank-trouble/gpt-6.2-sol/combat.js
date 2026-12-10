(() => {
  "use strict";
  const game = globalThis.ShellCircuit;
  const { Maze, Physics: P, Pathfinding: BFS, Rules: R } = game;
  const TAU = Math.PI * 2;
  const WEAPONS = {
    laser: { name: "Laser", color: "#e34857" },
    homing: { name: "Homing", color: "#3176d5" },
    frag: { name: "Frag bomb", color: "#c4791a" },
    gatling: { name: "Gatling", color: "#278164" },
    mine: { name: "Mine", color: "#8665b7" }
  };
  const SHOTS = {
    shell: { speed: 345, radius: 3.3, life: R.SHELL_LIFE },
    homing: { speed: 246, radius: 5, life: 6.8 },
    frag: { speed: 172, radius: 6, life: 3 },
    shard: { speed: 415, radius: 2.5, life: 3.25 },
    gatling: { speed: 460, radius: 2.1, life: 3.3 }
  };
  const COLORS = ["#b9383c", "#268459", "#316ab9"];

  function laserPath(walls, tank) {
    const start = P.muzzle(walls, tank, tank.angle, 23, 1);
    return P.trace(walls, start, tank.angle, 5500, 1, 4);
  }

  class Match {
    constructor(slots, goal, random = Math.random) {
      this.random = random;
      this.goal = goal;
      this.slots = slots.filter(slot => slot.kind !== "off");
      this.scores = [0, 0, 0];
      this.number = 0;
      this.events = [];
      this.nextRound();
    }

    nextRound() {
      const sizes = Maze.SIZES.filter(([cols, rows]) => cols !== this.maze?.cols || rows !== this.maze?.rows);
      const [cols, rows] = sizes[Math.floor(this.random() * sizes.length)];
      this.maze = Maze.generate(cols, rows, this.random);
      const starts = Maze.spawns(this.maze, this.slots.length, this.random);
      this.tanks = this.slots.map((slot, i) => ({
        ...slot, ...starts[i], color: COLORS[slot.id], alive: true, speed: 0, cooldown: 0,
        weapon: null, burst: null, remote: null, trackAt: 0, brain: {}
      }));
      this.projectiles = [];
      this.pickups = [];
      this.time = 0;
      this.dropAt = 3 + this.random() * 1.8;
      this.round = { phase: "ready", deadline: 1.35 };
      this.number++;
      this.emit("round");
    }

    emit(type, data = {}) {
      this.events.push({ type, ...data });
    }

    drain() {
      return this.events.splice(0);
    }

    step(dt, input) {
      this.time += dt;
      if (this.round.phase === "ready") {
        if (this.time >= this.round.deadline) {
          this.round = { phase: "live" };
          this.emit("start");
        }
        return;
      }
      if (this.round.phase === "result") {
        if (this.time >= this.round.deadline && !this.round.matchOver) this.nextRound();
        return;
      }
      const canAttack = this.round.phase === "live";
      for (const tank of this.tanks) {
        if (!tank.alive) continue;
        const control = input(tank, this, canAttack);
        this.drive(tank, control, dt);
        tank.cooldown = Math.max(0, tank.cooldown - dt);
        if (canAttack) this.arm(tank, control);
      }
      if (canAttack) this.supply();
      this.updateProjectiles(dt);
      const next = R.checkRound(this.round, this.tanks, this.time);
      if (!next) return;
      this.round = next;
      if (next.phase === "aftermath") {
        this.emit("aftermath");
      } else {
        if (next.winner !== null) this.scores[next.winner]++;
        next.matchOver = this.goal > 0 && this.scores.some(score => score >= this.goal);
        next.deadline = this.time + 1.65;
        this.emit("result", { winner: next.winner });
      }
    }

    drive(tank, control, dt) {
      tank.angle = (tank.angle + (control.turn || 0) * 3.55 * dt) % TAU;
      const throttle = control.drive || 0;
      const desired = throttle * (throttle < 0 ? 86 : 129);
      const change = Math.sign(desired - tank.speed) * Math.min(Math.abs(desired - tank.speed), dt * 730);
      tank.speed += change;
      const displacement = P.move({ x: 0, y: 0 }, P.unit(tank.angle), tank.speed * dt);
      const position = P.slide(this.maze.walls, tank, displacement, R.TANK_RADIUS);
      if (this.tanks.some(other => other !== tank && other.alive && P.length(position, other) < R.TANK_RADIUS * 2)) return;
      const moved = P.length(tank, position);
      Object.assign(tank, position);
      if (moved > 0.15 && this.time >= tank.trackAt) {
        tank.trackAt = this.time + 0.038;
        this.emit("track", { x: tank.x, y: tank.y, angle: tank.angle });
      }
    }

    arm(tank, control) {
      if (tank.burst && this.time >= tank.burst.next) {
        this.launch(tank, "gatling", tank.angle + (this.random() - 0.5) * 0.16);
        tank.burst.next = this.time + 0.076;
        if (--tank.burst.left === 0) tank.burst = null;
        return;
      }
      if (tank.burst) return;
      if (tank.remote && !tank.remote.spent) {
        if (control.press && tank.remote.age > 0.14) this.burstFrag(tank.remote);
        return;
      }
      if (tank.cooldown > 0) return;
      if (tank.weapon && control.press) {
        const kind = tank.weapon;
        tank.weapon = null;
        tank.cooldown = 0.27;
        if (kind === "laser") {
          this.fireLaser(tank);
        } else if (kind === "mine") {
          this.projectiles.push({ kind, x: tank.x, y: tank.y, age: 0, life: 11, owner: tank.id });
          this.emit("deploy", tank);
        } else if (kind === "gatling") {
          this.launch(tank, "gatling", tank.angle);
          tank.burst = { left: 12, next: this.time + 0.076 };
        } else {
          const shot = this.launch(tank, kind, tank.angle);
          if (kind === "frag") tank.remote = shot;
        }
        return;
      }
      if (!tank.weapon && control.fire && R.canFire(this.projectiles, tank.id)) {
        this.launch(tank, "shell", tank.angle);
        tank.cooldown = 0.245;
      }
    }

    makeShot(kind, point, angle, owner) {
      const spec = SHOTS[kind];
      const velocity = P.move({ x: 0, y: 0 }, P.unit(angle), spec.speed);
      const shot = { kind, x: point.x, y: point.y, angle, velocity,
        age: 0, life: spec.life, radius: spec.radius, owner };
      this.projectiles.push(shot);
      return shot;
    }

    launch(tank, kind, angle) {
      const point = P.muzzle(this.maze.walls, tank, angle, 23, SHOTS[kind].radius);
      this.emit("fire", { ...point, angle, kind, color: tank.color });
      return this.makeShot(kind, point, angle, tank.id);
    }

    fireLaser(tank) {
      const points = laserPath(this.maze.walls, tank);
      this.emit("laser", { points });
      const beam = { owner: tank.id, age: 0, grace: 0.008, radius: 1 };
      let elapsed = 0;
      for (let i = 1; i < points.length; i++) {
        const from = points[i - 1];
        const to = points[i];
        const duration = P.length(from, to) / 12000;
        let hit = R.firstTarget(from, to, elapsed, duration, beam, this.tanks);
        while (hit) {
          this.destroy(hit.tank);
          hit = R.firstTarget(from, to, elapsed, duration, beam, this.tanks);
        }
        elapsed += duration;
      }
    }

    burstFrag(shot) {
      shot.spent = true;
      this.emit("burst", { x: shot.x, y: shot.y, kind: "frag" });
      const angle = this.random() * TAU;
      for (let i = 0; i < 14; i++) this.makeShot("shard", shot, angle + i * TAU / 14, shot.owner);
    }

    steerMissile(shot, dt) {
      if (shot.age < 0.48) return;
      if (!shot.armed) {
        shot.armed = true;
        this.emit("seeker", shot);
      }
      const { maze } = this;
      const cell = Maze.cellAt(maze, shot);
      const living = this.tanks.filter(tank => tank.alive);
      const tree = BFS.search(maze.links, cell);
      let target;
      let cost = Infinity;
      for (const tank of living) {
        const cells = tree.distance[Maze.cellAt(maze, tank)];
        const direct = P.length(shot, tank);
        const reachable = P.clear(maze.walls, shot, tank, shot.radius);
        const distance = reachable ? direct : (cells + 0.65) * Maze.CELL + direct * 0.04;
        if (distance < cost) {
          cost = distance;
          target = tank;
        }
      }
      if (!target) return;
      const waypoint = navigationPoint(maze, shot, target, shot.radius, tree);
      const heading = Math.atan2(waypoint.y - shot.y, waypoint.x - shot.x);
      const turn = Math.max(-7.8 * dt, Math.min(7.8 * dt, P.angleDelta(shot.angle, heading)));
      shot.angle += turn;
      const aligned = Math.abs(P.angleDelta(shot.angle, heading));
      const speed = SHOTS.homing.speed * (aligned > 0.85 ? 0.36 : 1);
      shot.velocity = P.move({ x: 0, y: 0 }, P.unit(shot.angle), speed);
    }

    updateProjectiles(dt) {
      for (const shot of [...this.projectiles]) {
        if (shot.spent) continue;
        const step = Math.min(dt, shot.life - shot.age);
        if (shot.kind === "mine") {
          shot.age += step;
          this.updateMine(shot);
          if (shot.age >= shot.life) shot.spent = true;
          continue;
        }
        if (shot.kind === "homing") this.steerMissile(shot, step);
        const outcome = P.advance(this.maze.walls, shot, shot.velocity, step, shot.radius, {
          target: (from, to, elapsed, duration) => R.firstTarget(from, to, elapsed, duration, shot, this.tanks),
          onBounce: (point, velocity, normals) => this.emit("bounce", { ...point, velocity, normals, kind: shot.kind })
        });
        Object.assign(shot, outcome.point);
        shot.velocity = outcome.velocity;
        shot.angle = Math.atan2(shot.velocity.y, shot.velocity.x);
        shot.age += step;
        if (outcome.impact) {
          this.destroy(outcome.impact.tank);
          shot.spent = true;
        }
        if (shot.kind === "frag" && (shot.spent || shot.age >= shot.life)) this.burstFrag(shot);
        if (shot.age >= shot.life) shot.spent = true;
      }
      this.projectiles = this.projectiles.filter(shot => !shot.spent);
    }

    updateMine(shot) {
      if (shot.age < 0.72) return;
      const nearby = this.tanks.filter(tank => tank.alive && P.length(shot, tank) <= 44 &&
        P.clear(this.maze.walls, shot, tank));
      if (!nearby.some(tank => P.length(shot, tank) <= 26)) return;
      shot.spent = true;
      this.emit("burst", { x: shot.x, y: shot.y, kind: "mine" });
      for (const tank of nearby) this.destroy(tank);
    }

    supply() {
      this.pickups = this.pickups.filter(pickup => this.time < pickup.expires);
      if (this.time >= this.dropAt && this.pickups.length < 2) {
        const choices = Array.from(this.maze.links.keys()).map(cell => Maze.center(this.maze, cell))
          .filter(point => this.tanks.every(tank => !tank.alive || P.length(point, tank) > 72) &&
            this.pickups.every(pickup => P.length(point, pickup) > 90));
        if (choices.length) {
          const point = choices[Math.floor(this.random() * choices.length)];
          const kinds = Object.keys(WEAPONS);
          const kind = kinds[Math.floor(this.random() * kinds.length)];
          this.pickups.push({ ...point, kind, expires: this.time + 14 });
          this.dropAt = this.time + 4.8 + this.random() * 2.2;
        }
      }
      this.pickups = this.pickups.filter(pickup => {
        const tank = this.tanks.find(candidate => candidate.alive && !candidate.weapon &&
          !candidate.burst && (!candidate.remote || candidate.remote.spent) && P.length(candidate, pickup) < 28);
        if (!tank) return true;
        tank.weapon = pickup.kind;
        this.emit("pickup", { ...pickup, id: tank.id });
        return false;
      });
    }

    destroy(tank) {
      if (!tank.alive) return;
      tank.alive = false;
      this.emit("destroy", { x: tank.x, y: tank.y, color: tank.color, id: tank.id });
    }
  }

  function navigationPoint(maze, from, to, radius, tree) {
    if (P.clear(maze.walls, from, to, radius)) return to;
    const cell = Maze.cellAt(maze, from);
    const route = BFS.route(tree ?? BFS.search(maze.links, cell), Maze.cellAt(maze, to));
    const center = Maze.center(maze, cell);
    if (route.length < 2) return center;
    const next = Maze.center(maze, route[1]);
    return P.clear(maze.walls, from, next, radius) ? next : center;
  }

  game.Combat = { Match, COLORS, WEAPONS, SHOTS, laserPath, navigationPoint };
})();
