import * as THREE from 'three';
import { GameShowAudio } from './game/audio.js';
import { HoneycombGameEngine } from './game/engine.js';
import { ShogunsGazeEngine } from './game/gazeEngine.js';
import { CrumbleRoofEngine } from './game/crumbleEngine.js';
import { BridgeBlitzEngine } from './game/bridgeEngine.js';
import { LaserDojoEngine } from './game/laserEngine.js';
import { createContestantModel, DEFAULT_APPEARANCE } from './game/models.js';
import { InputController } from './controls/input.js';

const canvas = document.getElementById('game-canvas');
const homeOverlay = document.getElementById('home-overlay');
const homePlayBtn = document.getElementById('home-play-btn');
const homeCostumesBtn = document.getElementById('home-costumes-btn');
const homeRecordsBtn = document.getElementById('home-records-btn');
const homeSettingsBtn = document.getElementById('home-settings-btn');
const homeCostumeBadge = document.getElementById('home-costume-badge');
const homeCoinsText = document.getElementById('home-coins-text');
const homeCoinGoal = document.getElementById('home-coin-goal');
const hudCoinsVal = document.getElementById('hud-coins-val');
const viewToggleBtn = document.getElementById('view-toggle-btn');
const shareBtn = document.getElementById('share-btn');
const homeMusicPill = document.getElementById('home-music-pill');
const homeEqBars = document.getElementById('home-eq-bars');
const homeMusicLabel = document.getElementById('home-music-label');
const homeFsPill = document.getElementById('home-fs-pill');
const hudFsBtn = document.getElementById('hud-fs-btn');
const rotateOverlay = document.getElementById('rotate-overlay');
const rotateTitle = document.getElementById('rotate-title');
const rotateDesc = document.getElementById('rotate-desc');
const rotateFsBtn = document.getElementById('rotate-fs-btn');

const gamesOverlay = document.getElementById('games-overlay');
const gamesBackBtn = document.getElementById('games-back-btn');
const showdownPlayBtn = document.getElementById('showdown-play-btn');
const showdownBestBadge = document.getElementById('showdown-best-badge');
const gameTiles = document.querySelectorAll('.game-tile');
const gamesToast = document.getElementById('games-toast');

const costumesOverlay = document.getElementById('costumes-overlay');
const avatarPreviewCanvas = document.getElementById('avatar-preview-canvas');
const randomAvatarBtn = document.getElementById('random-avatar-btn');
const costumesCloseBtn = document.getElementById('costumes-close-btn');

const settingsTabs = document.querySelectorAll('.stab');
const musicVolSlider = document.getElementById('music-vol-slider');
const musicVolVal = document.getElementById('music-vol-val');
const sfxVolSlider = document.getElementById('sfx-vol-slider');
const sfxVolVal = document.getElementById('sfx-vol-val');
const gfxBtns = document.querySelectorAll('.seg-btn[data-gfx]');
const camSensSlider = document.getElementById('cam-sens-slider');
const camSensVal = document.getElementById('cam-sens-val');
const invertYBtn = document.getElementById('invert-y-btn');

const recordsOverlay = document.getElementById('records-overlay');
const recordsCloseBtn = document.getElementById('records-close-btn');
const recEasy = document.getElementById('rec-easy');
const recMedium = document.getElementById('rec-medium');
const recCrazy = document.getElementById('rec-crazy');
const recWins = document.getElementById('rec-wins');
const recMud = document.getElementById('rec-mud');

const menuOverlay = document.getElementById('menu-overlay');
const modeSelectKicker = document.getElementById('mode-select-kicker');
const modeSelectTitle = document.getElementById('mode-select-title');
const honeycombBackBtn = document.getElementById('honeycomb-back-btn');
const modeCards = document.querySelectorAll('.ema-card');
const modeLockToast = document.getElementById('mode-lock-toast');
const playBtn = document.getElementById('play-btn');
const mudLensOverlay = document.getElementById('mud-lens-overlay');
const settingsOverlay = document.getElementById('settings-overlay');
const settingsOpenBtn = document.getElementById('settings-open-btn');
const settingsCloseBtn = document.getElementById('settings-close-btn');
const settingsMuteBtn = document.getElementById('settings-mute-btn');

const hudEl = document.getElementById('hud');
const roundPill = document.getElementById('round-pill');
const timerPill = document.getElementById('timer-pill');
const escapePill = document.getElementById('escape-pill');
const doorsPill = document.getElementById('doors-pill');
const bannerEl = document.getElementById('banner');
const bannerIcon = document.getElementById('banner-icon');
const bannerTextEl = document.getElementById('banner-text');
const struggleBox = document.getElementById('struggle-box');
const struggleFill = document.getElementById('struggle-fill');
const struggleTimeFill = document.getElementById('struggle-time-fill');
const dashFill = document.getElementById('dash-fill');
const spaceCallout = document.getElementById('space-callout');
const spaceAbilityName = document.getElementById('space-ability-name');
const cGaugeEl = document.getElementById('c-gauge');
const peekFill = document.getElementById('peek-fill');
const peekBtn = document.getElementById('peek-btn');
const peekLabel = document.getElementById('peek-label');
const cAbilityName = document.getElementById('c-ability-name');
const cCallout = document.getElementById('c-callout');
const btnPeekTouch = document.getElementById('btn-peek');
const btnDashTouch = document.getElementById('btn-dash');
const muteBtn = document.getElementById('mute-btn');
const eqBars = document.getElementById('eq-bars');
const muteLabel = document.getElementById('mute-label');
const menuBtn = document.getElementById('menu-btn');

