(() => {
  "use strict";

  const chinese = {
    ", {0} card run": "，一组 {0} 张牌",
    "1 Suit": "单花色",
    "2 Suits": "双花色",
    "4 Suits": "四花色",
    "Ace": "A",
    "Best time": "最佳用时",
    "Build down by one rank.": "按点数递减叠放。",
    "Build suited runs from King to Ace.": "按 K 到 A 排出同花色牌组。",
    "Choose how many suits to play with.": "选择游戏使用的花色数量。",
    "Column {0} → {1}. {2}": "第 {0} 列 → 第 {1} 列。{2}",
    "Column {0}, {1} cards": "第 {0} 列，{1} 张牌",
    "Completed {0} run": "已完成{0}牌组",
    "Completed {0}.": "收起了{0}。",
    "Deal ten cards. {0} {1} left.": "发十张牌。还可发 {0} 次。",
    "Dealing a new game ends the current game.": "重新发牌会结束当前游戏。",
    "Dealt one card to each column.": "每列已发一张牌。",
    "Drag canceled. Drop on a highlighted column.": "拖动已取消。请把牌放到高亮的列。",
    "Empty column {0}": "第 {0} 列为空",
    "Empty run slot {0}": "空收牌槽 {0}",
    "Fill the empty {0} ({1}) before dealing.": "请先填满空列（{1}），再发牌。",
    "Free up a column.": "腾出一列。",
    "High score": "最高分",
    "Jack": "J",
    "Join a suited run.": "接到同花色牌组。",
    "King": "K",
    "Last action undone.": "已撤销上一步。",
    "Lift only a descending run of the same suit.": "只能拿起按点数递减的同花色牌组。",
    "Moved to column {0}.": "已移至第 {0} 列。",
    "Mute sound": "静音",
    "No useful moves and the stock is empty. Try Undo or start a new game.": "没有合适的移动，发牌堆也已空。可以尝试撤销或开始新游戏。",
    "No useful moves. Deal the next row from the stock.": "没有合适的移动。请从发牌堆发一排新牌。",
    "No useful moves. Empty columns block the stock. Try Undo.": "没有合适的移动，空列导致无法发牌。可以尝试撤销。",
    "Queen": "Q",
    "Select a face-up card or suited run.": "请选择一张明牌或一组同花色牌。",
    "Selected {0}. Choose a highlighted column.": "已选中{0}。请选择高亮的列。",
    "Selection cleared.": "已取消选择。",
    "Stock empty": "发牌堆已空",
    "Switch to classic green": "切换至经典绿",
    "Switch to midnight blue": "切换至午夜蓝",
    "This card or run has no legal destination.": "这张牌或牌组无处可放。",
    "Turn over a hidden card.": "翻开一张暗牌。",
    "Unmute sound": "恢复音效",
    "Use an empty column.": "利用空列。",
    "Win rate": "胜率",
    "Wins": "胜场",
    "You won! All eight runs completed in {0}.": "你赢了！用时 {0}，完成八组牌。",
    "a {0} run": "一组{0}",
    "clubs": "梅花",
    "diamonds": "方片",
    "hearts": "红桃",
    "spades": "黑桃",
    "{0} Left": "剩余 {0} 次",
    "{0} of {1}": "{1}{0}",
    "{0} runs": "{0} 组牌",
    "{0}, column {1}{2}": "{0}，第 {1} 列{2}",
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
