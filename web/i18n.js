(function () {
  const STORAGE_KEY = "starlight_tarot_lang";

  const MESSAGES = {
    zh: {
      // Document titles
      "app.title": "星月塔罗 · Starlight Tarot",
      "companion.docTitle": "星月塔罗 · 牌义与星象释义浮窗",

      // Top-right floating UI
      "topbar.langTitle": "切换语言 (中文 / English)",
      "topbar.langShort": "EN",
      "topbar.companionLabel": "释义窗",
      "topbar.companionTitle": "打开或置顶牌义与星象释义浮窗",
      "topbar.settingsLabel": "设置",
      "topbar.settingsTitle": "打开设置面板 (Ctrl+Alt)",

      // Drawer header
      "drawer.title": "✦ 占卜台设置",
      "drawer.subtitle": "点击右上角设置按钮或按 Ctrl + Alt 随时开关",
      "drawer.closeTitle": "关闭 (Esc / Ctrl+Alt)",

      // Language section
      "section.language": "界面语言 / Language",
      "lang.zh": "简体中文",
      "lang.en": "English",

      // Window & Display section
      "section.window": "窗口与背景光效",
      "window.borderlessTitle": "无边框全屏模式",
      "window.borderlessDesc": "铺满当前屏幕且不遮挡独立释义悬浮窗",
      "window.companionOpen": "打开 / 置顶释义悬浮窗",
      "window.companionClose": "关闭浮窗",
      "window.glowLabel": "背景圆圈音频发光亮度",
      "window.glowOff": "关闭 (0%)",
      "window.localUrlLabel": "本地访问 / 浏览器源地址",
      "window.copyBtn": "复制",

      // Deck & Stage controls
      "section.deck": "牌组与桌面控制",
      "deck.modeFull": "全塔罗牌 · 78张",
      "deck.modeMajor": "仅大阿卡纳 · 22张",
      "deck.shuffleBtn": "洗牌 (Ctrl+R)",
      "deck.arcanaBtn": "切换大阿卡纳 (Ctrl+S)",
      "deck.recallBtn": "收回桌面卡牌",
      "deck.clearAnnBtn": "清空桌面文字注释",

      // Scale controls
      "section.scale": "界面尺寸调节",
      "scale.resetBtn": "恢复默认最小",
      "scale.cardLabel": "卡牌大小",
      "scale.fontLabel": "字体大小",

      // Audio controls
      "section.audio": "全局音效",
      "audio.on": "音效已开启",
      "audio.muted": "已静音（点击开启）",
      "audio.volumeLabel": "音量大小",

      // Optional Custom Source Monitor
      "section.monitor": "自定义信息源监控（可选）",
      "monitor.badgeOptional": "留空不影响使用",
      "monitor.statusIdle": "未启用监控",
      "monitor.detailIdle": "填写任意 HTTP(S) JSON 或 WS(S) 地址后，点击「开始监控」即可手动监听",
      "monitor.statusConnecting": "正在连接信息源...",
      "monitor.statusConnected": "监控中",
      "monitor.statusError": "连接异常",
      "monitor.urlLabel": "自定义监听地址（HTTP / HTTPS / WS / WSS）",
      "monitor.urlPlaceholder": "可选，留空即可，例如 http://127.0.0.1:8080/feed 或 ws://127.0.0.1:8080/ws",
      "monitor.intervalLabel": "HTTP 轮询间隔（秒）",
      "monitor.toastTitle": "新消息桌面轻提示",
      "monitor.toastDesc": "监控源收到新内容时在顶部弹出轻提示",
      "monitor.startBtn": "开始监控",
      "monitor.stopBtn": "停止监控",
      "monitor.fetchOnceBtn": "单次拉取",
      "monitor.clearLogBtn": "清空记录",
      "monitor.feedEmpty": "暂无监控消息记录",

      // Tips & Shortcuts
      "section.tips": "快捷键与交互说明",
      "tips.settings": "<strong>打开设置：</strong>点击右上角「设置」按钮，或按 <kbd>Ctrl</kbd>+<kbd>Alt</kbd> 随时展开/收起面板。",
      "tips.draw": "<strong>抽牌与翻面：</strong>拖动底部牌扇抽牌（正逆位随机），左键点击桌面卡牌翻开，<strong>右键翻回背面</strong>。",
      "tips.tilt": "<strong>卡牌倾斜角度：</strong>悬停或拖动桌面卡牌时滚动<strong>鼠标滚轮</strong>调整角度（按住 <kbd>Shift</kbd> 步进 15°，中键归零）。",
      "tips.annotation": "<strong>桌面文字注释：</strong>按 <kbd>Ctrl</kbd>+<kbd>T</kbd> + 左键点击桌面任意处写字；点击字样可修改，拖动可移位；<kbd>+</kbd>/<kbd>-</kbd> 调字号，<kbd>Del</kbd> 删除。",
      "tips.deck": "<strong>牌组快捷键：</strong><kbd>Ctrl</kbd>+<kbd>R</kbd> 洗牌；<kbd>Ctrl</kbd>+<kbd>S</kbd> 切换【仅大阿卡纳 / 全塔罗牌】。",

      // Card orientation & UI
      "card.upright": "正位",
      "card.reversed": "逆位",
      "card.uprightShort": "正",
      "card.reversedShort": "逆",
      "card.backAlt": "塔罗牌背",

      // Annotations
      "ann.placeholder": "输入注释...",
      "ann.placeHint": "✦ 点击桌面任意位置添加文字注释（Esc 或右键取消）✦",
      "ann.cleared": "✦ 已清空桌面上的全部文字注释 ✦",

      // Toasts
      "toast.urlCopied": "✦ 已复制本地访问地址 ✦",
      "toast.scalesReset": "✦ 已恢复默认最小尺寸 (100%) ✦",
      "toast.fsEntered": "✦ 已进入无边框全屏模式（按 Esc 或再次切换可退出）✦",
      "toast.fsUnsupported": "当前窗口环境不支持全屏，请使用客户端模式或按 F11",
      "toast.fsExited": "✦ 已退出无边框全屏模式 ✦",
      "toast.fsFailed": "无边框全屏切换失败，请重试或按 F11",
      "toast.companionPinned": "✦ 释义悬浮窗已置顶显示 ✦",
      "toast.companionOpened": "✦ 已打开独立释义悬浮窗 ✦",
      "toast.companionClosed": "✦ 已关闭释义悬浮窗 ✦",
      "toast.cardsRecalled": "✦ 已收回桌面上的全部卡牌 ✦",
      "toast.shuffledFull": "✦ 牌组洗牌完成 · 全塔罗牌 (78张) ✦",
      "toast.shuffledMajor": "✦ 牌组洗牌完成 · 仅大阿卡纳 (22张) ✦",
      "toast.majorEnabled": "✦ 已抽离 56 张小阿卡纳 · 仅大阿卡纳模式 (22张) ✦",
      "toast.fullRestored": "✦ 小阿卡纳已归位 · 全塔罗牌模式 (78张) ✦",
      "toast.monitorEmptyUrl": "请先填写需要监控的 HTTP(S) 或 WS(S) 地址",
      "toast.monitorStarted": "✦ 已启动自定义信息源监控 ✦",
      "toast.monitorStopped": "✦ 已停止信息源监控 ✦",
      "toast.monitorFetched": "✦ 已完成一次手动拉取 ✦",
      "toast.monitorFailed": "操作失败：{error}",
      "toast.monitorNewEvent": "✦ 信息源更新：{summary} ✦",
      "toast.langSwitched": "✦ 已切换为简体中文 ✦",

      // Companion Window
      "companion.heading": "牌义与星象释义浮窗",
      "companion.waiting": "等待抽牌 · 实时同步中",
      "companion.counter": "桌面已抽出 {total} 张 · 已翻开 {revealed} 张",
      "companion.hideUnflipped": "未翻隐藏",
      "companion.peekUnflipped": "透视未翻牌",
      "companion.peekTitle": "切换是否提前查看桌面上尚未翻开的牌义",
      "companion.pinned": "已置顶",
      "companion.unpinned": "未置顶",
      "companion.pinTitle": "切换窗口始终显示在最前面",
      "companion.fontSize": "字体大小",
      "companion.opacity": "不透明度",
      "companion.emptyMain": "当前桌面尚未抽出塔罗牌",
      "companion.emptySub": "在主窗口拖拽底部牌扇抽牌并点击翻开后，此处将实时显示每张牌的牌面描述、百科释义、元素尊贵与星象相位关系。",
      "companion.spreadTitle": "✦ 星象关系与元素相互作用",
      "companion.zodiacPrefix": "星座",
      "companion.unrevealedTitle": "神秘牌面",
      "companion.unrevealedAlt": "未翻开牌面",
      "companion.unrevealedHint": "已从牌扇抽出，等待点击翻开。点击右上角「未翻隐藏」可切换提前查看底牌释义。",
      "companion.peekBadge": "未翻预览",
      "companion.astroPrefix": "星象：",
      "companion.imageryLabel": "牌面内容描述",
      "companion.uprightMeaningLabel": "✦ 正位释义（塔罗百科）",
      "companion.reversedMeaningLabel": "✦ 逆位释义（塔罗百科）",
    },

    en: {
      // Document titles
      "app.title": "Starlight Tarot · Interactive Divination",
      "companion.docTitle": "Starlight Tarot · Lore & Astrology Companion",

      // Top-right floating UI
      "topbar.langTitle": "Switch Language (中文 / English)",
      "topbar.langShort": "中",
      "topbar.companionLabel": "Lore",
      "topbar.companionTitle": "Open or focus the Lore & Astrology Companion window",
      "topbar.settingsLabel": "Settings",
      "topbar.settingsTitle": "Open Settings Drawer (Ctrl+Alt)",

      // Drawer header
      "drawer.title": "✦ Altar Settings",
      "drawer.subtitle": "Click Settings at top-right or press Ctrl + Alt anytime",
      "drawer.closeTitle": "Close (Esc / Ctrl+Alt)",

      // Language section
      "section.language": "Language / 界面语言",
      "lang.zh": "简体中文",
      "lang.en": "English",

      // Window & Display section
      "section.window": "Window & Ambient Glow",
      "window.borderlessTitle": "Borderless Fullscreen",
      "window.borderlessDesc": "Fill the screen while keeping the companion window above",
      "window.companionOpen": "Open / Focus Lore Window",
      "window.companionClose": "Close",
      "window.glowLabel": "Celestial Circle Audio Glow",
      "window.glowOff": "Off (0%)",
      "window.localUrlLabel": "Local Server / Browser Source URL",
      "window.copyBtn": "Copy",

      // Deck & Stage controls
      "section.deck": "Deck & Tabletop Controls",
      "deck.modeFull": "Full Deck · 78 Cards",
      "deck.modeMajor": "Major Arcana · 22 Cards",
      "deck.shuffleBtn": "Shuffle (Ctrl+R)",
      "deck.arcanaBtn": "Major Arcana (Ctrl+S)",
      "deck.recallBtn": "Recall Table Cards",
      "deck.clearAnnBtn": "Clear Table Annotations",

      // Scale controls
      "section.scale": "Interface Scale",
      "scale.resetBtn": "Reset to 100%",
      "scale.cardLabel": "Card Size",
      "scale.fontLabel": "Caption Font Size",

      // Audio controls
      "section.audio": "Sound Effects",
      "audio.on": "Sound On",
      "audio.muted": "Muted (Click to Enable)",
      "audio.volumeLabel": "Master Volume",

      // Optional Custom Source Monitor
      "section.monitor": "Custom Source Monitor (Optional)",
      "monitor.badgeOptional": "Optional",
      "monitor.statusIdle": "Monitor Idle",
      "monitor.detailIdle": "Leave blank if unused. Enter any HTTP(S) JSON or WS(S) URL and click Start to monitor manually.",
      "monitor.statusConnecting": "Connecting to source...",
      "monitor.statusConnected": "Monitoring",
      "monitor.statusError": "Connection Error",
      "monitor.urlLabel": "Custom Endpoint URL (HTTP / HTTPS / WS / WSS)",
      "monitor.urlPlaceholder": "Optional — e.g. http://127.0.0.1:8080/feed or ws://127.0.0.1:8080/ws",
      "monitor.intervalLabel": "HTTP Poll Interval (sec)",
      "monitor.toastTitle": "Toast Notification on Update",
      "monitor.toastDesc": "Show a subtle toast banner when new feed data arrives",
      "monitor.startBtn": "Start Monitor",
      "monitor.stopBtn": "Stop",
      "monitor.fetchOnceBtn": "Fetch Once",
      "monitor.clearLogBtn": "Clear Log",
      "monitor.feedEmpty": "No monitored events yet",

      // Tips & Shortcuts
      "section.tips": "Shortcuts & Controls",
      "tips.settings": "<strong>Settings:</strong> Click the top-right Settings button or press <kbd>Ctrl</kbd>+<kbd>Alt</kbd> anytime.",
      "tips.draw": "<strong>Draw & Flip:</strong> Drag cards from the bottom fan (random upright/reversed), left-click to reveal, <strong>right-click to flip face-down</strong>.",
      "tips.tilt": "<strong>Tilt Angle:</strong> Scroll the <strong>mouse wheel</strong> while hovering or dragging a card (<kbd>Shift</kbd> for 15° steps, middle-click to reset).",
      "tips.annotation": "<strong>Table Notes:</strong> Press <kbd>Ctrl</kbd>+<kbd>T</kbd> + left-click anywhere to write; click to edit, drag to move; <kbd>+</kbd>/<kbd>-</kbd> to resize, <kbd>Del</kbd> to delete.",
      "tips.deck": "<strong>Deck Shortcuts:</strong> <kbd>Ctrl</kbd>+<kbd>R</kbd> shuffles; <kbd>Ctrl</kbd>+<kbd>S</kbd> toggles Major Arcana / Full Deck.",

      // Card orientation & UI
      "card.upright": "Upright",
      "card.reversed": "Reversed",
      "card.uprightShort": "U",
      "card.reversedShort": "R",
      "card.backAlt": "Tarot Card Back",

      // Annotations
      "ann.placeholder": "Type annotation...",
      "ann.placeHint": "✦ Click anywhere on the table to add text (Esc or Right-Click to cancel) ✦",
      "ann.cleared": "✦ Cleared all tabletop annotations ✦",

      // Toasts
      "toast.urlCopied": "✦ Local server URL copied ✦",
      "toast.scalesReset": "✦ Reset scale to default (100%) ✦",
      "toast.fsEntered": "✦ Entered borderless fullscreen (Esc or toggle to exit) ✦",
      "toast.fsUnsupported": "Fullscreen is unavailable here — try App mode or press F11",
      "toast.fsExited": "✦ Exited borderless fullscreen ✦",
      "toast.fsFailed": "Failed to toggle fullscreen — please retry or press F11",
      "toast.companionPinned": "✦ Lore window brought to front ✦",
      "toast.companionOpened": "✦ Opened Lore & Astrology window ✦",
      "toast.companionClosed": "✦ Closed Lore & Astrology window ✦",
      "toast.cardsRecalled": "✦ Recalled all cards to the deck ✦",
      "toast.shuffledFull": "✦ Deck shuffled · Full Deck (78 cards) ✦",
      "toast.shuffledMajor": "✦ Deck shuffled · Major Arcana (22 cards) ✦",
      "toast.majorEnabled": "✦ Removed 56 Minor Arcana · Major Arcana Mode (22 cards) ✦",
      "toast.fullRestored": "✦ Minor Arcana restored · Full Deck Mode (78 cards) ✦",
      "toast.monitorEmptyUrl": "Please enter an HTTP(S) or WS(S) URL first",
      "toast.monitorStarted": "✦ Custom source monitor started ✦",
      "toast.monitorStopped": "✦ Custom source monitor stopped ✦",
      "toast.monitorFetched": "✦ Fetched endpoint once ✦",
      "toast.monitorFailed": "Request failed: {error}",
      "toast.monitorNewEvent": "✦ Source Update: {summary} ✦",
      "toast.langSwitched": "✦ Switched to English ✦",

      // Companion Window
      "companion.heading": "Lore & Astrology Companion",
      "companion.waiting": "Awaiting cards · Live sync",
      "companion.counter": "{total} drawn · {revealed} revealed",
      "companion.hideUnflipped": "Hide Unflipped",
      "companion.peekUnflipped": "Peek Unflipped",
      "companion.peekTitle": "Toggle previewing meanings for face-down cards",
      "companion.pinned": "Pinned",
      "companion.unpinned": "Unpinned",
      "companion.pinTitle": "Keep this window always on top",
      "companion.fontSize": "Font Size",
      "companion.opacity": "Opacity",
      "companion.emptyMain": "No tarot cards on the table yet",
      "companion.emptySub": "Drag cards from the bottom fan in the main window and click to reveal them. Imagery descriptions, tarot meanings, elemental dignities, and astrological aspects will appear here live.",
      "companion.spreadTitle": "✦ Astrological Aspects & Elemental Dynamics",
      "companion.zodiacPrefix": "Zodiac",
      "companion.unrevealedTitle": "Hidden Card",
      "companion.unrevealedAlt": "Unrevealed Tarot Card",
      "companion.unrevealedHint": "Drawn onto the table and awaiting reveal. Click \"Hide Unflipped\" at top-right to preview hidden cards.",
      "companion.peekBadge": "Preview",
      "companion.astroPrefix": "Astrology: ",
      "companion.imageryLabel": "Card Imagery",
      "companion.uprightMeaningLabel": "✦ Upright Meaning",
      "companion.reversedMeaningLabel": "✦ Reversed Meaning",
    },
  };

  function detectInitialLang() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "zh" || saved === "en") return saved;
    } catch (_) {}
    const nav = (navigator.language || "zh").toLowerCase();
    return nav.startsWith("zh") ? "zh" : "en";
  }

  let currentLang = detectInitialLang();
  const listeners = new Set();

  function formatTemplate(template, params) {
    if (!params) return template;
    return template.replace(/\{(\w+)\}/g, (_, k) =>
      params[k] !== undefined ? String(params[k]) : `{${k}}`
    );
  }

  function t(key, params) {
    const dict = MESSAGES[currentLang] || MESSAGES.zh;
    const raw = dict[key] !== undefined ? dict[key] : MESSAGES.zh[key] ?? key;
    return formatTemplate(raw, params);
  }

  function applyDOM(root = document) {
    document.documentElement.lang = currentLang === "en" ? "en" : "zh-CN";
    document.documentElement.dataset.lang = currentLang;

    root.querySelectorAll("[data-i18n]").forEach((el) => {
      el.textContent = t(el.dataset.i18n);
    });
    root.querySelectorAll("[data-i18n-html]").forEach((el) => {
      el.innerHTML = t(el.dataset.i18nHtml);
    });
    root.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      el.setAttribute("placeholder", t(el.dataset.i18nPlaceholder));
    });
    root.querySelectorAll("[data-i18n-title]").forEach((el) => {
      el.setAttribute("title", t(el.dataset.i18nTitle));
    });
    root.querySelectorAll("[data-i18n-aria]").forEach((el) => {
      el.setAttribute("aria-label", t(el.dataset.i18nAria));
    });
  }

  function setLang(lang, options = {}) {
    const normalized = lang === "en" ? "en" : "zh";
    const changed = normalized !== currentLang;
    currentLang = normalized;
    try {
      localStorage.setItem(STORAGE_KEY, currentLang);
    } catch (_) {}

    applyDOM(document);

    if (changed || options.forceNotify) {
      listeners.forEach((cb) => {
        try {
          cb(currentLang, options);
        } catch (_) {}
      });
    }
    return currentLang;
  }

  function toggleLang(options = {}) {
    return setLang(currentLang === "zh" ? "en" : "zh", options);
  }

  function getLang() {
    return currentLang;
  }

  function onChange(cb) {
    listeners.add(cb);
    return () => listeners.delete(cb);
  }

  function cardName(cardData) {
    if (!cardData) return "";
    return currentLang === "en" ? cardData.nameEn || cardData.name : cardData.name;
  }

  function cardKeywords(cardData, isReversed) {
    if (!cardData) return [];
    if (currentLang === "en") {
      return (isReversed ? cardData.reversedEn : cardData.uprightEn) || [];
    }
    return (isReversed ? cardData.reversed : cardData.upright) || [];
  }

  window.TarotI18n = {
    t,
    getLang,
    setLang,
    toggleLang,
    applyDOM,
    onChange,
    cardName,
    cardKeywords,
  };
})();