const BANNER_SVGS = {
  alert:
    '<svg class="b-pulse" viewBox="0 0 24 24"><path d="M12 2L2 20h20L12 2z" fill="#ffe047" stroke="#4a1208" stroke-width="2" stroke-linejoin="round"/><rect x="11" y="9" width="2" height="5" rx="1" fill="#4a1208"/><circle cx="12" cy="16.5" r="1.3" fill="#4a1208"/></svg>',
  cam:
    '<svg class="b-pulse" viewBox="0 0 24 24"><line x1="2" y1="6" x2="22" y2="6" stroke="#2c1004" stroke-width="2.5" stroke-linecap="round"/><line x1="12" y1="6" x2="12" y2="11" stroke="#2c1004" stroke-width="2.2"/><rect x="5" y="11" width="14" height="8" rx="4" fill="#3b9cff" stroke="#2c1004" stroke-width="2"/></svg>',
  spin:
    '<svg class="b-spin" viewBox="0 0 24 24"><path d="M12 3a9 9 0 1 1-8.5 6" fill="none" stroke="#2c1004" stroke-width="2.8" stroke-linecap="round"/><polygon points="2,6 8,7 5,12" fill="#2c1004"/></svg>',
  mud:
    '<svg class="b-pulse" viewBox="0 0 24 24"><path d="M12 3C8 9 5 12 5 15.5a7 7 0 0 0 14 0C19 12 16 9 12 3z" fill="#ffe066" stroke="#2e1606" stroke-width="2"/></svg>',
  win:
    '<svg class="b-pulse" viewBox="0 0 24 24"><polygon points="12,2 15,9 22,9.5 16.5,14 18.2,21 12,17.2 5.8,21 7.5,14 2,9.5 9,9" fill="#ffe047" stroke="#0e4725" stroke-width="2" stroke-linejoin="round"/></svg>',
  escape:
    '<svg class="b-pulse" viewBox="0 0 24 24"><path d="M4 12h14M13 6l6 6-6 6" fill="none" stroke="#082913" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  bonk:
    '<svg class="b-pulse" viewBox="0 0 24 24"><polygon points="12,1 14.8,8 22,6.5 16.8,12 22,17.5 14.8,16 12,23 9.2,16 2,17.5 7.2,12 2,6.5 9.2,8" fill="#ff474d" stroke="#2c1004" stroke-width="1.8" stroke-linejoin="round"/></svg>',
};

const endOverlay = document.getElementById('end-overlay');
const endCard = document.getElementById('end-card');
const hankoJp = document.getElementById('hanko-jp');
const hankoEn = document.getElementById('hanko-en');
const endStamp = document.getElementById('end-stamp');
const endRank = document.getElementById('end-rank');
const rankLetter = document.getElementById('rank-letter');
const mudSneakerSvg = document.getElementById('mud-sneaker-svg');
const endTitle = document.getElementById('end-title');
const endReason = document.getElementById('end-reason');
const statTime = document.getElementById('stat-time');
const statCoins = document.getElementById('stat-coins');
const statDoors = document.getElementById('stat-doors');
const nextBtn = document.getElementById('next-btn');
const retryBtn = document.getElementById('retry-btn');
const backMenuBtn = document.getElementById('back-menu-btn');

const SHOWDOWN_POOL = ['honeycomb', 'gaze', 'crumble', 'bridge', 'laser'];

const GAME_META = {
  honeycomb: {
    id: 'honeycomb',
    title: "SHOGUN'S HONEYCOMB",
    kicker: 'SHOGUN CASTLE · 3D MAZE ARENA',
    spaceLabel: 'Dive Roll',
    spaceCallout: 'PRESS [SPACE] DIVE-ROLL!',
  },
  gaze: {
    id: 'gaze',
    title: "SHOGUN'S GAZE",
    kicker: 'SHOGUN CASTLE · RED LIGHT FREEZE',
    spaceLabel: 'Dive Roll',
    spaceCallout: 'PRESS [SPACE] DIVE-ROLL!',
  },
  crumble: {
    id: 'crumble',
    title: 'CRUMBLE ROOF',
    kicker: 'SHOGUN CASTLE · FALLING HEX SURVIVAL',
    spaceLabel: 'Jump',
    spaceCallout: 'PRESS [SPACE] TO JUMP!',
  },
  bridge: {
    id: 'bridge',
    title: 'BRIDGE BLITZ',
    kicker: 'SHOGUN CASTLE · SWAYING MUD CANYON',
    spaceLabel: 'Dive Roll',
    spaceCallout: 'PRESS [SPACE] DIVE-ROLL!',
  },
  laser: {
    id: 'laser',
    title: 'LASER DOJO',
    kicker: 'SHOGUN CASTLE · NEON LASER SURVIVAL',
    spaceLabel: 'Jump',
    spaceCallout: 'PRESS [SPACE] TO JUMP!',
  },
};

// 5-Stage Random Showdown Speedrun state (Stumble-Guys style!)
let showdownActive = false;
let showdownQueue = [];
let showdownIndex = 0;
let showdownLives = 3;
let showdownTotalTime = 0;
let showdownTotalCoins = 0;

function syncShowdownBestUI() {
  if (!showdownBestBadge) return;
  const best = Number(localStorage.getItem('shogun_showdown_best') || '0');
  showdownBestBadge.textContent = best > 0
    ? `BEST 5-STAGE CROWN TIME: ${best.toFixed(1)}s · 3 HEARTS · +50 CROWN BONUS`
    : 'ALL 5 MAPS BACK-TO-BACK · 3 HEARTS · +50 CROWN BONUS';
}

function startShowdownRun() {
  showdownActive = true;
  showdownQueue = [...SHOWDOWN_POOL].sort(() => Math.random() - 0.5);
  showdownIndex = 0;
  showdownLives = 3;
  showdownTotalTime = 0;
  showdownTotalCoins = 0;
  selectedGame = showdownQueue[0];
  launchMode('easy', true);
}

const MODE_ORDER = ['easy', 'medium', 'crazy'];
let selectedGame = 'honeycomb';
let selectedMode = 'easy';
let autoNextTimerId = null;
let autoNextCountdown = 0;

function clearAutoNext() {
  if (autoNextTimerId !== null) {
    clearInterval(autoNextTimerId);
    autoNextTimerId = null;
  }
  autoNextCountdown = 0;
  nextBtn.textContent = 'NEXT ROUND';
}

function loadUnlockedByGame() {
  const rec = loadRecords();
  let legacy = {};
  let byGame = {};
  try {
    legacy = JSON.parse(localStorage.getItem('shogun_unlocked') || '{}');
    byGame = JSON.parse(localStorage.getItem('shogun_unlocked_maps') || '{}');
  } catch {}
  return {
    honeycomb: {
      easy: true,
      medium: Boolean(byGame.honeycomb?.medium || legacy.medium || rec.easy),
      crazy: Boolean(byGame.honeycomb?.crazy || legacy.crazy || rec.medium),
    },
    gaze: { easy: true, medium: Boolean(byGame.gaze?.medium), crazy: Boolean(byGame.gaze?.crazy) },
    crumble: { easy: true, medium: Boolean(byGame.crumble?.medium), crazy: Boolean(byGame.crumble?.crazy) },
    bridge: { easy: true, medium: Boolean(byGame.bridge?.medium), crazy: Boolean(byGame.bridge?.crazy) },
    laser: { easy: true, medium: Boolean(byGame.laser?.medium), crazy: Boolean(byGame.laser?.crazy) },
  };
}

