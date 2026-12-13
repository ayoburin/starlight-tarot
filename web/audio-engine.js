(function () {
  const AUDIO_FILES = {
    deal: [
      "/assets/audio/deal_1.mp3",
      "/assets/audio/deal_2.mp3",
      "/assets/audio/deal_3.mp3",
    ],
    shuffleLong: [
      "/assets/audio/shuffle_long_1.mp3",
      "/assets/audio/shuffle_long_2.mp3",
      "/assets/audio/shuffle_long_3.mp3",
      "/assets/audio/shuffle_long_4.mp3",
    ],
    shuffleShort: [
      "/assets/audio/shuffle_short_1.mp3",
      "/assets/audio/shuffle_short_2.mp3",
      "/assets/audio/shuffle_short_3.mp3",
      "/assets/audio/shuffle_short_4.mp3",
      "/assets/audio/shuffle_short_5.mp3",
    ],
    type: [
      "/assets/audio/type_1.mp3",
      "/assets/audio/type_2.mp3",
      "/assets/audio/type_3.mp3",
    ],
    erase: ["/assets/audio/erase.mp3"],
  };

  class TarotAudioEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.buffers = {};
      this.loadingPromise = null;
      this.volume = parseFloat(localStorage.getItem("tarot_volume") ?? "0.82");
      if (Number.isNaN(this.volume)) this.volume = 0.82;
      this.muted = localStorage.getItem("tarot_muted") === "1";

      this._lastHoverAt = 0;
      this._lastTypeAt = 0;
      this._lastEraseAt = 0;

      const unlock = () => {
        this.ensureContext();
        window.removeEventListener("pointerdown", unlock);
        window.removeEventListener("keydown", unlock);
      };
      window.addEventListener("pointerdown", unlock, { passive: true });
      window.addEventListener("keydown", unlock, { passive: true });
    }

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.analyser = this.ctx.createAnalyser();
        this.analyser.fftSize = 256;
        this._analyserBuf = new Uint8Array(this.analyser.fftSize);
        this._applyMasterGain();
        this.masterGain.connect(this.analyser);
        this.analyser.connect(this.ctx.destination);
        this.preloadAll();
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    getLocalPeakLevel() {
      if (!this.analyser || !this._analyserBuf || this.muted) return 0;
      this.analyser.getByteTimeDomainData(this._analyserBuf);
      let maxDev = 0;
      for (let i = 0; i < this._analyserBuf.length; i++) {
        const d = Math.abs(this._analyserBuf[i] - 128) / 128;
        if (d > maxDev) maxDev = d;
      }
      return Math.min(1, maxDev * 1.4);
    }

    _applyMasterGain() {
      if (!this.masterGain || !this.ctx) return;
      const target = this.muted ? 0 : Math.max(0, Math.min(1, this.volume));
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.02);
    }

    setVolume(v) {
      this.volume = Math.max(0, Math.min(1, Number(v)));
      localStorage.setItem("tarot_volume", String(this.volume));
      this._applyMasterGain();
    }

    setMuted(m) {
      this.muted = Boolean(m);
      localStorage.setItem("tarot_muted", this.muted ? "1" : "0");
      this._applyMasterGain();
    }

    preloadAll() {
      if (this.loadingPromise) return this.loadingPromise;
      const tasks = [];
      for (const [group, urls] of Object.entries(AUDIO_FILES)) {
        this.buffers[group] = [];
        urls.forEach((url, idx) => {
          tasks.push(
            fetch(url)
              .then((r) => r.arrayBuffer())
              .then((ab) => this.ctx.decodeAudioData(ab))
              .then((buf) => {
                this.buffers[group][idx] = buf;
              })
              .catch(() => {})
          );
        });
      }
      this.loadingPromise = Promise.all(tasks);
      return this.loadingPromise;
    }

    _pick(group) {
      const arr = (this.buffers[group] || []).filter(Boolean);
      if (!arr.length) return null;
      return arr[Math.floor(Math.random() * arr.length)];
    }

    _playBuffer(buf, { gain = 0.7, rate = 1.0, offset = 0, duration = null, delay = 0 } = {}) {
      const ctx = this.ensureContext();
      if (!ctx || !buf || this.muted) return null;

      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = rate;

      const g = ctx.createGain();
      g.gain.value = gain;

      src.connect(g);
      g.connect(this.masterGain);

      const when = ctx.currentTime + delay;
      if (duration != null) {
        src.start(when, offset, duration);
      } else {
        src.start(when, offset);
      }
      return {
        src,
        gainNode: g,
        duration: (duration != null ? duration : buf.duration - offset) / rate,
        stop: () => {
          try {
            const now = ctx.currentTime;
            g.gain.cancelScheduledValues(now);
            g.gain.setValueAtTime(g.gain.value, now);
            g.gain.linearRampToValueAtTime(0.0001, now + 0.06);
            src.stop(now + 0.07);
          } catch (_) {}
        },
      };
    }

    playHoverTick() {
      const now = performance.now();
      if (now - this._lastHoverAt < 50) return;
      this._lastHoverAt = now;
      const buf = this._pick("deal");
      if (!buf) return;
      this._playBuffer(buf, {
        gain: 0.11,
        rate: 1.48 + Math.random() * 0.22,
        offset: 0.01,
        duration: 0.065,
      });
    }

    playCardDraw() {
      const buf = this._pick("deal");
      this._playBuffer(buf, {
        gain: 0.8,
        rate: 0.95 + Math.random() * 0.14,
      });
    }

    playCardPlace() {
      const buf = this._pick("deal");
      this._playBuffer(buf, {
        gain: 0.44,
        rate: 0.82 + Math.random() * 0.1,
      });
    }

    playCardFlip() {
      const buf = this._pick("deal");
      this._playBuffer(buf, {
        gain: 0.88,
        rate: 1.08 + Math.random() * 0.14,
      });
    }

    playShuffleSequence() {
      this.ensureContext();
      const long1 = this._pick("shuffleLong");
      const short1 = this._pick("shuffleShort");
      const short2 = this._pick("shuffleShort");
      if (short1) {
        this._playBuffer(short1, { gain: 0.65, rate: 0.98 + Math.random() * 0.08, delay: 0.06 });
      }
      if (long1) {
        this._playBuffer(long1, { gain: 0.85, rate: 1.0 + Math.random() * 0.06, delay: 0.36 });
      }
      if (short2) {
        this._playBuffer(short2, { gain: 0.58, rate: 1.05 + Math.random() * 0.08, delay: 1.08 });
      }
    }

    playMinorExtract() {
      this.ensureContext();
      const s1 = this._pick("shuffleShort");
      const s2 = this._pick("shuffleLong");
      const d1 = this._pick("deal");
      if (s1) this._playBuffer(s1, { gain: 0.72, rate: 1.08, delay: 0.0 });
      if (s2) this._playBuffer(s2, { gain: 0.62, rate: 1.15, delay: 0.22, duration: 0.7 });
      if (d1) this._playBuffer(d1, { gain: 0.55, rate: 0.92, delay: 0.72 });
    }

    playMinorReturn() {
      this.ensureContext();
      const l1 = this._pick("shuffleLong");
      const s1 = this._pick("shuffleShort");
      if (l1) this._playBuffer(l1, { gain: 0.76, rate: 0.96, delay: 0.05 });
      if (s1) this._playBuffer(s1, { gain: 0.6, rate: 1.04, delay: 0.72 });
    }

    playMemoType() {
      const now = performance.now();
      if (now - this._lastTypeAt < 95) return;
      this._lastTypeAt = now;
      const buf = this._pick("type");
      if (!buf) return;
      this._playBuffer(buf, {
        gain: 0.52,
        rate: 0.92 + Math.random() * 0.24,
      });
    }

    playMemoErase() {
      const now = performance.now();
      if (now - this._lastEraseAt < 200) return;
      this._lastEraseAt = now;
      const buf = this._pick("erase");
      if (!buf) return;
      this._playBuffer(buf, {
        gain: 0.58,
        rate: 0.95 + Math.random() * 0.14,
      });
    }
  }

  window.tarotAudio = new TarotAudioEngine();
})();
