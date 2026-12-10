(() => {
  "use strict";

  const chinese = {
    "+1 Life": "生命",
    "Ball caught": "已吸附",
    "Ball held by magnet · Click or press Space to launch": "磁力吸附 · 点击或按空格发球",
    "Bricks {0} / {1}": "砖块 {0} / {1}",
    "CHAIN REACTOR": "连锁爆炸",
    "Catch falling capsules with the paddle": "用挡板接住掉落胶囊",
    "Chain Reactor": "连锁炸药阵",
    "DIAMOND": "菱形",
    "Diamond Core": "菱形核心",
    "Expand": "加长",
    "Fireball": "火球",
    "Game over": "游戏结束",
    "Laser": "激光",
    "Launch": "发球",
    "Lives left: {0}": "剩余 {0} 条命",
    "Lives: {0}": "{0} 条命",
    "Loop {0}": "第 {0} 周目",
    "Loop {0} · Stage {1}": "第 {0} 周目 · 关卡 {1}",
    "Loop {0} · {1}": "第 {0} 周目 · {1}",
    "Magnet": "磁力",
    "Multi": "三球",
    "Multi-ball": "三球分裂",
    "Next stage": "下一关",
    "Pause": "暂停",
    "Paused": "已暂停",
    "Picked up {0}": "已拾取 {0}",
    "RAINBOW": "彩虹",
    "RAMPART": "城墙",
    "Rainbow": "彩虹阵",
    "Rampart": "城墙通道",
    "Resume": "继续",
    "Retry stage": "重试本关",
    "STEEL MAZE": "钢铁迷宫",
    "Score {0}": "分数 {0}",
    "Sound off": "音效已静音",
    "Sound on": "音效开启",
    "Stage cleared": "关卡清除",
    "Stage {0}": "关卡 {0}",
    "Start faster loop": "进入加速周目",
    "Steel Maze": "钢铁迷宫",
    "TWIN TOWERS": "双塔",
    "Twin Towers": "双塔阵列",
    "{0} hits · ×{1}": "{0} 连击 · ×{1}",
    "{0} {1}s": "{0} {1} 秒",
  };
  const originalLabels = {
    "三球": "Multi",
    "加长": "Expand",
    "双塔阵列": "Twin Towers",
    "城墙通道": "Rampart",
    "彩虹阵": "Rainbow",
    "激光": "Laser",
    "火球": "Fireball",
    "生命": "+1 Life",
    "磁力": "Magnet",
    "菱形核心": "Diamond Core",
    "连锁炸药阵": "Chain Reactor",
    "钢铁迷宫": "Steel Maze",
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
