(() => {
  "use strict";

  const { SIZE, CELLS, CENTER, BLACK, WHITE, EMPTY, xOf, yOf, index, label, LETTERS } = Gomoku.Board;
  const percent = offset => 4 + (offset + 0.5) * 92 / SIZE;
  const stoneClass = side => side === BLACK ? "black" : side === WHITE ? "white" : "no-side";
  const forbiddenLabels = { doubleThree: "三三禁手", doubleFour: "四四禁手", overline: "长连禁手" };

  function coordinates(container) {
    for (let i = 0; i < SIZE; i++) {
      const offset = percent(i);
      for (const [text, x, y] of [[LETTERS[i], offset, 2.45], [LETTERS[i], offset, 97.55],
        [i + 1, 2.45, offset], [i + 1, 97.55, offset]]) {
        const element = document.createElement("span");
        element.className = "coordinate";
        element.style.left = x + "%";
        element.style.top = y + "%";
        element.textContent = text;
        container.append(element);
      }
    }
  }

  function grain(context, size, stone) {
    const gradient = context.createLinearGradient(0, 0, size, size);
    const tones = stone ? ["#697475", "#50595b", "#384245"] : ["#edc58b", "#d4a064", "#c58b4e"];
    tones.forEach((tone, i) => gradient.addColorStop(i / 2, tone));
    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);
    context.save();
    context.scale(size / 640, size / 640);

    let seed = 118231;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 0x100000000;
    }

    for (let i = 0; i < 475; i++) {
      const y = random() * 705 - 30;
      const phase = random() * Math.PI * 2;
      const amplitude = random() * (stone ? 1.6 : 4.2);
      const light = random() > 0.46;
      const opacity = random() * (stone ? 0.105 : 0.135);
      const color = light ? (stone ? "235,242,233" : "255,237,184") :
        (stone ? "15,20,23" : "111,48,20");
      context.strokeStyle = "rgba(" + color + "," + opacity + ")";
      context.lineWidth = 0.3 + random() * (stone ? 1.8 : 2.9);
      context.beginPath();
      for (let x = -10; x <= 650; x += 10) {
        const curve = amplitude * Math.sin(x / 62 + phase) +
          (stone ? x * 0.054 : -x * 0.015 + 4 * Math.cos(x / 155 + y / 65));
        if (x === -10) context.moveTo(x, y + curve);
        else context.lineTo(x, y + curve);
      }
      context.stroke();
    }

    const shade = context.createRadialGradient(290, 245, 185, 316, 300, 465);
    shade.addColorStop(0, "#0000");
    shade.addColorStop(1, stone ? "#10151554" : "#60301c34");
    context.fillStyle = shade;
    context.fillRect(0, 0, 640, 640);
    context.restore();
  }

  class BoardView {
    constructor({ activate, observe }) {
      this.board = document.querySelector("#board");
      this.canvas = document.querySelector("#board-surface");
      this.grid = document.querySelector("#intersections");
      this.winLines = document.querySelector("#win-lines");
      this.hover = null;
      this.focusPoint = CENTER;
      this.cells = [];
      coordinates(document.querySelector("#coordinates"));
      const fragment = document.createDocumentFragment();
      for (let point = 0; point < CELLS; point++) {
        const button = document.createElement("button");
        button.className = "intersection";
        button.type = "button";
        button.dataset.point = point;
        button.tabIndex = point === this.focusPoint ? 0 : -1;
        const stone = document.createElement("span");
        stone.className = "stone";
        stone.setAttribute("aria-hidden", "true");
        button.append(stone);
        fragment.append(button);
        this.cells.push({ button, stone });

        button.addEventListener("click", () => activate(point));
        button.addEventListener("pointerenter", event => {
          if (event.pointerType !== "touch") observe(point);
        });
        button.addEventListener("focus", () => {
          this.cells[this.focusPoint].button.tabIndex = -1;
          this.focusPoint = point;
          button.tabIndex = 0;
          if (button.matches(":focus-visible")) observe(point);
        });
      }
      this.grid.append(fragment);
      this.grid.addEventListener("pointerleave", () => observe(null));
      this.grid.addEventListener("focusout", event => {
        if (!this.grid.contains(event.relatedTarget)) observe(null);
      });
      this.grid.addEventListener("keydown", event => this.navigate(event));

      this.resize = new ResizeObserver(() => this.paint());
      this.resize.observe(this.board);
    }

    navigate(event) {
      const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      if (!step[event.key]) return;
      event.preventDefault();
      const [dx, dy] = step[event.key];
      const target = index(xOf(this.focusPoint) + dx, yOf(this.focusPoint) + dy);
      if (target !== -1) this.cells[target].button.focus();
    }

    paint() {
      const width = this.board.clientWidth;
      if (!width) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const size = Math.round(width * ratio);
      this.canvas.width = size;
      this.canvas.height = size;
      const context = this.canvas.getContext("2d");
      if (!context) return;
      const stone = document.documentElement.dataset.theme === "stone";
      grain(context, size, stone);
      const coordinate = offset => percent(offset) / 100 * size;
      const first = coordinate(0);
      const last = coordinate(SIZE - 1);
      context.strokeStyle = stone ? "#d6d7c6a0" : "#5c381fc7";
      context.lineWidth = Math.max(size / 650, 1);
      context.beginPath();
      for (let i = 0; i < SIZE; i++) {
        const at = coordinate(i);
        context.moveTo(at, first);
        context.lineTo(at, last);
        context.moveTo(first, at);
        context.lineTo(last, at);
      }
      context.stroke();
      context.lineWidth *= 1.2;
      context.strokeRect(first, first, last - first, last - first);
      context.fillStyle = stone ? "#e9dfc8" : "#57331e";
      for (const [x, y] of [[7, 7], [3, 3], [11, 3], [3, 11], [11, 11]]) {
        context.beginPath();
        context.arc(coordinate(x), coordinate(y), Math.max(size * 0.0052, 1.6), 0, Math.PI * 2);
        context.fill();
      }
    }

    render(options) {
      const { moves, numbers, forbidden, chains, locked } = options;
      const positions = new Map(moves.map((move, i) => [move.point, { side: move.side, number: i + 1 }]));
      const winPoints = new Set(chains.flat());
      const last = moves.at(-1)?.point;
      this.winLines.replaceChildren();
      for (const chain of chains) {
        const first = chain[0];
        const end = chain.at(-1);
        const dx = percent(xOf(end)) - percent(xOf(first));
        const dy = percent(yOf(end)) - percent(yOf(first));
        const line = document.createElement("i");
        line.style.width = Math.hypot(dx, dy) + "%";
        line.style.left = percent(xOf(first)) + "%";
        line.style.top = percent(yOf(first)) + "%";
        line.style.transform = "translateY(-50%) rotate(" + Math.atan2(dy, dx) + "rad)";
        this.winLines.append(line);
      }

      for (let point = 0; point < CELLS; point++) {
        const { button, stone } = this.cells[point];
        const move = positions.get(point);
        const { t, fromSource } = window.GameLanguage;
        const description = move ? t("{0}, move {1}", t(move.side === BLACK ? "Black" : "White"), move.number) :
          fromSource(forbiddenLabels[forbidden.get(point)] || "空点");
        button.className = "intersection";
        button.classList.toggle("occupied", Boolean(move));
        button.classList.toggle("last", last === point);
        button.classList.toggle("winning", winPoints.has(point));
        button.classList.toggle("forbidden", !move && forbidden.has(point));
        button.setAttribute("aria-disabled", String(Boolean(move) || locked));
        button.setAttribute("aria-label", label(point) + " · " + description);
        stone.className = "stone " + stoneClass(move?.side || EMPTY);
        stone.textContent = move && numbers ? move.number : "";
      }
      this.hover = null;
    }

    preview(point, side, reason) {
      if (this.hover !== null) {
        const { button, stone } = this.cells[this.hover];
        if (!button.classList.contains("occupied")) stone.className = "stone no-side";
        button.classList.remove("preview", "rejected");
      }
      this.hover = point;
      if (point === null) return;
      const { button, stone } = this.cells[point];
      if (reason && forbiddenLabels[reason]) button.classList.add("rejected");
      else if (!reason) {
        button.classList.add("preview");
        stone.className = "stone " + stoneClass(side);
      }
    }
  }

  globalThis.Gomoku.View = { BoardView, forbiddenLabels, stoneClass };
})();

