// Audio & Nepali TTS playback manager with real-time Web Audio lip-sync amplitude

export class VoiceEngine {
  constructor() {
    this.ctx = null;
    this.analyser = null;
    this.dataArray = null;
    this.currentSource = null;
    this.muted = false;
    this.isSpeaking = false;
    this.level = 0;
    this.simPhase = 0;
    this.simActive = false;
    this.onStateChange = null;
    this.activeAbort = null;
    this.speechQueue = [];
    this.processing = false;
  }

  _ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.65;
      this.dataArray = new Uint8Array(this.analyser.frequencyBinCount);
      this.analyser.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  unlock() {
    try {
      this._ensureContext();
    } catch (_) {}
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.muted) {
      this.stop();
    }
  }

  stop() {
    this.speechQueue = [];
    if (this.activeAbort) {
      try { this.activeAbort.abort(); } catch (_) {}
      this.activeAbort = null;
    }
    if (this.currentSource) {
      try { this.currentSource.stop(); } catch (_) {}
      this.currentSource = null;
    }
    if (window.speechSynthesis) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
    this.simActive = false;
    this.isSpeaking = false;
    this.level = 0;
    this._emitState();
  }

  _emitState() {
    if (typeof this.onStateChange === 'function') {
      this.onStateChange({ isSpeaking: this.isSpeaking, muted: this.muted });
    }
  }

  enqueue(text, options = {}) {
    if (!text) return;
    this.speechQueue.push({ text, options });
    if (this.speechQueue.length > 6) {
      this.speechQueue.shift();
    }
    this._drain();
  }

  async _drain() {
    if (this.processing) return;
    this.processing = true;

    while (this.speechQueue.length > 0) {
      const item = this.speechQueue.shift();
      if (this.muted) {
        await this._silentLipSync(item.text);
        continue;
      }

      const engine = item.options.ttsEngine || 'edge';
      if (engine === 'edge') {
        const ok = await this._playEdgeTTS(item.text, item.options);
        if (!ok) {
          await this._playBrowserTTS(item.text, item.options);
        }
      } else {
        await this._playBrowserTTS(item.text, item.options);
      }
    }

    this.processing = false;
  }

  async _silentLipSync(text) {
    const durationMs = Math.min(4500, Math.max(1200, text.length * 65));
    this.isSpeaking = true;
    this.simActive = true;
    this._emitState();
    await new Promise((r) => setTimeout(r, durationMs));
    this.simActive = false;
    this.isSpeaking = false;
    this.level = 0;
    this._emitState();
  }

  async _playEdgeTTS(text, options) {
    const abort = new AbortController();
    this.activeAbort = abort;

    try {
      this._ensureContext();
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: abort.signal,
        body: JSON.stringify({
          text,
          voice: options.ttsVoice || 'ne-NP-HemkalaNeural',
          rate: options.ttsRate ?? 1.0,
          pitch: options.ttsPitch ?? 0
        })
      });

      if (!res.ok) return false;
      const arrayBuffer = await res.arrayBuffer();
      if (abort.signal.aborted || arrayBuffer.byteLength < 100) return false;

      const audioBuffer = await this.ctx.decodeAudioData(arrayBuffer);
      if (abort.signal.aborted) return false;

      return await new Promise((resolve) => {
        const source = this.ctx.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(this.analyser);
        this.currentSource = source;
        this.simActive = false;
        this.isSpeaking = true;
        this._emitState();

        source.onended = () => {
          if (this.currentSource === source) {
            this.currentSource = null;
          }
          this.isSpeaking = false;
          this.level = 0;
          this._emitState();
          resolve(true);
        };

        try {
          source.start(0);
        } catch (_) {
          // If autoplay blocked, animate mouth silently instead of stalling
          this.isSpeaking = false;
          this._emitState();
          resolve(false);
        }
      });
    } catch (_) {
      return false;
    } finally {
      if (this.activeAbort === abort) this.activeAbort = null;
    }
  }

  _playBrowserTTS(text, options) {
    return new Promise((resolve) => {
      if (!('speechSynthesis' in window)) {
        this._silentLipSync(text).then(resolve);
        return;
      }

      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        const voices = window.speechSynthesis.getVoices();
        const neVoice =
          voices.find((v) => /ne[-_]NP/i.test(v.lang)) ||
          voices.find((v) => /hi[-_]IN/i.test(v.lang)) ||
          voices.find((v) => /en/i.test(v.lang));
        if (neVoice) utter.voice = neVoice;
        utter.lang = neVoice?.lang || 'ne-NP';
        utter.rate = Math.min(1.5, Math.max(0.7, options.ttsRate ?? 1.0));
        utter.pitch = 1.0 + (options.ttsPitch ?? 0) / 100;

        this.isSpeaking = true;
        this.simActive = true;
        this._emitState();

        const fallbackTimer = setTimeout(() => {
          this.simActive = false;
          this.isSpeaking = false;
          this.level = 0;
          this._emitState();
          resolve();
        }, Math.min(9000, Math.max(2000, text.length * 95)));

        utter.onend = () => {
          clearTimeout(fallbackTimer);
          this.simActive = false;
          this.isSpeaking = false;
          this.level = 0;
          this._emitState();
          resolve();
        };
        utter.onerror = () => {
          clearTimeout(fallbackTimer);
          this.simActive = false;
          this.isSpeaking = false;
          this.level = 0;
          this._emitState();
          resolve();
        };

        window.speechSynthesis.speak(utter);
      } catch (_) {
        this._silentLipSync(text).then(resolve);
      }
    });
  }

  sampleLevel(dt) {
    if (!this.isSpeaking) {
      this.level *= Math.max(0, 1 - dt * 14);
      if (this.level < 0.005) this.level = 0;
      return this.level;
    }

    if (this.currentSource && this.analyser && this.dataArray) {
      this.analyser.getByteTimeDomainData(this.dataArray);
      let sum = 0;
      for (let i = 0; i < this.dataArray.length; i++) {
        const v = (this.dataArray[i] - 128) / 128;
        sum += v * v;
      }
      const rms = Math.sqrt(sum / this.dataArray.length);
      const target = Math.min(1, Math.max(0, (rms - 0.015) * 6.8));
      this.level += (target - this.level) * Math.min(1, dt * 22);
      return this.level;
    }

    if (this.simActive) {
      this.simPhase += dt * 11.5;
      const envelope =
        0.5 +
        0.3 * Math.sin(this.simPhase) +
        0.2 * Math.sin(this.simPhase * 2.3 + 0.7) +
        0.12 * Math.cos(this.simPhase * 0.45);
      const target = Math.min(1, Math.max(0.08, envelope * 0.85));
      this.level += (target - this.level) * Math.min(1, dt * 18);
      return this.level;
    }

    return 0;
  }
}
