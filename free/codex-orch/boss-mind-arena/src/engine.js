(function (root) {
  'use strict';

  const commonJS = typeof module === 'object' && module.exports;
  const { Predictor, labels, actions } = commonJS ? require('./predictor.js') : root.BossMind.Brain;
  const width = 880;
  const height = 448;
  const bounds = { left: 40, right: 840, top: 88, bottom: 403 };
  const stepSeconds = 1 / 60;
  const duration = 150;
  const cooldowns = { dash: 1.06, guard: 1.25 };
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const angleTo = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
  const angleDelta = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

  const bosses = Object.freeze({
    mirror: { name: 'The Mirror', color: '#dfff56', hp: 2900,
      speed: 94, charge: 1, rest: 1.12, exposed: 0.96, armor: 1, threshold: 0.45, patterns: ['sweep', 'lunge', 'pulse'],
      model: { halfLife: 19, contextWeight: 2.2, sequenceWeight: 2.8 } },
    gambler: { name: 'The Gambler', color: '#ff9b6b', hp: 2830,
      speed: 119, charge: 0.91, rest: 0.94, exposed: 1.14, armor: 1, threshold: 0.60,
      patterns: ['lunge', 'pulse', 'sweep', 'lunge'], model: { halfLife: 28, contextWeight: 1.8, sequenceWeight: 3 } },
    sentinel: { name: 'The Sentinel', color: '#8cbbff', hp: 2680,
      speed: 80, charge: 1.08, rest: 1.20, exposed: 0.83, armor: 0.69, threshold: 0.48,
      patterns: ['sweep', 'pulse', 'sweep', 'lunge'], model: { halfLife: 23, contextWeight: 3.4, sequenceWeight: 2 } }
  });

  const attacks = Object.freeze({
    sweep: { name: 'Crescent Sweep', shape: 'arc', range: 185, spread: 1.01, tell: 0.82, damage: 19 },
    lunge: { name: 'Rail Lunge', shape: 'lane', range: 410, spread: 32, tell: 0.74, damage: 23 },
    pulse: { name: 'Target Pulse', shape: 'ring', range: 88, tell: 0.92, damage: 21 },
    left: { name: 'Left Cutoff', shape: 'ring', range: 86, tell: 0.81, damage: 25 },
    right: { name: 'Right Cutoff', shape: 'ring', range: 86, tell: 0.81, damage: 25 },
    dash: { name: 'Slip Trap', shape: 'ring', range: 103, tell: 0.67, damage: 25 },
    strike: { name: 'Counter Sweep', shape: 'arc', range: 208, spread: 1.23, tell: 0.70, damage: 24 },
    guard: { name: 'Guard Breaker', shape: 'ring', range: 114, tell: 1.04, damage: 27, breaker: true }
  });

  const tips = {
    left: 'Walk out of the next telegraph or dodge right to escape a Left Cutoff.',
    right: 'Walk out of the next telegraph or dodge left to escape a Right Cutoff.',
    dash: 'Approach on foot or wait outside Slip Trap until the Boss is exposed.',
    strike: 'Show a feint, then strike during the recovery instead of the windup.',
    guard: 'Leave the marked area when Guard Breaker appears. Save guard for the next parry.'
  };

  function contains(attack, point) {
    const dx = point.x - attack.x;
    const dy = point.y - attack.y;
    if (attack.shape === 'ring') return Math.hypot(dx, dy) <= attack.range + 10;
    if (attack.shape === 'arc') {
      return Math.hypot(dx, dy) <= attack.range + 10 &&
        Math.abs(angleDelta(Math.atan2(dy, dx), attack.angle)) <= attack.spread;
    }
    const along = dx * Math.cos(attack.angle) + dy * Math.sin(attack.angle);
    const side = dy * Math.cos(attack.angle) - dx * Math.sin(attack.angle);
    return along >= -12 && along <= attack.range + 10 && Math.abs(side) <= attack.spread + 10;
  }

  class Match {
    constructor({ boss = 'mirror', seconds = duration, ready = 2.4, random = Math.random } = {}) {
      this.id = Object.hasOwn(bosses, boss) ? boss : 'mirror';
      this.profile = bosses[this.id];
      this.brain = new Predictor(this.profile.model);
      this.random = random;
      this.duration = seconds;
      this.remaining = seconds;
      this.elapsed = 0;
      this.ready = ready;
      this.paused = false;
      this.result = null;
      this.hitstop = 0;
      this.player = { x: 240, y: 251, hp: 360, maxHp: 360, angle: 0,
        dash: 0, dashX: 0, dashY: 0, dashSide: false, dashCooldown: 0, guard: 0, guardCooldown: 0,
        strike: 0, strikeCooldown: 0, combo: 0, comboTime: 0, hurt: 0 };
      this.boss = { x: 630, y: 205, hp: this.profile.hp, maxHp: this.profile.hp, angle: Math.PI,
        phase: 'hunt', timer: 1.45, attack: null, hurt: 0 };
      this.events = [];
      this.pending = {};
      this.lastHit = -Infinity;
      this.lastTell = -Infinity;
      this.lastLock = '';
      this.lockTime = -Infinity;
      this.exploits = new Map();
      this.stats = { strikes: 0, parries: 0, punishes: 0, counters: 0 };
    }

    context() {
      return { low: this.player.hp <= this.player.maxHp * 0.35,
        hit: this.elapsed - this.lastHit <= 1.25, tell: this.elapsed - this.lastTell <= 1.35 };
    }

    forecast() {
      return this.brain.forecast(this.context());
    }

    emit(type, payload = {}) {
      this.events.push({ type, ...payload });
    }

    drainEvents() {
      return this.events.splice(0);
    }

    setPaused(value) {
      if (this.result) return;
      this.paused = value;
      this.pending = {};
    }

    observe(action) {
      this.brain.observe(action, this.context(), this.elapsed);
      const attack = this.boss.attack;
      if (this.boss.phase === 'tell' && !attack.firstAction) attack.firstAction = action;
      const pattern = this.forecast().pattern;
      if (pattern && this.elapsed - this.lockTime > 3.3 && this.lastLock !== pattern.label) {
        this.lastLock = pattern.label;
        this.lockTime = this.elapsed;
        this.emit('lock', { pattern });
      }
    }

    step(input = {}) {
      if (this.paused || this.result) return;
      if (this.ready > 0) {
        this.ready = Math.max(0, this.ready - stepSeconds);
        if (!this.ready) this.emit('fight');
        return;
      }

      for (const action of ['dash', 'strike', 'guard']) {
        if (input[action]) this.pending[action] = this.elapsed + 0.14;
      }
      if (this.hitstop > 0) {
        this.hitstop -= stepSeconds;
        return;
      }

      this.elapsed += stepSeconds;
      this.remaining = Math.max(0, this.duration - this.elapsed);
      if (this.remaining < 1e-8) this.remaining = 0;
      this.updatePlayer(input);
      if (this.boss.hp > 0) this.updateBoss();
      this.separate();

      if (this.boss.hp <= 0 || this.player.hp <= 0 || this.remaining === 0) this.finish();
    }

    move(actor, x, y) {
      actor.x = clamp(actor.x + x, bounds.left, bounds.right);
      actor.y = clamp(actor.y + y, bounds.top, bounds.bottom);
    }

    updatePlayer(input) {
      const p = this.player;
      const b = this.boss;
      for (const key of ['dash', 'dashCooldown', 'guard', 'guardCooldown', 'strike', 'strikeCooldown', 'comboTime', 'hurt']) {
        p[key] = Math.max(0, p[key] - stepSeconds);
      }
      if (!p.comboTime) p.combo = 0;
      const x = Math.sign(input.x || 0);
      const y = Math.sign(input.y || 0);
      const length = Math.hypot(x, y) || 1;
      p.angle = angleTo(p, b);

      if (this.pending.dash >= this.elapsed && !p.dashCooldown) {
        delete this.pending.dash;
        const dashAngle = x ? Math.atan2(y * 0.55, x) : p.angle;
        p.dashX = Math.cos(dashAngle);
        p.dashY = Math.sin(dashAngle);
        p.dashSide = x !== 0;
        p.dash = 0.21;
        p.dashCooldown = cooldowns.dash;
        p.guard = 0;
        this.observe(x ? (x < 0 ? 'left' : 'right') : 'dash');
        this.emit('dash', { x: p.x, y: p.y, angle: dashAngle });
      }
      if (p.dash) {
        const speed = 615 * stepSeconds;
        const travel = p.dashSide ? speed : Math.min(speed, Math.max(0, distance(p, b) - 35));
        this.move(p, p.dashX * travel, p.dashY * travel);
      } else {
        const speed = (p.guard ? 142 : 235) * stepSeconds / length;
        this.move(p, x * speed, y * speed);
      }

      if (this.pending.guard >= this.elapsed && !p.guardCooldown && !p.dash) {
        delete this.pending.guard;
        this.observe('guard');
        p.guard = 0.42;
        p.guardCooldown = cooldowns.guard;
        this.emit('guard', { x: p.x, y: p.y });
        if (this.id === 'gambler' && b.phase === 'tell' && b.attack.read && b.attack.read.action !== 'guard' &&
            distance(p, b) <= 185 && b.timer > 0.12) {
          this.recover(1.42);
          this.emit('bait', { x: b.x, y: b.y });
        }
      }

      if (this.pending.strike >= this.elapsed && !p.strikeCooldown && !p.guard) {
        delete this.pending.strike;
        this.observe('strike');
        this.strike();
      }
    }

    strike() {
      const p = this.player;
      const b = this.boss;
      p.angle = angleTo(p, b);
      p.strike = 0.22;
      p.strikeCooldown = 0.49;
      const reach = distance(p, b);
      if (reach < 139 && reach > 46) {
        const lunge = Math.min(30, reach - 36);
        this.move(p, Math.cos(p.angle) * lunge, Math.sin(p.angle) * lunge);
      }
      this.emit('strike', { x: p.x, y: p.y, angle: p.angle });
      if (distance(p, b) > 103) return;
      p.combo = p.combo % 3 + 1;
      p.comboTime = 1.5;
      const open = b.phase === 'recover';
      let damage = (p.combo === 3 ? 12 : 7) * (open ? 1.65 : this.profile.armor);
      if (b.phase === 'tell' && b.attack.read?.action === 'strike') damage *= this.id === 'sentinel' ? 0.32 : 0.58;
      b.hp = Math.max(0, b.hp - damage);
      b.hurt = 0.16;
      this.stats.strikes++;
      this.hitstop = Math.max(this.hitstop, open || p.combo === 3 ? 0.062 : 0.034);
      this.emit('bossHit', { x: b.x, y: b.y, amount: Math.round(damage), heavy: open || p.combo === 3 });
    }

    updateBoss() {
      const p = this.player;
      const b = this.boss;
      b.timer -= stepSeconds;
      b.hurt = Math.max(0, b.hurt - stepSeconds);
      if (b.phase === 'tell') {
        if (b.timer <= 0) this.impact();
        return;
      }
      b.angle = angleTo(b, p);
      if (b.phase === 'recover') {
        if (b.timer <= 0) {
          b.phase = 'hunt';
          b.timer = this.profile.rest * (b.hp < b.maxHp * 0.35 ? 0.79 : 1);
        }
        return;
      }

      const gap = distance(p, b);
      const preferred = this.id === 'sentinel' ? 122 : 79;
      const strafe = this.id === 'sentinel' ? 0.47 : 0.21;
      const lean = Math.sin(this.elapsed * 1.45) * strafe;
      const march = gap > preferred ? 1 : (this.id === 'sentinel' ? -0.46 : 0.12);
      const pace = this.profile.speed * stepSeconds;
      this.move(b, (Math.cos(b.angle) * march - Math.sin(b.angle) * lean) * pace,
        (Math.sin(b.angle) * march + Math.cos(b.angle) * lean) * pace);
      if (b.timer <= 0) this.beginAttack(gap);
    }

    beginAttack(gap) {
      const p = this.player;
      const b = this.boss;
      const response = this.brain.forecast({ ...this.context(), tell: true });
      const reads = this.brain.samples >= 7 && response.action && response.confidence >= this.profile.threshold;
      const pool = this.profile.patterns;
      const ordinary = gap > 258 ? (this.random() < 0.55 ? 'lunge' : 'pulse') : pool[Math.floor(this.random() * pool.length)];
      const key = reads ? response.action : ordinary;
      const move = attacks[key];
      const lateral = key === 'left' ? -108 : (key === 'right' ? 108 : 0);
      const target = move.shape === 'ring' && key !== 'dash' ? p : b;
      const tell = move.tell * this.profile.charge * (this.id === 'gambler' && reads ? 0.91 : 1);
      b.phase = 'tell';
      b.timer = tell;
      b.attack = { ...move, key, tell, x: clamp(target.x + lateral, bounds.left, bounds.right), y: target.y,
        angle: b.angle, damage: move.damage * (this.id === 'gambler' && reads ? 1.28 : 1),
        read: reads ? (response.pattern || { key: 'next', action: key,
          label: 'Expected ' + labels[actions.indexOf(key)], probability: response.confidence }) : null,
        firstAction: null };
      this.lastTell = this.elapsed;
      if (reads) this.stats.counters++;
      this.emit('telegraph', { attack: b.attack });
    }

    recover(time) {
      this.boss.phase = 'recover';
      this.boss.timer = time;
      this.boss.attack = null;
    }

    impact() {
      const p = this.player;
      const b = this.boss;
      const attack = b.attack;
      const wouldHit = contains(attack, p);
      if (attack.key === 'lunge') {
        const dx = p.x - b.x;
        const dy = p.y - b.y;
        const forward = dx * Math.cos(attack.angle) + dy * Math.sin(attack.angle);
        const travel = clamp(forward - 38, 0, Math.min(attack.range, 220));
        this.move(b, Math.cos(attack.angle) * travel, Math.sin(attack.angle) * travel);
      }
      this.recover(this.profile.exposed);
      this.emit('impact', { attack });
      if (!wouldHit || p.dash > 0.025) return;
      if (p.guard > 0.26 && !attack.breaker) {
        this.stats.parries++;
        this.recover(1.62);
        b.hp = Math.max(0, b.hp - 8);
        b.hurt = 0.22;
        p.strikeCooldown = 0;
        p.guard = 0;
        p.guardCooldown = Math.min(p.guardCooldown, 0.72);
        this.hitstop = 0.10;
        this.emit('parry', { x: p.x, y: p.y });
        return;
      }
      const blocked = p.guard > 0 && !attack.breaker;
      if (blocked) this.emit('block', { x: p.x, y: p.y });
      const damage = Math.round(attack.damage * (blocked ? 0.22 : 1));
      p.hp = Math.max(0, p.hp - damage);
      if (!blocked) {
        p.hurt = 0.26;
        this.lastHit = this.elapsed;
        this.move(p, Math.cos(attack.angle) * 21, Math.sin(attack.angle) * 21);
        this.hitstop = 0.086;
        this.emit('playerHit', { x: p.x, y: p.y, amount: damage, heavy: true });
        if (attack.read && attack.firstAction === attack.read.action) {
          const read = attack.read;
          const key = read.key + ':' + read.action;
          const prior = this.exploits.get(key);
          this.exploits.set(key, { ...read, count: (prior?.count || 0) + 1 });
          this.stats.punishes++;
        }
      }
    }

    separate() {
      const p = this.player;
      const b = this.boss;
      const gap = distance(p, b);
      if (gap >= 33) return;
      const angle = gap ? angleTo(b, p) : b.angle;
      this.move(p, Math.cos(angle) * (33 - gap), Math.sin(angle) * (33 - gap));
    }

    finish() {
      const p = this.player;
      const b = this.boss;
      const margin = p.hp / p.maxHp - b.hp / b.maxHp;
      const outcome = Math.abs(margin) < 1e-8 ? 'draw' : (margin > 0 ? 'win' : 'loss');
      const exploited = [...this.exploits.values()].sort((a, b) => b.count - a.count)[0] || null;
      const pattern = exploited || this.brain.strongest;
      this.pending = {};
      this.result = { outcome, timedOut: this.remaining === 0, elapsed: this.elapsed,
        entropy: this.brain.samples ? this.brain.averageEntropy : null, accuracy: this.brain.accuracy,
        exploited, pattern, tip: pattern ? tips[pattern.action] : 'Vary your dodges and strike during recovery.',
        stats: { ...this.stats }, samples: this.brain.samples };
      this.emit('end', { outcome });
    }
  }

  const api = { Match, bosses, attacks, contains, bounds, width, height, duration, stepSeconds, cooldowns };
  if (commonJS) module.exports = api;
  else root.BossMind.Engine = api;
})(globalThis);
