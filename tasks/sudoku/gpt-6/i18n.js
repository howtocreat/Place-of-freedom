(() => {
  "use strict";

  const chinese = {
    "{0}: {1}": "{0}，{1}",
    "Puzzle solved! Time: {0}.": "解题完成！用时 {0}。",
    "{0} (P)": "{0}（P）",
    " games": " 局",
    " left": " 待填",
    "<span aria-hidden=\"true\">☀</span> Light mode": "<span aria-hidden=\"true\">☀</span> 浅色",
    "<span aria-hidden=\"true\">☾</span> Dark mode": "<span aria-hidden=\"true\">☾</span> 夜间",
    "<span aria-hidden=\"true\">♪</span> Muted": "<span aria-hidden=\"true\">♪</span> 静音",
    "<span aria-hidden=\"true\">♪</span> Sound on": "<span aria-hidden=\"true\">♪</span> 音效",
    "Beginner": "入门",
    "Digit {0}, {1} left": "数字 {0}，剩余 {1}",
    "Empty": "空格",
    "Enter {2} in row {0}, column {1}.": "第 {0} 行第 {1} 列填 {2}。",
    "Expert": "专家",
    "Filled blank cells with their valid candidates.": "已填入当前棋盘的合法候选。",
    "Generating puzzle": "正在生成题目",
    "Generating puzzle…": "正在生成题目…",
    "Given ": "题面 ",
    "Hard": "困难",
    "Hint: ": "提示，",
    "Last move undone.": "已撤销一步。",
    "Locked candidates": "区块排除",
    "Move redone.": "已重做一步。",
    "Normal": "普通",
    "Notes: ": "笔记 ",
    "Only candidate": "唯一候选",
    "Only position in its row, column, or box": "某行、列或宫的唯一位置",
    "Pair elimination": "数对排除",
    "Pause": "暂停",
    "Paused": "游戏已暂停",
    "Previous progress restored.": "已恢复上次进度。",
    "Progress is saved automatically.": "进度会自动保存。",
    "Puzzle resumed.": "继续解题。",
    "Puzzle solved! Time: ": "解题完成！用时 ",
    "Resume": "继续游戏",
    "Row {0}, column {1}: {2}": "第 {0} 行第 {1} 列，{2}",
    "Select an empty square to begin.": "选一个空格开始。",
    "Setting up the board": "准备棋盘",
    "Solved · ": "已完成 · ",
    "Storage is unavailable. Progress and records last until you close this page.": "此浏览器无法保存到磁盘。进度和纪录仅保留在当前页面。",
    "That digit doesn't match the solution.": "这一步的数字与答案不符。",
    "Timer paused.": "计时已暂停。",
    "Your notes already match the valid candidates.": "笔记已经是当前棋盘的合法候选。",
    "{0} · {1} clues": "{0} · {1} 条线索",
  };
  const originalLabels = {
    "专家": "Expert",
    "入门": "Beginner",
    "困难": "Hard",
    "普通": "Normal",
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

  function fromSource(message) {
    return t(Object.hasOwn(originalLabels, message) ? originalLabels[message] : message);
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

  window.GameLanguage = { t, fromSource, get locale() { return language; } };
  apply();
})();
