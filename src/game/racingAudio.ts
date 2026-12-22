import { getBundledRadioSongs } from './customRadio';
import { CarDef } from './racingTypes';

export interface CustomSong {
  name: string;
  url: string;
}

const BUILTIN_STATIONS = [
  { n: 'Poligon FM · Electro', bpm: 126, t: 185, b: [0, 0, 5, 7], l: [12, 15, 19, 15, 12, 10, 7, 10], w: 'sawtooth' as OscillatorType },
  { n: 'Sierra Turbo · Rock', bpm: 132, t: 165, b: [0, 3, 5, 7], l: [12, 12, 15, 17, 15, 12, 10, 7], w: 'square' as OscillatorType },
  { n: 'Night Drive · Synth', bpm: 116, t: 196, b: [0, 0, 8, 5], l: [7, 12, 14, 15, 12, 10, 7, 5], w: 'triangle' as OscillatorType },
];

const hz = (base: number, semi: number) => base * Math.pow(2, semi / 12);

export class RacingAudio {
  private ctx: AudioContext | null = null;
  private sfxEnabled = true;
  private musicEnabled = true;
  private volume = 0.75;

  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  private radioStation = 0; // 0 off, 1..3 synth, 4 custom bundled/user
  private radioTimer = 0;
  private radioBeat = 0;
  private customAudio: HTMLAudioElement | null = null;
  public customSongs: CustomSong[] = [];
  private customIndex = 0;

  private screechTimer = 0;
  private lastCrashAt = 0;

  constructor() {
    this.customSongs = getBundledRadioSongs();
  }

  public configure(opts: { sfxEnabled: boolean; musicEnabled: boolean; volume: number }) {
    this.sfxEnabled = opts.sfxEnabled;
    this.musicEnabled = opts.musicEnabled;
    this.volume = Math.max(0, Math.min(1, opts.volume));
    if (this.customAudio) {
      this.customAudio.volume = Math.max(0, Math.min(1, this.volume * 0.55));
      if (!this.musicEnabled && !this.customAudio.paused) {
        this.customAudio.pause();
      } else if (this.musicEnabled && this.isCustomStation() && this.customAudio.paused) {
        this.customAudio.play().catch(() => {});
      }
    }
    if (!this.sfxEnabled && this.engineGain && this.ctx) {
      this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
    }
  }