let unlockedByGame = loadUnlockedByGame();

function getUnlockedModes() {
  return unlockedByGame[selectedGame] || unlockedByGame.honeycomb;
}

function unlockNextMode(completedMode) {
  const u = getUnlockedModes();
  if (completedMode === 'easy') u.medium = true;
  if (completedMode === 'medium') u.crazy = true;
  try {
    localStorage.setItem('shogun_unlocked_maps', JSON.stringify(unlockedByGame));
    if (selectedGame === 'honeycomb') {
      localStorage.setItem('shogun_unlocked', JSON.stringify(u));
    }
  } catch {}
  syncModeLocksUI();
}

function syncModeLocksUI() {
  const u = getUnlockedModes();
  const meta = GAME_META[selectedGame] || GAME_META.honeycomb;
  if (modeSelectTitle) modeSelectTitle.textContent = meta.title;
  if (modeSelectKicker) modeSelectKicker.textContent = meta.kicker;
  modeCards.forEach((card) => {
    const mId = card.dataset.mode;
    const isLocked = !u[mId];
    card.classList.toggle('locked', isLocked);
    const lockEl = card.querySelector('.lock-badge');
    if (lockEl) lockEl.classList.toggle('hidden', !isLocked);
  });
  if (!u[selectedMode]) {
    selectedMode = 'easy';
    modeCards.forEach((c) => c.classList.toggle('active', c.dataset.mode === 'easy'));
  }
}

function loadAppearance() {
  try {
    const saved = JSON.parse(localStorage.getItem('shogun_appearance') || '{}');
    return { ...DEFAULT_APPEARANCE, ...saved };
  } catch {
    return { ...DEFAULT_APPEARANCE };
  }
}

let playerAppearance = loadAppearance();

function loadSettings() {
  try {
    return {
      musicVol: 75,
      sfxVol: 85,
      graphics: 'high',
      camSens: 100,
      invertY: false,
      ...JSON.parse(localStorage.getItem('shogun_settings') || '{}'),
    };
  } catch {
    return { musicVol: 75, sfxVol: 85, graphics: 'high', camSens: 100, invertY: false };
  }
}

let userSettings = loadSettings();

function persistSettings() {
  try {
    localStorage.setItem('shogun_settings', JSON.stringify(userSettings));
  } catch {}
}

function loadRecords() {
  try {
    return JSON.parse(localStorage.getItem('shogun_records') || '{}');
  } catch {
    return {};
  }
}

let totalCoins = Number(localStorage.getItem('shogun_coins') || '0') || 0;
let lastRunSummary = null;

function addCoins(amount) {
  if (!amount || amount <= 0) return;
  totalCoins += amount;
  try {
    localStorage.setItem('shogun_coins', String(totalCoins));
  } catch {}
  syncCoinsUI();
}

function syncCoinsUI() {
  if (homeCoinsText) homeCoinsText.textContent = `${totalCoins} COINS`;
  if (homeCoinGoal) {
    if (totalCoins < 30) homeCoinGoal.textContent = `· ${30 - totalCoins} MORE FOR FRIEND RACE`;
    else if (totalCoins < 100) homeCoinGoal.textContent = `· ${100 - totalCoins} MORE FOR GAUNTLET`;
    else homeCoinGoal.textContent = '· ALL REWARDS READY!';
  }
}

function saveRecord(won, modeId, timeStr) {
  const rec = loadRecords();
  rec.wins = (rec.wins || 0) + (won ? 1 : 0);
  rec.mud = (rec.mud || 0) + (won ? 0 : 1);
  if (won) {
    const t = Number(timeStr);
    if (!rec[modeId] || t < rec[modeId]) rec[modeId] = t;
  }
  try {
    localStorage.setItem('shogun_records', JSON.stringify(rec));
  } catch {}
}

function refreshRecordsUI() {
  const rec = loadRecords();
  recEasy.textContent = rec.easy ? `${rec.easy.toFixed(1)}s` : '--';
  recMedium.textContent = rec.medium ? `${rec.medium.toFixed(1)}s` : '--';
  recCrazy.textContent = rec.crazy ? `${rec.crazy.toFixed(1)}s` : '--';
  recWins.textContent = String(rec.wins || 0);
  recMud.textContent = String(rec.mud || 0);
}

// ==================== LIVE 3D AVATAR PREVIEW RENDERER ====================
let previewRenderer = null;
let previewScene = null;
let previewCamera = null;
let previewAvatar = null;

function ensureAvatarPreview() {
  if (previewRenderer) return;
  previewRenderer = new THREE.WebGLRenderer({ canvas: avatarPreviewCanvas, alpha: true, antialias: true });
  previewRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  previewRenderer.setSize(200, 245, false);
  previewScene = new THREE.Scene();
  previewCamera = new THREE.PerspectiveCamera(36, 200 / 245, 0.1, 20);
  previewCamera.position.set(0, 1.15, 3.0);
  previewCamera.lookAt(0, 0.92, 0);
  previewScene.add(new THREE.HemisphereLight(0xfff8e8, 0x3b6e9c, 1.25));
  const key = new THREE.DirectionalLight(0xfff5d6, 1.6);
  key.position.set(2.5, 4, 3);
  previewScene.add(key);
}

function rebuildAvatarPreview() {
  if (!previewScene) return;
  if (previewAvatar) {
    previewAvatar.root.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((mt) => {
          if (mt.map) mt.map.dispose();
          mt.dispose();
        });
      }
    });
    previewScene.remove(previewAvatar.root);
  }
  previewAvatar = createContestantModel(playerAppearance);
  previewScene.add(previewAvatar.root);
}

function syncCustomizerUI() {
  document.querySelectorAll('[data-part]').forEach((group) => {
    const part = group.dataset.part;
    const val = playerAppearance[part];
    group.querySelectorAll('[data-val]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.val === val);
    });
  });
  const styleLabel = playerAppearance.hairStyle.toUpperCase();
  const gearLabel = playerAppearance.headgear === 'none' ? '' : ` · ${playerAppearance.headgear.toUpperCase()}`;
  homeCostumeBadge.textContent = `CUSTOM CONTESTANT · ${styleLabel}${gearLabel}`;
  try {
    localStorage.setItem('shogun_appearance', JSON.stringify(playerAppearance));
  } catch {}
  if (typeof engines !== 'undefined') {
    Object.values(engines).forEach((eng) => eng.setAppearance(playerAppearance));
  }
  rebuildAvatarPreview();
}

