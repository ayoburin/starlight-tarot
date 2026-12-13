(function () {
  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function i18n() {
    return window.TarotI18n;
  }

  class TableAnnotationsEngine {
    constructor({ annotationsLayer, onToast }) {
      this.layer = annotationsLayer;
      this.onToast = onToast || (() => {});

      this.annotations = [];
      this.topZ = 500;
      this.selected = null;
      this.hovered = null;

      this.tKeyDown = false;
      this.placementMode = false;
      this.usedClickWhileHolding = false;
      this.drag = null;
      this._dismissPlacementToast = null;

      this._bindGlobalEvents();
    }

    refreshLanguage() {
      const placeholder = i18n().t("ann.placeholder");
      for (const ann of this.annotations) {
        if (ann.textEl) {
          ann.textEl.setAttribute("data-placeholder", placeholder);
        }
      }
    }

    _isOtherInputFocused() {
      const el = document.activeElement;
      if (!el || el === document.body) return false;
      if (el.closest && el.closest(".table-annotation")) return false;
      const tag = (el.tagName || "").toUpperCase();
      return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
    }

    _isDrawerOpen() {
      const drawer = document.getElementById("settings-drawer");
      return Boolean(drawer && !drawer.classList.contains("closed"));
    }

    setPlacementMode(active, showHint = false) {
      const next = Boolean(active);
      if (this.placementMode === next) return;
      this.placementMode = next;
      document.body.classList.toggle("annotation-placing", next);
      if (!next && typeof this._dismissPlacementToast === "function") {
        this._dismissPlacementToast();
        this._dismissPlacementToast = null;
      }
      if (next && showHint) {
        this._dismissPlacementToast = this.onToast(i18n().t("ann.placeHint"), 1800) || null;
      }
    }

    _select(ann) {
      if (this.selected === ann) return;
      if (this.selected) {
        this._exitEdit(this.selected, true);
        this.selected.el.classList.remove("is-selected");
      }
      this.selected = ann || null;
      if (this.selected) {
        this.selected.el.classList.add("is-selected");
        this._bringToFront(this.selected);
      }
    }

    _bringToFront(ann) {
      ann.zIndex = ++this.topZ;
      ann.el.style.zIndex = String(ann.zIndex);
    }

    _applyPosition(ann) {
      ann.el.style.transform = `translate3d(${ann.x.toFixed(1)}px, ${ann.y.toFixed(1)}px, 0)`;
    }

    _applyFontSize(ann) {
      ann.el.style.setProperty("--ann-size", `${ann.fontSize}px`);
      ann.sizePill.textContent = `${ann.fontSize}px`;
    }

    _flashSizePill(ann) {
      ann.sizePill.classList.add("visible");
      if (ann.sizeTimer) clearTimeout(ann.sizeTimer);
      ann.sizeTimer = setTimeout(() => {
        ann.sizePill.classList.remove("visible");
        ann.sizeTimer = null;
      }, 900);
    }

    _clampAnnotation(ann) {
      const W = window.innerWidth;
      const H = window.innerHeight;
      const w = Math.max(40, ann.el.offsetWidth || 80);
      const h = Math.max(24, ann.el.offsetHeight || 36);
      ann.x = clamp(ann.x, 8, Math.max(8, W - Math.min(w, W - 16) - 8));
      ann.y = clamp(ann.y, 8, Math.max(8, H - Math.min(h, H - 16) - 8));
      this._applyPosition(ann);
    }

    createAnnotation(clientX, clientY, initialText = "") {
      const el = document.createElement("div");
      el.className = "table-annotation entering";
      const id = `ann_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      el.dataset.annId = id;
      el.innerHTML = `
        <div class="ann-text" contenteditable="false" spellcheck="false"></div>
        <span class="ann-size-pill">24px</span>
      `;

      const textEl = el.querySelector(".ann-text");
      const sizePill = el.querySelector(".ann-size-pill");
      textEl.setAttribute("data-placeholder", i18n().t("ann.placeholder"));
      if (initialText) {
        textEl.textContent = initialText;
      }

      const defaultSize = 24;
      const ann = {
        id,
        el,
        textEl,
        sizePill,
        x: clamp(clientX - 10, 12, Math.max(12, window.innerWidth - 96)),
        y: clamp(clientY - 18, 12, Math.max(12, window.innerHeight - 44)),
        fontSize: defaultSize,
        zIndex: ++this.topZ,
        editing: false,
        removing: false,
        sizeTimer: null,
      };

      el.style.zIndex = String(ann.zIndex);
      this._applyFontSize(ann);
      this._applyPosition(ann);
      this.layer.appendChild(el);
      this.annotations.push(ann);

      setTimeout(() => el.classList.remove("entering"), 280);

      this._bindAnnotationEvents(ann);
      this._select(ann);
      this._enterEdit(ann, true);
      window.tarotAudio.ensureContext();
      window.tarotAudio.playMemoType();
      return ann;
    }

    _enterEdit(ann, moveCaretToEnd = true) {
      if (!ann || ann.removing) return;
      this._select(ann);
      ann.editing = true;
      ann.el.classList.add("is-editing");
      ann.textEl.setAttribute("contenteditable", "true");
      ann.textEl.focus();

      if (moveCaretToEnd) {
        try {
          const range = document.createRange();
          range.selectNodeContents(ann.textEl);
          range.collapse(false);
          const sel = window.getSelection();
          if (sel) {
            sel.removeAllRanges();
            sel.addRange(range);
          }
        } catch (_) {}
      }
    }

    _exitEdit(ann, removeIfEmpty = true) {
      if (!ann || ann.removing) return;
      if (!ann.editing && !removeIfEmpty) return;

      ann.editing = false;
      ann.el.classList.remove("is-editing");
      ann.textEl.setAttribute("contenteditable", "false");
      if (document.activeElement === ann.textEl) {
        ann.textEl.blur();
      }

      const cleanText = (ann.textEl.innerText || "").replace(/\u200B/g, "").trim();
      if (removeIfEmpty && !cleanText) {
        this.deleteAnnotation(ann, true);
      } else {
        this._clampAnnotation(ann);
      }
    }

    adjustSize(ann, deltaSteps) {
      if (!ann || ann.removing) return;
      const step = ann.fontSize >= 40 ? 4 : 2;
      const next = clamp(ann.fontSize + deltaSteps * step, 12, 96);
      if (next === ann.fontSize) {
        this._flashSizePill(ann);
        return;
      }
      ann.fontSize = next;
      this._applyFontSize(ann);
      this._flashSizePill(ann);
      this._clampAnnotation(ann);
    }

    deleteAnnotation(ann, silent = false) {
      if (!ann || ann.removing) return;
      ann.removing = true;
      if (ann.sizeTimer) {
        clearTimeout(ann.sizeTimer);
        ann.sizeTimer = null;
      }
      if (this.selected === ann) this.selected = null;
      if (this.hovered === ann) this.hovered = null;
      if (this.drag && this.drag.ann === ann) this.drag = null;

      if (!silent) {
        window.tarotAudio.ensureContext();
        window.tarotAudio.playMemoErase();
      }

      ann.el.classList.add("removing");
      setTimeout(() => {
        ann.el.remove();
        this.annotations = this.annotations.filter((item) => item !== ann);
      }, 180);
    }

    clearAllAnnotations() {
      const list = this.annotations.slice();
      if (!list.length) return;
      list.forEach((ann) => this.deleteAnnotation(ann, true));
      window.tarotAudio.playMemoErase();
      this.onToast(i18n().t("ann.cleared"));
    }

    getAnnotationsSnapshot() {
      return this.annotations
        .filter((a) => !a.removing)
        .map((a) => ({
          id: a.id,
          text: (a.textEl.innerText || "").trim(),
          x: Math.round(a.x),
          y: Math.round(a.y),
          fontSize: a.fontSize,
        }));
    }

    _bindAnnotationEvents(ann) {
      const { el, textEl } = ann;

      el.addEventListener("pointerenter", () => {
        if (!ann.removing) this.hovered = ann;
      });

      el.addEventListener("pointerleave", () => {
        if (this.hovered === ann) this.hovered = null;
      });

      el.addEventListener("pointerdown", (e) => {
        if (this.placementMode || ((e.ctrlKey || e.metaKey) && this.tKeyDown)) {
          return;
        }
        if (e.button !== 0) return;

        if (ann.editing && textEl.contains(e.target)) {
          e.stopPropagation();
          this._bringToFront(ann);
          return;
        }

        e.stopPropagation();
        this._select(ann);

        this.drag = {
          ann,
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          offsetX: e.clientX - ann.x,
          offsetY: e.clientY - ann.y,
          moved: false,
        };
        try {
          el.setPointerCapture(e.pointerId);
        } catch (_) {}
      });

      textEl.addEventListener("paste", (e) => {
        e.preventDefault();
        const plain = (e.clipboardData || window.clipboardData)?.getData("text/plain") || "";
        if (!plain) return;
        if (document.queryCommandSupported && document.queryCommandSupported("insertText")) {
          document.execCommand("insertText", false, plain);
        } else {
          const sel = window.getSelection();
          if (sel && sel.rangeCount > 0) {
            const range = sel.getRangeAt(0);
            range.deleteContents();
            range.insertNode(document.createTextNode(plain));
            range.collapse(false);
          }
        }
      });

      textEl.addEventListener("keydown", (e) => {
        if (e.isComposing || e.key === "Process" || e.keyCode === 229) return;

        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          e.stopPropagation();
          this._exitEdit(ann, true);
          return;
        }

        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          this._exitEdit(ann, true);
          return;
        }

        if (!e.ctrlKey && !e.metaKey && !e.altKey) {
          if (e.key === "Backspace") {
            window.tarotAudio.playMemoErase();
          } else if (e.key.length === 1 && e.key !== "+" && e.key !== "=" && e.key !== "-") {
            window.tarotAudio.playMemoType();
          }
        }
      });

      textEl.addEventListener("blur", () => {
        if (ann.editing) {
          this._exitEdit(ann, true);
        }
      });
    }

    _bindGlobalEvents() {
      window.addEventListener(
        "pointerdown",
        (e) => {
          if (e.button === 2 && this.placementMode) {
            e.preventDefault();
            e.stopPropagation();
            this.setPlacementMode(false);
            return;
          }

          if (e.button !== 0) return;

          const inChrome = Boolean(
            e.target &&
              e.target.closest &&
              e.target.closest("#settings-drawer, #drawer-backdrop, #top-right-controls")
          );

          if (!inChrome && (this.placementMode || ((e.ctrlKey || e.metaKey) && this.tKeyDown))) {
            e.preventDefault();
            e.stopPropagation();
            this.usedClickWhileHolding = true;
            this.setPlacementMode(false);
            this.createAnnotation(e.clientX, e.clientY);
            return;
          }

          const inAnn = Boolean(
            e.target && e.target.closest && e.target.closest(".table-annotation")
          );
          if (!inAnn && this.selected) {
            this._select(null);
          }
        },
        { capture: true }
      );

      window.addEventListener("pointermove", (e) => {
        if (!this.drag) return;
        const d = this.drag;
        const dist = Math.hypot(e.clientX - d.startX, e.clientY - d.startY);
        if (!d.moved && dist > 5) {
          d.moved = true;
          d.ann.el.classList.add("dragging");
        }
        if (d.moved) {
          d.ann.x = e.clientX - d.offsetX;
          d.ann.y = e.clientY - d.offsetY;
          this._clampAnnotation(d.ann);
        }
      });

      const endDrag = () => {
        if (!this.drag) return;
        const d = this.drag;
        this.drag = null;
        d.ann.el.classList.remove("dragging");
        try {
          d.ann.el.releasePointerCapture(d.pointerId);
        } catch (_) {}

        if (!d.moved && !d.ann.removing) {
          this._enterEdit(d.ann, true);
        }
      };

      window.addEventListener("pointerup", endDrag);
      window.addEventListener("pointercancel", endDrag);

      window.addEventListener(
        "keydown",
        (e) => {
          const keyLower = (e.key || "").toLowerCase();
          const isT = e.code === "KeyT" || keyLower === "t";

          if ((e.ctrlKey || e.metaKey) && !e.altKey && isT) {
            e.preventDefault();
            e.stopPropagation();
            this.tKeyDown = true;
            if (!e.repeat) {
              this.usedClickWhileHolding = false;
              this.setPlacementMode(true, false);
            }
            return;
          }

          if (
            isT &&
            !e.ctrlKey &&
            !e.metaKey &&
            !e.altKey &&
            !this._isOtherInputFocused() &&
            !(this.selected && this.selected.editing)
          ) {
            this.tKeyDown = true;
          }
          if ((e.key === "Control" || e.key === "Meta") && this.tKeyDown && !e.altKey) {
            this.usedClickWhileHolding = false;
            this.setPlacementMode(true, false);
          }

          if (e.key === "Escape") {
            if (this.placementMode) {
              e.preventDefault();
              e.stopPropagation();
              this.setPlacementMode(false);
              return;
            }
            if (this.selected && !this.selected.editing) {
              this._select(null);
              return;
            }
          }

          if (this._isOtherInputFocused() || this._isDrawerOpen()) return;
          if (e.isComposing || e.key === "Process" || e.keyCode === 229) return;

          const target = this.selected || this.hovered;
          if (!target || target.removing) return;

          if ((e.key === "Delete" || e.code === "Delete") && !e.ctrlKey && !e.metaKey && !e.altKey) {
            e.preventDefault();
            e.stopPropagation();
            this.deleteAnnotation(target, false);
            return;
          }

          if (!e.altKey) {
            const isPlus =
              e.key === "+" ||
              e.key === "=" ||
              e.code === "Equal" ||
              e.code === "NumpadAdd";
            const isMinus =
              (e.key === "-" && !e.shiftKey) ||
              (e.code === "Minus" && !e.shiftKey) ||
              e.code === "NumpadSubtract";

            if (isPlus) {
              e.preventDefault();
              e.stopPropagation();
              this.adjustSize(target, 1);
              return;
            }
            if (isMinus) {
              e.preventDefault();
              e.stopPropagation();
              this.adjustSize(target, -1);
              return;
            }
          }
        },
        { capture: true }
      );

      window.addEventListener("keyup", (e) => {
        const keyLower = (e.key || "").toLowerCase();
        if (e.code === "KeyT" || keyLower === "t") {
          this.tKeyDown = false;
          if (this.placementMode) {
            if (this.usedClickWhileHolding) {
              this.setPlacementMode(false);
            } else {
              this._dismissPlacementToast =
                this.onToast(i18n().t("ann.placeHint"), 1900) || null;
            }
          }
        }
        if (e.key === "Control" || e.key === "Meta") {
          if (this.placementMode && this.usedClickWhileHolding) {
            this.setPlacementMode(false);
          }
        }
      });

      window.addEventListener("blur", () => {
        this.tKeyDown = false;
        this.usedClickWhileHolding = false;
        this.setPlacementMode(false);
      });

      window.addEventListener("resize", () => {
        for (const ann of this.annotations) {
          this._clampAnnotation(ann);
        }
      });
    }
  }

  window.TableAnnotationsEngine = TableAnnotationsEngine;
})();