  public unlock() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    } catch {
      // Audio unavailable
    }
  }

  private tone(freq: number, dur = 0.08, type: OscillatorType = 'square', vol = 0.05) {
    if (!this.sfxEnabled || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(Math.max(30, freq), now);
      const gain = Math.max(0.0005, vol * this.volume);
      g.gain.setValueAtTime(gain, now);
      g.gain.exponentialRampToValueAtTime(0.0005, now + dur);
      o.connect(g);
      g.connect(this.ctx.destination);
      o.start(now);
      o.stop(now + dur + 0.015);
    } catch {
      // ignore
    }
  }

  private noise(dur = 0.09, vol = 0.06, cutoff = 1200) {
    if (!this.sfxEnabled || !this.ctx) return;
    try {
      const sr = this.ctx.sampleRate;
      const frames = Math.max(1, Math.floor(sr * dur));
      const buf = this.ctx.createBuffer(1, frames, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < frames; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = cutoff;
      const g = this.ctx.createGain();
      const gain = Math.max(0.0005, vol * this.volume);
      g.gain.setValueAtTime(gain, this.ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0005, this.ctx.currentTime + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.ctx.destination);
      src.start();
    } catch {
      // ignore
    }
  }

  public updateEngine(
    active: boolean,
    rpmNorm: number,
    throttle: boolean,
    nitroActive: boolean,
    toneKind: CarDef['engineTone']
  ) {
    if (!this.sfxEnabled || !this.ctx || !active) {
      if (this.engineGain && this.ctx) {
        this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.06);
      }
      return;
    }
    try {
      if (!this.engineOsc1 || !this.engineOsc2 || !this.engineFilter || !this.engineGain) {
        this.engineOsc1 = this.ctx.createOscillator();
        this.engineOsc2 = this.ctx.createOscillator();
        this.engineFilter = this.ctx.createBiquadFilter();
        this.engineGain = this.ctx.createGain();

        this.engineOsc1.type = toneKind === 'v10' || toneKind === 'moto' ? 'sawtooth' : 'sawtooth';
        this.engineOsc2.type = toneKind === 'diesel' ? 'triangle' : 'square';

        this.engineFilter.type = 'lowpass';
        this.engineFilter.frequency.value = 320;
        this.engineFilter.Q.value = 2.4;

        this.engineGain.gain.value = 0;

        this.engineOsc1.connect(this.engineFilter);
        this.engineOsc2.connect(this.engineFilter);
        this.engineFilter.connect(this.engineGain);
        this.engineGain.connect(this.ctx.destination);

        this.engineOsc1.start();
        this.engineOsc2.start();
      }

      const baseHz =
        toneKind === 'v10'
          ? 62
          : toneKind === 'moto'
            ? 74
            : toneKind === 'diesel'
              ? 36
              : toneKind === 'v8'
                ? 44
                : 52;
      const spanHz =
        toneKind === 'v10'
          ? 165
          : toneKind === 'moto'
            ? 190
            : toneKind === 'diesel'
              ? 88
              : 125;

      const f1 = baseHz + rpmNorm * spanHz + (nitroActive ? 26 : 0);
      const f2 = f1 * (toneKind === 'v8' ? 0.5 : toneKind === 'v10' ? 1.5 : 0.75);
      const cutoff = 210 + rpmNorm * 820 + (throttle ? 240 : 0) + (nitroActive ? 450 : 0);
      const gain = (0.015 + (throttle ? 0.024 : 0.008) + rpmNorm * 0.016) * this.volume;

      const t = this.ctx.currentTime;
      this.engineOsc1.frequency.setTargetAtTime(f1, t, 0.04);
      this.engineOsc2.frequency.setTargetAtTime(f2, t, 0.04);
      this.engineFilter.frequency.setTargetAtTime(cutoff, t, 0.05);
      this.engineGain.gain.setTargetAtTime(Math.min(0.06, gain), t, 0.05);
    } catch {
      // ignore
    }
  }

  public playShift(perfect: boolean) {
    this.unlock();
    this.noise(0.06, 0.05, 1600);
    if (perfect) {
      this.tone(420, 0.07, 'triangle', 0.04);
      setTimeout(() => this.tone(680, 0.09, 'sine', 0.045), 45);
    } else {
      this.tone(175, 0.05, 'triangle', 0.03);
    }
  }

  public playNitro() {
    this.unlock();
    this.noise(0.24, 0.07, 2600);
    this.tone(320, 0.16, 'sawtooth', 0.035);
  }

  public playBoostPad() {
    this.unlock();
    this.tone(440, 0.07, 'sine', 0.04);
    setTimeout(() => this.tone(660, 0.08, 'sine', 0.04), 50);
    setTimeout(() => this.tone(880, 0.11, 'sine', 0.045), 100);
  }

  public updateScreech(active: boolean, intensity: number, dt: number) {
    if (!active || !this.sfxEnabled || !this.ctx) {
      this.screechTimer = 0;
      return;
    }
    this.screechTimer -= dt;
    if (this.screechTimer <= 0) {
      this.screechTimer = 0.075;
      this.noise(0.07, Math.min(0.04, 0.015 + intensity * 0.025), 3100);
    }
  }

  public playCrash(intensity = 0.6) {
    const now = performance.now();
    if (now - this.lastCrashAt < 140) return;
    this.lastCrashAt = now;
    this.unlock();
    const v = Math.min(0.14, 0.04 + intensity * 0.09);
    this.noise(0.16, v, 720);
    this.tone(78, 0.14, 'sawtooth', v * 0.55);
  }

  public playCountdown(isGo: boolean) {
    this.unlock();
    if (isGo) {
      this.tone(880, 0.24, 'triangle', 0.07);
      setTimeout(() => this.tone(1174, 0.28, 'sine', 0.06), 60);
    } else {
      this.tone(440, 0.14, 'triangle', 0.055);
    }
  }

  public playLap(isFinalLap: boolean) {
    this.unlock();
    this.tone(587, 0.09, 'triangle', 0.05);
    setTimeout(() => this.tone(880, 0.15, 'triangle', 0.055), 85);
    if (isFinalLap) {
      setTimeout(() => this.tone(1174, 0.22, 'sine', 0.06), 175);
    }
  }

  public playFinish(podium: boolean) {
    this.unlock();
    const notes = podium ? [523, 659, 784, 1046] : [392, 440, 523];
    notes.forEach((f, idx) => {
      setTimeout(() => this.tone(f, 0.2, 'triangle', 0.055), idx * 105);
    });
  }

  public playUi() {
    this.unlock();
    this.tone(540, 0.045, 'sine', 0.025);
  }

  public playPuncture() {
    this.unlock();
    this.noise(0.32, 0.14, 2400);
    this.tone(92, 0.18, 'sawtooth', 0.08);
    setTimeout(() => this.tone(68, 0.2, 'triangle', 0.06), 70);
  }

  public playLowFuelBeep() {
    this.unlock();
    this.tone(920, 0.07, 'sine', 0.035);
    setTimeout(() => this.tone(920, 0.07, 'sine', 0.035), 120);
  }

  public playPitComplete() {
    this.unlock();
    this.tone(523, 0.08, 'triangle', 0.05);
    setTimeout(() => this.tone(784, 0.12, 'triangle', 0.055), 80);
    setTimeout(() => this.tone(1046, 0.18, 'sine', 0.06), 170);
  }

  public playImpactWrench(tighten: boolean) {
    this.unlock();
    const base = tighten ? 680 : 520;
    this.noise(0.08, 0.075, 2900);
    this.tone(base, 0.045, 'sawtooth', 0.04);
    setTimeout(() => this.tone(tighten ? base + 140 : base - 90, 0.05, 'square', 0.035), 42);
  }

  public playWheelMount(mount: boolean) {
    this.unlock();
    this.noise(0.11, 0.08, 820);
    this.tone(mount ? 115 : 155, 0.1, 'triangle', 0.065);
  }

  public playRepairHammer() {
    this.unlock();
    this.noise(0.1, 0.085, 1900);
    this.tone(240, 0.06, 'square', 0.045);
    setTimeout(() => this.tone(360, 0.07, 'triangle', 0.045), 65);
  }

  public playRefuelTick() {
    this.unlock();
    this.tone(320, 0.04, 'sine', 0.025);
  }

  public playHorn() {
    this.unlock();
    this.tone(370, 0.14, 'sawtooth', 0.04);
    this.tone(466, 0.14, 'sawtooth', 0.035);
  }

  // Radio management (reuses bundled songs in /canciones-radio + synth stations)
  public isCustomStation() {
    return this.radioStation === BUILTIN_STATIONS.length + 1;
  }

  public getStationIndex() {
    return this.radioStation;
  }

  public getStationName(): string {
    if (this.radioStation === 0) return 'Radio Apagada';
    if (this.radioStation <= BUILTIN_STATIONS.length) {
      return BUILTIN_STATIONS[this.radioStation - 1].n;
    }
    const song = this.customSongs[this.customIndex % Math.max(1, this.customSongs.length)];
    return song ? song.name.slice(0, 26) : 'Música Propia';
  }

  public setStation(idx: number) {
    this.unlock();
    const maxIdx = this.customSongs.length > 0 ? BUILTIN_STATIONS.length + 1 : BUILTIN_STATIONS.length;
    this.radioStation = Math.max(0, Math.min(maxIdx, idx));
    this.radioBeat = 0;
    this.radioTimer = 0;
    if (this.customAudio) {
      this.customAudio.pause();
    }
    if (this.isCustomStation() && this.customSongs.length > 0 && this.musicEnabled) {
      this.playCurrentCustom();
    }
  }

  public cycleStation(): string {
    const maxIdx = this.customSongs.length > 0 ? BUILTIN_STATIONS.length + 1 : BUILTIN_STATIONS.length;
    this.setStation((this.radioStation + 1) % (maxIdx + 1));
    return this.getStationName();
  }

  public nextCustomSong() {
    if (!this.customSongs.length) return;
    this.customIndex = (this.customIndex + 1) % this.customSongs.length;
    this.setStation(BUILTIN_STATIONS.length + 1);
  }

  private playCurrentCustom() {
    const song = this.customSongs[this.customIndex % this.customSongs.length];
    if (!song) return;
    if (!this.customAudio) {
      this.customAudio = new Audio();
      this.customAudio.addEventListener('ended', () => {
        this.nextCustomSong();
      });
    }
    this.customAudio.src = song.url;
    this.customAudio.volume = Math.max(0, Math.min(1, this.volume * 0.55));
    this.customAudio.play().catch(() => {});
  }

  public updateRadio(dt: number) {
    if (this.radioStation === 0 || this.isCustomStation() || !this.musicEnabled || !this.ctx) return;
    const st = BUILTIN_STATIONS[this.radioStation - 1];
    if (!st) return;
    this.radioTimer -= dt;
    if (this.radioTimer > 0) return;
    this.radioTimer = 60 / st.bpm / 2;
    const b = this.radioBeat++;
    const now = this.ctx.currentTime;
    const vol = Math.max(0.001, 0.018 * this.volume);
    if (b % 2 === 0) {
      const semi = st.b[Math.floor(b / 2) % st.b.length];
      this.playMusicNote(hz(st.t / 2, semi), this.radioTimer * 1.5, 'triangle', vol * 1.2, now);
    }
    const lSemi = st.l[b % st.l.length];
    this.playMusicNote(hz(st.t, lSemi), this.radioTimer * 0.85, st.w, vol * 0.65, now);
  }

  private playMusicNote(freq: number, dur: number, type: OscillatorType, vol: number, start: number) {
    if (!this.ctx) return;
    try {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, start);
      g.gain.setValueAtTime(vol, start);
      g.gain.exponentialRampToValueAtTime(0.0005, start + dur);
      o.connect(g);
      g.connect(this.ctx.destination);
      o.start(start);
      o.stop(start + dur + 0.02);
    } catch {
      // ignore
    }
  }

  public stopEngine() {
    if (this.engineGain && this.ctx) {
      this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
    }
  }

  public dispose() {
    try {
      this.customAudio?.pause();
      this.engineOsc1?.stop();
      this.engineOsc2?.stop();
      this.ctx?.close().catch(() => {});
    } catch {
      // ignore
    }
    this.engineOsc1 = null;
    this.engineOsc2 = null;
    this.engineFilter = null;
    this.engineGain = null;
    this.ctx = null;
  }
}
