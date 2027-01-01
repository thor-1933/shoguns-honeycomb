/**
 * Hybrid Audio Engine for Shogun's Honeycomb (Shogun Castle 3D)!
 * - Real Copyright-Free (CC-BY 4.0) Studio MP3 Soundtracks by Kevin MacLeod (incompetech.com):
 *   1. "Scheming Weasel (faster version)" — playful sneaky maze exploration
 *   2. "Run Amok" — frantic slapstick comedy chase music (crossfades in when Guards chase!)
 * - Crisp Web Audio SFX: Realistic Shoji Doors, Helicopter Spin Wind-Up, Cartoon Boing Skip,
 *   Wet Mud Splat + Bubbles + Descending "Waaah-Waaah!" Game-Show Trombone!
 */
export class GameShowAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.unlocked = false;
    this.musicVol = 0.75;
    this.sfxVol = 0.85;

    this.musicPlaying = false;
    this.chaseActive = false;

    // Preload real copyright-free MP3 tracks from public/audio/
    this.menuTrack = new Audio('/audio/monkeys-spinning-monkeys.mp3');
    this.menuTrack.loop = true;
    this.menuTrack.preload = 'auto';
    this.menuTrack.volume = 0.34;
    this.menuPlaying = false;

    this.exploreTrack = new Audio('/audio/scheming-weasel.mp3');
    this.exploreTrack.loop = true;
    this.exploreTrack.preload = 'auto';
    this.exploreTrack.volume = 0;

    this.chaseTrack = new Audio('/audio/run-amok.mp3');
    this.chaseTrack.loop = true;
    this.chaseTrack.preload = 'auto';
    this.chaseTrack.volume = 0;

    this._fadeTimer = null;
    this._targetExploreVol = 0;
    this._targetChaseVol = 0;

    // Auto-pause music if player switches apps or locks phone screen, and resume cleanly on return
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.menuTrack.pause();
        this.exploreTrack.pause();
        this.chaseTrack.pause();
      } else if (!this.muted) {
        if (this.menuPlaying) this.menuTrack.play().catch(() => {});
        if (this.musicPlaying) {
          this.exploreTrack.play().catch(() => {});
          this.chaseTrack.play().catch(() => {});
        }
      }
    });
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : this.sfxVol;
        this.master.connect(this.ctx.destination);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;
  }

  _ready() {
    if (!this.unlocked || this.muted || !this.ctx || !this.master) return false;
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return true;
  }

  setMusicVolume(v) {
    this.musicVol = Math.max(0, Math.min(1, Number(v)));
    this.menuTrack.volume = 0.45 * this.musicVol;
    if (this.musicPlaying) {
      this._targetExploreVol = this.chaseActive ? 0 : 0.56 * this.musicVol;
      this._targetChaseVol = this.chaseActive ? 0.68 * this.musicVol : 0;
    }
  }

  setSfxVolume(v) {
    this.sfxVol = Math.max(0, Math.min(1, Number(v)));
    if (this.master && this.ctx && !this.muted) {
      this.master.gain.setTargetAtTime(this.sfxVol, this.ctx.currentTime, 0.02);
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : this.sfxVol, this.ctx.currentTime, 0.02);
    }
    this.menuTrack.muted = this.muted;
    this.exploreTrack.muted = this.muted;
    this.chaseTrack.muted = this.muted;
    return this.muted;
  }

  // ==================== REAL COPYRIGHT-FREE MP3 SOUNDTRACKS ====================

  startMenuMusic() {
    this.stopMusic();
    this.menuTrack.muted = this.muted;
    this.menuTrack.volume = 0.02;
    const p = this.menuTrack.play();
    const fadeIn = () => {
      this.menuPlaying = true;
      const target = 0.48 * this.musicVol;
      let step = 0;
      const id = window.setInterval(() => {
        step++;
        if (!this.menuPlaying) {
          clearInterval(id);
          return;
        }
        this.menuTrack.volume = Math.min(target, (step / 18) * target);
        if (step >= 18) clearInterval(id);
      }, 45);
    };
    if (p && typeof p.then === 'function') {
      p.then(fadeIn).catch(() => {
        this.menuPlaying = false;
      });
    } else {
      fadeIn();
    }
  }

  stopMenuMusic() {
    this.menuPlaying = false;
    this.menuTrack.pause();
  }

  startMusic() {
    this.stopMenuMusic();
    if (this.musicPlaying) return;
    this.musicPlaying = true;
    this.chaseActive = false;

    this.exploreTrack.muted = this.muted;
    this.chaseTrack.muted = this.muted;
    this.exploreTrack.currentTime = 0;
    this.chaseTrack.currentTime = 0;
    this.exploreTrack.volume = 0.56 * this.musicVol;
    this.chaseTrack.volume = 0.0;
    this._targetExploreVol = 0.56 * this.musicVol;
    this._targetChaseVol = 0.0;

    this.exploreTrack.play().catch(() => {});
    this.chaseTrack.play().catch(() => {});

    if (this._fadeTimer === null) {
      this._fadeTimer = window.setInterval(() => this._stepCrossfade(), 40);
    }
  }

  stopMusic() {
    this.musicPlaying = false;
    this.chaseActive = false;
    this._targetExploreVol = 0;
    this._targetChaseVol = 0;
    if (this._fadeTimer !== null) {
      clearInterval(this._fadeTimer);
      this._fadeTimer = null;
    }
    this.exploreTrack.pause();
    this.chaseTrack.pause();
    this.exploreTrack.volume = 0;
    this.chaseTrack.volume = 0;
  }

  setChaseIntensity(isChasing) {
    const next = Boolean(isChasing);
    if (next === this.chaseActive) return;
    this.chaseActive = next;
    if (!this.musicPlaying) return;

    if (this.chaseActive) {
      this._targetExploreVol = 0.0;
      this._targetChaseVol = 0.68 * this.musicVol;
    } else {
      this._targetExploreVol = 0.56 * this.musicVol;
      this._targetChaseVol = 0.0;
    }
  }

  _stepCrossfade() {
    if (!this.musicPlaying) return;
    const rate = 0.08;
    const lerpVol = (curr, target) => {
      const diff = target - curr;
      if (Math.abs(diff) < 0.01) return target;
      return Math.max(0, Math.min(1, curr + diff * 0.25 + Math.sign(diff) * rate * 0.25));
    };
    this.exploreTrack.volume = lerpVol(this.exploreTrack.volume, this._targetExploreVol);
    this.chaseTrack.volume = lerpVol(this.chaseTrack.volume, this._targetChaseVol);
  }

  // ==================== REALISTIC GAME-SHOW SOUND EFFECTS ====================

  /**
   * Crisp Nintendo-style woody marimba hover tick for Landing Page buttons!
   */
  playUiHover() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    const base = 660 + Math.random() * 80;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.18, now + 0.04);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  /**
   * Punchy Japanese wooden arcade click-pop!
   */
  playUiClick() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    for (const [f0, f1, v] of [[420, 680, 0.16], [840, 1060, 0.09]]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(f1, now + 0.06);
      g.gain.setValueAtTime(v, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.085);
    }
  }

  playStartGong() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    [130.8, 196, 261.6, 392].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.97, now + 1.1);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.22 / (i + 1), now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 1.2);
    });
  }

  /**
   * Realistic Wooden Shoji Swinging Door:
   * Crisp hollow wood knock/clack + warm rushing air/paper swoosh!
   */
  playDoorSwing() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;

    // 1. Hollow wooden frame clack
    const knock = this.ctx.createOscillator();
    const kGain = this.ctx.createGain();
    knock.type = 'sine';
    const base = 320 + Math.random() * 55;
    knock.frequency.setValueAtTime(base, now);
    knock.frequency.exponentialRampToValueAtTime(140, now + 0.045);
    kGain.gain.setValueAtTime(0.22, now);
    kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    knock.connect(kGain);
    kGain.connect(this.master);
    knock.start(now);
    knock.stop(now + 0.06);

    // 2. Soft paper & air swoosh as the double doors swing open
    const dur = 0.19;
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const env = Math.sin((i / data.length) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.4;
    bp.frequency.setValueAtTime(550, now);
    bp.frequency.exponentialRampToValueAtTime(1450, now + dur * 0.45);
    bp.frequency.exponentialRampToValueAtTime(420, now + dur);

    const nGain = this.ctx.createGain();
    nGain.gain.value = 0.24;

    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(this.master);
    noise.start(now);
  }

  playLockedBonk() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    // Solid hollow wooden thud (two resonant wood frequencies)
    for (const [f0, f1, v] of [
      [185, 82, 0.26],
      [390, 195, 0.14],
    ]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(f1, now + 0.12);
      g.gain.setValueAtTime(v, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.15);
    }
  }

  playDash() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const dur = 0.22;
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1350, now);
    bp.frequency.exponentialRampToValueAtTime(380, now + dur);
    const g = this.ctx.createGain();
    g.gain.value = 0.24;
    src.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    src.start(now);
  }

  playGuardWhistle() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoG = this.ctx.createGain();
    const g = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(2200, now);
    osc.frequency.linearRampToValueAtTime(2550, now + 0.18);
    lfo.frequency.value = 34;
    lfoG.gain.value = 140;
    lfo.connect(lfoG);
    lfoG.connect(osc.frequency);

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.32);
    lfo.stop(now + 0.32);
  }

  playWhack() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.2);
    g.gain.setValueAtTime(0.35, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  /**
   * Huge Wet Mud SPLAT + Squelchy Bubbles + Comical Descending Game-Show Trombone ("Waaah-Waaah!")
   */
  playMudSplash() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;

    // 1. Deep wet impact thump
    const thump = this.ctx.createOscillator();
    const tg = this.ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(160, now);
    thump.frequency.exponentialRampToValueAtTime(38, now + 0.26);
    tg.gain.setValueAtTime(0.45, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    thump.connect(tg);
    tg.connect(this.master);
    thump.start(now);
    thump.stop(now + 0.3);

    // 2. Massive juicy mud splash burst
    const dur = 0.65;
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (data.length * 0.32));
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1100, now);
    bp.frequency.exponentialRampToValueAtTime(220, now + dur);
    bp.Q.value = 0.9;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.46, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(bp);
    bp.connect(ng);
    ng.connect(this.master);
    src.start(now);

    // 3. Wet mud bubble pops (0.12s, 0.24s, 0.38s)
    for (const [delay, f0] of [[0.12, 260], [0.24, 340], [0.38, 220]]) {
      const b = this.ctx.createOscillator();
      const bg = this.ctx.createGain();
      b.type = 'sine';
      b.frequency.setValueAtTime(f0, now + delay);
      b.frequency.exponentialRampToValueAtTime(f0 * 1.9, now + delay + 0.08);
      bg.gain.setValueAtTime(0.18, now + delay);
      bg.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.09);
      b.connect(bg);
      bg.connect(this.master);
      b.start(now + delay);
      b.stop(now + delay + 0.1);
    }

    // 4. Comical game-show descending "Waaah-Waaah-Waaaaah!" trombone
    const sadNotes = [
      [311.1, 0.48, 0.26],
      [293.7, 0.76, 0.26],
      [277.2, 1.04, 0.55],
    ];
    for (const [freq, off, len] of sadNotes) {
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + off);
      osc.frequency.linearRampToValueAtTime(freq * 0.9, now + off + len);
      lp.type = 'lowpass';
      lp.frequency.value = 780;
      g.gain.setValueAtTime(0.001, now + off);
      g.gain.linearRampToValueAtTime(0.16, now + off + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + off + len);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.master);
      osc.start(now + off);
      osc.stop(now + off + len + 0.03);
    }
  }

  playFootstep() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(210 + Math.random() * 50, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.032);
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.042);
  }

  playPeekCamera() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(840, now + 0.18);
    g.gain.setValueAtTime(0.15, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  /**
   * Ninja Smoke Bomb POOF! (deep muffled thump + billowing smoke hiss)
   */
  playSmokeBomb() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;

    // 1. Crisp ninja poof thump
    const thump = this.ctx.createOscillator();
    const tg = this.ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(210, now);
    thump.frequency.exponentialRampToValueAtTime(48, now + 0.14);
    tg.gain.setValueAtTime(0.38, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    thump.connect(tg);
    tg.connect(this.master);
    thump.start(now);
    thump.stop(now + 0.18);

    // 2. Billowing smoke cloud hiss
    const dur = 0.55;
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (d.length * 0.36));
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2200, now);
    lp.frequency.exponentialRampToValueAtTime(360, now + dur);
    const ng = this.ctx.createGain();
    ng.gain.value = 0.34;
    src.connect(lp);
    lp.connect(ng);
    ng.connect(this.master);
    src.start(now);
  }

  /**
   * CRAZY Party Popper Celebration!
   * Double-barrel Party Popper BANGS + MLG/Game-Show Airhorn + Brass Victory Fanfare + Crowd Cheer!
   */
  playVictoryFanfare() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;

    // 1. Double-barrel Party Popper BANGS (t = 0.0s, 0.24s, 0.52s)
    for (const popT of [0, 0.24, 0.52]) {
      const popDur = 0.16;
      const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * popDur), this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (d.length * 0.22));
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.value = 1400;
      const pg = this.ctx.createGain();
      pg.gain.value = 0.48;
      src.connect(hp);
      hp.connect(pg);
      pg.connect(this.master);
      src.start(now + popT);

      const punch = this.ctx.createOscillator();
      const punchG = this.ctx.createGain();
      punch.type = 'sine';
      punch.frequency.setValueAtTime(340, now + popT);
      punch.frequency.exponentialRampToValueAtTime(55, now + popT + 0.09);
      punchG.gain.setValueAtTime(0.4, now + popT);
      punchG.gain.exponentialRampToValueAtTime(0.001, now + popT + 0.1);
      punch.connect(punchG);
      punchG.connect(this.master);
      punch.start(now + popT);
      punch.stop(now + popT + 0.12);
    }

    // 2. Crazy Party Airhorn Triplet ("BWAA-BWAA-BWAAAAAAH!")
    for (const [off, len] of [[0.14, 0.12], [0.3, 0.12], [0.46, 0.62]]) {
      for (const det of [-9, 0, 9]) {
        const osc = this.ctx.createOscillator();
        const lp = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.value = 466.16; // Bb4 party horn
        osc.detune.value = det;
        lp.type = 'lowpass';
        lp.frequency.value = 1850;
        g.gain.setValueAtTime(0.001, now + off);
        g.gain.linearRampToValueAtTime(0.085, now + off + 0.02);
        g.gain.setValueAtTime(0.075, now + off + len * 0.8);
        g.gain.exponentialRampToValueAtTime(0.001, now + off + len);
        osc.connect(lp);
        lp.connect(g);
        g.connect(this.master);
        osc.start(now + off);
        osc.stop(now + off + len + 0.04);
      }
    }

    // 3. Triumphant Game-Show Brass & Chime Arpeggio
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    notes.forEach((freq, i) => {
      const t0 = now + 0.18 + i * 0.085;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.22, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.45);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + 0.48);
    });

    // 4. Studio Audience Cheering & Applause Swell
    const cheerDur = 1.9;
    const cBuf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * cheerDur), this.ctx.sampleRate);
    const cd = cBuf.getChannelData(0);
    for (let i = 0; i < cd.length; i++) {
      const u = i / cd.length;
      const env = Math.sin(Math.min(1, u * 3.5) * (Math.PI / 2)) * (1 - u * 0.75);
      cd[i] = (Math.random() * 2 - 1) * env;
    }
    const cSrc = this.ctx.createBufferSource();
    cSrc.buffer = cBuf;
    const cBp = this.ctx.createBiquadFilter();
    cBp.type = 'bandpass';
    cBp.frequency.value = 1150;
    cBp.Q.value = 0.75;
    const cG = this.ctx.createGain();
    cG.gain.value = 0.28;
    cSrc.connect(cBp);
    cBp.connect(cG);
    cG.connect(this.master);
    cSrc.start(now + 0.1);
  }

  playWiggleTap(progress01) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    const base = 380 + progress01 * 480;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.25, now + 0.065);
    g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  playEscapePop() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    [523, 784, 1046].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = f;
      g.gain.setValueAtTime(0.001, now + i * 0.045);
      g.gain.linearRampToValueAtTime(0.22, now + i * 0.045 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.045 + 0.18);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now + i * 0.045);
      osc.stop(now + i * 0.045 + 0.2);
    });
  }

  /**
   * Hilarious accelerating Olympic Hammer-Throw helicopter spin whooshes!
   */
  playSpinWindup() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const times = [0.0, 0.24, 0.44, 0.61, 0.74];
    times.forEach((off, idx) => {
      const dur = 0.14;
      const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.sin((i / d.length) * Math.PI);
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 2.0;
      const baseF = 380 + idx * 170;
      bp.frequency.setValueAtTime(baseF, now + off);
      bp.frequency.exponentialRampToValueAtTime(baseF * 1.9, now + off + dur);
      const g = this.ctx.createGain();
      g.gain.value = 0.26;
      src.connect(bp);
      bp.connect(g);
      g.connect(this.master);
      src.start(now + off);
    });
  }

  /**
   * Classic cartoon springy "BOING!" when skipping like a pebble across the mud!
   */
  playBoingSkip() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoG = this.ctx.createGain();
    const g = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(460, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.3);

    lfo.frequency.value = 24;
    lfoG.gain.value = 55;
    lfo.connect(lfoG);
    lfoG.connect(osc.frequency);

    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.34);
    lfo.stop(now + 0.34);
  }

  /**
   * Crisp rising-pitch arcade Golden Coin chime (pitches up with combo!)
   */
  playCoinPickup(combo = 1) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const mult = 1 + Math.min(6, combo - 1) * 0.08;
    for (const [f, off] of [[987.77 * mult, 0], [1318.51 * mult, 0.055]]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = f;
      g.gain.setValueAtTime(0.001, now + off);
      g.gain.linearRampToValueAtTime(0.2, now + off + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, now + off + 0.16);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now + off);
      osc.stop(now + off + 0.18);
    }
  }

  /**
   * Punchy "CLOSE CALL! +5 COINS" arcade combo fanfare when juking a clumsy Guard!
   */
  playCloseCall() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    [587.33, 880, 1174.66].forEach((freq, i) => {
      const t0 = now + i * 0.05;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.22, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + 0.24);
    });
  }

  playStartWhistle() {
    this.playStartGong();
  }

  playDashWhoosh() {
    this.playDash();
  }

  playMudTossWhistle() {
    this.playTossLaunch();
  }

  playPartyPopper() {
    // Party popper bangs are already built into playVictoryFanfare()
  }

  playWarningBeep() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(780, now);
    osc.frequency.setValueAtTime(980, now + 0.08);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  playTossLaunch() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    // Comical cartoon slide-whistle flying through the air!
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(1250, now + 0.36);
    osc.frequency.exponentialRampToValueAtTime(210, now + 0.92);
    g.gain.setValueAtTime(0.26, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.94);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.96);
  }
}
