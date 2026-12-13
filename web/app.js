(function () {
  const i18n = window.TarotI18n;

  const toastContainer = document.getElementById("toast-container");
  const drawer = document.getElementById("settings-drawer");
  const drawerBackdrop = document.getElementById("drawer-backdrop");
  const btnCloseDrawer = document.getElementById("btn-close-drawer");

  // Top-right floating controls
  const btnTopbarLang = document.getElementById("btn-topbar-lang");
  const btnTopbarCompanion = document.getElementById("btn-topbar-companion");
  const btnTopbarSettings = document.getElementById("btn-topbar-settings");

  // Language buttons inside drawer
  const btnLangZh = document.getElementById("btn-lang-zh");
  const btnLangEn = document.getElementById("btn-lang-en");

  // Window & Display controls
  const toggleBorderless = document.getElementById("toggle-borderless");
  const btnCompanionOpen = document.getElementById("btn-companion-open");
  const btnCompanionClose = document.getElementById("btn-companion-close");
  const inputGlowBrightness = document.getElementById("input-glow-brightness");
  const glowBrightnessPct = document.getElementById("glow-brightness-pct");
  const inputLocalUrl = document.getElementById("input-local-url");
  const btnCopyLocalUrl = document.getElementById("btn-copy-local-url");

  // Deck controls
  const deckModeText = document.getElementById("deck-mode-text");
  const btnShuffle = document.getElementById("btn-shuffle");
  const btnToggleArcana = document.getElementById("btn-toggle-arcana");
  const btnRecallCards = document.getElementById("btn-recall-cards");
  const btnClearAnnotations = document.getElementById("btn-clear-annotations");

  // Scale controls
  const inputCardScale = document.getElementById("input-card-scale");
  const cardScalePct = document.getElementById("card-scale-pct");
  const inputFontScale = document.getElementById("input-font-scale");
  const fontScalePct = document.getElementById("font-scale-pct");
  const btnResetScales = document.getElementById("btn-reset-scales");

  // Audio controls
  const btnMute = document.getElementById("btn-mute");
  const inputVolume = document.getElementById("input-volume");
  const volumePct = document.getElementById("volume-pct");

  // Optional Custom Source Monitor controls
  const monitorDot = document.getElementById("monitor-dot");
  const monitorStatusText = document.getElementById("monitor-status-text");
  const monitorDetailText = document.getElementById("monitor-detail-text");
  const inputMonitorUrl = document.getElementById("input-monitor-url");
  const inputMonitorInterval = document.getElementById("input-monitor-interval");
  const monitorIntervalVal = document.getElementById("monitor-interval-val");
  const toggleMonitorToast = document.getElementById("toggle-monitor-toast");
  const btnMonitorStart = document.getElementById("btn-monitor-start");
  const btnMonitorStop = document.getElementById("btn-monitor-stop");
  const btnMonitorFetch = document.getElementById("btn-monitor-fetch");
  const btnMonitorClear = document.getElementById("btn-monitor-clear");
  const monitorFeedList = document.getElementById("monitor-feed-list");

  const celestialCircleEl = document.getElementById("celestial-circle");

  let latestMonitorStatus = {
    state: "idle",
    url: "",
    protocol: "",
    detail: "",
    count: 0,
  };
  let monitorFeedItems = [];
  let isMajorOnlyMode = false;

  function showToast(text, durationMs = 2100) {
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = text;
    toastContainer.appendChild(el);
    requestAnimationFrame(() => el.classList.add("show"));
    let dismissed = false;
    const dismiss = () => {
      if (dismissed) return;
      dismissed = true;
      el.classList.remove("show");
      setTimeout(() => el.remove(), 320);
    };
    setTimeout(dismiss, durationMs);
    return dismiss;
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // ==================== WebSocket Reference (Declared Early for Sync) ====================
  let ws = null;
  let wsReconnectTimer = null;

  function sendWS(payload) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(JSON.stringify(payload));
      } catch (_) {}
    }
  }

  function sendCardsUpdate(cardsSnapshot) {
    sendWS({ type: "cards_update", cards: cardsSnapshot });
  }

  // ==================== Local URL Copy ====================
  if (inputLocalUrl) {
    inputLocalUrl.value = `${location.origin}/`;
  }
  if (btnCopyLocalUrl && inputLocalUrl) {
    btnCopyLocalUrl.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(inputLocalUrl.value);
        showToast(i18n.t("toast.urlCopied"));
      } catch (_) {
        inputLocalUrl.select();
        document.execCommand("copy");
        showToast(i18n.t("toast.urlCopied"));
      }
    });
  }

  // ==================== Initialize Engines ====================
  const cardsEngine = new window.TarotCardsEngine({
    tableLayer: document.getElementById("table-cards-layer"),
    fanLayer: document.getElementById("fan-layer"),
    onModeChange: (isMajorOnly) => {
      isMajorOnlyMode = Boolean(isMajorOnly);
      deckModeText.textContent = i18n.t(isMajorOnlyMode ? "deck.modeMajor" : "deck.modeFull");
      btnToggleArcana.classList.toggle("active", isMajorOnlyMode);
    },
    onToast: showToast,
    onCardsChange: (snapshot) => {
      sendCardsUpdate(snapshot);
    },
  });

  const annotationsEngine = new window.TableAnnotationsEngine({
    annotationsLayer: document.getElementById("annotations-layer"),
    onToast: showToast,
  });

  // Expose for debugging/automation
  window.tarotApp = { cardsEngine, annotationsEngine, showToast, toggleDrawer, i18n };

  // ==================== Settings Drawer & Top-Right UI ====================
  function toggleDrawer(forceOpen) {
    const isClosed = drawer.classList.contains("closed");
    const nextOpen = typeof forceOpen === "boolean" ? forceOpen : isClosed;
    drawer.classList.toggle("closed", !nextOpen);
    drawer.setAttribute("aria-hidden", String(!nextOpen));
    drawerBackdrop.classList.toggle("hidden", !nextOpen);
    document.body.classList.toggle("drawer-open", nextOpen);
  }

  btnCloseDrawer.addEventListener("click", () => toggleDrawer(false));
  drawerBackdrop.addEventListener("click", () => toggleDrawer(false));

  if (btnTopbarSettings) {
    btnTopbarSettings.addEventListener("click", () => toggleDrawer());
  }

  async function openCompanionWindow() {
    try {
      const resp = await fetch("/api/window/companion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "open" }),
      });
      const res = await resp.json();
      if (res.ok) {
        showToast(i18n.t(res.already_open ? "toast.companionPinned" : "toast.companionOpened"));
      } else {
        window.open("/companion", "tarot_companion", "width=430,height=740");
      }
    } catch (_) {
      window.open("/companion", "tarot_companion", "width=430,height=740");
    }
  }

  if (btnTopbarCompanion) {
    btnTopbarCompanion.addEventListener("click", openCompanionWindow);
  }

  // ==================== Language Switching & Cross-Window Sync ====================
  function syncDynamicLanguageUI() {
    const lang = i18n.getLang();
    document.title = i18n.t("app.title");

    if (btnLangZh) btnLangZh.classList.toggle("active", lang === "zh");
    if (btnLangEn) btnLangEn.classList.toggle("active", lang === "en");

    deckModeText.textContent = i18n.t(isMajorOnlyMode ? "deck.modeMajor" : "deck.modeFull");
    syncAudioUI();
    syncGlowBrightnessUI();
    renderMonitorStatus(latestMonitorStatus);
    renderMonitorFeed();

    cardsEngine.refreshLanguage();
    annotationsEngine.refreshLanguage();
  }

  function applyLanguageChange(nextLang, { broadcast = true, toast = true } = {}) {
    const resolved = i18n.setLang(nextLang, { forceNotify: true });
    syncDynamicLanguageUI();
    if (broadcast) {
      sendWS({ type: "language_change", lang: resolved });
      fetch("/api/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language: resolved }),
      }).catch(() => {});
    }
    if (toast) {
      showToast(i18n.t("toast.langSwitched"));
    }
  }

  if (btnTopbarLang) {
    btnTopbarLang.addEventListener("click", () => {
      const next = i18n.getLang() === "zh" ? "en" : "zh";
      applyLanguageChange(next, { broadcast: true, toast: true });
    });
  }

  if (btnLangZh) {
    btnLangZh.addEventListener("click", () => {
      if (i18n.getLang() !== "zh") {
        applyLanguageChange("zh", { broadcast: true, toast: true });
      }
    });
  }

  if (btnLangEn) {
    btnLangEn.addEventListener("click", () => {
      if (i18n.getLang() !== "en") {
        applyLanguageChange("en", { broadcast: true, toast: true });
      }
    });
  }

  window.addEventListener("storage", (e) => {
    if (e.key === "starlight_tarot_lang" && (e.newValue === "zh" || e.newValue === "en")) {
      if (e.newValue !== i18n.getLang()) {
        applyLanguageChange(e.newValue, { broadcast: false, toast: false });
      }
    }
  });

  // ==================== Global Keyboard Shortcuts ====================
  let ctrlAltConsumed = false;

  window.addEventListener(
    "keydown",
    (e) => {
      if (e.ctrlKey && e.altKey && (e.key === "Control" || e.key === "Alt")) {
        e.preventDefault();
        e.stopPropagation();
        if (!ctrlAltConsumed && !e.repeat) {
          ctrlAltConsumed = true;
          toggleDrawer();
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && !e.altKey) {
        const keyLower = (e.key || "").toLowerCase();
        if (e.code === "KeyR" || keyLower === "r") {
          e.preventDefault();
          e.stopPropagation();
          window.tarotAudio.ensureContext();
          cardsEngine.shuffleDeck();
          return;
        }
        if (e.code === "KeyS" || keyLower === "s") {
          e.preventDefault();
          e.stopPropagation();
          window.tarotAudio.ensureContext();
          cardsEngine.toggleArcanaMode();
          return;
        }
      }

      if (e.key === "Escape" && !drawer.classList.contains("closed")) {
        toggleDrawer(false);
      }
    },
    { capture: true }
  );

  window.addEventListener("keyup", (e) => {
    if (e.key === "Control" || e.key === "Alt" || !e.ctrlKey || !e.altKey) {
      ctrlAltConsumed = false;
    }
  });

  window.addEventListener("blur", () => {
    ctrlAltConsumed = false;
  });

  // ==================== Scale Controls ====================
  function loadSavedScale(key, min, max) {
    const raw = parseFloat(localStorage.getItem(key) ?? "1");
    if (Number.isNaN(raw)) return 1;
    return Math.max(min, Math.min(max, raw));
  }

  let cardScale = loadSavedScale("tarot_card_scale", 1.0, 1.65);
  let fontScale = loadSavedScale("tarot_font_scale", 1.0, 1.65);

  function applyScales(save = true) {
    const rootStyle = document.documentElement.style;
    rootStyle.setProperty("--card-scale", cardScale.toFixed(2));
    rootStyle.setProperty("--font-scale", fontScale.toFixed(2));

    inputCardScale.value = String(Math.round(cardScale * 100));
    cardScalePct.textContent = `${Math.round(cardScale * 100)}%`;
    inputFontScale.value = String(Math.round(fontScale * 100));
    fontScalePct.textContent = `${Math.round(fontScale * 100)}%`;

    cardsEngine.setCardScale(cardScale);

    if (save) {
      localStorage.setItem("tarot_card_scale", String(cardScale));
      localStorage.setItem("tarot_font_scale", String(fontScale));
    }
  }
  applyScales(false);

  inputCardScale.addEventListener("input", () => {
    cardScale = Number(inputCardScale.value) / 100;
    applyScales(true);
  });

  inputFontScale.addEventListener("input", () => {
    fontScale = Number(inputFontScale.value) / 100;
    applyScales(true);
  });

  btnResetScales.addEventListener("click", () => {
    cardScale = 1.0;
    fontScale = 1.0;
    applyScales(true);
    showToast(i18n.t("toast.scalesReset"));
  });

  // ==================== Borderless Fullscreen & Companion Window ====================
  async function syncBorderlessToBackend(enabled) {
    try {
      await fetch("/api/window/borderless", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled }),
      });
    } catch (_) {}
  }

  async function requestFullscreenWithTimeout(el, timeoutMs = 1500) {
    const req = el.requestFullscreen
      ? el.requestFullscreen({ navigationUI: "hide" })
      : el.webkitRequestFullscreen
      ? Promise.resolve(el.webkitRequestFullscreen())
      : Promise.reject(new Error("Fullscreen API unavailable"));
    return Promise.race([
      Promise.resolve(req),
      new Promise((_, reject) => setTimeout(() => reject(new Error("Fullscreen timeout")), timeoutMs)),
    ]);
  }

  async function setBorderlessMode(enabled) {
    try {
      if (enabled) {
        if (!document.fullscreenElement) {
          await requestFullscreenWithTimeout(document.documentElement, 1500);
        }
        const isNowFs = Boolean(document.fullscreenElement);
        toggleBorderless.checked = isNowFs;
        await syncBorderlessToBackend(isNowFs);
        showToast(i18n.t(isNowFs ? "toast.fsEntered" : "toast.fsUnsupported"));
      } else {
        if (document.fullscreenElement) {
          if (document.exitFullscreen) {
            await document.exitFullscreen();
          } else if (document.webkitExitFullscreen) {
            await document.webkitExitFullscreen();
          }
        }
        toggleBorderless.checked = false;
        await syncBorderlessToBackend(false);
        showToast(i18n.t("toast.fsExited"));
      }
    } catch (_) {
      toggleBorderless.checked = Boolean(document.fullscreenElement);
      await syncBorderlessToBackend(toggleBorderless.checked);
      showToast(i18n.t("toast.fsFailed"));
    }
  }

  toggleBorderless.addEventListener("change", () => {
    setBorderlessMode(toggleBorderless.checked);
  });

  document.addEventListener("fullscreenchange", () => {
    const isFs = Boolean(document.fullscreenElement);
    toggleBorderless.checked = isFs;
    syncBorderlessToBackend(isFs);
    try {
      if (isFs && navigator.keyboard && navigator.keyboard.lock) {
        navigator.keyboard.lock(["KeyT", "KeyR", "KeyS"]).catch(() => {});
      } else if (!isFs && navigator.keyboard && navigator.keyboard.unlock) {
        navigator.keyboard.unlock();
      }
    } catch (_) {}
    setTimeout(() => {
      window.dispatchEvent(new Event("resize"));
    }, 60);
  });

  btnCompanionOpen.addEventListener("click", openCompanionWindow);

  btnCompanionClose.addEventListener("click", async () => {
    try {
      await fetch("/api/window/companion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "close" }),
      });
      showToast(i18n.t("toast.companionClosed"));
    } catch (_) {}
  });

  // ==================== Deck & Audio Controls ====================
  btnShuffle.addEventListener("click", () => {
    window.tarotAudio.ensureContext();
    cardsEngine.shuffleDeck();
  });

  btnToggleArcana.addEventListener("click", () => {
    window.tarotAudio.ensureContext();
    cardsEngine.toggleArcanaMode();
  });

  btnRecallCards.addEventListener("click", () => cardsEngine.recallAllTableCards());
  if (btnClearAnnotations) {
    btnClearAnnotations.addEventListener("click", () => annotationsEngine.clearAllAnnotations());
  }

  function syncAudioUI() {
    const muted = window.tarotAudio.muted;
    const vol = Math.round(window.tarotAudio.volume * 100);
    btnMute.textContent = i18n.t(muted ? "audio.muted" : "audio.on");
    btnMute.classList.toggle("muted", muted);
    inputVolume.value = String(vol);
    volumePct.textContent = `${vol}%`;
  }

  btnMute.addEventListener("click", () => {
    window.tarotAudio.ensureContext();
    window.tarotAudio.setMuted(!window.tarotAudio.muted);
    syncAudioUI();
  });

  inputVolume.addEventListener("input", () => {
    const v = Number(inputVolume.value) / 100;
    window.tarotAudio.ensureContext();
    window.tarotAudio.setMuted(false);
    window.tarotAudio.setVolume(v);
    syncAudioUI();
  });

  // ==================== Audio Glow Brightness Control ====================
  let glowBrightness = parseFloat(localStorage.getItem("tarot_glow_brightness") ?? "1.0");
  if (Number.isNaN(glowBrightness)) glowBrightness = 1.0;
  glowBrightness = Math.max(0, Math.min(2.0, glowBrightness));

  function syncGlowBrightnessUI() {
    const pct = Math.round(glowBrightness * 100);
    inputGlowBrightness.value = String(pct);
    glowBrightnessPct.textContent = pct === 0 ? i18n.t("window.glowOff") : `${pct}%`;
  }

  inputGlowBrightness.addEventListener("input", () => {
    glowBrightness = Number(inputGlowBrightness.value) / 100;
    localStorage.setItem("tarot_glow_brightness", String(glowBrightness));
    syncGlowBrightnessUI();
  });

  // ==================== Optional Custom Source Monitor ====================
  let monitorToastEnabled = localStorage.getItem("starlight_monitor_toast") !== "0";
  if (toggleMonitorToast) {
    toggleMonitorToast.checked = monitorToastEnabled;
    toggleMonitorToast.addEventListener("change", () => {
      monitorToastEnabled = toggleMonitorToast.checked;
      localStorage.setItem("starlight_monitor_toast", monitorToastEnabled ? "1" : "0");
    });
  }

  if (inputMonitorInterval && monitorIntervalVal) {
    inputMonitorInterval.addEventListener("input", () => {
      monitorIntervalVal.textContent = `${inputMonitorInterval.value}s`;
    });
  }

  function renderMonitorStatus(st) {
    if (!st) return;
    latestMonitorStatus = st;

    monitorDot.classList.remove("connecting", "connected", "error");
    let statusLabel = i18n.t("monitor.statusIdle");
    if (st.state === "connecting") {
      monitorDot.classList.add("connecting");
      statusLabel = i18n.t("monitor.statusConnecting");
    } else if (st.state === "connected") {
      monitorDot.classList.add("connected");
      const proto = st.protocol ? ` (${st.protocol.toUpperCase()})` : "";
      statusLabel = `${i18n.t("monitor.statusConnected")}${proto}`;
    } else if (st.state === "error") {
      monitorDot.classList.add("error");
      statusLabel = i18n.t("monitor.statusError");
    }

    monitorStatusText.textContent = statusLabel;
    if (st.state === "idle" && !st.detail) {
      monitorDetailText.textContent = i18n.t("monitor.detailIdle");
    } else {
      const parts = [];
      if (st.url) parts.push(st.url);
      if (st.detail) parts.push(st.detail);
      monitorDetailText.textContent = parts.join(" · ") || i18n.t("monitor.detailIdle");
    }
  }

  function renderMonitorFeed() {
    if (!monitorFeedList) return;
    if (!monitorFeedItems.length) {
      monitorFeedList.innerHTML = `<div class="empty-feed-hint">${escapeHtml(
        i18n.t("monitor.feedEmpty")
      )}</div>`;
      return;
    }
    monitorFeedList.innerHTML = monitorFeedItems
      .map(
        (item) => `
        <div class="monitor-feed-item">
          <div class="monitor-feed-head">
            <span>${escapeHtml(item.protocol ? item.protocol.toUpperCase() : "FEED")}</span>
            <span>${escapeHtml(item.time || "")}</span>
          </div>
          <div class="monitor-feed-body">${escapeHtml(item.summary || "")}</div>
        </div>
      `
      )
      .join("");
  }

  function pushMonitorEvent(ev, notify = true) {
    if (!ev) return;
    monitorFeedItems.unshift(ev);
    if (monitorFeedItems.length > 30) {
      monitorFeedItems = monitorFeedItems.slice(0, 30);
    }
    renderMonitorFeed();
    if (notify && monitorToastEnabled && ev.summary) {
      const clipped = ev.summary.length > 72 ? `${ev.summary.slice(0, 72)}…` : ev.summary;
      showToast(i18n.t("toast.monitorNewEvent", { summary: clipped }), 2600);
    }
  }

  if (btnMonitorStart) {
    btnMonitorStart.addEventListener("click", async () => {
      const url = (inputMonitorUrl.value || "").trim();
      const interval = Number(inputMonitorInterval.value) || 10;
      if (!url) {
        showToast(i18n.t("toast.monitorEmptyUrl"));
        return;
      }
      try {
        const resp = await fetch("/api/monitor/start", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url, interval }),
        });
        const res = await resp.json();
        if (res.ok) {
          if (res.status) renderMonitorStatus(res.status);
          showToast(i18n.t("toast.monitorStarted"));
        } else {
          showToast(i18n.t("toast.monitorFailed", { error: res.error || "Invalid URL" }));
        }
      } catch (err) {
        showToast(i18n.t("toast.monitorFailed", { error: err.message || "Network" }));
      }
    });
  }

  if (btnMonitorStop) {
    btnMonitorStop.addEventListener("click", async () => {
      try {
        const resp = await fetch("/api/monitor/stop", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ clear_url: !inputMonitorUrl.value.trim() }),
        });
        const res = await resp.json();
        if (res.status) renderMonitorStatus(res.status);
        showToast(i18n.t("toast.monitorStopped"));
      } catch (_) {}
    });
  }

  if (btnMonitorFetch) {
    btnMonitorFetch.addEventListener("click", async () => {
      const url = (inputMonitorUrl.value || "").trim();
      if (!url) {
        showToast(i18n.t("toast.monitorEmptyUrl"));
        return;
      }
      try {
        const resp = await fetch("/api/monitor/fetch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url }),
        });
        const res = await resp.json();
        if (res.ok) {
          if (res.status) renderMonitorStatus(res.status);
          showToast(i18n.t("toast.monitorFetched"));
        } else {
          showToast(i18n.t("toast.monitorFailed", { error: res.error || "Error" }));
        }
      } catch (err) {
        showToast(i18n.t("toast.monitorFailed", { error: err.message || "Network" }));
      }
    });
  }

  if (btnMonitorClear) {
    btnMonitorClear.addEventListener("click", () => {
      monitorFeedItems = [];
      renderMonitorFeed();
    });
  }

  // ==================== Load Initial Config ====================
  async function loadConfig() {
    try {
      const resp = await fetch("/api/config");
      const cfg = await resp.json();
      if (typeof cfg.monitor_url === "string" && inputMonitorUrl) {
        inputMonitorUrl.value = cfg.monitor_url;
      }
      if (typeof cfg.monitor_interval === "number" && inputMonitorInterval && monitorIntervalVal) {
        const clamped = Math.max(2, Math.min(60, Math.round(cfg.monitor_interval)));
        inputMonitorInterval.value = String(clamped);
        monitorIntervalVal.textContent = `${clamped}s`;
      }
      if (cfg.monitor_status) {
        renderMonitorStatus(cfg.monitor_status);
      }
      if (Array.isArray(cfg.monitor_history)) {
        monitorFeedItems = cfg.monitor_history.slice(0, 30);
        renderMonitorFeed();
      }
      // Only adopt server language if user hasn't set a local preference yet
      const hasLocalLang = Boolean(localStorage.getItem("starlight_tarot_lang"));
      if (!hasLocalLang && (cfg.language === "zh" || cfg.language === "en")) {
        applyLanguageChange(cfg.language, { broadcast: false, toast: false });
      }
    } catch (_) {}
    toggleBorderless.checked = Boolean(document.fullscreenElement);
  }

  // Apply initial DOM translations immediately before async config returns
  i18n.applyDOM(document);
  syncDynamicLanguageUI();
  loadConfig();

  // ==================== System Audio State + WebSocket Client ====================
  const sysAudio = { peak: 0, left: 0, right: 0, lastAt: 0 };

  function connectBackendWS() {
    if (wsReconnectTimer) {
      clearTimeout(wsReconnectTimer);
      wsReconnectTimer = null;
    }
    const proto = location.protocol === "https:" ? "wss" : "ws";
    ws = new WebSocket(`${proto}://${location.host}/ws`);

    ws.onopen = () => {
      sendCardsUpdate(cardsEngine.getTableCardsSnapshot());
    };

    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        if (msg.type === "audio") {
          sysAudio.peak = Number(msg.p) || 0;
          sysAudio.left = Number(msg.l) || sysAudio.peak;
          sysAudio.right = Number(msg.r) || sysAudio.peak;
          sysAudio.lastAt = performance.now();
        } else if (msg.type === "monitor_status" && msg.data) {
          renderMonitorStatus(msg.data);
        } else if (msg.type === "monitor_event" && msg.data) {
          pushMonitorEvent(msg.data, true);
        } else if (msg.type === "language_init" && (msg.lang === "zh" || msg.lang === "en")) {
          const hasLocal = Boolean(localStorage.getItem("starlight_tarot_lang"));
          if ((msg.explicit || !hasLocal) && msg.lang !== i18n.getLang()) {
            applyLanguageChange(msg.lang, { broadcast: false, toast: false });
          } else if (hasLocal && !msg.explicit) {
            sendWS({ type: "language_change", lang: i18n.getLang() });
          }
        } else if (msg.type === "language_change" && (msg.lang === "zh" || msg.lang === "en")) {
          if (msg.lang !== i18n.getLang()) {
            applyLanguageChange(msg.lang, { broadcast: false, toast: false });
          }
        }
      } catch (_) {}
    };

    ws.onclose = () => {
      wsReconnectTimer = setTimeout(connectBackendWS, 2500);
    };

    ws.onerror = () => {
      try {
        ws.close();
      } catch (_) {}
    };
  }
  connectBackendWS();

  // ==================== Audio-Reactive Celestial Circle + Ambient Stardust ====================
  function initAmbientAndAudioVisuals() {
    const canvas = document.getElementById("ambient-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let W = 0;
    let H = 0;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.floor(W * dpr);
      canvas.height = Math.floor(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener("resize", resize);

    const motes = Array.from({ length: 36 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      r: 0.9 + Math.random() * 1.9,
      vx: (Math.random() - 0.5) * 0.16,
      vy: -0.08 - Math.random() * 0.22,
      phase: Math.random() * Math.PI * 2,
      speed: 0.012 + Math.random() * 0.018,
    }));

    const ripples = [];
    const RAY_COUNT = 36;
    const raySeeds = Array.from({ length: RAY_COUNT }, (_, i) => ({
      angle: (Math.PI * 2 * i) / RAY_COUNT,
      phase: Math.random() * Math.PI * 2,
      speed: 0.025 + Math.random() * 0.035,
      weight: 0.65 + (i % 3 === 0 ? 0.5 : Math.random() * 0.35),
    }));

    let smoothEnergy = 0;
    let smoothLeft = 0;
    let smoothRight = 0;
    let prevEnergy = 0;
    let lastRippleAt = 0;
    let timePhase = 0;

    function draw() {
      ctx.clearRect(0, 0, W, H);
      timePhase += 0.016;

      const now = performance.now();
      const sysFresh = now - sysAudio.lastAt < 450;
      const rawSys = sysFresh ? sysAudio.peak : 0;
      const rawLocal = window.tarotAudio.getLocalPeakLevel();
      const rawPeak = Math.max(rawSys, rawLocal * 0.85);
      const rawLeft = Math.max(sysFresh ? sysAudio.left : 0, rawLocal * 0.85);
      const rawRight = Math.max(sysFresh ? sysAudio.right : 0, rawLocal * 0.85);

      const shaped = Math.pow(Math.min(1, rawPeak * 1.35), 0.72);
      const shapedL = Math.pow(Math.min(1, rawLeft * 1.35), 0.72);
      const shapedR = Math.pow(Math.min(1, rawRight * 1.35), 0.72);

      smoothEnergy += (shaped - smoothEnergy) * (shaped > smoothEnergy ? 0.34 : 0.09);
      smoothLeft += (shapedL - smoothLeft) * (shapedL > smoothLeft ? 0.34 : 0.09);
      smoothRight += (shapedR - smoothRight) * (shapedR > smoothRight ? 0.34 : 0.09);

      const effectiveGlow = smoothEnergy * glowBrightness;

      if (celestialCircleEl) {
        celestialCircleEl.style.setProperty(
          "--audio-glow",
          Math.min(1.8, effectiveGlow).toFixed(3)
        );
      }

      const cx = W * 0.5;
      const cy = H * 0.43;
      const svgSize = Math.min(Math.min(W, H) * 0.74, 680);
      const circleR = svgSize * (340 / 800);

      const delta = smoothEnergy - prevEnergy;
      prevEnergy = smoothEnergy;
      if (
        glowBrightness > 0.02 &&
        delta > 0.045 &&
        smoothEnergy > 0.14 &&
        now - lastRippleAt > 240
      ) {
        lastRippleAt = now;
        ripples.push({
          radius: circleR,
          speed: 1.8 + smoothEnergy * 3.2,
          alpha: Math.min(0.75, (0.28 + smoothEnergy * 0.45) * glowBrightness),
          width: 1.6 + smoothEnergy * 2.6,
        });
      }

      if (effectiveGlow > 0.01) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";

        const outerHaloR = circleR * (1.28 + Math.min(0.65, effectiveGlow * 0.52));
        const haloGrad = ctx.createRadialGradient(cx, cy, circleR * 0.62, cx, cy, outerHaloR);
        const rimAlpha = Math.min(0.55, effectiveGlow * 0.34);
        haloGrad.addColorStop(0, "rgba(244, 212, 138, 0)");
        haloGrad.addColorStop(0.56, `rgba(244, 208, 128, ${(rimAlpha * 0.95).toFixed(3)})`);
        haloGrad.addColorStop(0.74, `rgba(196, 146, 245, ${(rimAlpha * 0.42).toFixed(3)})`);
        haloGrad.addColorStop(1, "rgba(244, 208, 128, 0)");

        ctx.fillStyle = haloGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, outerHaloR, 0, Math.PI * 2);
        ctx.fill();

        const slowRot = timePhase * 0.12;
        for (let i = 0; i < RAY_COUNT; i++) {
          const rs = raySeeds[i];
          const ang = rs.angle + slowRot;
          const cosA = Math.cos(ang);
          const sinA = Math.sin(ang);
          const sideEnergy = cosA < 0 ? smoothLeft : smoothRight;
          const wave = 0.55 + 0.45 * Math.sin(timePhase * 4.2 + rs.phase);
          const rayEnergy = Math.min(1.6, sideEnergy * glowBrightness * rs.weight * (0.7 + wave * 0.5));
          if (rayEnergy < 0.025) continue;

          const startR = circleR * 0.96;
          const rayLen = circleR * (0.14 + rayEnergy * 0.58);
          const endR = startR + rayLen;
          const spread = 0.028 + rayEnergy * 0.022;

          const x1 = cx + Math.cos(ang - spread) * startR;
          const y1 = cy + Math.sin(ang - spread) * startR;
          const x2 = cx + Math.cos(ang + spread) * startR;
          const y2 = cy + Math.sin(ang + spread) * startR;
          const tipX = cx + cosA * endR;
          const tipY = cy + sinA * endR;

          const rayGrad = ctx.createLinearGradient(
            cx + cosA * startR,
            cy + sinA * startR,
            tipX,
            tipY
          );
          const a0 = Math.min(0.42, rayEnergy * 0.24);
          rayGrad.addColorStop(0, `rgba(255, 226, 154, ${a0.toFixed(3)})`);
          rayGrad.addColorStop(0.55, `rgba(235, 190, 118, ${(a0 * 0.45).toFixed(3)})`);
          rayGrad.addColorStop(1, "rgba(235, 190, 118, 0)");

          ctx.fillStyle = rayGrad;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(tipX, tipY);
          ctx.lineTo(x2, y2);
          ctx.closePath();
          ctx.fill();
        }

        const ringAlpha = Math.min(0.7, effectiveGlow * 0.48);
        ctx.strokeStyle = `rgba(255, 232, 174, ${ringAlpha.toFixed(3)})`;
        ctx.lineWidth = 1.5 + Math.min(4.5, effectiveGlow * 3.2);
        ctx.beginPath();
        ctx.arc(cx, cy, circleR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.restore();
      }

      if (ripples.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        for (let i = ripples.length - 1; i >= 0; i--) {
          const rp = ripples[i];
          rp.radius += rp.speed;
          rp.alpha *= 0.955;
          if (rp.alpha < 0.008 || rp.radius > Math.max(W, H) * 0.8) {
            ripples.splice(i, 1);
            continue;
          }
          ctx.strokeStyle = `rgba(248, 218, 146, ${rp.alpha.toFixed(3)})`;
          ctx.lineWidth = rp.width;
          ctx.beginPath();
          ctx.arc(cx, cy, rp.radius, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      const moteBoost = 1 + Math.min(1.2, effectiveGlow * 0.8);
      for (const m of motes) {
        m.x += m.vx + Math.sin(m.phase * 0.7) * 0.08;
        m.y += m.vy * (1 + smoothEnergy * 0.9);
        m.phase += m.speed;

        if (m.y < -12) {
          m.y = H + 12;
          m.x = Math.random() * W;
        }
        if (m.x < -12) m.x = W + 12;
        if (m.x > W + 12) m.x = -12;

        const alpha = Math.min(0.9, (0.16 + (Math.sin(m.phase) * 0.5 + 0.5) * 0.36) * moteBoost);
        const rad = m.r * (3.2 + Math.min(1.6, effectiveGlow * 1.1));
        const grad = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, rad);
        grad.addColorStop(0, `rgba(255, 232, 174, ${alpha.toFixed(3)})`);
        grad.addColorStop(0.5, `rgba(229, 193, 123, ${(alpha * 0.4).toFixed(3)})`);
        grad.addColorStop(1, "rgba(229, 193, 123, 0)");

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(m.x, m.y, rad, 0, Math.PI * 2);
        ctx.fill();
      }

      requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  }
  initAmbientAndAudioVisuals();
})();