modeCards.forEach((card) => {
  card.addEventListener('click', () => {
    const mId = card.dataset.mode;
    if (!getUnlockedModes()[mId]) {
      card.classList.remove('shake-lock');
      void card.offsetWidth;
      card.classList.add('shake-lock');
      const req = mId === 'medium' ? 'Easy Mode' : 'Medium Mode';
      modeLockToast.textContent = `Beat ${req} first to unlock ${mId.toUpperCase()} MODE!`;
      modeLockToast.classList.remove('hidden');
      return;
    }
    modeLockToast.classList.add('hidden');
    selectedMode = mId;
    modeCards.forEach((c) => c.classList.toggle('active', c === card));
  });
});

function formatClock(secs) {
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  return `${String(mins).padStart(2, '0')}:${rem < 10 ? '0' : ''}${rem.toFixed(1)}`;
}

function triggerMudLens() {
  mudLensOverlay.classList.add('hidden');
  void mudLensOverlay.offsetWidth; // restart slide-down animation
  mudLensOverlay.classList.remove('hidden');
}

function clearMudLens() {
  mudLensOverlay.classList.add('hidden');
}

const audio = new GameShowAudio();

const HEART_ALIVE_SVG =
  '<svg class="heart-svg alive" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" fill="#e62236" stroke="#5e0910" stroke-width="1.6"/><ellipse cx="7.8" cy="7.5" rx="2.1" ry="1.2" transform="rotate(-32 7.8 7.5)" fill="#ff99a4" opacity="0.75"/></svg>';
const HEART_LOST_SVG =
  '<svg class="heart-svg lost" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" fill="#4a4646" stroke="#221e1e" stroke-width="1.6"/><path d="M12 5.5L10.3 9.5L13.5 12.5L11.2 17.5" fill="none" stroke="#1c1919" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';

let lastHeartSig = '';

