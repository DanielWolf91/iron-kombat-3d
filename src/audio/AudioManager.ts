import type { CombatEvent } from '../engine/types.ts';

export interface AudioVolumes {
  master: number;
  music: number;
  sfx: number;
  voice: number;
}

const STORAGE_KEY = 'selloken_nx_audio_v1';
const LEGACY_STORAGE_KEY = 'iron_kombat_3d_audio_v1';

export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private voiceGain: GainNode | null = null;

  private volumes: AudioVolumes = {
    master: 0.75,
    music: 0.45,
    sfx: 0.85,
    voice: 0.8
  };

  private activeSfxVoices = 0;
  private readonly maxSfxVoices = 6;
  private voiceChannelStoppers = new Map<1 | 2, () => void>();
  private musicTimer: number | null = null;
  private musicStep = 0;
  private intenseMusic = false;
  private activeArena = 'sky_tournament';
  private duckTimeout: number | null = null;

  constructor() {
    this.loadVolumes();
  }

  setArena(arenaId: string): void {
    this.activeArena = arenaId;
  }

  private loadVolumes(): void {
    try {
      const raw =
        window.localStorage.getItem(STORAGE_KEY) ?? window.localStorage.getItem(LEGACY_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AudioVolumes>;
        this.volumes = {
          master: clamp01(parsed.master ?? this.volumes.master),
          music: clamp01(parsed.music ?? this.volumes.music),
          sfx: clamp01(parsed.sfx ?? this.volumes.sfx),
          voice: clamp01(parsed.voice ?? this.volumes.voice)
        };
      }
    } catch {
      // Ignore storage failures
    }
  }

  private saveVolumes(): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.volumes));
    } catch {
      // Ignore storage failures
    }
  }

  getVolumes(): AudioVolumes {
    return { ...this.volumes };
  }

  setVolume(channel: keyof AudioVolumes, value: number): void {
    this.volumes[channel] = clamp01(value);
    this.applyVolumes();
    this.saveVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.masterGain?.gain.setTargetAtTime(this.volumes.master, now, 0.02);
    this.musicGain?.gain.setTargetAtTime(this.volumes.music * 0.45, now, 0.05);
    this.sfxGain?.gain.setTargetAtTime(this.volumes.sfx, now, 0.02);
    this.voiceGain?.gain.setTargetAtTime(this.volumes.voice, now, 0.02);
  }

  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.musicGain = this.ctx.createGain();
    this.sfxGain = this.ctx.createGain();
    this.voiceGain = this.ctx.createGain();

    this.musicGain.connect(this.masterGain);
    this.sfxGain.connect(this.masterGain);
    this.voiceGain.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);

    this.applyVolumes();
    this.startMusicLoop();
  }

  setIntenseMusic(intense: boolean): void {
    this.intenseMusic = intense;
  }

  private startMusicLoop(): void {
    if (this.musicTimer !== null) return;
    const arenaThemes: Record<string, { bass: number[]; lead: number[]; groove: number[] }> = {
      sky_tournament: { bass: [65.41, 73.42, 82.41], lead: [261.63, 293.66, 329.63, 392.0], groove: [0, 4, 8, 12] },
      cyber_dojo: { bass: [49.0, 55.0, 61.74], lead: [196.0, 233.08, 261.63, 293.66], groove: [0, 3, 6, 10, 12] },
      sello_office: { bass: [58.27, 65.41, 77.78], lead: [233.08, 261.63, 311.13, 349.23], groove: [0, 4, 6, 10, 14] },
      crimson_sanctum: { bass: [55.0, 49.0, 51.91], lead: [164.81, 196.0, 220.0, 246.94], groove: [0, 6, 10] }
    };

    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || this.ctx.state !== 'running') return;
      if (this.volumes.master <= 0.01 || this.volumes.music <= 0.01) return;

      const theme = arenaThemes[this.activeArena] ?? arenaThemes.crimson_sanctum;
      const step = this.musicStep % 16;
      this.musicStep++;
      const now = this.ctx.currentTime;

      if (theme.groove.includes(step) || (this.intenseMusic && step === 14)) {
        const bFreq = theme.bass[step % theme.bass.length];
        this.playBassNote(now, bFreq, 0.19, 0.24);
      }
      if (step % 4 === 0 || (this.intenseMusic && step % 2 === 0)) {
        this.playHiHat(now, step % 4 === 0 ? 0.08 : 0.045);
      }

      if (this.intenseMusic && (step === 0 || step === 3 || step === 8 || step === 11)) {
        const lFreq = theme.lead[Math.floor(step / 3) % theme.lead.length];
        this.playLeadPulse(now, lFreq, 0.12);
      } else if (this.activeArena === 'sello_office' && (step === 2 || step === 10)) {
        this.playLeadPulse(now, theme.lead[step === 2 ? 0 : 2], 0.08);
      }
    }, 135);
  }

  private playBassNote(time: number, freq: number, duration: number, gainAmt: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.7, time + duration);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(220, time);

    g.gain.setValueAtTime(gainAmt, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + duration);

    osc.connect(filter);
    filter.connect(g);
    g.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + duration);
  }

  private playHiHat(time: number, gainAmt: number): void {
    if (!this.ctx || !this.musicGain) return;
    this.playFilteredNoise(time, 0.045, 5200, 'highpass', gainAmt, this.musicGain);
  }

  private playLeadPulse(time: number, freq: number, duration: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, time);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, time);

    g.gain.setValueAtTime(0.09, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + duration);

    osc.connect(filter);
    filter.connect(g);
    g.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + duration);
  }

  private duckMusic(durationMs = 700): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    this.musicGain.gain.setTargetAtTime(this.volumes.music * 0.16, now, 0.03);
    if (this.duckTimeout !== null) window.clearTimeout(this.duckTimeout);
    this.duckTimeout = window.setTimeout(() => {
      if (!this.ctx || !this.musicGain) return;
      this.musicGain.gain.setTargetAtTime(this.volumes.music * 0.45, this.ctx.currentTime, 0.12);
    }, durationMs);
  }

  private randomPitch(base: number): number {
    return base * (0.95 + Math.random() * 0.1); // ±5% randomization
  }

  private playFilteredNoise(
    time: number,
    duration: number,
    freq: number,
    filterType: BiquadFilterType,
    gainAmt: number,
    dest: GainNode
  ): void {
    if (!this.ctx) return;
    const sampleCount = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, time);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainAmt, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(dest);
    src.start(time);
  }

  private canSpawnSfx(): boolean {
    if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running') return false;
    if (this.activeSfxVoices >= this.maxSfxVoices) return false;
    this.activeSfxVoices++;
    window.setTimeout(() => {
      this.activeSfxVoices = Math.max(0, this.activeSfxVoices - 1);
    }, 180);
    return true;
  }

  playWhiff(heavy: boolean): void {
    if (!this.canSpawnSfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const freq = this.randomPitch(heavy ? 650 : 1200);
    this.playFilteredNoise(now, heavy ? 0.14 : 0.08, freq, 'bandpass', heavy ? 0.25 : 0.16, this.sfxGain);
  }

  playHit(heavy: boolean, isCounter = false): void {
    if (!this.canSpawnSfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    // Punch sub-thud
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = isCounter ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(this.randomPitch(heavy ? 180 : 230), now);
    osc.frequency.exponentialRampToValueAtTime(38, now + (heavy ? 0.18 : 0.1));
    g.gain.setValueAtTime(heavy ? 0.65 : 0.42, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.19 : 0.11));
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + (heavy ? 0.2 : 0.12));

    // Crisp transient crunch
    this.playFilteredNoise(
      now,
      heavy ? 0.11 : 0.06,
      this.randomPitch(heavy ? 1800 : 2400),
      'bandpass',
      heavy ? 0.45 : 0.28,
      this.sfxGain
    );
  }

  playBlock(): void {
    if (!this.canSpawnSfx() || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    // Distinct tight metallic/woody block clack (clearly different from flesh hit)
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(this.randomPitch(620), now);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.065);
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  playKoDrop(): void {
    if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.65);
    g.gain.setValueAtTime(0.75, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.7);
  }

  playCharacterGrunt(playerId: 1 | 2, hurt: boolean): void {
    if (!this.ctx || !this.voiceGain || this.ctx.state !== 'running') return;
    // Voice channel interruption: taking damage cuts off any active grunt!
    const existingStop = this.voiceChannelStoppers.get(playerId);
    if (existingStop) existingStop();

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();

    osc.type = 'sawtooth';
    const baseFreq = playerId === 1 ? 155 : 135;
    osc.frequency.setValueAtTime(this.randomPitch(hurt ? baseFreq * 1.25 : baseFreq), now);
    osc.frequency.exponentialRampToValueAtTime(hurt ? baseFreq * 0.65 : baseFreq * 0.85, now + 0.14);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(hurt ? 950 : 650, now);

    g.gain.setValueAtTime(hurt ? 0.24 : 0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    osc.connect(filter);
    filter.connect(g);
    g.connect(this.voiceGain);
    osc.start(now);
    osc.stop(now + 0.16);

    this.voiceChannelStoppers.set(playerId, () => {
      try {
        osc.stop();
      } catch {
        // already stopped
      }
    });
  }

  announce(phrase: string): void {
    this.duckMusic(850);
    if (this.ctx && this.voiceGain && this.ctx.state === 'running') {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(196, now);
      osc.frequency.setValueAtTime(293.66, now + 0.08);
      g.gain.setValueAtTime(0.22, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(g);
      g.connect(this.voiceGain);
      osc.start(now);
      osc.stop(now + 0.3);
    }

    // Optional SpeechSynthesis announcer (safe no-op in headless/unsupported browsers)
    try {
      if ('speechSynthesis' in window && this.volumes.master > 0.05 && this.volumes.voice > 0.05) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(phrase);
        utter.lang = 'en-US';
        utter.rate = 1.05;
        utter.pitch = 0.72;
        utter.volume = Math.min(1, this.volumes.master * this.volumes.voice);
        window.speechSynthesis.speak(utter);
      }
    } catch {
      // Gracefully ignore when SpeechSynthesis is unavailable
    }
  }

  processEvents(events: CombatEvent[]): void {
    for (const ev of events) {
      switch (ev.type) {
        case 'ROUND_START':
          this.announce(ev.isFinalRound ? 'Final Round!' : `Round ${ev.round}!`);
          break;
        case 'FIGHT':
          this.announce('Fight!');
          break;
        case 'WHIFF':
          this.playWhiff(ev.heavy);
          if (ev.heavy) this.playCharacterGrunt(ev.attackerId, false);
          break;
        case 'HIT':
          this.playHit(ev.heavy, false);
          this.playCharacterGrunt(ev.defenderId, true);
          break;
        case 'COUNTER_HIT':
          this.playHit(true, true);
          break;
        case 'BLOCK':
          this.playBlock();
          break;
        case 'PARRY':
          this.playBlock();
          this.announce('Parry!');
          break;
        case 'COMBO_BREAKER':
          this.playKoDrop();
          this.announce('Combo Breaker!');
          break;
        case 'STAGE_BREAK':
          this.playKoDrop();
          this.playHit(true, true);
          this.announce('Stage Break!');
          break;
        case 'WALL_SPLAT':
        case 'KNOCKDOWN':
          this.playHit(true, false);
          break;
        case 'THROW_CONNECT':
          this.playBlock();
          this.playCharacterGrunt(ev.attackerId, false);
          break;
        case 'THROW_EXECUTE':
          this.duckMusic(800);
          this.playKoDrop();
          this.playHit(true, true);
          this.announce('Throw!');
          break;
        case 'THROW_TECH':
          this.playBlock();
          break;
        case 'SUPER_FREEZE':
          this.duckMusic(1100);
          this.playKoDrop();
          break;
        case 'FINISHER_PROMPT':
          this.announce('Finish Him!');
          break;
        case 'FINISHER_START':
          this.duckMusic(1400);
          if (ev.moveName.startsWith('BRUTALITY')) this.announce('Brutality!');
          else if (ev.moveName.startsWith('OVERDRIVE')) this.announce('Overdrive!');
          else this.announce('Fatality!');
          break;
        case 'FINISHER_IMPACT':
          this.playKoDrop();
          this.playHit(true, true);
          break;
        case 'KO':
          this.playKoDrop();
          if (ev.doubleKo) this.announce('Double K.O.!');
          else if (ev.perfect) this.announce('Perfect! K.O.!');
          else this.announce('K.O.!');
          break;
        case 'TIME_OVER':
          this.announce('Time Over!');
          break;
        case 'MATCH_END':
          if (ev.winnerId === 1) this.announce('Player 1 Wins!');
          else if (ev.winnerId === 2) this.announce('Player 2 Wins!');
          break;
      }
    }
  }

  dispose(): void {
    if (this.musicTimer !== null) window.clearInterval(this.musicTimer);
    if (this.ctx) void this.ctx.close();
  }
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}
