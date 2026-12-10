(() => {
  "use strict";

  const chinese = {
    "Mute": "静音",
    "Unmute": "恢复音效",
    "Flight over": "飞行结束",
    "Flight paused": "飞行暂停",
    "Fly again": "再飞一次",
    "Flying": "飞行中",
    "Muted": "已静音",
    "New best!": "新纪录！",
    "Pause": "暂停",
    "Pause game": "暂停游戏",
    "Paused": "已暂停",
    "Press P or tap to resume": "按 P 或轻触继续",
    "Ready to fly": "准备起飞",
    "Resume": "继续",
    "Resume flying": "继续飞行",
    "Resume game": "继续游戏",
    "Resume your flight when you're ready.": "准备好后，继续穿越暮色。",
    "Score {0} · Best {1}": "本局 {0} 分 · 最高 {1} 分",
    "Sound": "音效",
    "Space / Click the playfield": "空格键 / 点击画面",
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
