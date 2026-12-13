(function () {
  const i18n = window.TarotI18n;

  const counterEl = document.getElementById("comp-counter");
  const btnCompLang = document.getElementById("btn-comp-lang");
  const btnPin = document.getElementById("btn-pin");
  const btnPeek = document.getElementById("btn-peek");
  const inputFontSize = document.getElementById("input-font-size");
  const fontSizeVal = document.getElementById("font-size-val");
  const inputOpacity = document.getElementById("input-opacity");
  const opacityVal = document.getElementById("opacity-val");

  const emptyState = document.getElementById("empty-state");
  const spreadAnalysisEl = document.getElementById("spread-analysis");
  const cardsLoreListEl = document.getElementById("cards-lore-list");

  const deckById = new Map((window.TAROT_DECK_DATA || []).map((c) => [c.id, c]));

  let latestCards = [];
  let peekHidden = false;
  let isPinned = true;
  let ws = null;
  let reconnectTimer = null;

  // ==================== Font Size Scale ====================
  let compFontScale = parseFloat(localStorage.getItem("tarot_companion_font_scale") ?? "1.0");
  if (Number.isNaN(compFontScale)) compFontScale = 1.0;
  compFontScale = Math.max(0.85, Math.min(1.6, compFontScale));

  function applyCompFontScale(save = true) {
    document.documentElement.style.setProperty("--comp-font-scale", compFontScale.toFixed(2));
    const pct = Math.round(compFontScale * 100);
    if (inputFontSize) inputFontSize.value = String(pct);
    if (fontSizeVal) fontSizeVal.textContent = `${pct}%`;
    if (save) {
      localStorage.setItem("tarot_companion_font_scale", String(compFontScale));
    }
  }
  applyCompFontScale(false);

  if (inputFontSize) {
    inputFontSize.addEventListener("input", () => {
      compFontScale = Number(inputFontSize.value) / 100;
      applyCompFontScale(true);
    });
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function syncControlLabels() {
    document.title = i18n.t("companion.docTitle");
    btnPeek.textContent = i18n.t(peekHidden ? "companion.peekUnflipped" : "companion.hideUnflipped");
    btnPin.textContent = i18n.t(isPinned ? "companion.pinned" : "companion.unpinned");
  }

  function enrichCard(c) {
    const base = deckById.get(c.id) || {};
    return {
      ...base,
      ...c,
      name: c.name || base.name || "",
      nameEn: c.nameEn || base.nameEn || c.name || "",
      upright: c.upright || base.upright || [],
      reversed: c.reversed || base.reversed || [],
      uprightEn: c.uprightEn || base.uprightEn || [],
      reversedEn: c.reversedEn || base.reversedEn || [],
    };
  }

  function render() {
    const lang = i18n.getLang();
    const useEn = lang === "en";
    const totalDrawn = latestCards.length;
    const revealedCount = latestCards.filter((c) => c.revealed).length;

    syncControlLabels();

    if (totalDrawn === 0) {
      counterEl.textContent = i18n.t("companion.waiting");
      emptyState.classList.remove("hidden");
      spreadAnalysisEl.classList.add("hidden");
      cardsLoreListEl.innerHTML = "";
      return;
    }

    counterEl.textContent = i18n.t("companion.counter", {
      total: totalDrawn,
      revealed: revealedCount,
    });
    emptyState.classList.add("hidden");

    const enrichedAll = latestCards.map(enrichCard);

    const visibleForAnalysis = enrichedAll
      .filter((c) => c.revealed || peekHidden)
      .map((c) => ({
        ...c,
        lore: window.TarotLore.getLore(c.id, lang),
      }));

    // 1. Spread Astrological & Elemental Interactions
    if (visibleForAnalysis.length >= 2) {
      const analysis = window.TarotLore.analyzeSpread(visibleForAnalysis, lang);
      const elemMeta = window.TarotLore.ELEMENT_META;

      const elemBarsHtml = ["火", "水", "风", "土"]
        .map((el) => {
          const m = elemMeta[el];
          const label = useEn ? m.labelEn : m.label;
          return `
            <div class="elem-pill">
              <div class="elem-pill-name" style="color:${m.color}">${escapeHtml(label)}</div>
              <div class="elem-pill-count">${analysis.counts[el]}</div>
            </div>
          `;
        })
        .join("");

      const overviewHtml = analysis.overviewTags
        .map((t) => `<div class="overview-tag tone-${t.tone}">${escapeHtml(t.text)}</div>`)
        .join("");

      const zodiacPrefix = i18n.t("companion.zodiacPrefix");
      const pairsHtml = analysis.pairs
        .map((p) => {
          const lines = [];
          lines.push(
            `<div class="rel-line"><span class="rel-badge tone-${p.elemRel.tone}">${escapeHtml(
              p.elemRel.label
            )}</span>${escapeHtml(p.elemRel.desc)}</div>`
          );
          if (p.zodiacRel) {
            lines.push(
              `<div class="rel-line"><span class="rel-badge tone-${p.zodiacRel.tone}">${escapeHtml(
                zodiacPrefix
              )} ${escapeHtml(p.zodiacRel.angle)}</span>${escapeHtml(p.zodiacRel.desc)}</div>`
            );
          }
          if (p.planetRel) {
            lines.push(
              `<div class="rel-line"><span class="rel-badge tone-${p.planetRel.tone}">${escapeHtml(
                p.planetRel.title
              )}</span>${escapeHtml(p.planetRel.desc)}</div>`
            );
          }
          return `
            <div class="pair-item">
              <div class="pair-head">
                <span>#${p.indexA} ${escapeHtml(p.nameA)}</span>
                <span style="opacity:0.6">×</span>
                <span>#${p.indexB} ${escapeHtml(p.nameB)}</span>
              </div>
              ${lines.join("")}
            </div>
          `;
        })
        .join("");

      spreadAnalysisEl.innerHTML = `
        <div class="analysis-title">${escapeHtml(i18n.t("companion.spreadTitle"))}</div>
        <div class="elem-bar-grid">${elemBarsHtml}</div>
        ${overviewHtml ? `<div class="overview-tags">${overviewHtml}</div>` : ""}
        ${pairsHtml ? `<div class="pair-list">${pairsHtml}</div>` : ""}
      `;
      spreadAnalysisEl.classList.remove("hidden");
    } else {
      spreadAnalysisEl.classList.add("hidden");
    }

    // 2. Individual Card Imagery Description & Encyclopedia Interpretation
    cardsLoreListEl.innerHTML = enrichedAll
      .map((c, idx) => {
        const showFull = c.revealed || peekHidden;
        if (!showFull) {
          return `
            <article class="lore-card unrevealed">
              <div class="lore-top">
                <div class="lore-thumb">
                  <img src="/assets/cards/card-back.png" alt="${escapeHtml(
                    i18n.t("companion.unrevealedAlt")
                  )}" />
                </div>
                <div class="lore-meta">
                  <div class="lore-title-row">
                    <span class="lore-index">#${idx + 1}</span>
                    <span class="lore-name">${escapeHtml(i18n.t("companion.unrevealedTitle"))}</span>
                  </div>
                  <div class="lore-block-text" style="color:var(--muted);">${escapeHtml(
                    i18n.t("companion.unrevealedHint")
                  )}</div>
                </div>
              </div>
            </article>
          `;
        }

        const lore = window.TarotLore.getLore(c.id, lang);
        const elemInfo = window.TarotLore.ELEMENT_META[lore.element] || {
          label: lore.element,
          labelEn: lore.element,
          color: "#dfb86c",
        };
        const elemLabel = useEn ? elemInfo.labelEn : elemInfo.label;
        const displayName = i18n.cardName(c);
        const orientText = i18n.t(c.isReversed ? "card.reversed" : "card.upright");
        const orientCls = c.isReversed ? "reversed" : "upright";
        const keywords = i18n.cardKeywords(c, c.isReversed);
        const detailLabel = i18n.t(
          c.isReversed ? "companion.reversedMeaningLabel" : "companion.uprightMeaningLabel"
        );
        const detailText = c.isReversed ? lore.reversedDetail : lore.uprightDetail;
        const hiddenNote = !c.revealed
          ? `<span class="orient-pill" style="background:rgba(255,255,255,0.08);color:#c7b8d8;">${escapeHtml(
              i18n.t("companion.peekBadge")
            )}</span>`
          : "";

        return `
          <article class="lore-card">
            <div class="lore-top">
              <div class="lore-thumb ${c.isReversed ? "reversed" : ""}">
                <img src="/assets/cards/${escapeHtml(c.file)}" alt="${escapeHtml(displayName)}" />
              </div>
              <div class="lore-meta">
                <div class="lore-title-row">
                  <span class="lore-index">#${idx + 1}</span>
                  <span class="lore-name">${escapeHtml(displayName)}</span>
                  <span class="orient-pill ${orientCls}">${escapeHtml(orientText)}</span>
                  ${hiddenNote}
                </div>
                <div class="astro-tags">
                  <span class="astro-tag" style="border-color:${elemInfo.color}66;color:${elemInfo.color}">${escapeHtml(
          elemLabel
        )}</span>
                  <span class="astro-tag">${escapeHtml(i18n.t("companion.astroPrefix"))}${escapeHtml(
          lore.astroLabel
        )}</span>
                </div>
                <div class="lore-keywords">${escapeHtml(keywords.join(" · "))}</div>
              </div>
            </div>
            <div class="lore-block">
              <div class="lore-block-label">${escapeHtml(i18n.t("companion.imageryLabel"))}</div>
              <div class="lore-block-text">${escapeHtml(lore.imagery)}</div>
            </div>
            <div class="lore-block meaning-block ${orientCls}">
              <div class="lore-block-label">${escapeHtml(detailLabel)}</div>
              <div class="lore-block-text">${escapeHtml(detailText)}</div>
            </div>
          </article>
        `;
      })
      .join("");
  }

  // ==================== Language Sync ====================
  function switchLanguage(nextLang, broadcast = true) {
    const resolved = i18n.setLang(nextLang, { forceNotify: true });
    render();
    if (broadcast && ws && ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(JSON.stringify({ type: "language_change", lang: resolved }));
      } catch (_) {}
    }
  }

  if (btnCompLang) {
    btnCompLang.addEventListener("click", () => {
      switchLanguage(i18n.getLang() === "zh" ? "en" : "zh", true);
    });
  }

  window.addEventListener("storage", (e) => {
    if (e.key === "starlight_tarot_lang" && (e.newValue === "zh" || e.newValue === "en")) {
      if (e.newValue !== i18n.getLang()) {
        switchLanguage(e.newValue, false);
      }
    }
  });

  // ==================== Controls ====================
  btnPeek.addEventListener("click", () => {
    peekHidden = !peekHidden;
    btnPeek.classList.toggle("active", peekHidden);
    render();
  });

  btnPin.addEventListener("click", async () => {
    isPinned = !isPinned;
    btnPin.classList.toggle("active", isPinned);
    syncControlLabels();
    try {
      await fetch("/api/window/companion_topmost", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topmost: isPinned }),
      });
    } catch (_) {}
  });

  inputOpacity.addEventListener("input", async () => {
    const pct = Number(inputOpacity.value);
    opacityVal.textContent = `${pct}%`;
    try {
      await fetch("/api/window/companion_opacity", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ opacity: pct / 100 }),
      });
    } catch (_) {}
  });

  // Apply initial i18n immediately
  i18n.applyDOM(document);
  render();

  // ==================== WebSocket Live Sync ====================
  function connectWS() {
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    const proto = location.protocol === "https:" ? "wss" : "ws";
    ws = new WebSocket(`${proto}://${location.host}/ws`);

    ws.onopen = () => {
      try {
        ws.send(JSON.stringify({ type: "companion_ready" }));
      } catch (_) {}
    };

    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        if (msg.type === "cards_update" && Array.isArray(msg.data)) {
          latestCards = msg.data;
          render();
        } else if (msg.type === "language_init" && (msg.lang === "zh" || msg.lang === "en")) {
          const hasLocal = Boolean(localStorage.getItem("starlight_tarot_lang"));
          if ((msg.explicit || !hasLocal) && msg.lang !== i18n.getLang()) {
            switchLanguage(msg.lang, false);
          }
        } else if (msg.type === "language_change" && (msg.lang === "zh" || msg.lang === "en")) {
          if (msg.lang !== i18n.getLang()) {
            switchLanguage(msg.lang, false);
          }
        } else if (msg.type === "window_state" && msg.data) {
          if (typeof msg.data.companion_topmost === "boolean") {
            isPinned = msg.data.companion_topmost;
            btnPin.classList.toggle("active", isPinned);
            syncControlLabels();
          }
          if (typeof msg.data.companion_opacity === "number") {
            const pct = Math.round(msg.data.companion_opacity * 100);
            inputOpacity.value = String(pct);
            opacityVal.textContent = `${pct}%`;
          }
        }
      } catch (_) {}
    };

    ws.onclose = () => {
      reconnectTimer = setTimeout(connectWS, 2000);
    };

    ws.onerror = () => {
      try {
        ws.close();
      } catch (_) {}
    };
  }
  connectWS();
})();
