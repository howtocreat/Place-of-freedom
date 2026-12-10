(function (root) {
  "use strict";

  const WIDTH = 10;
  const VISIBLE_ROWS = 20;
  const HIDDEN_ROWS = 4;
  const HEIGHT = VISIBLE_ROWS + HIDDEN_ROWS;
  const LOCK_DELAY = 500;
  const LOCK_RESETS = 15;
  const SOFT_INTERVAL = 35;
  const SPRINT_LINES = 40;
  const ULTRA_TIME = 120000;
  const TYPES = Object.freeze(["I", "O", "T", "S", "Z", "J", "L"]);

  const spawnShapes = {
    I: [[0, 1], [1, 1], [2, 1], [3, 1]],
    O: [[1, 0], [2, 0], [1, 1], [2, 1]],
    T: [[1, 0], [0, 1], [1, 1], [2, 1]],
    S: [[1, 0], [2, 0], [0, 1], [1, 1]],
    Z: [[0, 0], [1, 0], [1, 1], [2, 1]],
    J: [[0, 0], [0, 1], [1, 1], [2, 1]],
    L: [[2, 0], [0, 1], [1, 1], [2, 1]],
  };
  const shapes = {};
  for (const type of TYPES) {
    let coordinates = spawnShapes[type];
    const edge = type === "I" ? 3 : 2;
    shapes[type] = Array.from({ length: 4 }, () => {
      const current = coordinates;
      if (type !== "O") coordinates = coordinates.map(([x, y]) => [edge - y, x]);
      return current;
    });
  }

  // SRS offsets use positive Y upwards. The board uses positive Y downwards.
  const kicksJLSTZ = {
    "01": [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
    "10": [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
    "12": [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
    "21": [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
    "23": [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
    "32": [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
    "30": [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
    "03": [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
  };
  const kicksI = {
    "01": [[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]],
    "10": [[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]],
    "12": [[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]],
    "21": [[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]],
    "23": [[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]],
    "32": [[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]],
    "30": [[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]],
    "03": [[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]],
  };

  function spawnBag(random = Math.random) {
    const bag = TYPES.slice();
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    return bag;
  }

  function emptyRow() {
    return Array(WIDTH).fill(null);
  }

  function createBoard() {
    return Array.from({ length: HEIGHT }, emptyRow);
  }

  function createPiece(type) {
    return { type, x: 3, y: HIDDEN_ROWS - 2, rotation: 0 };
  }

  function cells(piece) {
    return shapes[piece.type][piece.rotation].map(([x, y]) => [x + piece.x, y + piece.y]);
  }

  function occupied(board, x, y) {
    return x < 0 || x >= WIDTH || y < 0 || y >= HEIGHT || board[y][x] !== null;
  }

  function collides(board, piece) {
    return cells(piece).some(([x, y]) => occupied(board, x, y));
  }

  function landing(board, piece) {
    let result = piece;
    for (let y = piece.y + 1; !collides(board, { ...piece, y }); y++) {
      result = { ...piece, y };
    }
    return result;
  }

  function rotate(board, piece, direction) {
    const rotation = (piece.rotation + direction + 4) % 4;
    const table = piece.type === "I" ? kicksI : kicksJLSTZ;
    const offsets = piece.type === "O" ? [[0, 0]] : table[String(piece.rotation) + rotation];
    for (const [kick, [dx, dy]] of offsets.entries()) {
      const candidate = { ...piece, rotation, x: piece.x + dx, y: piece.y - dy };
      if (!collides(board, candidate)) return { piece: candidate, kick };
    }
    return null;
  }

  function spinType(board, piece, lastKick) {
    if (piece.type !== "T" || lastKick === null) return null;
    const corners = [[0, 0], [2, 0], [2, 2], [0, 2]]
      .map(([x, y]) => occupied(board, piece.x + x, piece.y + y));
    if (corners.filter(Boolean).length < 3) return null;
    const front = piece.rotation;
    return (corners[front] && corners[(front + 1) % 4]) || lastKick === 4 ? "full" : "mini";
  }

  function clearRows(board) {
    const cleared = [];
    const remaining = [];
    board.forEach((row, y) => {
      if (row.every(Boolean)) cleared.push({ y, row });
      else remaining.push(row);
    });
    const perfect = cleared.length > 0 && remaining.every((row) => row.every((cell) => cell === null));
    return {
      board: [...Array.from({ length: cleared.length }, emptyRow), ...remaining],
      cleared,
      perfect,
    };
  }

  const linePoints = [0, 100, 300, 500, 800];
  const spinPoints = { mini: [100, 200, 400], full: [400, 800, 1200, 1600] };
  const perfectPoints = [0, 800, 1200, 1800, 2000];

  function scorePlacement({ lines, spin, perfect, level, combo, backToBack }) {
    const difficult = lines > 0 && (lines === 4 || spin !== null);
    const boosted = difficult && backToBack;
    const chain = lines > 0 ? combo + 1 : -1;
    const base = (spin ? spinPoints[spin][lines] : linePoints[lines]) * level;
    const perfectBonus = perfect ? (lines === 4 && boosted ? 3200 : perfectPoints[lines]) * level : 0;
    return {
      points: base * (boosted ? 1.5 : 1) + Math.max(0, chain) * 50 * level + perfectBonus,
      combo: chain,
      backToBack: difficult || (lines === 0 && backToBack),
      boosted,
    };
  }

  function gravityInterval(level) {
    return Math.max(16, 1000 * Math.pow(Math.max(0.05, 0.8 - (level - 1) * 0.007), level - 1));
  }

  class Game {
    constructor(mode, random = Math.random) {
      this.mode = mode;
      this.random = random;
      this.board = createBoard();
      this.queue = [];
      this.held = null;
      this.holdUsed = false;
      this.piece = null;
      this.soft = false;
      this.score = 0;
      this.lines = 0;
      this.level = 1;
      this.combo = -1;
      this.backToBack = false;
      this.elapsed = 0;
      this.over = null;
      this.events = [];
      this.spawn(this.takeNext());
    }

    get next() {
      return this.queue.slice(0, 5);
    }

    takeNext() {
      if (this.queue.length < 6) this.queue.push(...spawnBag(this.random));
      return this.queue.shift();
    }

    spawn(type) {
      this.piece = createPiece(type);
      this.gravityTime = 0;
      this.lockTime = 0;
      this.resets = 0;
      this.lastKick = null;
      if (collides(this.board, this.piece)) {
        this.finish("block-out");
        return;
      }
      const entry = { ...this.piece, y: this.piece.y + 1 };
      if (!collides(this.board, entry)) this.piece = entry;
      this.touched = this.grounded();
    }

    grounded() {
      return this.piece !== null && collides(this.board, { ...this.piece, y: this.piece.y + 1 });
    }

    manipulate(candidate, kick) {
      this.piece = candidate;
      this.lastKick = kick;
      if (this.touched && this.resets < LOCK_RESETS) {
        this.lockTime = 0;
        this.resets++;
      }
      if (this.grounded()) {
        this.touched = true;
        this.gravityTime = 0;
      }
    }

    move(dx) {
      if (this.over) return false;
      const candidate = { ...this.piece, x: this.piece.x + dx };
      if (collides(this.board, candidate)) return false;
      this.manipulate(candidate, null);
      return true;
    }

    turn(direction) {
      if (this.over) return false;
      const result = rotate(this.board, this.piece, direction);
      if (!result) return false;
      this.manipulate(result.piece, result.kick);
      return true;
    }

    hold() {
      if (this.over || this.holdUsed) return false;
      const incoming = this.held ?? this.takeNext();
      this.held = this.piece.type;
      this.holdUsed = true;
      this.spawn(incoming);
      return true;
    }

    dropOne(scoring = false) {
      if (this.over || this.grounded()) return false;
      this.piece = { ...this.piece, y: this.piece.y + 1 };
      this.lastKick = null;
      this.gravityTime = 0;
      if (scoring) this.score++;
      if (this.grounded()) this.touched = true;
      return true;
    }

    setSoftDrop(active) {
      if (this.soft === active) return;
      this.soft = active;
      this.gravityTime = 0;
      if (active) this.dropOne(true);
    }

    hardDrop() {
      if (this.over) return;
      const target = landing(this.board, this.piece);
      const distance = target.y - this.piece.y;
      if (distance > 0) this.lastKick = null;
      this.score += distance * 2;
      this.piece = target;
      this.events.push({ type: "drop", piece: target, distance });
      this.lock();
    }

    lock() {
      const piece = this.piece;
      const placed = cells(piece);
      const spin = spinType(this.board, piece, this.lastKick);
      for (const [x, y] of placed) this.board[y][x] = piece.type;
      const { board, cleared, perfect } = clearRows(this.board);
      const lines = cleared.length;
      const award = scorePlacement({
        lines, spin, perfect, level: this.level, combo: this.combo, backToBack: this.backToBack,
      });
      this.board = board;
      this.score += award.points;
      this.lines += lines;
      this.combo = award.combo;
      this.backToBack = award.backToBack;
      const level = this.mode === "marathon" ? 1 + Math.floor(this.lines / 10) : 1;
      this.events.push({ type: "lock", cleared, lines, spin, perfect, award, levelUp: level > this.level });
      this.level = level;
      if (this.mode === "sprint" && this.lines >= SPRINT_LINES) this.finish("sprint");
      else if (placed.every(([, y]) => y < HIDDEN_ROWS)) this.finish("lock-out");
      else {
        this.holdUsed = false;
        this.spawn(this.takeNext());
      }
    }

    finish(reason) {
      this.over = reason;
      this.piece = null;
      this.events.push({ type: "finish", reason });
    }

    advance(milliseconds) {
      const limit = this.mode === "ultra" ? ULTRA_TIME : Infinity;
      let remaining = Math.min(milliseconds, limit - this.elapsed);
      while (remaining > 0 && !this.over) {
        const grounded = this.grounded();
        const gravity = gravityInterval(this.level);
        const interval = this.soft ? Math.min(gravity, SOFT_INTERVAL) : gravity;
        const until = grounded ? LOCK_DELAY - this.lockTime : interval - this.gravityTime;
        const tick = Math.min(remaining, Math.max(0, until));
        this.elapsed = Math.min(limit, this.elapsed + tick);
        remaining -= tick;
        if (grounded) {
          this.touched = true;
          this.lockTime += tick;
        } else {
          this.gravityTime += tick;
        }
        if (this.elapsed >= limit) this.finish("time");
        else if (tick >= until) {
          if (grounded) this.lock();
          else this.dropOne(this.soft);
        }
      }
    }
  }

  const rules = Object.freeze({
    Game, WIDTH, HEIGHT, VISIBLE_ROWS, HIDDEN_ROWS, LOCK_DELAY, LOCK_RESETS, SPRINT_LINES,
    ULTRA_TIME, TYPES, spawnBag, createBoard, createPiece, cells, collides, landing, rotate,
    spinType, clearRows, scorePlacement, gravityInterval,
  });
  if (typeof module !== "undefined" && module.exports) module.exports = rules;
  else root.StacklineRules = rules;
}(globalThis));