const engineCallbacks = {
  onMudLensSplat() {
    triggerMudLens();
  },
  onHUD(state) {
    if (showdownActive) {
      const meta = GAME_META[selectedGame] || GAME_META.honeycomb;
      roundPill.textContent = `STAGE ${showdownIndex + 1}/5 · ${meta.title}`;
    } else {
      roundPill.textContent = state.modeLabel;
    }
    timerPill.textContent = formatClock(state.elapsed);
    if (selectedGame === 'bridge' || selectedGame === 'gaze') {
      doorsPill.textContent = `${state.doorsOpened}m`;
    } else if (selectedGame === 'crumble') {
      doorsPill.textContent = `${state.doorsOpened} Tiles`;
    } else if (selectedGame === 'laser') {
      doorsPill.textContent = `${state.doorsOpened} Waves`;
    } else {
      doorsPill.textContent = `${state.doorsOpened} Doors`;
    }
    if (hudCoinsVal) hudCoinsVal.textContent = String(state.coinsEarned || 0);
    if (viewToggleBtn) viewToggleBtn.textContent = state.cameraView === 'fp' ? '1P [V]' : '3P [V]';

    // Render crisp red/grey Heart Lives (Showdown shows 3 Showdown Hearts!)
    const maxHearts = showdownActive ? 3 : Math.max(1, state.maxEscapes || 1);
    const aliveHearts = showdownActive
      ? Math.max(0, Math.min(3, showdownLives))
      : Math.max(0, Math.min(maxHearts, state.escapesLeft));
    const sig = `${showdownActive ? 'S' : 'N'}/${aliveHearts}/${maxHearts}/${state.safeDoorsLeft}`;
    if (sig !== lastHeartSig) {
      lastHeartSig = sig;
      let html = '';
      for (let i = 0; i < maxHearts; i++) {
        html += i < aliveHearts ? HEART_ALIVE_SVG : HEART_LOST_SVG;
      }
      if (state.safeDoorsLeft > 0) {
        html += `<span class="safe-doors-tag">SAFE: ${state.safeDoorsLeft}</span>`;
      }
      escapePill.innerHTML = html;
    }

    if (state.bannerText) {
      bannerTextEl.textContent = state.bannerText;
      const bType = state.bannerType || 'alert';
      bannerIcon.innerHTML = BANNER_SVGS[bType] || BANNER_SVGS.alert;
      bannerEl.className = `tv-banner type-${bType}`;
    } else {
      bannerEl.classList.add('hidden');
    }

    if (state.phase === 'struggle') {
      struggleBox.classList.remove('hidden');
      const headerEl = struggleBox.querySelector('.struggle-header');
      if (headerEl) {
        headerEl.textContent = input.mode === 'touch' ? 'TAP TO ESCAPE!' : 'PRESS SPACE TO ESCAPE';
      }
      struggleFill.style.width = `${Math.min(100, state.struggleProgress * 100)}%`;
      struggleTimeFill.style.width = `${Math.min(100, state.struggleTimeFrac * 100)}%`;
    } else {
      struggleBox.classList.add('hidden');
    }

    const meta = GAME_META[selectedGame] || GAME_META.honeycomb;
    if (spaceAbilityName) spaceAbilityName.textContent = meta.spaceLabel;
    if (btnDashTouch) btnDashTouch.textContent = meta.spaceLabel;
    if (spaceCallout) spaceCallout.textContent = meta.spaceCallout;
    dashFill.style.width = `${state.dashFrac * 100}%`;
    spaceCallout.classList.toggle('hidden', !state.suggestSpace);

    const hasCAbility = state.cAbilityType && state.cAbilityType !== 'none';
    if (cGaugeEl) cGaugeEl.classList.toggle('hidden', !hasCAbility);
    peekBtn.classList.toggle('hidden', !hasCAbility);
    btnPeekTouch.classList.toggle('hidden', !hasCAbility);

    if (hasCAbility) {
      peekFill.style.width = `${state.peekActive ? 100 : state.peekFrac * 100}%`;
      const isSmoke = state.cAbilityType === 'smoke';
      const baseName = isSmoke ? 'Smoke Bomb' : 'TV Cam';
      cAbilityName.textContent = baseName;
      btnPeekTouch.textContent = state.peekReady ? baseName : `${Math.ceil(state.peekCooldown)}s`;
      btnPeekTouch.classList.toggle('smoke-mode', isSmoke);
      btnPeekTouch.classList.toggle('disabled', !state.peekReady && !state.peekActive);
      btnPeekTouch.classList.toggle('pulse-hint', Boolean(state.suggestC));
      peekBtn.classList.toggle('smoke-mode', isSmoke);
      peekBtn.classList.toggle('pulse-hint', Boolean(state.suggestC));
      cCallout.classList.toggle('hidden', !state.suggestC);
      cCallout.textContent = isSmoke ? 'PRESS [C] SMOKE!' : 'PRESS [C] CAM!';

      if (state.peekActive) {
        peekLabel.textContent = 'LIVE CAM!';
        peekBtn.classList.remove('disabled');
      } else if (!state.peekReady) {
        peekLabel.textContent = `${baseName} ${Math.ceil(state.peekCooldown)}s`;
        peekBtn.classList.add('disabled');
      } else {
        peekLabel.textContent = `${baseName} [C]`;
        peekBtn.classList.remove('disabled');
      }
    }
  },
  onRoundEnd({ won, modeId, modeLabel, time, doorsOpened, coinsEarned = 0, reason }) {
    saveRecord(won, modeId, time);
    addCoins(coinsEarned);
    clearAutoNext();
    struggleBox.classList.add('hidden');
    hudEl.classList.add('hidden');
    endOverlay.classList.remove('hidden');

    if (showdownActive) {
      const stageNum = showdownIndex + 1;
      const tVal = Number(time) || 0;
      showdownTotalTime += tVal;
      showdownTotalCoins += coinsEarned;

      if (won) {
        if (stageNum >= showdownQueue.length) {
          // BEAT ALL 5 STAGES — SHOGUN CROWN CHAMPION!!
          const crownBonus = 50;
          addCoins(crownBonus);
          showdownTotalCoins += crownBonus;
          const prevBest = Number(localStorage.getItem('shogun_showdown_best') || '0');
          if (!prevBest || showdownTotalTime < prevBest) {
            try { localStorage.setItem('shogun_showdown_best', showdownTotalTime.toFixed(1)); } catch {}
          }
          syncShowdownBestUI();
          lastRunSummary = { won: true, showdown: true, gameId: selectedGame, modeLabel: '5-Stage Showdown', time: showdownTotalTime.toFixed(1), coinsEarned: showdownTotalCoins, doorsOpened: 5 };
          endCard.classList.add('is-win');
          endCard.classList.remove('is-loss');
          hankoJp.textContent = '優勝';
          hankoEn.textContent = 'CROWN!';
          endStamp.textContent = '5/5 SHOWDOWN CHAMPION!';
          rankLetter.textContent = 'S';
          endRank.classList.remove('hidden');
          mudSneakerSvg.classList.add('hidden');
          endTitle.textContent = 'SHOGUN CROWN WON!';
          endReason.textContent = `You conquered all 5 random arenas in ${showdownTotalTime.toFixed(1)}s! (+50 CROWN BONUS)`;
          statTime.textContent = `${showdownTotalTime.toFixed(1)}s`;
          if (statCoins) statCoins.textContent = `+${showdownTotalCoins}`;
          statDoors.textContent = '5/5';
          if (shareBtn) shareBtn.textContent = 'SHARE RUN';
          nextBtn.classList.add('hidden');
          retryBtn.textContent = 'NEW SHOWDOWN';
          showdownActive = false;
          return;
        }

        // Advance smoothly to next random map in 3 seconds!
        const nextGameId = showdownQueue[showdownIndex + 1];
        const nextTitle = (GAME_META[nextGameId] || GAME_META.honeycomb).title;
        lastRunSummary = { won: true, showdown: true, gameId: selectedGame, modeLabel: `Stage ${stageNum}/5`, time: showdownTotalTime.toFixed(1), coinsEarned: showdownTotalCoins, doorsOpened: stageNum };
        endCard.classList.add('is-win');
        endCard.classList.remove('is-loss');
        hankoJp.textContent = '突破';
        hankoEn.textContent = `${stageNum}/5`;
        endStamp.textContent = `STAGE ${stageNum}/5 CLEAR!`;
        rankLetter.textContent = 'A';
        endRank.classList.remove('hidden');
        mudSneakerSvg.classList.add('hidden');
        endTitle.textContent = `NEXT: ${nextTitle}`;
        endReason.textContent = `Total Speedrun Time: ${showdownTotalTime.toFixed(1)}s · ${showdownLives} Hearts Left`;
        statTime.textContent = `${showdownTotalTime.toFixed(1)}s`;
        if (statCoins) statCoins.textContent = `+${showdownTotalCoins}`;
        statDoors.textContent = `${stageNum}/5`;
        if (shareBtn) shareBtn.textContent = 'SHARE RUN';
        retryBtn.textContent = 'PLAY AGAIN';
        nextBtn.classList.remove('hidden');
        autoNextCountdown = 3;
        nextBtn.textContent = `NEXT STAGE (${autoNextCountdown}s)`;
        autoNextTimerId = window.setInterval(() => {
          autoNextCountdown--;
          if (autoNextCountdown <= 0) {
            clearAutoNext();
            showdownIndex++;
            selectedGame = showdownQueue[showdownIndex];
            launchMode(showdownIndex >= 3 ? 'medium' : 'easy', true);
          } else {
            nextBtn.textContent = `NEXT STAGE (${autoNextCountdown}s)`;
          }
        }, 1000);
        return;
      }

      // Wiped out during Showdown!
      showdownLives--;
      lastRunSummary = { won: false, showdown: true, gameId: selectedGame, modeLabel: `Stage ${stageNum}/5`, time: showdownTotalTime.toFixed(1), coinsEarned: showdownTotalCoins, doorsOpened: stageNum - 1 };
      endCard.classList.remove('is-win');
      endCard.classList.add('is-loss');
      hankoJp.textContent = '脱落';
      hankoEn.textContent = showdownLives > 0 ? `${showdownLives} LEFT` : 'OUT!';
      endStamp.textContent = showdownLives > 0 ? `HEART LOST! (${showdownLives} LEFT)` : 'SHOWDOWN OVER!';
      endRank.classList.add('hidden');
      mudSneakerSvg.classList.remove('hidden');
      endTitle.textContent = showdownLives > 0 ? 'TRY STAGE AGAIN!' : `ELIMINATED ON STAGE ${stageNum}/5`;
      endReason.textContent = reason;
      statTime.textContent = `${showdownTotalTime.toFixed(1)}s`;
      if (statCoins) statCoins.textContent = `+${showdownTotalCoins}`;
      statDoors.textContent = `${stageNum - 1}/5`;
      if (shareBtn) shareBtn.textContent = 'SHARE RUN';
      nextBtn.classList.add('hidden');
      if (showdownLives > 0) {
        retryBtn.textContent = 'RETRY STAGE';
      } else {
        retryBtn.textContent = 'NEW SHOWDOWN';
        showdownActive = false;
      }
      return;
    }

    lastRunSummary = { won, showdown: false, gameId: selectedGame, modeLabel, time, coinsEarned, doorsOpened };
    if (won) unlockNextMode(modeId);

    endCard.classList.toggle('is-win', won);
    endCard.classList.toggle('is-loss', !won);

    if (won) {
      const tNum = Number(time);
      const rank = tNum < 22 ? 'S' : tNum < 40 ? 'A' : 'B';
      hankoJp.textContent = '突破';
      hankoEn.textContent = 'CLEAR';
      endStamp.textContent = 'STAGE CLEAR!';
      rankLetter.textContent = rank;
      endRank.classList.remove('hidden');
      mudSneakerSvg.classList.add('hidden');
      endTitle.textContent = 'CONGRATULATIONS!';
    } else {
      hankoJp.textContent = '脱落';
      hankoEn.textContent = 'OUT!';
      endStamp.textContent = 'MUD WIPEOUT!';
      endRank.classList.add('hidden');
      mudSneakerSvg.classList.remove('hidden');
      endTitle.textContent = selectedGame === 'honeycomb' ? 'TOSSED IN THE MUD!' : 'SPLASHED IN THE MUD!';
    }

    endReason.textContent = reason;
    statTime.textContent = `${time}s`;
    if (statCoins) statCoins.textContent = `+${coinsEarned}`;
    statDoors.textContent = String(doorsOpened ?? 0);
    if (shareBtn) shareBtn.textContent = 'SHARE RUN';
    retryBtn.textContent = 'PLAY AGAIN';

    const hasNext = won && modeId !== 'crazy';
    nextBtn.classList.toggle('hidden', !hasNext);
    if (hasNext) {
      const nextIdx = Math.min(MODE_ORDER.length - 1, MODE_ORDER.indexOf(modeId) + 1);
      const nextModeId = MODE_ORDER[nextIdx];
      autoNextCountdown = 5;
      nextBtn.textContent = `NEXT ROUND (${autoNextCountdown}s)`;
      autoNextTimerId = window.setInterval(() => {
        autoNextCountdown--;
        if (autoNextCountdown <= 0) {
          clearAutoNext();
          launchMode(nextModeId);
        } else {
          nextBtn.textContent = `NEXT ROUND (${autoNextCountdown}s)`;
        }
      }, 1000);
    }
  },
};

