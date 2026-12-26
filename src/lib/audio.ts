/**
 * URANOPHILE scene-aware audio director.
 * The visitor-supplied piano-cover track belongs to the intro + home arrival only.
 * Every other world uses a restrained environmental soundscape, never a global song.
 * All audio pauses when the browser tab/window loses focus.
 */

type Layer = "ocean" | "wind" | "drone";
type SceneName = "home" | "moon" | "beach" | "galaxy" | "dream" | "arcade" | "wish" | "constellation" | "daily" | "universe" | string;

const INTRO_SRC = "/audio/love-story-golden-brown-intro.mp3";
const INTRO_VOLUME = 0.38;
const AMBIENCE_VOLUME = 0.72;

// Values are deliberately conservative. Only the active scene is audible.
const SCENE_MIX: Record<string, Partial<Record<Layer, number>>> = {
  home: {}, // the supplied romantic track carries the intro and home arrival
  moon: { drone: 0.11 }, // quiet, filtered cosmic hush — no wind in the lunar vacuum
  beach: { ocean: 0.62, wind: 0.28 },
  galaxy: { drone: 0.12 },
  dream: { wind: 0.19, ocean: 0.035 },
  arcade: {},
  wish: { drone: 0.075 },
  constellation: { drone: 0.045 },
  daily: { drone: 0.055 },
  universe: { drone: 0.08 },
};

class AudioDirector {
  private intro: HTMLAudioElement | null = null;
  private introFade: number | null = null;
  private stopTimer: number | null = null;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private lastSfxAt = 0;
  private layers: Partial<Record<Layer, GainNode>> = {};
  private overrides: Partial<Record<Layer, number>> = {};
  private scene: SceneName = "home";
  private introWasPlaying = false;
  private ambienceWasRunning = false;
  private focused = true;
  muted = false;
  private introLevel = INTRO_VOLUME;
  private ambienceLevel = AMBIENCE_VOLUME;
  private sfxLevel = 0.38;
  introStarted = false;
  ambienceStarted = false;

  constructor() {
    if (typeof window !== "undefined") {
      document.addEventListener("visibilitychange", this.handleVisibility);
      window.addEventListener("blur", this.handleBlur);
      window.addEventListener("focus", this.handleFocus);
    }
  }

  private ensureIntro() {
    if (typeof window === "undefined") return null;
    if (!this.intro) {
      this.intro = new Audio(INTRO_SRC);
      this.intro.loop = false; // do not restart the same melody endlessly
      this.intro.preload = "auto";
      this.intro.volume = 0;
      this.intro.addEventListener("ended", () => { this.introStarted = false; });
    }
    return this.intro;
  }

  async startIntro(): Promise<boolean> {
    const track = this.ensureIntro();
    if (!track || this.muted || !this.focused || document.hidden) return false;
    if (this.stopTimer !== null) { window.clearTimeout(this.stopTimer); this.stopTimer = null; }
    try {
      if (track.ended || (Number.isFinite(track.duration) && track.currentTime >= track.duration - 0.25)) track.currentTime = 0;
      if (track.paused) await track.play();
      this.introStarted = true;
      this.fadeIntroTo(this.introLevel, 2600);
      return true;
    } catch (error) {
      this.introStarted = false;
      console.info("Browser blocked intro autoplay; the visitor must interact once.", error);
      return false;
    }
  }

  private fadeIntroTo(target: number, durationMs: number) {
    const track = this.intro;
    if (!track || typeof window === "undefined") return;
    if (this.introFade !== null) window.clearInterval(this.introFade);
    const from = track.volume;
    const to = this.muted ? 0 : Math.max(0, Math.min(0.42, target));
    const startedAt = performance.now();
    this.introFade = window.setInterval(() => {
      const p = Math.min(1, (performance.now() - startedAt) / Math.max(1, durationMs));
      const eased = p * p * (3 - 2 * p);
      track.volume = from + (to - from) * eased;
      if (p >= 1) {
        if (this.introFade !== null) window.clearInterval(this.introFade);
        this.introFade = null;
        track.volume = to;
      }
    }, 35);
  }

