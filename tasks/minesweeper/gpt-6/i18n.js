(() => {
  "use strict";

  const chinese = {
    "Row {0}, column {1}: {2}": "第 {0} 行第 {1} 列，{2}",
    "Safe cells revealed: {0} / {1}": "已翻开 {0} / {1} 个安全格",
    "{0} × {1} · {2} mines": "{0} × {1} · {2} 雷",
    "Mine count: 1–{0}. ": "雷数范围 1–{0}。",
    "": " 个安全格",
    " mines": " 雷",
    " · New best": " · 新纪录",
    ", ": " 列，",
    ", column ": " 行 ",
    "Adjacent mines: ": "邻雷 ",
    "Blank": "空白",
    "Correctly flagged mine": "已正确标记的地雷",
    "Detonated mine": "引爆的地雷",
    "Elapsed time: ": "用时 ",
    "Flagged": "已插旗",
    "Incorrect flag": "错旗",
    "Mine": "地雷",
    "Mine count: 1–": "雷数范围 1–",
    "Minefield cleared · ": "排雷完成 · ",
    "Mines left: ": "剩余雷数 ",
    "Modern": "现代",
    "Mute": "静音",
    "Muted": "已静音",
    "Only the first cell is safe if there are too many mines to protect its neighbors.": "雷数较多，九宫格放不下时只保护首击格。",
    "Question mark": "问号",
    "Retro": "复古",
    "Reveal any cell to start": "翻开任意格开始",
    "Safe cells revealed: ": "已翻开 ",
    "Sound on": "音效开",
    "Switch to modern theme": "切换至现代主题",
    "Switch to retro theme": "切换至复古主题",
    "Unmute": "恢复音效",
    "Unrevealed": "未翻开",
    "You hit a mine. Click the face to restart.": "踩到地雷了。点击表情重新开局。",
    "Your first click and its neighbors are safe.": "首击保护九宫格。",
    "s": " 秒",
  };
  let stored;
  try { stored = localStorage.getItem("place-of-freedom.language"); } catch {}
  const requested = new URLSearchParams(location.search).get("lang");
  let language = requested === "en" || requested === "zh-CN" ? requested :
    stored === "zh-CN" ? "zh-CN" : "en";
  const toggle = document.getElementById("language-toggle");

  function t(message, ...values) {
    const template = language === "zh-CN" && Object.hasOwn(chinese, message) ? chinese[message] : message;
    return values.length ? template.replace(/\{(\d+)\}/g, (_, index) => values[index]) : template;
  }

  // Keep existing text nodes so game controls retain their icons and event handlers.
  const labels = [...document.querySelectorAll("[data-zh]")].flatMap(element => {
    const textNodes = [...element.childNodes].filter(node => node.nodeType === Node.TEXT_NODE && node.data.trim());
    return Object.entries(JSON.parse(element.dataset.zh)).map(([name, translation]) => {
      if (name.startsWith("text")) {
        const node = textNodes[Number(name.slice(4))];
        const english = node.data;
        return () => { node.data = language === "zh-CN" ? english.replace(english.trim(), () => translation) : english; };
      }
      const english = element.getAttribute(name);
      return () => element.setAttribute(name, language === "zh-CN" ? translation : english);
    });
  });

  function apply() {
    document.documentElement.lang = language;
    labels.forEach(update => update());
    toggle.textContent = language === "en" ? "简体中文" : "English";
    toggle.lang = language === "en" ? "zh-CN" : "en";
    toggle.title = language === "en" ? "Switch to Simplified Chinese" : "切换为英语";
  }

  toggle.addEventListener("click", () => {
    language = language === "en" ? "zh-CN" : "en";
    try { localStorage.setItem("place-of-freedom.language", language); } catch {}
    try {
      const url = new URL(location.href);
      url.searchParams.set("lang", language);
      history.replaceState(history.state, "", url);
    } catch {}
    apply();
    document.dispatchEvent(new Event("game-language-change"));
  });

  window.GameLanguage = { t, get locale() { return language; } };
  apply();
})();