const honeycombEngine = new HoneycombGameEngine(canvas, audio, engineCallbacks);
const gazeEngine = new ShogunsGazeEngine(canvas, audio, engineCallbacks, honeycombEngine.renderer);
const crumbleEngine = new CrumbleRoofEngine(canvas, audio, engineCallbacks, honeycombEngine.renderer);
const bridgeEngine = new BridgeBlitzEngine(canvas, audio, engineCallbacks, honeycombEngine.renderer);
const laserEngine = new LaserDojoEngine(canvas, audio, engineCallbacks, honeycombEngine.renderer);
const engines = {
  honeycomb: honeycombEngine,
  gaze: gazeEngine,
  crumble: crumbleEngine,
  bridge: bridgeEngine,
  laser: laserEngine,
};
let activeEngine = honeycombEngine;

const input = new InputController({
  canvas,
  touchControlsEl: document.getElementById('touch-controls'),
  desktopHintsEl: document.getElementById('desktop-gauges'),
  joystickZoneEl: document.getElementById('joystick-zone'),
  joystickKnobEl: document.getElementById('joystick-knob'),
  cameraSwipeZoneEl: document.getElementById('camera-swipe-zone'),
  btnDashEl: document.getElementById('btn-dash'),
  btnPeekEl: document.getElementById('btn-peek'),
  onCameraDelta: (dx, dy) => activeEngine.rotateCamera(dx, dy),
});

function supportsFullscreenApi() {
  const el = document.documentElement;
  return Boolean(el.requestFullscreen || el.webkitRequestFullscreen);
}

function isInFullscreen() {
  return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
}

async function enterFullscreenLandscape() {
  try {
    const el = document.documentElement;
    if (!isInFullscreen()) {
      if (el.requestFullscreen) await el.requestFullscreen();
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
    }
    if (screen.orientation && screen.orientation.lock) {
      await screen.orientation.lock('landscape').catch(() => {});
    }
  } catch {}
  setTimeout(updateOrientationPrompt, 120);
}

function toggleFullscreen() {
  if (isInFullscreen()) {
    if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
    else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
  } else {
    enterFullscreenLandscape();
  }
}

function updateOrientationPrompt() {
  const isTouch = input.mode === 'touch';
  const isPortrait = window.innerHeight > window.innerWidth;
  const needsFs = isTouch && supportsFullscreenApi() && !isInFullscreen();
  const blockPlay = isTouch && (isPortrait || needsFs);

  if (blockPlay) {
    if (isPortrait) {
      rotateTitle.textContent = 'ROTATE & FULLSCREEN';
      rotateDesc.innerHTML = 'Rotate to <strong>Landscape</strong> and tap below to enter Fullscreen!';
      rotateFsBtn.textContent = 'GO FULLSCREEN & PLAY';
    } else {
      rotateTitle.textContent = 'FULLSCREEN REQUIRED';
      rotateDesc.innerHTML = 'Tap below to enter <strong>Fullscreen</strong> so the entire 3D game fits your screen!';
      rotateFsBtn.textContent = 'ENTER FULLSCREEN';
    }
  }
  rotateOverlay.classList.toggle('hidden', !blockPlay);
  Object.values(engines).forEach((eng) => eng.resize());
}

homeFsPill.addEventListener('click', () => toggleFullscreen());
hudFsBtn.addEventListener('click', () => toggleFullscreen());
rotateFsBtn.addEventListener('click', () => enterFullscreenLandscape());

