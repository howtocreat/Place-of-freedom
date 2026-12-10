(() => {
  "use strict";

  const chinese = {
    " empty": " 为空",
    " points": " 分",
    " · New best": " · 新纪录",
    "Back-to-back": "连续奖励",
    "Best score": "最高分",
    "Best time": "最佳用时",
    "Clear 10 lines to reach the next level.": "消除 10 行即可升到下一级。",
    "Clear 40 lines as fast as you can.": "尽快消除 40 行。",
    "Combo ×": "连击 ×",
    "Double": "双消",
    "Finished": "已结束",
    "Hold": "暂存",
    "Level ": "等级 ",
    "Marathon": "马拉松",
    "Mini T-Spin": "迷你 T 旋转",
    "Next ": "下一个 ",
    "Pause": "暂停",
    "Paused": "已暂停",
    "Perfect clear": "全消",
    "Play again ": "再玩一次 ",
    "Playing": "进行中",
    "Progress toward 40 lines": "消除 40 行的进度",
    "Progress toward the next level": "升到下一级的进度",
    "Ready": "准备就绪",
    "Resume": "继续",
    "Resume ": "继续 ",
    "Resume when you’re ready.": "准备好后可继续。",
    "Score as many points as you can in 2 minutes.": "在两分钟内尽量得分。",
    "Single": "单消",
    "Sound off": "音效关闭",
    "Sound on": "音效开启",
    "Sound unavailable": "音效不可用",
    "Sprint": "竞速",
    "Sprint complete": "竞速完成",
    "Start run ": "开始 ",
    "T-Spin": "T 旋转",
    "Tetris": "四消",
    "Time": "用时",
    "Time elapsed": "已用时间",
    "Time left": "剩余用时",
    "Time’s up": "时间到",
    "Top out": "方块到顶",
    "Triple": "三消",
    "Ultra": "限时",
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
