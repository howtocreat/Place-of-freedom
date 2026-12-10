(() => {
  "use strict";

  const chinese = {
    ", ": "、",
    "; ": "；第 ",
    "Keep going for 4096, 8192, and beyond.": "这局还能继续。下一站，4096 和 8192+。",
    "Night": "深夜",
    "No moves left": "棋盘已无可用移动",
    "Row {0}: {1}": "{0} 行 {1}",
    "Saved for this session only": "仅本次打开时保留",
    "Saved locally": "本地自动保存",
    "Sound off": "音效关",
    "Sound on": "音效开",
    "Warm": "暖色",
    "You reached 2048!": "拼出 2048 了！",
    "You scored {0} in {1} moves.": "本局获得 {0} 分，共移动 {1} 步。",
    "empty": "空",
    "{0} × {1} board. {2}": "{0} × {1} 棋盘。第 {2}",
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