function launchMode(mId, keepShowdown = false) {
  clearAutoNext();
  if (!keepShowdown) showdownActive = false;
  input.reset();
  if (input.mode === 'touch') enterFullscreenLandscape();
  const u = getUnlockedModes();
  if (!keepShowdown && !u[mId]) mId = 'easy';
  selectedMode = mId;
  modeCards.forEach((c) => c.classList.toggle('active', c.dataset.mode === mId));
  clearMudLens();
  audio.unlock();
  homeOverlay.classList.add('hidden');
  gamesOverlay.classList.add('hidden');
  menuOverlay.classList.add('hidden');
  endOverlay.classList.add('hidden');
  hudEl.classList.remove('hidden');

  Object.values(engines).forEach((eng) => eng.stop());
  activeEngine = engines[selectedGame] || honeycombEngine;
  activeEngine.resize();
  activeEngine.setAppearance(playerAppearance);
  activeEngine.startMode(mId);
}

// Apply saved Settings & Character Appearance on boot
function applyAllSettings() {
  audio.setMusicVolume(userSettings.musicVol / 100);
  audio.setSfxVolume(userSettings.sfxVol / 100);
  Object.values(engines).forEach((eng) => {
    eng.setGraphicsQuality(userSettings.graphics);
    eng.setCameraSensitivity(userSettings.camSens / 100);
    eng.setInvertY(userSettings.invertY);
  });

  musicVolSlider.value = String(userSettings.musicVol);
  musicVolVal.textContent = `${userSettings.musicVol}%`;
  sfxVolSlider.value = String(userSettings.sfxVol);
  sfxVolVal.textContent = `${userSettings.sfxVol}%`;
  camSensSlider.value = String(userSettings.camSens);
  camSensVal.textContent = `${(userSettings.camSens / 100).toFixed(1)}x`;
  invertYBtn.textContent = userSettings.invertY ? 'ON' : 'OFF';
  gfxBtns.forEach((b) => b.classList.toggle('active', b.dataset.gfx === userSettings.graphics));
}

applyAllSettings();
syncCustomizerUI();
syncModeLocksUI();
syncCoinsUI();
syncShowdownBestUI();

// Toggle 1st-Person / 3rd-Person camera with [V] key or HUD button, and instant Retry with [R]!
viewToggleBtn.addEventListener('click', () => {
  const v = activeEngine.toggleCameraView();
  viewToggleBtn.textContent = v === 'fp' ? '1P [V]' : '3P [V]';
});

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'KeyV' && !hudEl.classList.contains('hidden')) {
    const v = activeEngine.toggleCameraView();
    viewToggleBtn.textContent = v === 'fp' ? '1P [V]' : '3P [V]';
  } else if (e.code === 'KeyR' && !endOverlay.classList.contains('hidden')) {
    launchMode(selectedMode);
  }
});

shareBtn.addEventListener('click', async () => {
  clearAutoNext();
  const s = lastRunSummary;
  const gTitle = (GAME_META[s?.gameId] || GAME_META.honeycomb).title;
  const text = s && s.won
    ? `I cleared ${gTitle} (${s.modeLabel}) in ${s.time}s and earned +${s.coinsEarned} coins! Beat my time: https://shoguns-honeycomb.vercel.app`
    : `I wiped out straight into the Mud Pit on ${gTitle}! Think you can beat it? https://shoguns-honeycomb.vercel.app`;
  try {
    if (navigator.share) {
      await navigator.share({ title: "Shogun's Honeycomb", text, url: 'https://shoguns-honeycomb.vercel.app' });
      shareBtn.textContent = 'SHARED!';
    } else if (navigator.clipboard) {
      await navigator.clipboard.writeText(text);
      shareBtn.textContent = 'COPIED!';
    }
  } catch {}
});

// Settings Tabs & Controls
settingsTabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    const tId = tab.dataset.tab;
    settingsTabs.forEach((t) => t.classList.toggle('active', t === tab));
    document.querySelectorAll('.stab-panel').forEach((p) => {
      p.classList.toggle('hidden', p.id !== `tab-${tId}`);
    });
  });
});

musicVolSlider.addEventListener('input', () => {
  userSettings.musicVol = Number(musicVolSlider.value);
  applyAllSettings();
  persistSettings();
});
sfxVolSlider.addEventListener('input', () => {
  userSettings.sfxVol = Number(sfxVolSlider.value);
  applyAllSettings();
  persistSettings();
});
gfxBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    userSettings.graphics = btn.dataset.gfx;
    applyAllSettings();
    persistSettings();
  });
});
camSensSlider.addEventListener('input', () => {
  userSettings.camSens = Number(camSensSlider.value);
  applyAllSettings();
  persistSettings();
});
invertYBtn.addEventListener('click', () => {
  userSettings.invertY = !userSettings.invertY;
  applyAllSettings();
  persistSettings();
});

// Home Hub Navigation
homePlayBtn.addEventListener('click', () => {
  homeOverlay.classList.add('hidden');
  gamesToast.classList.add('hidden');
  gamesOverlay.classList.remove('hidden');
});
gamesBackBtn.addEventListener('click', () => {
  gamesOverlay.classList.add('hidden');
  homeOverlay.classList.remove('hidden');
});
honeycombBackBtn.addEventListener('click', () => {
  menuOverlay.classList.add('hidden');
  gamesOverlay.classList.remove('hidden');
});

if (showdownPlayBtn) {
  showdownPlayBtn.addEventListener('click', () => startShowdownRun());
}

gameTiles.forEach((tile) => {
  tile.addEventListener('click', () => {
    const g = tile.dataset.game;
    if (engines[g]) {
      showdownActive = false;
      selectedGame = g;
      syncModeLocksUI();
      modeLockToast.classList.add('hidden');
      gamesOverlay.classList.add('hidden');
      menuOverlay.classList.remove('hidden');
    } else {
      audio.unlock();
      audio.playLockedBonk();
      tile.classList.remove('shake-lock');
      void tile.offsetWidth;
      tile.classList.add('shake-lock');
      gamesToast.textContent = 'Coming soon!';
      gamesToast.classList.remove('hidden');
    }
  });
});

homeCostumesBtn.addEventListener('click', () => {
  costumesOverlay.classList.remove('hidden');
  ensureAvatarPreview();
  rebuildAvatarPreview();
});
costumesCloseBtn.addEventListener('click', () => {
  costumesOverlay.classList.add('hidden');
});

document.querySelectorAll('[data-part]').forEach((group) => {
  const part = group.dataset.part;
  group.querySelectorAll('[data-val]').forEach((btn) => {
    btn.addEventListener('click', () => {
      playerAppearance[part] = btn.dataset.val;
      syncCustomizerUI();
    });
  });
});

randomAvatarBtn.addEventListener('click', () => {
  document.querySelectorAll('[data-part]').forEach((group) => {
    const part = group.dataset.part;
    const btns = Array.from(group.querySelectorAll('[data-val]'));
    if (btns.length > 0) {
      playerAppearance[part] = btns[Math.floor(Math.random() * btns.length)].dataset.val;
    }
  });
  syncCustomizerUI();
});

