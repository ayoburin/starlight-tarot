(function () {
  function cryptoRandomBool() {
    if (window.crypto && window.crypto.getRandomValues) {
      const arr = new Uint32Array(1);
      window.crypto.getRandomValues(arr);
      return (arr[0] & 1) === 1;
    }
    return Math.random() < 0.5;
  }

  function cryptoShuffle(list) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      let j;
      if (window.crypto && window.crypto.getRandomValues) {
        const r = new Uint32Array(1);
        window.crypto.getRandomValues(r);
        j = r[0] % (i + 1);
      } else {
        j = Math.floor(Math.random() * (i + 1));
      }
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function i18n() {
    return window.TarotI18n;
  }

  class TarotCardsEngine {
    constructor({ tableLayer, fanLayer, onModeChange, onToast, onCardsChange }) {
      this.tableLayer = tableLayer;
      this.fanLayer = fanLayer;
      this.onModeChange = onModeChange || (() => {});
      this.onToast = onToast || (() => {});
      this.onCardsChange = onCardsChange || (() => {});

      this.majorOnly = false;
      this.cardScale = 1.0;
      this.isAnimating = false;
      this.topTableZ = 100;
      this.hoveredFanCardId = null;
      this.hoveredCard = null;

      this.drag = null;
      this.cards = [];
      this.cardsById = new Map();
      this.fanOrder = [];

      this._initCards();
      this._bindGlobalEvents();
      this._layoutFanTargets(true);
      this._startLoop();
    }

    setCardScale(scale) {
      this.cardScale = clamp(Number(scale) || 1.0, 1.0, 2.0);
      this._layoutFanTargets(false);
      this._clampTableCards();
    }

    refreshLanguage() {
      const tr = i18n();
      const backAlt = tr.t("card.backAlt");
      for (const card of this.cards) {
        card.captionName.textContent = tr.cardName(card.data);
        if (card.backImg) card.backImg.alt = backAlt;
        if (card.frontImg) card.frontImg.alt = tr.cardName(card.data);
        this._updateCardOrientationVisual(card);
      }
    }

    _getSizes() {
      const W = window.innerWidth;
      const H = window.innerHeight;
      const s = this.cardScale;
      const cardW = clamp(W * 0.106, 128, 172) * s;
      const cardH = cardW * 1.7567;
      const fanW = clamp(W * 0.082, 104, 134) * s;
      const fanH = fanW * 1.7567;
      return { W, H, cardW, cardH, fanW, fanH };
    }

    getTableCardsSnapshot() {
      return this.cards
        .filter((c) => c.state === "table")
        .sort((a, b) => a.tx - b.tx)
        .map((c) => ({
          id: c.id,
          file: c.data.file,
          name: c.data.name,
          nameEn: c.data.nameEn,
          arcana: c.data.arcana,
          suit: c.data.suit,
          upright: c.data.upright,
          reversed: c.data.reversed,
          uprightEn: c.data.uprightEn,
          reversedEn: c.data.reversedEn,
          isReversed: c.isReversed,
          revealed: c.revealed,
          rot: Math.round(c.baseRot),
          x: Math.round(c.tx),
          y: Math.round(c.ty),
        }));
    }

    _notifyCardsChange() {
      this.onCardsChange(this.getTableCardsSnapshot());
    }

    _initCards() {
      const shuffled = cryptoShuffle(window.TAROT_DECK_DATA);
      shuffled.forEach((data, idx) => {
        const el = this._createCardDOM(data);
        this.fanLayer.appendChild(el);

        const card = {
          id: data.id,
          data,
          el,
          tiltWrap: el.querySelector(".card-tilt-wrap"),
          captionName: el.querySelector(".card-name-text"),
          captionOrient: el.querySelector(".card-orient-badge"),
          captionKeywords: el.querySelector(".card-keywords"),
          angleBadge: el.querySelector(".card-angle-badge"),
          backImg: el.querySelector(".card-face-back img"),
          frontImg: el.querySelector(".card-face-front img"),

          state: "fan", // 'fan' | 'table' | 'extracted'
          revealed: false,
          isReversed: false,

          x: window.innerWidth / 2,
          y: window.innerHeight + 180,
          rot: 0,
          baseRot: 0,
          wheelAccum: 0,
          angleBadgeTimer: null,
          scale: 1,
          opacity: 1,

          tx: window.innerWidth / 2,
          ty: window.innerHeight + 180,
          trot: 0,
          tscale: 1,
          topacity: 1,
          lerpSpeed: 0.16,

          tiltX: 0,
          tiltY: 0,
          ttiltX: 0,
          ttiltY: 0,
          mx: 50,
          my: 50,
          tmx: 50,
          tmy: 50,
          glare: 0,
          tglare: 0,
          hoverScale: 1,
          thoverScale: 1,

          zIndex: idx + 1,
          slotX: 0,
          slotY: 0,
          slotRot: 0,
          baseFanX: 0,
          baseFanY: 0,
          baseFanRot: 0,
        };

        this.cards.push(card);
        this.cardsById.set(card.id, card);
        this.fanOrder.push(card);
        this._bindCardEvents(card);
      });
    }

    _createCardDOM(data) {
      const tr = i18n();
      const cardEl = document.createElement("div");
      cardEl.className = "tarot-card in-fan";
      cardEl.dataset.cardId = data.id;
      const displayName = tr.cardName(data);
      const uprightLabel = tr.t("card.upright");
      const keywords = tr.cardKeywords(data, false).join(" · ");
      const backAlt = tr.t("card.backAlt");

      cardEl.innerHTML = `
        <div class="card-caption">
          <div class="card-caption-inner">
            <div class="card-caption-main">
              <span class="card-name-text"></span>
              <span class="card-orient-badge upright"></span>
            </div>
            <div class="card-keywords"></div>
          </div>
        </div>
        <div class="card-angle-badge" aria-hidden="true">0°</div>
        <div class="card-tilt-wrap">
          <div class="card-flipper">
            <div class="card-face card-face-back">
              <img src="/assets/cards/card-back.png" alt="" draggable="false" />
              <div class="card-foil"></div>
              <div class="card-glare"></div>
              <div class="card-rim"></div>
            </div>
            <div class="card-face card-face-front">
              <img src="/assets/cards/${data.file}" alt="" loading="lazy" draggable="false" />
              <div class="card-foil"></div>
              <div class="card-glare"></div>
              <div class="card-rim"></div>
            </div>
          </div>
        </div>
      `;

      cardEl.querySelector(".card-name-text").textContent = displayName;
      cardEl.querySelector(".card-orient-badge").textContent = uprightLabel;
      cardEl.querySelector(".card-keywords").textContent = keywords;
      cardEl.querySelector(".card-face-back img").alt = backAlt;
      cardEl.querySelector(".card-face-front img").alt = displayName;

      return cardEl;
    }

    _updateCardOrientationVisual(card) {
      const tr = i18n();
      card.el.classList.toggle("is-reversed", card.isReversed);
      const orientText = tr.t(card.isReversed ? "card.reversed" : "card.upright");
      const keywords = tr.cardKeywords(card.data, card.isReversed);
      card.captionName.textContent = tr.cardName(card.data);
      card.captionOrient.textContent = orientText;
      card.captionOrient.className = `card-orient-badge ${card.isReversed ? "reversed" : "upright"}`;
      card.captionKeywords.textContent = keywords.join(" · ");
    }

    _bindCardEvents(card) {
      card.el.addEventListener("pointerenter", () => {
        if (this.drag || this.isAnimating) return;
        if (card.state === "table") {
          this._setCardHover(card, true);
        }
      });

      card.el.addEventListener("pointermove", (e) => {
        if (this.drag || this.isAnimating) return;
        if (card.state === "table") {
          this._updateTiltFromEvent(card, e);
        }
      });

      card.el.addEventListener("pointerleave", () => {
        if (this.drag && this.drag.card === card) return;
        if (card.state === "table") {
          this._setCardHover(card, false);
        }
      });

      card.el.addEventListener("pointerdown", (e) => {
        if (this.isAnimating) return;

        // Middle-click tabletop card -> quick reset tilt angle to 0°
        if (e.button === 1 && card.state === "table") {
          e.preventDefault();
          e.stopPropagation();
          this._resetCardRotation(card);
          return;
        }

        if (e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        window.tarotAudio.ensureContext();

        const { W, H, cardW, cardH, fanW, fanH } = this._getSizes();
        const curW = card.state === "fan" ? fanW : cardW;
        const curH = card.state === "fan" ? fanH : cardH;

        this.drag = {
          card,
          fromState: card.state,
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          lastX: e.clientX,
          lastY: e.clientY,
          vx: 0,
          moved: false,
          grabOffsetX: e.clientX - card.x,
          grabOffsetY: e.clientY - card.y,
          initW: curW,
          initH: curH,
          W,
          H,
        };

        try {
          card.el.setPointerCapture(e.pointerId);
        } catch (_) {}
      });

      // Mouse wheel over tabletop card -> rotate / tilt card angle smoothly
      card.el.addEventListener(
        "wheel",
        (e) => {
          if (card.state !== "table" || this.isAnimating) return;
          if (this.drag && this.drag.card !== card) return;
          e.preventDefault();
          e.stopPropagation();
          this._rotateCardByWheel(card, e);
        },
        { passive: false }
      );

      // Right-click tabletop card -> flip directly back to face-down
      card.el.addEventListener("contextmenu", (e) => {
        if (card.state !== "table") return;
        e.preventDefault();
        e.stopPropagation();
        window.tarotAudio.ensureContext();
        if (card.revealed) {
          card.revealed = false;
          card.el.classList.remove("revealed");
          card.scale = 1.06;
          card.tscale = 1;
          window.tarotAudio.playCardFlip();
          this._notifyCardsChange();
        }
      });
    }

    _updateFanHoverFromPointer(e) {
      if (this.drag || this.isAnimating) return;
      if (
        e.target &&
        e.target.closest &&
        e.target.closest(
          ".tarot-card.on-table, .table-annotation, .drawer, .drawer-backdrop, #top-right-controls"
        )
      ) {
        if (this.hoveredFanCardId) {
          const prev = this.cardsById.get(this.hoveredFanCardId);
          if (prev) this._clearTilt(prev);
          this.hoveredFanCardId = null;
          this._layoutFanTargets(false);
        }
        return;
      }

      const { fanW, fanH } = this._getSizes();
      const px = e.clientX;
      const py = e.clientY;

      let hitCard = null;
      if (this.hoveredFanCardId) {
        const cur = this.cardsById.get(this.hoveredFanCardId);
        if (cur && cur.state === "fan") {
          const rad = (-cur.rot * Math.PI) / 180;
          const dx = px - cur.x;
          const dy = py - cur.y;
          const lx = dx * Math.cos(rad) - dy * Math.sin(rad);
          const ly = dx * Math.sin(rad) + dy * Math.cos(rad);
          if (Math.abs(lx) <= fanW * 0.52 && ly >= -fanH * 0.54 && ly <= fanH * 0.52) {
            hitCard = cur;
          }
        }
      }

      let baseHit = null;
      for (let i = this.fanOrder.length - 1; i >= 0; i--) {
        const c = this.fanOrder[i];
        const rad = (-c.slotRot * Math.PI) / 180;
        const dx = px - c.slotX;
        const dy = py - c.slotY;
        const lx = dx * Math.cos(rad) - dy * Math.sin(rad);
        const ly = dx * Math.sin(rad) + dy * Math.cos(rad);
        if (Math.abs(lx) <= fanW * 0.5 && ly >= -fanH * 0.5 && ly <= fanH * 0.55) {
          baseHit = c;
          break;
        }
      }

      const nextCard = baseHit || hitCard;
      const nextId = nextCard ? nextCard.id : null;

      if (nextId !== this.hoveredFanCardId) {
        if (this.hoveredFanCardId) {
          const prev = this.cardsById.get(this.hoveredFanCardId);
          if (prev) this._clearTilt(prev);
        }
        this.hoveredFanCardId = nextId;
        if (nextCard) {
          nextCard.el.classList.add("is-hovered");
          nextCard.thoverScale = 1.08;
          window.tarotAudio.playHoverTick();
        }
        this._layoutFanTargets(false);
      }

      if (nextCard) {
        this._updateTiltFromEvent(nextCard, e);
      }
    }

    _bindGlobalEvents() {
      window.addEventListener("pointermove", (e) => {
        if (this.drag) {
          this._onDragMove(e);
          return;
        }
        this._updateFanHoverFromPointer(e);
      });

      document.addEventListener("mouseleave", () => {
        if (this.hoveredFanCardId) {
          const prev = this.cardsById.get(this.hoveredFanCardId);
          if (prev) this._clearTilt(prev);
          this.hoveredFanCardId = null;
          this._layoutFanTargets(false);
        }
      });

      window.addEventListener("pointerup", (e) => {
        if (!this.drag) return;
        this._onDragEnd(e);
      });

      window.addEventListener("pointercancel", (e) => {
        if (!this.drag) return;
        this._onDragEnd(e);
      });

      window.addEventListener(
        "wheel",
        (e) => {
          if (!this.drag || this.isAnimating) return;
          const card = this.drag.card;
          if (!card || card.state !== "table") return;
          e.preventDefault();
          this._rotateCardByWheel(card, e);
        },
        { passive: false }
      );

      window.addEventListener("resize", () => {
        this._layoutFanTargets(false);
        this._clampTableCards();
      });
    }

    _formatAngle(deg) {
      let norm = (((Math.round(deg) % 360) + 540) % 360) - 180;
      if (norm === -180) norm = 180;
      if (norm === 0) return "0°";
      return `${norm > 0 ? "+" : ""}${norm}°`;
    }

    _flashAngleBadge(card) {
      if (!card.angleBadge) return;
      card.angleBadge.textContent = this._formatAngle(card.baseRot);
      card.angleBadge.classList.add("visible");
      if (card.angleBadgeTimer) clearTimeout(card.angleBadgeTimer);
      card.angleBadgeTimer = setTimeout(() => {
        card.angleBadge.classList.remove("visible");
        card.angleBadgeTimer = null;
      }, 820);
    }

    _hideAngleBadge(card) {
      if (card.angleBadgeTimer) {
        clearTimeout(card.angleBadgeTimer);
        card.angleBadgeTimer = null;
      }
      if (card.angleBadge) {
        card.angleBadge.classList.remove("visible");
      }
    }

    _rotateCardByWheel(card, e) {
      const dy = e.deltaY || e.deltaX || 0;
      if (dy === 0) return;

      let steps = 0;
      if (Math.abs(dy) >= 40) {
        card.wheelAccum = 0;
        steps = Math.sign(dy);
      } else {
        card.wheelAccum += dy;
        if (Math.abs(card.wheelAccum) >= 35) {
          steps = Math.sign(card.wheelAccum);
          card.wheelAccum = 0;
        }
      }
      if (!steps) return;

      const degStep = e.shiftKey ? 15 : 5;
      card.baseRot += steps * degStep;
      if (this.drag && this.drag.card === card && this.drag.moved) {
        card.trot = card.baseRot + clamp(this.drag.vx * 0.75, -18, 18);
      } else {
        card.trot = card.baseRot;
      }
      card.lerpSpeed = 0.28;

      window.tarotAudio.ensureContext();
      window.tarotAudio.playHoverTick();
      this._flashAngleBadge(card);
    }

    _resetCardRotation(card) {
      card.baseRot = 0;
      card.wheelAccum = 0;
      card.trot = 0;
      card.lerpSpeed = 0.24;
      window.tarotAudio.ensureContext();
      window.tarotAudio.playHoverTick();
      this._flashAngleBadge(card);
    }

    _setCardHover(card, hovering) {
      if (hovering) {
        if (this.hoveredCard && this.hoveredCard !== card) {
          this._clearTilt(this.hoveredCard);
        }
        this.hoveredCard = card;
        card.el.classList.add("is-hovered");
        if (card.state === "table") {
          card.thoverScale = 1.045;
        }
      } else {
        this._clearTilt(card);
        if (this.hoveredCard === card) {
          this.hoveredCard = null;
        }
      }
    }

    _clearTilt(card) {
      card.el.classList.remove("is-hovered");
      card.ttiltX = 0;
      card.ttiltY = 0;
      card.tglare = 0;
      card.thoverScale = 1;
      card.tmx = 50;
      card.tmy = 50;
    }

    _updateTiltFromEvent(card, e) {
      const { cardW, cardH, fanW, fanH } = this._getSizes();
      const halfW = (card.state === "fan" ? fanW : cardW) * 0.5;
      const halfH = (card.state === "fan" ? fanH : cardH) * 0.5;
      if (halfW <= 0 || halfH <= 0) return;

      const rad = (-card.rot * Math.PI) / 180;
      const dx = e.clientX - card.x;
      const dy = e.clientY - card.y;
      const lx = dx * Math.cos(rad) - dy * Math.sin(rad);
      const ly = dx * Math.sin(rad) + dy * Math.cos(rad);
      const nx = clamp(lx / halfW, -1, 1);
      const ny = clamp(ly / halfH, -1, 1);

      const maxTiltY = card.state === "fan" ? 12 : 17;
      const maxTiltX = card.state === "fan" ? 10 : 15;

      card.ttiltY = nx * maxTiltY;
      card.ttiltX = -ny * maxTiltX;
      card.tmx = (nx + 1) * 50;
      card.tmy = (ny + 1) * 50;
      card.tglare = 0.78 + Math.min(0.22, Math.hypot(nx, ny) * 0.22);
    }

    _onDragMove(e) {
      const d = this.drag;
      const card = d.card;
      const dist = Math.hypot(e.clientX - d.startX, e.clientY - d.startY);

      if (!d.moved && dist > 6) {
        d.moved = true;
        card.el.classList.add("dragging");
        card.ttiltX = 0;
        card.ttiltY = 0;
        card.tglare = 0.35;

        if (d.fromState === "fan") {
          this._extractFromFanForDrag(card, e.clientX, e.clientY);
          d.grabOffsetX = 0;
          d.grabOffsetY = 0;
        } else {
          card.zIndex = ++this.topTableZ;
          card.el.style.zIndex = String(card.zIndex);
          card.tscale = 1.06;
        }
      }

      if (d.moved) {
        const dx = e.clientX - d.lastX;
        d.vx = lerp(d.vx, dx, 0.45);
        d.lastX = e.clientX;
        d.lastY = e.clientY;

        card.tx = e.clientX - d.grabOffsetX;
        card.ty = e.clientY - d.grabOffsetY;
        card.trot = card.baseRot + clamp(d.vx * 0.75, -18, 18);
        card.lerpSpeed = 0.42;
      }
    }

    _extractFromFanForDrag(card, clientX, clientY) {
      const idx = this.fanOrder.indexOf(card);
      if (idx !== -1) this.fanOrder.splice(idx, 1);

      if (this.hoveredFanCardId === card.id) {
        this.hoveredFanCardId = null;
      }

      card.state = "table";
      card.revealed = false;
      card.isReversed = cryptoRandomBool();
      card.baseRot = 0;
      card.wheelAccum = 0;
      this._hideAngleBadge(card);
      this._updateCardOrientationVisual(card);

      card.el.classList.remove("in-fan", "revealed");
      card.el.classList.add("on-table");
      this.tableLayer.appendChild(card.el);

      card.zIndex = ++this.topTableZ;
      card.el.style.zIndex = String(card.zIndex);
      card.tx = clientX;
      card.ty = clientY;
      card.trot = 0;
      card.tscale = 1.06;
      card.thoverScale = 1;

      window.tarotAudio.playCardDraw();
      this._layoutFanTargets(false);
    }

    _onDragEnd(e) {
      const d = this.drag;
      const card = d.card;
      this.drag = null;

      try {
        card.el.releasePointerCapture(d.pointerId);
      } catch (_) {}

      card.el.classList.remove("dragging");
      card.lerpSpeed = 0.18;

      if (!d.moved) {
        if (card.state === "table") {
          card.zIndex = ++this.topTableZ;
          card.el.style.zIndex = String(card.zIndex);
          if (!card.revealed) {
            this._revealCard(card);
          } else {
            card.scale = 1.05;
            card.tscale = 1;
          }
        }
        return;
      }

      const { W, H, cardW, cardH } = this._getSizes();
      if (e.clientY > H - 64) {
        this.returnCardToFan(card);
        return;
      }

      const minX = cardW * 0.54;
      const maxX = W - cardW * 0.54;
      const minY = cardH * 0.56 + 44;
      const maxY = H - cardH * 0.54 - 40;

      card.tx = clamp(card.tx, minX, maxX);
      card.ty = clamp(card.ty, minY, maxY);
      card.trot = card.baseRot;
      card.tscale = 1;
      card.tglare = 0;
      window.tarotAudio.playCardPlace();
      this._notifyCardsChange();
    }

    _revealCard(card) {
      if (card.revealed) return;
      card.revealed = true;
      card.el.classList.add("revealed");
      card.zIndex = ++this.topTableZ;
      card.el.style.zIndex = String(card.zIndex);

      card.scale = 1.1;
      card.tscale = 1;
      window.tarotAudio.playCardFlip();

      const burst = document.createElement("div");
      burst.className = "flip-burst";
      card.el.appendChild(burst);
      setTimeout(() => burst.remove(), 750);

      this._notifyCardsChange();
    }

    returnCardToFan(card, silent = false) {
      if (card.state !== "table") return;
      card.baseRot = 0;
      card.wheelAccum = 0;
      this._hideAngleBadge(card);
      if (this.majorOnly && card.data.arcana === "minor") {
        card.state = "extracted";
        card.revealed = false;
        card.el.classList.remove("on-table", "revealed");
        card.el.classList.add("in-fan");
        this.fanLayer.appendChild(card.el);
        card.tx = window.innerWidth + 240;
        card.ty = window.innerHeight * 0.55;
        card.topacity = 0;
        if (!silent) this._notifyCardsChange();
        return;
      }

      card.state = "fan";
      card.revealed = false;
      card.isReversed = false;
      card.el.classList.remove("on-table", "revealed", "is-reversed");
      card.el.classList.add("in-fan");
      this.fanLayer.appendChild(card.el);

      const insertAt = Math.floor(this.fanOrder.length / 2);
      this.fanOrder.splice(insertAt, 0, card);
      card.tscale = 1;
      if (!silent) {
        window.tarotAudio.playCardPlace();
        this._notifyCardsChange();
      }
      this._layoutFanTargets(false);
    }

    _layoutFanTargets(immediate = false) {
      const { W, H, fanW, fanH } = this._getSizes();
      const N = this.fanOrder.length;
      if (N === 0) return;

      const isCompact = N <= 24;
      const chord = Math.min(
        W - fanW * 1.4,
        isCompact ? Math.min(W * 0.64, N * 36 * this.cardScale) : Math.min(W * 0.8, 1340)
      );
      const halfChord = Math.max(80, chord / 2);
      const maxTiltDeg = isCompact ? Math.min(18, N * 0.9) : 24;
      const sag = Math.min(fanH * 0.27, isCompact ? 46 : 64);

      const centerX = W / 2;
      const apexY = H - fanH * 0.14;

      const hoveredIdx = this.hoveredFanCardId
        ? this.fanOrder.findIndex((c) => c.id === this.hoveredFanCardId)
        : -1;

      for (let i = 0; i < N; i++) {
        const card = this.fanOrder[i];
        const t = N === 1 ? 0 : (i / (N - 1)) * 2 - 1;
        const baseAngleDeg = t * maxTiltDeg;
        const baseX = centerX + t * halfChord;
        const baseY = apexY + t * t * sag;

        card.slotX = baseX;
        card.slotY = baseY;
        card.slotRot = baseAngleDeg;

        let x = baseX;
        let y = baseY;
        let angleDeg = baseAngleDeg;

        if (hoveredIdx !== -1) {
          const diff = i - hoveredIdx;
          if (diff === 0) {
            const rad = (baseAngleDeg * Math.PI) / 180;
            const peek = 58 * Math.min(1.3, this.cardScale);
            x += Math.sin(rad) * peek;
            y -= Math.cos(rad) * peek;
          } else {
            const absDiff = Math.abs(diff);
            if (absDiff <= 6) {
              const decay = Math.exp(-absDiff * 0.45);
              const shiftX = Math.sign(diff) * decay * (isCompact ? 34 : 26) * Math.min(1.25, this.cardScale);
              x += shiftX;
              angleDeg += Math.sign(diff) * decay * 2.4;
            }
          }
        }

        card.baseFanX = x;
        card.baseFanY = y;
        card.baseFanRot = angleDeg;

        card.tx = x;
        card.ty = y;
        card.trot = angleDeg;
        card.tscale = 1;
        card.topacity = 1;
        card.lerpSpeed = 0.2;

        const z = i === hoveredIdx ? 2500 : 10 + i;
        card.zIndex = z;
        card.el.style.zIndex = String(z);

        if (immediate) {
          card.x = x;
          card.y = y;
          card.rot = angleDeg;
          card.scale = 1;
          card.opacity = 1;
        }
      }
    }

    _clampTableCards() {
      const { W, H, cardW, cardH } = this._getSizes();
      for (const card of this.cards) {
        if (card.state !== "table") continue;
        card.tx = clamp(card.tx, cardW * 0.54, W - cardW * 0.54);
        card.ty = clamp(card.ty, cardH * 0.56 + 44, H - cardH * 0.54 - 40);
      }
    }

    async recallAllTableCards() {
      const onTable = this.cards.filter((c) => c.state === "table");
      if (!onTable.length) return;
      for (const card of onTable) {
        this.returnCardToFan(card, true);
      }
      window.tarotAudio.playCardPlace();
      this._notifyCardsChange();
      this.onToast(i18n().t("toast.cardsRecalled"));
    }

    async shuffleDeck() {
      if (this.isAnimating) return;
      this.isAnimating = true;
      this.hoveredFanCardId = null;
      this.hoveredCard = null;
      for (const c of this.cards) this._clearTilt(c);

      const { W, H, fanH } = this._getSizes();
      const cx = W / 2;
      const cy = H - fanH * 0.36;

      const activeCards = this.cards.filter(
        (c) => !this.majorOnly || c.data.arcana === "major"
      );

      for (const card of activeCards) {
        card.baseRot = 0;
        card.wheelAccum = 0;
        this._hideAngleBadge(card);
        if (card.state === "table") {
          card.state = "fan";
          card.revealed = false;
          card.isReversed = false;
          card.el.classList.remove("on-table", "revealed", "is-reversed");
          card.el.classList.add("in-fan");
          this.fanLayer.appendChild(card.el);
        }
        card.lerpSpeed = 0.22;
        card.tx = cx + (Math.random() - 0.5) * 8;
        card.ty = cy + (Math.random() - 0.5) * 6;
        card.trot = (Math.random() - 0.5) * 4;
        card.tscale = 1;
        card.topacity = 1;
      }
      this._notifyCardsChange();

      window.tarotAudio.playShuffleSequence();
      await this._sleep(320);

      const half = Math.floor(activeCards.length / 2);
      activeCards.forEach((card, i) => {
        const isLeft = i < half;
        card.lerpSpeed = 0.25;
        card.tx = cx + (isLeft ? -112 : 112) + (Math.random() - 0.5) * 14;
        card.ty = cy - 22 + (Math.random() - 0.5) * 14;
        card.trot = isLeft ? -14 + (Math.random() - 0.5) * 6 : 14 + (Math.random() - 0.5) * 6;
      });
      await this._sleep(310);

      const shuffledOrder = cryptoShuffle(activeCards);
      shuffledOrder.forEach((card, i) => {
        card.lerpSpeed = 0.24;
        card.tx = cx + ((i % 2 === 0 ? -1 : 1) * (18 + (i % 5) * 4));
        card.ty = cy - 42 - (i % 6) * 5;
        card.trot = (i % 2 === 0 ? -1 : 1) * (4 + (i % 4) * 1.5);
        card.el.style.zIndex = String(20 + i);
      });
      await this._sleep(270);

      shuffledOrder.forEach((card, i) => {
        card.lerpSpeed = 0.26;
        card.tx = cx + (Math.random() - 0.5) * 4;
        card.ty = cy - i * 0.15;
        card.trot = (Math.random() - 0.5) * 2;
      });
      await this._sleep(220);

      this.fanOrder = shuffledOrder;
      this._layoutFanTargets(false);
      await this._sleep(260);

      this.isAnimating = false;
      this.onToast(i18n().t(this.majorOnly ? "toast.shuffledMajor" : "toast.shuffledFull"));
    }

    async toggleArcanaMode() {
      if (this.isAnimating) return;
      this.isAnimating = true;
      this.hoveredFanCardId = null;
      this.hoveredCard = null;
      for (const c of this.cards) this._clearTilt(c);

      const { W, H } = this._getSizes();

      if (!this.majorOnly) {
        this.majorOnly = true;
        this.onModeChange(true);
        window.tarotAudio.playMinorExtract();

        const minorCards = this.cards.filter((c) => c.data.arcana === "minor");
        minorCards.forEach((card, idx) => {
          card.baseRot = 0;
          card.wheelAccum = 0;
          this._hideAngleBadge(card);
          card.el.classList.add("minor-extracting");
          if (card.state === "table") {
            card.revealed = false;
            card.el.classList.remove("on-table", "revealed", "is-reversed");
            card.el.classList.add("in-fan");
            this.fanLayer.appendChild(card.el);
          }
          card.state = "extracted";
          const delay = Math.min(idx * 6, 260);
          setTimeout(() => {
            card.lerpSpeed = 0.15;
            card.tx = card.x + (Math.random() - 0.5) * 28;
            card.ty = card.y - 165 - (idx % 5) * 14;
            card.trot = card.rot * 0.4 + (Math.random() - 0.5) * 10;
            card.el.style.zIndex = String(1800 + idx);
          }, delay);
        });
        this._notifyCardsChange();

        this.fanOrder = this.fanOrder.filter((c) => c.data.arcana === "major");
        await this._sleep(420);

        minorCards.forEach((card, idx) => {
          const delay = Math.min(idx * 4, 180);
          setTimeout(() => {
            card.lerpSpeed = 0.14;
            card.tx = W + 240;
            card.ty = H * 0.52 + (idx - minorCards.length / 2) * 1.4;
            card.trot = 26;
            card.topacity = 0;
          }, delay);
        });

        this._layoutFanTargets(false);
        await this._sleep(560);

        minorCards.forEach((c) => {
          c.el.classList.remove("minor-extracting");
          c.el.style.pointerEvents = "none";
        });

        this.isAnimating = false;
        this.onToast(i18n().t("toast.majorEnabled"));
      } else {
        this.majorOnly = false;
        this.onModeChange(false);
        window.tarotAudio.playMinorReturn();

        const minorCards = this.cards.filter((c) => c.data.arcana === "minor");
        minorCards.forEach((card, idx) => {
          card.state = "fan";
          card.revealed = false;
          card.isReversed = false;
          card.el.style.pointerEvents = "";
          card.el.classList.remove("on-table", "revealed", "is-reversed");
          card.el.classList.add("in-fan");
          this.fanLayer.appendChild(card.el);
          card.x = W + 220;
          card.y = H * 0.52 + (idx - minorCards.length / 2) * 1.5;
          card.rot = 24;
          card.opacity = 0;
          card.topacity = 1;
          card.lerpSpeed = 0.15;
        });

        const combined = cryptoShuffle([...this.fanOrder, ...minorCards]);
        this.fanOrder = combined;
        this._layoutFanTargets(false);

        await this._sleep(580);
        this.isAnimating = false;
        this.onToast(i18n().t("toast.fullRestored"));
      }
    }

    _sleep(ms) {
      return new Promise((resolve) => setTimeout(resolve, ms));
    }

    _startLoop() {
      const tick = () => {
        const { cardW, cardH } = this._getSizes();
        for (let i = 0; i < this.cards.length; i++) {
          const c = this.cards[i];
          const spd = c.lerpSpeed;

          c.x = lerp(c.x, c.tx, spd);
          c.y = lerp(c.y, c.ty, spd);
          c.rot = lerp(c.rot, c.trot, spd);
          c.scale = lerp(c.scale, c.tscale, 0.18);
          c.opacity = lerp(c.opacity, c.topacity, 0.16);

          c.tiltX = lerp(c.tiltX, c.ttiltX, 0.18);
          c.tiltY = lerp(c.tiltY, c.ttiltY, 0.18);
          c.mx = lerp(c.mx, c.tmx, 0.22);
          c.my = lerp(c.my, c.tmy, 0.22);
          c.glare = lerp(c.glare, c.tglare, 0.18);
          c.hoverScale = lerp(c.hoverScale, c.thoverScale, 0.18);

          if (c.state === "extracted" && c.opacity < 0.02) {
            c.el.style.visibility = "hidden";
            continue;
          } else if (c.el.style.visibility === "hidden") {
            c.el.style.visibility = "visible";
          }

          c.el.style.opacity = c.opacity.toFixed(3);
          c.el.style.transform = `translate3d(${c.x.toFixed(2)}px, ${c.y.toFixed(2)}px, 0) translate(-50%, -50%) rotate(${c.rot.toFixed(2)}deg) scale(${c.scale.toFixed(3)})`;

          if (c.state === "table") {
            const rad = (c.rot * Math.PI) / 180;
            const halfExtentY =
              cardW * 0.5 * Math.abs(Math.sin(rad)) +
              cardH * 0.5 * Math.abs(Math.cos(rad));
            c.el.style.setProperty("--card-rot", `${c.rot.toFixed(2)}deg`);
            c.el.style.setProperty("--caption-offset-y", `${halfExtentY.toFixed(1)}px`);
          }

          const tw = c.tiltWrap.style;
          tw.setProperty("--tilt-x", `${c.tiltX.toFixed(2)}deg`);
          tw.setProperty("--tilt-y", `${c.tiltY.toFixed(2)}deg`);
          tw.setProperty("--hover-scale", c.hoverScale.toFixed(3));
          tw.setProperty("--mx", `${c.mx.toFixed(1)}%`);
          tw.setProperty("--my", `${c.my.toFixed(1)}%`);
          tw.setProperty("--foil-x", `${(50 + (c.mx - 50) * 0.85).toFixed(1)}%`);
          tw.setProperty("--foil-y", `${(50 + (c.my - 50) * 0.85).toFixed(1)}%`);
          tw.setProperty("--glare-opacity", c.glare.toFixed(3));
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
  }

  window.TarotCardsEngine = TarotCardsEngine;
})();