  stopIntro(durationMs = 1200) {
    const track = this.intro;
    if (!track) return;
    this.introStarted = false;
    this.introWasPlaying = false;
    if (this.stopTimer !== null) window.clearTimeout(this.stopTimer);
    this.fadeIntroTo(0, durationMs);
    this.stopTimer = window.setTimeout(() => {
      track.pause();
      track.currentTime = 0;
      track.volume = 0;
      this.stopTimer = null;
    }, durationMs + 80);
  }

  /** Call from the first user gesture so later scene ambience is unlocked. */
  async unlock(): Promise<void> {
    this.createAmbience();
    if (!this.ctx) return;
    try { await this.ctx.resume(); } catch { /* browser may still require a gesture */ }
  }

  private createAmbience() {
    if (this.ctx || typeof window === "undefined") return;
    const AC = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    const master = (this.master = ctx.createGain());
    master.gain.value = 0;
    master.connect(ctx.destination);
    const sfxBus = (this.sfxBus = ctx.createGain());
    sfxBus.gain.value = this.muted ? 0 : this.sfxLevel;
    sfxBus.connect(ctx.destination);

    (['ocean', 'wind', 'drone'] as Layer[]).forEach((name) => {
      const gain = ctx.createGain();
      gain.gain.value = 0;
      gain.connect(master);
      this.layers[name] = gain;
    });

    // Soft brown-noise bed, kept quiet before filtering to avoid hiss.
    const length = ctx.sampleRate * 6;
    const noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.016 * white) / 1.016;
      data[i] = last * 2.2;
    }

    const source = () => {
      const node = ctx.createBufferSource();
      node.buffer = noiseBuffer;
      node.loop = true;
      node.start();
      return node;
    };

    // Beach: low, rounded wave wash with a slow natural swell and restrained foam.
    const waveSrc = source();
    const waveFilter = ctx.createBiquadFilter();
    waveFilter.type = "lowpass";
    waveFilter.frequency.value = 430;
    const waveGain = ctx.createGain();
    waveGain.gain.value = 0.62;
    const swell = ctx.createOscillator();
    swell.type = "sine";
    swell.frequency.value = 0.075;
    const swellDepth = ctx.createGain();
    swellDepth.gain.value = 0.16;
    swell.connect(swellDepth);
    swellDepth.connect(waveGain.gain);
    waveSrc.connect(waveFilter);
    waveFilter.connect(waveGain);
    waveGain.connect(this.layers.ocean!);
    swell.start();

    const foamSrc = source();
    const foamHigh = ctx.createBiquadFilter();
    foamHigh.type = "highpass";
    foamHigh.frequency.value = 1150;
    const foamLow = ctx.createBiquadFilter();
    foamLow.type = "lowpass";
    foamLow.frequency.value = 3600;
    const foamGain = ctx.createGain();
    foamGain.gain.value = 0.055;
    foamSrc.connect(foamHigh);
    foamHigh.connect(foamLow);
    foamLow.connect(foamGain);
    foamGain.connect(this.layers.ocean!);

    // Breeze: filtered and gently moving, with no whistling or tonal oscillators.
    const windSrc = source();
    const windLow = ctx.createBiquadFilter();
    windLow.type = "lowpass";
    windLow.frequency.value = 850;
    const windBand = ctx.createBiquadFilter();
    windBand.type = "bandpass";
    windBand.frequency.value = 300;
    windBand.Q.value = 0.48;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.34;
    const windLfo = ctx.createOscillator();
    windLfo.type = "sine";
    windLfo.frequency.value = 0.035;
    const windDepth = ctx.createGain();
    windDepth.gain.value = 90;
    windLfo.connect(windDepth);
    windDepth.connect(windBand.frequency);
    windSrc.connect(windLow);
    windLow.connect(windBand);
    windBand.connect(windGain);
    windGain.connect(this.layers.wind!);
    windLfo.start();

    // Deep-space / dream hush: filtered air texture, not a pitched drone or melody.
    const droneSrc = source();
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = "lowpass";
    droneFilter.frequency.value = 170;
    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.10;
    droneSrc.connect(droneFilter);
    droneFilter.connect(droneGain);
    droneGain.connect(this.layers.drone!);
  }

  async startAmbience(delayMs = 0) {
    if (delayMs > 0) await new Promise<void>((resolve) => window.setTimeout(resolve, delayMs));
    if (this.muted || !this.focused || document.hidden) return;
    this.createAmbience();
    if (!this.ctx || !this.master) return;
    try {
      await this.ctx.resume();
      this.ambienceStarted = true;
      this.master.gain.cancelScheduledValues(this.ctx.currentTime);
      this.master.gain.setTargetAtTime(this.ambienceLevel, this.ctx.currentTime, 0.9);
      this.applySceneMix();
    } catch (error) {
      console.info("Scene ambience could not start yet.", error);
    }
  }

  setScene(name: SceneName) {
    this.scene = name;
    this.applySceneMix();
  }

  private applySceneMix() {
    if (!this.ctx) return;
    const mix = SCENE_MIX[this.scene] || {};
    (Object.keys(this.layers) as Layer[]).forEach((layer) => {
      const value = this.overrides[layer] ?? mix[layer] ?? 0;
      this.layers[layer]?.gain.setTargetAtTime(value, this.ctx!.currentTime, 1.8);
    });
  }

  setLayer(layer: Layer, value: number | undefined) {
    if (value === undefined) delete this.overrides[layer];
    else this.overrides[layer] = Math.max(0, Math.min(0.8, value));
    this.applySceneMix();
  }

  setMuted(value: boolean) {
    this.muted = value;
    if (this.intro) this.fadeIntroTo(value ? 0 : (this.introStarted ? this.introLevel : 0), 700);
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(value ? 0 : (this.ambienceStarted ? this.ambienceLevel : 0), this.ctx.currentTime, 0.35);
      this.sfxBus?.gain.setTargetAtTime(value ? 0 : this.sfxLevel, this.ctx.currentTime, 0.08);
    }
  }

  setIntroVolume(value: number) {
    this.introLevel = Math.max(0, Math.min(0.42, value));
    if (this.introStarted && !this.muted) this.fadeIntroTo(this.introLevel, 250);
  }

  setAmbienceVolume(value: number) {
    this.ambienceLevel = Math.max(0, Math.min(1, value));
    if (this.ctx && this.master && !this.muted && this.ambienceStarted) {
      this.master.gain.setTargetAtTime(this.ambienceLevel, this.ctx.currentTime, 0.12);
    }
  }

  setSfxVolume(value: number) {
    this.sfxLevel = Math.max(0, Math.min(1, value));
    if (this.ctx && this.sfxBus && !this.muted) {
      this.sfxBus.gain.setTargetAtTime(this.sfxLevel, this.ctx.currentTime, 0.08);
    }
  }

  /** Short, synthesized interface/game cues. No external sound files are required. */
  sfx(kind: "collect" | "hit" | "win" | "lose" | "click" | "wish" | "thrust" | "found") {
    if (this.muted || typeof window === "undefined") return;
    this.createAmbience();
    const ctx = this.ctx;
    const bus = this.sfxBus;
    if (!ctx || !bus) return;
    const nowMs = performance.now();
    if (kind === "click" && nowMs - this.lastSfxAt < 55) return;
    this.lastSfxAt = nowMs;
    if (ctx.state === "suspended") void ctx.resume().catch(() => undefined);

    const presets: Record<typeof kind, { wave: OscillatorType; start: number; end: number; duration: number; volume: number }> = {
      click: { wave: "sine", start: 620, end: 430, duration: 0.055, volume: 0.16 },
      collect: { wave: "sine", start: 680, end: 1040, duration: 0.18, volume: 0.2 },
      hit: { wave: "triangle", start: 150, end: 75, duration: 0.11, volume: 0.16 },
      win: { wave: "sine", start: 520, end: 1040, duration: 0.34, volume: 0.2 },
      lose: { wave: "triangle", start: 260, end: 105, duration: 0.28, volume: 0.15 },
      wish: { wave: "triangle", start: 390, end: 880, duration: 0.42, volume: 0.15 },
      thrust: { wave: "sawtooth", start: 75, end: 165, duration: 0.14, volume: 0.075 },
      found: { wave: "sine", start: 540, end: 920, duration: 0.3, volume: 0.19 },
    };
    const preset = presets[kind];
    const startAt = ctx.currentTime + 0.004;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    osc.type = preset.wave;
    osc.frequency.setValueAtTime(preset.start, startAt);
    osc.frequency.exponentialRampToValueAtTime(Math.max(35, preset.end), startAt + preset.duration);
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(kind === "thrust" ? 520 : 2200, startAt);
    filter.frequency.exponentialRampToValueAtTime(kind === "thrust" ? 260 : 1200, startAt + preset.duration);
    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.exponentialRampToValueAtTime(preset.volume, startAt + Math.min(0.025, preset.duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + preset.duration);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(bus);
    osc.start(startAt);
    osc.stop(startAt + preset.duration + 0.025);
    osc.onended = () => { osc.disconnect(); filter.disconnect(); gain.disconnect(); };

    if (kind === "found" || kind === "win") {
      const notes = kind === "win" ? [659, 784, 1046] : [784];
      notes.forEach((frequency, index) => {
        const at = startAt + 0.075 * (index + 1);
        const bell = ctx.createOscillator();
        const envelope = ctx.createGain();
        bell.type = "sine";
        bell.frequency.setValueAtTime(frequency, at);
        envelope.gain.setValueAtTime(0.0001, at);
        envelope.gain.exponentialRampToValueAtTime(kind === "win" ? 0.095 : 0.07, at + 0.018);
        envelope.gain.exponentialRampToValueAtTime(0.0001, at + 0.22);
        bell.connect(envelope); envelope.connect(bus);
        bell.start(at); bell.stop(at + 0.24);
        bell.onended = () => { bell.disconnect(); envelope.disconnect(); };
      });
    }
  }

  bell(note: number, duration: number) {
    if (this.muted || typeof window === "undefined") return;
    this.createAmbience();
    if (!this.ctx || !this.sfxBus) return;
    const ctx = this.ctx;
    const at = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = Math.max(100, Math.min(1600, note));
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.12, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(0.08, duration));
    osc.connect(gain); gain.connect(this.sfxBus);
    osc.start(at); osc.stop(at + Math.max(0.1, duration) + 0.03);
    osc.onended = () => { osc.disconnect(); gain.disconnect(); };
  }

  private pauseForFocus = () => {
    if (!this.focused) return;
    this.focused = false;
    this.introWasPlaying = !!this.intro && !this.intro.paused && this.introStarted;
    this.ambienceWasRunning = !!this.ctx && this.ctx.state === "running" && this.ambienceStarted;
    if (this.introWasPlaying) this.intro?.pause();
    if (this.ctx && this.ctx.state === "running") void this.ctx.suspend();
  };

  private resumeFromFocus = () => {
    if (document.hidden) return;
    window.setTimeout(() => {
      if (document.hidden || !document.hasFocus() || this.focused) return;
      this.focused = true;
      if (this.muted) { this.introWasPlaying = false; this.ambienceWasRunning = false; return; }
      if (this.introWasPlaying && this.intro && this.introStarted) {
        void this.intro.play().then(() => this.fadeIntroTo(INTRO_VOLUME, 900)).catch(() => undefined);
      }
      this.introWasPlaying = false;
      if (this.ambienceWasRunning && this.ctx) {
        void this.ctx.resume().then(() => {
          if (this.master) this.master.gain.setTargetAtTime(this.ambienceLevel, this.ctx!.currentTime, 0.8);
          this.applySceneMix();
        }).catch(() => undefined);
      } else if (this.scene !== "home") {
        void this.startAmbience();
      }
      this.ambienceWasRunning = false;
    }, 120);
  };

  private handleVisibility = () => {
    if (document.hidden) this.pauseForFocus();
    else this.resumeFromFocus();
  };
  private handleBlur = () => this.pauseForFocus();
  private handleFocus = () => this.resumeFromFocus();
}

export const audio = new AudioDirector();