homeRecordsBtn.addEventListener('click', () => {
  refreshRecordsUI();
  recordsOverlay.classList.remove('hidden');
});
recordsCloseBtn.addEventListener('click', () => {
  recordsOverlay.classList.add('hidden');
});
homeSettingsBtn.addEventListener('click', () => {
  settingsOverlay.classList.remove('hidden');
});

playBtn.addEventListener('click', () => launchMode(selectedMode));
retryBtn.addEventListener('click', () => {
  if (retryBtn.textContent === 'NEW SHOWDOWN') {
    startShowdownRun();
  } else if (showdownActive) {
    launchMode(showdownIndex >= 3 ? 'medium' : 'easy', true);
  } else {
    launchMode(selectedMode);
  }
});
nextBtn.addEventListener('click', () => {
  if (showdownActive) {
    clearAutoNext();
    showdownIndex++;
    if (showdownIndex < showdownQueue.length) {
      selectedGame = showdownQueue[showdownIndex];
      launchMode(showdownIndex >= 3 ? 'medium' : 'easy', true);
    }
    return;
  }
  const idx = MODE_ORDER.indexOf(selectedMode);
  const next = MODE_ORDER[Math.min(MODE_ORDER.length - 1, idx + 1)];
  launchMode(next);
});
backMenuBtn.addEventListener('click', () => {
  clearAutoNext();
  showdownActive = false;
  clearMudLens();
  endOverlay.classList.add('hidden');
  homeOverlay.classList.remove('hidden');
  Object.values(engines).forEach((eng) => eng.stop());
  activeEngine = honeycombEngine;
  honeycombEngine.initMenuBackdrop();
  audio.startMenuMusic();
});
menuBtn.addEventListener('click', () => {
  clearAutoNext();
  showdownActive = false;
  clearMudLens();
  audio.stopMusic();
  hudEl.classList.add('hidden');
  struggleBox.classList.add('hidden');
  homeOverlay.classList.remove('hidden');
  Object.values(engines).forEach((eng) => eng.stop());
  activeEngine = honeycombEngine;
  honeycombEngine.initMenuBackdrop();
  audio.startMenuMusic();
});
function syncMuteUI(muted) {
  eqBars.classList.toggle('muted', muted);
  homeEqBars.classList.toggle('muted', muted || !audio.menuPlaying);
  muteLabel.textContent = muted ? 'MUTE' : 'SFX';
  settingsMuteBtn.textContent = muted ? 'MUTED' : 'ON';
  homeMusicLabel.textContent = muted
    ? 'SHOW MUSIC: MUTED'
    : audio.menuPlaying
      ? 'NOW PLAYING: SHOGUN LOBBY'
      : 'TAP FOR SHOW MUSIC';
}

// Tactile arcade hover & click sounds on ALL landing, games & rounds menu buttons!
document
  .querySelectorAll('.home-play-cta, .hub-tile-btn, .game-tile, .ema-card, .arcade-btn, .back-corner-btn, .settings-corner-btn')
  .forEach((btn) => {
    btn.addEventListener('mouseenter', () => {
      audio.unlock();
      audio.playUiHover();
    });
    btn.addEventListener('click', () => {
      audio.unlock();
      audio.playUiClick();
    });
  });

homeMusicPill.addEventListener('click', () => {
  audio.unlock();
  if (!audio.menuPlaying && !audio.muted) {
    audio.startMenuMusic();
    setTimeout(() => syncMuteUI(audio.muted), 120);
  } else {
    syncMuteUI(audio.toggleMute());
  }
});

settingsOpenBtn.addEventListener('click', () => {
  settingsOverlay.classList.remove('hidden');
});
settingsCloseBtn.addEventListener('click', () => {
  settingsOverlay.classList.add('hidden');
});
settingsMuteBtn.addEventListener('click', () => {
  syncMuteUI(audio.toggleMute());
});

// Reliable mobile + desktop tapping directly on the Escape Pop-Up to wiggle free!
let lastStruggleTapTs = 0;
function onStruggleTap(e) {
  e.preventDefault();
  e.stopPropagation();
  const now = performance.now();
  if (now - lastStruggleTapTs < 45) return; // deduplicate touchstart + pointerdown
  lastStruggleTapTs = now;
  input.triggerDash();
}
struggleBox.addEventListener('touchstart', onStruggleTap, { passive: false });
struggleBox.addEventListener('pointerdown', onStruggleTap, { passive: false });

peekBtn.addEventListener('click', () => input.triggerPeek());
muteBtn.addEventListener('click', () => {
  syncMuteUI(audio.toggleMute());
});

// Try starting Main Menu music immediately, and unlock on very first user gesture if browser blocks autoplay
audio.startMenuMusic();
setTimeout(() => syncMuteUI(audio.muted), 250);
function unlockMenuAudioOnce() {
  audio.unlock();
  const inLobby =
    !homeOverlay.classList.contains('hidden') ||
    !gamesOverlay.classList.contains('hidden') ||
    !menuOverlay.classList.contains('hidden');
  if (inLobby && !audio.menuPlaying) {
    audio.startMenuMusic();
  }
  setTimeout(() => syncMuteUI(audio.muted), 150);
  window.removeEventListener('pointerdown', unlockMenuAudioOnce);
  window.removeEventListener('keydown', unlockMenuAudioOnce);
}
window.addEventListener('pointerdown', unlockMenuAudioOnce);
window.addEventListener('keydown', unlockMenuAudioOnce);

window.addEventListener('resize', updateOrientationPrompt);
window.addEventListener('orientationchange', () => setTimeout(updateOrientationPrompt, 140));
document.addEventListener('fullscreenchange', () => setTimeout(updateOrientationPrompt, 80));
document.addEventListener('webkitfullscreenchange', () => setTimeout(updateOrientationPrompt, 80));
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', updateOrientationPrompt);
}
updateOrientationPrompt();

let lastTime = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  if (activeEngine && activeEngine.running) {
    input.update(dt);
    activeEngine.update(dt, input);
    activeEngine.render();
  }
  if (previewRenderer && previewAvatar && !costumesOverlay.classList.contains('hidden')) {
    previewAvatar.root.rotation.y += dt * 1.15;
    previewRenderer.render(previewScene, previewCamera);
  }
}
requestAnimationFrame(loop);
