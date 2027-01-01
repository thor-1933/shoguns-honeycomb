import * as THREE from 'three';
import { GameShowAudio } from './game/audio.js';
import { HoneycombGameEngine, ARENA_THEMES } from './game/engine.js';
import { createContestantModel, DEFAULT_APPEARANCE } from './game/models.js';
import { InputController } from './controls/input.js';

// ==================== AD / REVENUE SDK BRIDGE (POKI / CRAZYGAMES / ADMOB READY) ====================
window.ShogunAdSDK = {
  showRewardedAd(reason, onReward) {
    // Drop-in hook for PokiSDK.rewardedBreak() / CrazyGames.SDK.ad.requestAd('rewarded') / AdMob!
    if (typeof window.PokiSDK !== 'undefined' && window.PokiSDK.rewardedBreak) {
      window.PokiSDK.rewardedBreak().then((ok) => { if (ok && onReward) onReward(); });
      return;
    }
    if (typeof window.CrazyGames !== 'undefined' && window.CrazyGames.SDK?.ad) {
      window.CrazyGames.SDK.ad.requestAd('rewarded', { adFinished: () => onReward && onReward() });
      return;
    }
    // Instant demo reward when running standalone on web before portal submission
    if (onReward) onReward();
  },
};

const canvas = document.getElementById('game-canvas');
const homeOverlay = document.getElementById('home-overlay');
const homePlayBtn = document.getElementById('home-play-btn');
const homeShopBtn = document.getElementById('home-shop-btn');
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

// Shop & Themes
const shopOverlay = document.getElementById('shop-overlay');
const shopCoinsVal = document.getElementById('shop-coins-val');
const shopTabs = document.querySelectorAll('.shoptab');
const shopUpgradesList = document.getElementById('shop-upgrades-list');
const shopBundlesList = document.getElementById('shop-bundles-list');
const shopThemesList = document.getElementById('shop-themes-list');
const shopCloseBtn = document.getElementById('shop-close-btn');

// Costumes
const costumesOverlay = document.getElementById('costumes-overlay');
const avatarPreviewCanvas = document.getElementById('avatar-preview-canvas');
const randomAvatarBtn = document.getElementById('random-avatar-btn');
const openShopFromCustBtn = document.getElementById('open-shop-from-cust-btn');
const costumePresetsRow = document.getElementById('costume-presets-row');
const costumesCloseBtn = document.getElementById('costumes-close-btn');

// Settings
const settingsTabs = document.querySelectorAll('.stab');
const musicVolSlider = document.getElementById('music-vol-slider');
const musicVolVal = document.getElementById('music-vol-val');
const sfxVolSlider = document.getElementById('sfx-vol-slider');
const sfxVolVal = document.getElementById('sfx-vol-val');
const gfxBtns = document.querySelectorAll('.seg-btn[data-gfx]');
const camSensSlider = document.getElementById('cam-sens-slider');
const camSensVal = document.getElementById('cam-sens-val');
const invertYBtn = document.getElementById('invert-y-btn');

// Records & Leaderboard
const recordsOverlay = document.getElementById('records-overlay');
const recordsCloseBtn = document.getElementById('records-close-btn');
const recStreak = document.getElementById('rec-streak');
const recEndless = document.getElementById('rec-endless');
const recEasy = document.getElementById('rec-easy');
const recMedium = document.getElementById('rec-medium');
const recCrazy = document.getElementById('rec-crazy');
const recWins = document.getElementById('rec-wins');
const recMud = document.getElementById('rec-mud');
const weeklyLbList = document.getElementById('weekly-lb-list');

// Honeycomb Mode Hub & 100-Level Campaign
const menuOverlay = document.getElementById('menu-overlay');
const honeycombBackBtn = document.getElementById('honeycomb-back-btn');
const campaignChapterTag = document.getElementById('campaign-chapter-tag');
const campaignUnlockedText = document.getElementById('campaign-unlocked-text');
const campaignProgFill = document.getElementById('campaign-prog-fill');
const lvPrevBtn = document.getElementById('lv-prev-btn');
const lvCurrPill = document.getElementById('lv-curr-pill');
const lvNextBtn = document.getElementById('lv-next-btn');
const campaignPlayBtn = document.getElementById('campaign-play-btn');
const dailyPlayBtn = document.getElementById('daily-play-btn');
const dailyBtnTitle = document.getElementById('daily-btn-title');
const dailyBtnSub = document.getElementById('daily-btn-sub');
const modeCards = document.querySelectorAll('.ema-card');
const modeLockToast = document.getElementById('mode-lock-toast');
const playBtn = document.getElementById('play-btn');
const mudLensOverlay = document.getElementById('mud-lens-overlay');
const settingsOverlay = document.getElementById('settings-overlay');
const settingsOpenBtn = document.getElementById('settings-open-btn');
const settingsCloseBtn = document.getElementById('settings-close-btn');
const settingsMuteBtn = document.getElementById('settings-mute-btn');

// HUD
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
const peekFill = document.getElementById('peek-fill');
const peekBtn = document.getElementById('peek-btn');
const peekLabel = document.getElementById('peek-label');
const cAbilityName = document.getElementById('c-ability-name');
const cCallout = document.getElementById('c-callout');
const btnPeekTouch = document.getElementById('btn-peek');
const muteBtn = document.getElementById('mute-btn');
const eqBars = document.getElementById('eq-bars');
const muteLabel = document.getElementById('mute-label');
const menuBtn = document.getElementById('menu-btn');

// End Dashboard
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
const reviveBtn = document.getElementById('revive-btn');
const doubleCoinsBtn = document.getElementById('double-coins-btn');
const nextBtn = document.getElementById('next-btn');
const retryBtn = document.getElementById('retry-btn');
const backMenuBtn = document.getElementById('back-menu-btn');

const BANNER_SVGS = {
  alert: '<svg class="b-pulse" viewBox="0 0 24 24"><path d="M12 2L2 20h20L12 2z" fill="#ffe047" stroke="#4a1208" stroke-width="2" stroke-linejoin="round"/><rect x="11" y="9" width="2" height="5" rx="1" fill="#4a1208"/><circle cx="12" cy="16.5" r="1.3" fill="#4a1208"/></svg>',
  cam: '<svg class="b-pulse" viewBox="0 0 24 24"><line x1="2" y1="6" x2="22" y2="6" stroke="#2c1004" stroke-width="2.5" stroke-linecap="round"/><line x1="12" y1="6" x2="12" y2="11" stroke="#2c1004" stroke-width="2.2"/><rect x="5" y="11" width="14" height="8" rx="4" fill="#3b9cff" stroke="#2c1004" stroke-width="2"/></svg>',
  spin: '<svg class="b-spin" viewBox="0 0 24 24"><path d="M12 3a9 9 0 1 1-8.5 6" fill="none" stroke="#2c1004" stroke-width="2.8" stroke-linecap="round"/><polygon points="2,6 8,7 5,12" fill="#2c1004"/></svg>',
  mud: '<svg class="b-pulse" viewBox="0 0 24 24"><path d="M12 3C8 9 5 12 5 15.5a7 7 0 0 0 14 0C19 12 16 9 12 3z" fill="#ffe066" stroke="#2e1606" stroke-width="2"/></svg>',
  win: '<svg class="b-pulse" viewBox="0 0 24 24"><polygon points="12,2 15,9 22,9.5 16.5,14 18.2,21 12,17.2 5.8,21 7.5,14 2,9.5 9,9" fill="#ffe047" stroke="#0e4725" stroke-width="2" stroke-linejoin="round"/></svg>',
  escape: '<svg class="b-pulse" viewBox="0 0 24 24"><path d="M4 12h14M13 6l6 6-6 6" fill="none" stroke="#082913" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  bonk: '<svg class="b-pulse" viewBox="0 0 24 24"><polygon points="12,1 14.8,8 22,6.5 16.8,12 22,17.5 14.8,16 12,23 9.2,16 2,17.5 7.2,12 2,6.5 9.2,8" fill="#ff474d" stroke="#2c1004" stroke-width="1.8" stroke-linejoin="round"/></svg>',
};

// ==================== PERSISTENT STATE: COINS, UPGRADES, THEMES, DAILY, ENDLESS ====================
const MODE_ORDER = ['easy', 'medium', 'crazy'];
let selectedMode = 'easy';
let currentRunMode = 'easy'; // 'easy' | 'medium' | 'crazy' | 'daily' | 'endless'
let currentEndlessFloor = 1;
let revivedThisRun = false;
let doubledThisRun = false;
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

function getDailyInfo() {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  const d = now.getDate();
  const key = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const seed = y * 10000 + m * 100 + d;
  const epoch = new Date(2026, 0, 1);
  const dailyNum = Math.max(1, Math.floor((now - epoch) / 86400000));
  return { key, seed, dailyNum };
}

function loadRecords() {
  try { return JSON.parse(localStorage.getItem('shogun_records') || '{}'); } catch { return {}; }
}

function saveRecord(won, modeId, timeStr) {
  const rec = loadRecords();
  rec.wins = (rec.wins || 0) + (won ? 1 : 0);
  rec.mud = (rec.mud || 0) + (won ? 0 : 1);
  if (won) {
    const t = Number(timeStr);
    if (!rec[modeId] || t < rec[modeId]) rec[modeId] = t;
    if (modeId === 'daily') {
      const di = getDailyInfo();
      if (rec.dailyLastKey !== di.key) {
        rec.dailyStreak = (rec.dailyStreak || 0) + 1;
        rec.dailyLastKey = di.key;
      }
    }
    if (modeId === 'endless') {
      rec.endlessBest = Math.max(rec.endlessBest || 0, currentEndlessFloor);
    }
  }
  try { localStorage.setItem('shogun_records', JSON.stringify(rec)); } catch {}
}

let totalCoins = Number(localStorage.getItem('shogun_coins') || '0') || 0;
let lastRunSummary = null;

function setCoins(val) {
  totalCoins = Math.max(0, Math.floor(val));
  try { localStorage.setItem('shogun_coins', String(totalCoins)); } catch {}
  syncCoinsUI();
}

function addCoins(amount) {
  if (!amount || amount <= 0) return;
  setCoins(totalCoins + amount);
}

// ==================== 100-LEVEL CAMPAIGN PROGRESS (SAVED AUTOMATICALLY!) ====================
let campaignMaxLevel = Math.max(1, Math.min(100, Number(localStorage.getItem('shogun_campaign_max') || '1') || 1));
let campaignSelectedLevel = Math.max(
  1,
  Math.min(campaignMaxLevel, Number(localStorage.getItem('shogun_campaign_curr') || String(campaignMaxLevel)) || 1)
);

function persistCampaign() {
  try {
    localStorage.setItem('shogun_campaign_max', String(campaignMaxLevel));
    localStorage.setItem('shogun_campaign_curr', String(campaignSelectedLevel));
  } catch {}
}

function getChapterName(lv) {
  if (lv <= 10) return 'CHAPTER 1 · SUNLIT COURTYARD';
  if (lv <= 25) return 'CHAPTER 2 · NIGHT LANTERN MAZE';
  if (lv <= 50) return 'CHAPTER 3 · SNOWY BAMBOO';
  if (lv <= 75) return 'CHAPTER 4 · ROYAL GOLD PALACE';
  return 'CHAPTER 5 · SHOGUN MASTER (76-100)';
}

function syncCampaignUI() {
  campaignSelectedLevel = Math.max(1, Math.min(campaignMaxLevel, campaignSelectedLevel));
  if (campaignChapterTag) campaignChapterTag.textContent = getChapterName(campaignSelectedLevel);
  if (campaignUnlockedText) campaignUnlockedText.textContent = `LEVEL ${campaignSelectedLevel} / 100`;
  if (campaignProgFill) campaignProgFill.style.width = `${Math.max(2, campaignMaxLevel)}%`;
  if (lvCurrPill) lvCurrPill.textContent = `LV ${campaignSelectedLevel}`;
  if (lvPrevBtn) lvPrevBtn.disabled = campaignSelectedLevel <= 1;
  if (lvNextBtn) lvNextBtn.disabled = campaignSelectedLevel >= campaignMaxLevel;
  if (campaignPlayBtn) {
    const isBoss = campaignSelectedLevel % 5 === 0 || campaignSelectedLevel === 100;
    campaignPlayBtn.innerHTML = `${campaignSelectedLevel > 1 ? 'CONTINUE' : 'START'} ${isBoss ? 'BOSS ' : ''}LEVEL ${campaignSelectedLevel} &#9654;`;
  }
  const homeCtaText = homePlayBtn?.querySelector('.cta-text');
  if (homeCtaText) homeCtaText.textContent = `PLAY LEVEL ${campaignSelectedLevel} / 100`;
}

function syncCoinsUI() {
  if (homeCoinsText) homeCoinsText.textContent = `${totalCoins} COINS`;
  if (shopCoinsVal) shopCoinsVal.textContent = `${totalCoins} COINS`;
  const rec = loadRecords();
  const di = getDailyInfo();
  if (homeCoinGoal) {
    homeCoinGoal.textContent = `· LV ${campaignMaxLevel}/100 UNLOCKED`;
  }
  if (dailyBtnTitle) dailyBtnTitle.textContent = `DAILY #${di.dailyNum}`;
  if (dailyBtnSub) dailyBtnSub.textContent = rec.dailyStreak > 0 ? `${rec.dailyStreak}D STREAK · 3X` : '3X COINS';
  syncCampaignUI();
}

// Permanent Upgrades (#1) + Custom SVG Icons
const UPGRADE_DEFS = [
  {
    id: 'speed',
    name: 'Sprint Sandals',
    desc: '+5% faster run speed / lv',
    costs: [25, 45, 75, 110, 160],
    icon: '<svg viewBox="0 0 24 24"><path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" fill="#e63946" stroke="#4a1208" stroke-width="1.6" stroke-linejoin="round"/></svg>',
  },
  {
    id: 'grip',
    name: 'Slippery Grip',
    desc: 'Easier Guard wiggle escapes',
    costs: [25, 45, 75, 110, 160],
    icon: '<svg viewBox="0 0 24 24"><path d="M12 2C8 8 6 11 6 15a6 6 0 0 0 12 0c0-4-2-7-6-13z" fill="#38bdf8" stroke="#0c4a6e" stroke-width="1.6"/></svg>',
  },
  {
    id: 'cooldown',
    name: 'Ninja Cooldown',
    desc: '-12% Smoke / TV Cam wait',
    costs: [30, 55, 85, 120, 170],
    icon: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="8" fill="#a855f7" stroke="#3b0764" stroke-width="1.6"/><path d="M12 9v4l3 2" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>',
  },
  {
    id: 'magnet',
    name: 'Coin Magnet',
    desc: 'Pulls nearby Golden Coins',
    costs: [35, 60, 95, 135, 190],
    icon: '<svg viewBox="0 0 24 24"><path d="M6 4v8a6 6 0 0 0 12 0V4h-3v8a3 3 0 0 1-6 0V4H6z" fill="#f59e0b" stroke="#4a1c04" stroke-width="1.6"/></svg>',
  },
];

// Premium Unlockable Outfit Bundles!
const OUTFIT_BUNDLES = [
  {
    id: 'classic',
    name: 'Classic #42',
    desc: 'Iconic blue & gold contestant',
    price: 0,
    colors: ['#1f7aff', '#1a2640', '#eb2f38'],
    appearance: { skin: '#ffd4b0', hairStyle: 'spiky', hairColor: '#1c1816', shirt: '#1f7aff', shorts: '#1a2640', shoes: '#eb2f38', headgear: 'band', bib: '42' },
  },
  {
    id: 'ninja',
    name: 'Shadow Ninja',
    desc: 'Stealth black suit + crimson band',
    price: 40,
    colors: ['#1e202b', '#18181b', '#cc2229'],
    appearance: { skin: '#e8b288', hairStyle: 'spiky', hairColor: '#1c1816', shirt: '#1e202b', shorts: '#18181b', shoes: '#cc2229', headgear: 'band', bib: '07' },
  },
  {
    id: 'panda',
    name: 'Panda Warrior',
    desc: '3D Panda Ears + black/white kit',
    price: 80,
    colors: ['#f5f5f5', '#18181b', '#16a34a'],
    appearance: { skin: '#ffdfc4', hairStyle: 'buns', hairColor: '#1c1816', shirt: '#f5f5f5', shorts: '#18181b', shoes: '#18181b', headgear: 'panda', bib: '23' },
  },
  {
    id: 'ronin',
    name: 'Sakura Ronin',
    desc: '3D Woven Straw Kasa Hat',
    price: 110,
    colors: ['#cc2229', '#7f1d1d', '#f59e0b'],
    appearance: { skin: '#ffd4b0', hairStyle: 'topknot', hairColor: '#e5e7eb', shirt: '#cc2229', shorts: '#7f1d1d', shoes: '#f59e0b', headgear: 'kasa', bib: '77' },
  },
  {
    id: 'shogun',
    name: 'Golden Shogun',
    desc: '3D Royal Crown + Gold Armor',
    price: 140,
    colors: ['#f59e0b', '#7f1d1d', '#f59e0b'],
    appearance: { skin: '#e8b288', hairStyle: 'mohawk', hairColor: '#d99a26', shirt: '#f59e0b', shorts: '#7f1d1d', shoes: '#f59e0b', headgear: 'crown', bib: '01' },
  },
];

function loadOwnedBundles() {
  try { return new Set(JSON.parse(localStorage.getItem('shogun_bundles_owned') || '["classic"]')); }
  catch { return new Set(['classic']); }
}
let ownedBundles = loadOwnedBundles();

function equipBundle(bundle) {
  playerAppearance = { ...playerAppearance, ...bundle.appearance };
  syncCustomizerUI();
  renderShopUI();
}

function loadUpgrades() {
  try { return { speed: 0, grip: 0, cooldown: 0, magnet: 0, ...JSON.parse(localStorage.getItem('shogun_upgrades') || '{}') }; }
  catch { return { speed: 0, grip: 0, cooldown: 0, magnet: 0 }; }
}
let playerUpgrades = loadUpgrades();

function loadOwnedThemes() {
  try { return new Set(JSON.parse(localStorage.getItem('shogun_themes_owned') || '["courtyard"]')); }
  catch { return new Set(['courtyard']); }
}
let ownedThemes = loadOwnedThemes();
let activeTheme = localStorage.getItem('shogun_theme_active') || 'auto';

function renderShopUI() {
  syncCoinsUI();
  if (shopUpgradesList) {
    shopUpgradesList.innerHTML = '';
    for (const u of UPGRADE_DEFS) {
      const lv = playerUpgrades[u.id] || 0;
      const maxed = lv >= u.costs.length;
      const cost = maxed ? 0 : u.costs[lv];
      const pips = u.costs.map((_, i) => `<span class="shop-pip ${i < lv ? 'filled' : ''}"></span>`).join('');
      const div = document.createElement('div');
      div.className = 'shop-item';
      div.innerHTML = `
        <div class="shop-item-head">
          <div class="shop-icon-badge">${u.icon}</div>
          <div>
            <strong>${u.name}</strong><br/>
            <small>${u.desc}</small>
            <div class="shop-pips">${pips}</div>
          </div>
        </div>
        <button class="shop-buy-btn ${maxed ? 'equipped' : ''}" type="button" ${maxed || totalCoins < cost ? 'disabled' : ''}>
          ${maxed ? 'MAX LEVEL!' : `UPGRADE · ${cost} COINS`}
        </button>
      `;
      const btn = div.querySelector('button');
      if (!maxed) {
        btn.addEventListener('click', () => {
          if (totalCoins < cost) return;
          setCoins(totalCoins - cost);
          playerUpgrades[u.id] = lv + 1;
          try { localStorage.setItem('shogun_upgrades', JSON.stringify(playerUpgrades)); } catch {}
          engine.setUpgrades(playerUpgrades);
          audio.unlock();
          audio.playCoinPickup(3);
          renderShopUI();
        });
      }
      shopUpgradesList.appendChild(div);
    }
  }
  if (shopBundlesList) {
    shopBundlesList.innerHTML = '';
    for (const b of OUTFIT_BUNDLES) {
      const owned = ownedBundles.has(b.id);
      const isEq = owned && playerAppearance.shirt === b.appearance.shirt && playerAppearance.headgear === b.appearance.headgear;
      const dots = b.colors.map((c) => `<span class="theme-dot" style="background:${c}"></span>`).join('');
      const div = document.createElement('div');
      div.className = 'shop-item';
      div.innerHTML = `
        <div>
          <strong>${b.name}</strong><br/>
          <small>${b.desc}</small>
          <div class="theme-swatch-bar">${dots}</div>
        </div>
        <button class="shop-buy-btn ${isEq ? 'equipped' : ''}" type="button" ${!owned && totalCoins < b.price ? 'disabled' : ''}>
          ${isEq ? 'EQUIPPED' : owned ? 'EQUIP OUTFIT' : `UNLOCK · ${b.price} COINS`}
        </button>
      `;
      const btn = div.querySelector('button');
      btn.addEventListener('click', () => {
        audio.unlock();
        if (owned) {
          audio.playUiClick();
          equipBundle(b);
        } else if (totalCoins >= b.price) {
          setCoins(totalCoins - b.price);
          ownedBundles.add(b.id);
          try { localStorage.setItem('shogun_bundles_owned', JSON.stringify([...ownedBundles])); } catch {}
          audio.playVictoryFanfare();
          equipBundle(b);
        }
      });
      shopBundlesList.appendChild(div);
    }
  }
  if (shopThemesList) {
    shopThemesList.innerHTML = '';
    for (const t of Object.values(ARENA_THEMES)) {
      const owned = ownedThemes.has(t.id);
      const isEq = activeTheme === t.id;
      const skyHex = `#${t.sky.toString(16).padStart(6, '0')}`;
      const sunHex = `#${t.sun.toString(16).padStart(6, '0')}`;
      const grdHex = `#${t.hemiGround.toString(16).padStart(6, '0')}`;
      const div = document.createElement('div');
      div.className = 'shop-item';
      div.innerHTML = `
        <div>
          <strong>${t.name}</strong><br/>
          <small>${owned ? (isEq ? 'Equipped on All Levels' : 'Owned · Tap to Equip') : `Unlock for ${t.price} Coins`}</small>
          <div class="theme-swatch-bar">
            <span class="theme-dot" style="background:${skyHex}"></span>
            <span class="theme-dot" style="background:${sunHex}"></span>
            <span class="theme-dot" style="background:${grdHex}"></span>
          </div>
        </div>
        <button class="shop-buy-btn ${isEq ? 'equipped' : ''}" type="button" ${!owned && totalCoins < t.price ? 'disabled' : ''}>
          ${isEq ? 'EQUIPPED' : owned ? 'EQUIP' : `BUY · ${t.price} COINS`}
        </button>
      `;
      const btn = div.querySelector('button');
      btn.addEventListener('click', () => {
        audio.unlock();
        if (owned) {
          activeTheme = t.id;
          try { localStorage.setItem('shogun_theme_active', activeTheme); } catch {}
          engine.setTheme(activeTheme);
          audio.playUiClick();
          renderShopUI();
        } else if (totalCoins >= t.price) {
          setCoins(totalCoins - t.price);
          ownedThemes.add(t.id);
          activeTheme = t.id;
          try {
            localStorage.setItem('shogun_themes_owned', JSON.stringify([...ownedThemes]));
            localStorage.setItem('shogun_theme_active', activeTheme);
          } catch {}
          engine.setTheme(activeTheme);
          audio.playVictoryFanfare();
          renderShopUI();
        }
      });
      shopThemesList.appendChild(div);
    }
  }
}

function renderCostumePresets() {
  if (!costumePresetsRow) return;
  costumePresetsRow.innerHTML = '';
  for (const b of OUTFIT_BUNDLES) {
    const owned = ownedBundles.has(b.id);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `preset-pill ${owned ? '' : 'locked'}`;
    btn.textContent = owned ? b.name : `${b.name} (${b.price})`;
    btn.addEventListener('click', () => {
      audio.unlock();
      if (owned) {
        audio.playUiClick();
        equipBundle(b);
      } else {
        costumesOverlay.classList.add('hidden');
        renderShopUI();
        shopOverlay.classList.remove('hidden');
        shopTabs.forEach((t) => t.classList.toggle('active', t.dataset.shoptab === 'bundles'));
        document.getElementById('shop-panel-upgrades')?.classList.add('hidden');
        document.getElementById('shop-panel-bundles')?.classList.remove('hidden');
        document.getElementById('shop-panel-themes')?.classList.add('hidden');
      }
    });
    costumePresetsRow.appendChild(btn);
  }
}

function loadUnlockedModes() {
  const rec = loadRecords();
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem('shogun_unlocked') || '{}'); } catch {}
  return {
    easy: true,
    medium: Boolean(saved.medium || rec.easy),
    crazy: Boolean(saved.crazy || rec.medium),
  };
}
let unlockedModes = loadUnlockedModes();

function unlockNextMode(completedMode) {
  if (completedMode === 'easy') unlockedModes.medium = true;
  if (completedMode === 'medium') unlockedModes.crazy = true;
  try { localStorage.setItem('shogun_unlocked', JSON.stringify(unlockedModes)); } catch {}
  syncModeLocksUI();
}

function syncModeLocksUI() {
  modeCards.forEach((card) => {
    const mId = card.dataset.mode;
    const isLocked = !unlockedModes[mId];
    card.classList.toggle('locked', isLocked);
    const lockEl = card.querySelector('.lock-badge');
    if (lockEl) lockEl.classList.toggle('hidden', !isLocked);
  });
  if (!unlockedModes[selectedMode]) {
    selectedMode = 'easy';
    modeCards.forEach((c) => c.classList.toggle('active', c.dataset.mode === 'easy'));
  }
}

function loadAppearance() {
  try { return { ...DEFAULT_APPEARANCE, ...JSON.parse(localStorage.getItem('shogun_appearance') || '{}') }; }
  catch { return { ...DEFAULT_APPEARANCE }; }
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
  try { localStorage.setItem('shogun_settings', JSON.stringify(userSettings)); } catch {}
}

function refreshRecordsUI() {
  const rec = loadRecords();
  if (recStreak) recStreak.textContent = `${rec.dailyStreak || 0} Days`;
  if (recEndless) recEndless.textContent = `Lv ${campaignMaxLevel}/100`;
  recEasy.textContent = rec.easy ? `${rec.easy.toFixed(1)}s` : '--';
  recMedium.textContent = rec.medium ? `${rec.medium.toFixed(1)}s` : '--';
  recCrazy.textContent = rec.crazy ? `${rec.crazy.toFixed(1)}s` : '--';
  recWins.textContent = String(rec.wins || 0);
  if (recMud) recMud.textContent = String(rec.mud || 0);

  if (weeklyLbList) {
    const rivals = [
      { name: 'KuroNinja_JP', time: 13.4 },
      { name: 'TeluguSpeedrun', time: 16.2 },
      { name: 'ShogunSlayer99', time: 19.8 },
      { name: 'MudDodger_IN', time: 24.5 },
      { name: 'SakuraRunner', time: 31.0 },
    ];
    const yourBest = rec.daily || rec.easy || rec.medium || null;
    const rows = [...rivals];
    if (yourBest) rows.push({ name: 'YOU (Best Run)', time: yourBest, isYou: true });
    rows.sort((a, b) => a.time - b.time);
    weeklyLbList.innerHTML = rows
      .slice(0, 5)
      .map((r, i) => `<div class="lb-row ${r.isYou ? 'is-you' : ''}"><span>#${i + 1} ${r.name}</span><span>${r.time.toFixed(1)}s</span></div>`)
      .join('');
  }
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
        mats.forEach((mt) => { if (mt.map) mt.map.dispose(); mt.dispose(); });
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
  try { localStorage.setItem('shogun_appearance', JSON.stringify(playerAppearance)); } catch {}
  if (typeof engine !== 'undefined') engine.setAppearance(playerAppearance);
  rebuildAvatarPreview();
}

modeCards.forEach((card) => {
  card.addEventListener('click', () => {
    const mId = card.dataset.mode;
    if (!unlockedModes[mId]) {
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
  void mudLensOverlay.offsetWidth;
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

const engine = new HoneycombGameEngine(canvas, audio, {
  onMudLensSplat() {
    triggerMudLens();
  },
  onHUD(state) {
    roundPill.textContent = state.modeLabel;
    timerPill.textContent = formatClock(state.elapsed);
    doorsPill.textContent = `${state.doorsOpened} Doors`;
    if (hudCoinsVal) hudCoinsVal.textContent = String(state.coinsEarned || 0);
    if (viewToggleBtn) viewToggleBtn.textContent = state.cameraView === 'fp' ? '1P [V]' : '3P [V]';

    const maxHearts = Math.max(1, state.maxEscapes || 1);
    const aliveHearts = Math.max(0, Math.min(maxHearts, state.escapesLeft));
    const sig = `${aliveHearts}/${maxHearts}/${state.safeDoorsLeft}`;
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
      if (headerEl) headerEl.textContent = input.mode === 'touch' ? 'TAP TO ESCAPE!' : 'PRESS SPACE TO ESCAPE';
      struggleFill.style.width = `${Math.min(100, state.struggleProgress * 100)}%`;
      struggleTimeFill.style.width = `${Math.min(100, state.struggleTimeFrac * 100)}%`;
    } else {
      struggleBox.classList.add('hidden');
    }

    dashFill.style.width = `${state.dashFrac * 100}%`;
    spaceCallout.classList.toggle('hidden', !state.suggestSpace);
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
  },
  onRoundEnd({ won, modeId, modeLabel, time, doorsOpened, coinsEarned = 0, reason }) {
    saveRecord(won, modeId, time);
    addCoins(coinsEarned);
    lastRunSummary = { won, modeId, modeLabel, time, coinsEarned, doorsOpened, floor: currentEndlessFloor };
    if (won && MODE_ORDER.includes(modeId)) unlockNextMode(modeId);
    clearAutoNext();
    doubledThisRun = false;
    struggleBox.classList.add('hidden');
    hudEl.classList.add('hidden');
    endOverlay.classList.remove('hidden');

    endCard.classList.toggle('is-win', won);
    endCard.classList.toggle('is-loss', !won);

    if (won) {
      const tNum = Number(time);
      const rank = tNum < 22 ? 'S' : tNum < 40 ? 'A' : 'B';
      hankoJp.textContent = modeId === 'campaign' && campaignSelectedLevel === 100 ? '優勝' : '突破';
      hankoEn.textContent = modeId === 'campaign' ? `LV ${campaignSelectedLevel}` : 'CLEAR';
      endStamp.textContent =
        modeId === 'campaign'
          ? campaignSelectedLevel === 100
            ? 'ALL 100 LEVELS CONQUERED!!'
            : `LEVEL ${campaignSelectedLevel} / 100 CLEARED!`
          : 'STAGE CLEAR!';
      rankLetter.textContent = rank;
      endRank.classList.remove('hidden');
      mudSneakerSvg.classList.add('hidden');
      endTitle.textContent = modeId === 'daily' ? 'DAILY MAZE CONQUERED!' : 'CONGRATULATIONS!';
      if (modeId === 'campaign' && campaignSelectedLevel < 100) {
        campaignSelectedLevel++;
        campaignMaxLevel = Math.max(campaignMaxLevel, campaignSelectedLevel);
        persistCampaign();
        syncCampaignUI();
      }
    } else {
      // If died at Level X -> STOP right at Level X and save so player can continue later!
      if (modeId === 'campaign') {
        persistCampaign();
        syncCampaignUI();
      }
      hankoJp.textContent = '脱落';
      hankoEn.textContent = modeId === 'campaign' ? `LV ${campaignSelectedLevel}` : 'OUT!';
      endStamp.textContent = modeId === 'campaign' ? `STOPPED AT LEVEL ${campaignSelectedLevel}/100` : 'MUD WIPEOUT!';
      endRank.classList.add('hidden');
      mudSneakerSvg.classList.remove('hidden');
      endTitle.textContent = 'TOSSED IN THE MUD!';
    }

    endReason.textContent =
      !won && modeId === 'campaign'
        ? `${reason} Progress saved — continue Level ${campaignSelectedLevel} anytime!`
        : reason;
    statTime.textContent = `${time}s`;
    if (statCoins) statCoins.textContent = `+${coinsEarned}`;
    statDoors.textContent = String(doorsOpened ?? 0);
    if (shareBtn) shareBtn.textContent = 'SHARE RUN';

    // #6 Revenue & Retention Buttons: Revive on Wipeout OR 2x Coins on Win!
    if (reviveBtn) {
      const canRevive = !won && !revivedThisRun;
      reviveBtn.classList.toggle('hidden', !canRevive);
      if (canRevive) {
        reviveBtn.textContent = totalCoins >= 50 ? 'REVIVE (50 COINS)' : 'FREE REVIVE (AD)';
      }
    }
    if (doubleCoinsBtn) {
      const canDouble = won && coinsEarned > 0;
      doubleCoinsBtn.classList.toggle('hidden', !canDouble);
      doubleCoinsBtn.disabled = false;
      doubleCoinsBtn.textContent = `2X COINS (+${coinsEarned})`;
    }

    // 100-Level Campaign Auto-Advance OR Classic Auto-Next!
    if (won && modeId === 'campaign' && campaignSelectedLevel <= 100) {
      nextBtn.classList.remove('hidden');
      autoNextCountdown = 3;
      nextBtn.textContent = `LEVEL ${campaignSelectedLevel} (${autoNextCountdown}s)`;
      autoNextTimerId = window.setInterval(() => {
        autoNextCountdown--;
        if (autoNextCountdown <= 0) {
          clearAutoNext();
          launchHoneycomb('campaign', { level: campaignSelectedLevel });
        } else {
          nextBtn.textContent = `LEVEL ${campaignSelectedLevel} (${autoNextCountdown}s)`;
        }
      }, 1000);
    } else {
      const hasNext = won && MODE_ORDER.includes(modeId) && modeId !== 'crazy';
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
            launchHoneycomb(nextModeId);
          } else {
            nextBtn.textContent = `NEXT ROUND (${autoNextCountdown}s)`;
          }
        }, 1000);
      }
    }
  },
});

const input = new InputController({
  canvas,
  touchControlsEl: document.getElementById('touch-controls'),
  desktopHintsEl: document.getElementById('desktop-gauges'),
  joystickZoneEl: document.getElementById('joystick-zone'),
  joystickKnobEl: document.getElementById('joystick-knob'),
  cameraSwipeZoneEl: document.getElementById('camera-swipe-zone'),
  btnDashEl: document.getElementById('btn-dash'),
  btnPeekEl: document.getElementById('btn-peek'),
  onCameraDelta: (dx, dy) => engine.rotateCamera(dx, dy),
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
  engine.resize();
}

homeFsPill.addEventListener('click', () => toggleFullscreen());
hudFsBtn.addEventListener('click', () => toggleFullscreen());
rotateFsBtn.addEventListener('click', () => enterFullscreenLandscape());

function launchHoneycomb(mId, opts = {}) {
  clearAutoNext();
  input.reset();
  if (input.mode === 'touch') enterFullscreenLandscape();
  if (MODE_ORDER.includes(mId) && !unlockedModes[mId]) mId = 'easy';
  currentRunMode = mId;
  if (MODE_ORDER.includes(mId)) {
    selectedMode = mId;
    modeCards.forEach((c) => c.classList.toggle('active', c.dataset.mode === mId));
  }
  revivedThisRun = false;
  clearMudLens();
  audio.unlock();
  homeOverlay.classList.add('hidden');
  menuOverlay.classList.add('hidden');
  shopOverlay.classList.add('hidden');
  endOverlay.classList.add('hidden');
  hudEl.classList.remove('hidden');

  engine.setAppearance(playerAppearance);
  engine.setUpgrades(playerUpgrades);
  engine.startMode(mId, {
    theme: activeTheme,
    upgrades: playerUpgrades,
    ...opts,
  });
}

function applyAllSettings() {
  audio.setMusicVolume(userSettings.musicVol / 100);
  audio.setSfxVolume(userSettings.sfxVol / 100);
  engine.setGraphicsQuality(userSettings.graphics);
  engine.setCameraSensitivity(userSettings.camSens / 100);
  engine.setInvertY(userSettings.invertY);
  engine.setUpgrades(playerUpgrades);
  engine.setTheme(activeTheme);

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

// View Toggle [V] & Quick Retry [R]
viewToggleBtn.addEventListener('click', () => {
  const v = engine.toggleCameraView();
  viewToggleBtn.textContent = v === 'fp' ? '1P [V]' : '3P [V]';
});
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'KeyV' && !hudEl.classList.contains('hidden')) {
    const v = engine.toggleCameraView();
    viewToggleBtn.textContent = v === 'fp' ? '1P [V]' : '3P [V]';
  } else if (e.code === 'KeyR' && !endOverlay.classList.contains('hidden')) {
    retryBtn.click();
  }
});

// Revive & 2x Coins Revenue Hooks
if (reviveBtn) {
  reviveBtn.addEventListener('click', () => {
    clearAutoNext();
    const doRevive = () => {
      revivedThisRun = true;
      clearMudLens();
      endOverlay.classList.add('hidden');
      hudEl.classList.remove('hidden');
      engine.reviveCurrentRun();
    };
    if (totalCoins >= 50) {
      setCoins(totalCoins - 50);
      doRevive();
    } else {
      window.ShogunAdSDK.showRewardedAd('revive', doRevive);
    }
  });
}

if (doubleCoinsBtn) {
  doubleCoinsBtn.addEventListener('click', () => {
    if (doubledThisRun || !lastRunSummary) return;
    window.ShogunAdSDK.showRewardedAd('double_coins', () => {
      doubledThisRun = true;
      addCoins(lastRunSummary.coinsEarned);
      if (statCoins) statCoins.textContent = `+${lastRunSummary.coinsEarned * 2}`;
      doubleCoinsBtn.textContent = 'DOUBLED!!';
      doubleCoinsBtn.disabled = true;
      audio.playCoinPickup(4);
    });
  });
}

shareBtn.addEventListener('click', async () => {
  clearAutoNext();
  const s = lastRunSummary;
  const di = getDailyInfo();
  const text = s && s.won
    ? s.modeId === 'daily'
      ? `I beat Shogun's Honeycomb Daily Maze #${di.dailyNum} in ${s.time}s! Beat my time: https://shoguns-honeycomb.vercel.app`
      : s.modeId === 'endless'
        ? `I escaped Endless Floor ${s.floor} of Shogun's Honeycomb! Try to beat me: https://shoguns-honeycomb.vercel.app`
        : `I escaped Shogun's Honeycomb (${s.modeLabel}) in ${s.time}s and earned +${s.coinsEarned} coins! https://shoguns-honeycomb.vercel.app`
    : `Shogun's Guard spun me like a helicopter and threw me into the Mud Pit! Try escaping: https://shoguns-honeycomb.vercel.app`;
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
musicVolSlider.addEventListener('input', () => { userSettings.musicVol = Number(musicVolSlider.value); applyAllSettings(); persistSettings(); });
sfxVolSlider.addEventListener('input', () => { userSettings.sfxVol = Number(sfxVolSlider.value); applyAllSettings(); persistSettings(); });
gfxBtns.forEach((btn) => { btn.addEventListener('click', () => { userSettings.graphics = btn.dataset.gfx; applyAllSettings(); persistSettings(); }); });
camSensSlider.addEventListener('input', () => { userSettings.camSens = Number(camSensSlider.value); applyAllSettings(); persistSettings(); });
invertYBtn.addEventListener('click', () => { userSettings.invertY = !userSettings.invertY; applyAllSettings(); persistSettings(); });

// Shop Tabs & Open/Close
shopTabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    const id = tab.dataset.shoptab;
    shopTabs.forEach((t) => t.classList.toggle('active', t === tab));
    document.getElementById('shop-panel-upgrades')?.classList.toggle('hidden', id !== 'upgrades');
    document.getElementById('shop-panel-bundles')?.classList.toggle('hidden', id !== 'bundles');
    document.getElementById('shop-panel-themes')?.classList.toggle('hidden', id !== 'themes');
  });
});
if (homeShopBtn) {
  homeShopBtn.addEventListener('click', () => {
    renderShopUI();
    shopOverlay.classList.remove('hidden');
  });
}
if (shopCloseBtn) shopCloseBtn.addEventListener('click', () => shopOverlay.classList.add('hidden'));

// Home Hub Navigation -> Straight into Shogun's Honeycomb Mode Hub!
homePlayBtn.addEventListener('click', () => {
  syncCoinsUI();
  syncModeLocksUI();
  modeLockToast.classList.add('hidden');
  homeOverlay.classList.add('hidden');
  menuOverlay.classList.remove('hidden');
});
honeycombBackBtn.addEventListener('click', () => {
  menuOverlay.classList.add('hidden');
  homeOverlay.classList.remove('hidden');
});

// 100-Level Stepper & Play Button
if (lvPrevBtn) {
  lvPrevBtn.addEventListener('click', () => {
    if (campaignSelectedLevel > 1) {
      campaignSelectedLevel--;
      persistCampaign();
      syncCampaignUI();
    }
  });
}
if (lvNextBtn) {
  lvNextBtn.addEventListener('click', () => {
    if (campaignSelectedLevel < campaignMaxLevel) {
      campaignSelectedLevel++;
      persistCampaign();
      syncCampaignUI();
    }
  });
}
if (campaignPlayBtn) {
  campaignPlayBtn.addEventListener('click', () => {
    launchHoneycomb('campaign', { level: campaignSelectedLevel });
  });
}
if (dailyPlayBtn) {
  dailyPlayBtn.addEventListener('click', () => {
    const di = getDailyInfo();
    launchHoneycomb('daily', { seed: di.seed, dailyNum: di.dailyNum });
  });
}

// Drag-to-Rotate on 3D Avatar Preview Canvas!
let previewDragging = false;
let previewLastX = 0;
if (avatarPreviewCanvas) {
  avatarPreviewCanvas.addEventListener('pointerdown', (e) => {
    previewDragging = true;
    previewLastX = e.clientX;
  });
  window.addEventListener('pointermove', (e) => {
    if (!previewDragging || !previewAvatar) return;
    const dx = e.clientX - previewLastX;
    previewLastX = e.clientX;
    previewAvatar.root.rotation.y += dx * 0.015;
  });
  window.addEventListener('pointerup', () => { previewDragging = false; });
}

if (openShopFromCustBtn) {
  openShopFromCustBtn.addEventListener('click', () => {
    costumesOverlay.classList.add('hidden');
    renderShopUI();
    shopOverlay.classList.remove('hidden');
    shopTabs.forEach((t) => t.classList.toggle('active', t.dataset.shoptab === 'bundles'));
    document.getElementById('shop-panel-upgrades')?.classList.add('hidden');
    document.getElementById('shop-panel-bundles')?.classList.remove('hidden');
    document.getElementById('shop-panel-themes')?.classList.add('hidden');
  });
}

homeCostumesBtn.addEventListener('click', () => {
  costumesOverlay.classList.remove('hidden');
  ensureAvatarPreview();
  rebuildAvatarPreview();
  renderCostumePresets();
});
costumesCloseBtn.addEventListener('click', () => costumesOverlay.classList.add('hidden'));

document.querySelectorAll('[data-part]').forEach((group) => {
  const part = group.dataset.part;
  group.querySelectorAll('[data-val]').forEach((btn) => {
    btn.addEventListener('click', () => { playerAppearance[part] = btn.dataset.val; syncCustomizerUI(); });
  });
});
randomAvatarBtn.addEventListener('click', () => {
  document.querySelectorAll('[data-part]').forEach((group) => {
    const part = group.dataset.part;
    const btns = Array.from(group.querySelectorAll('[data-val]'));
    if (btns.length > 0) playerAppearance[part] = btns[Math.floor(Math.random() * btns.length)].dataset.val;
  });
  syncCustomizerUI();
});

homeRecordsBtn.addEventListener('click', () => { refreshRecordsUI(); recordsOverlay.classList.remove('hidden'); });
recordsCloseBtn.addEventListener('click', () => recordsOverlay.classList.add('hidden'));
homeSettingsBtn.addEventListener('click', () => settingsOverlay.classList.remove('hidden'));

playBtn.addEventListener('click', () => launchHoneycomb(selectedMode));
retryBtn.addEventListener('click', () => {
  if (currentRunMode === 'campaign') {
    launchHoneycomb('campaign', { level: campaignSelectedLevel });
  } else if (currentRunMode === 'daily') {
    const di = getDailyInfo();
    launchHoneycomb('daily', { seed: di.seed, dailyNum: di.dailyNum });
  } else {
    launchHoneycomb(selectedMode);
  }
});
nextBtn.addEventListener('click', () => {
  clearAutoNext();
  if (currentRunMode === 'campaign') {
    launchHoneycomb('campaign', { level: campaignSelectedLevel });
    return;
  }
  const idx = MODE_ORDER.indexOf(selectedMode);
  const next = MODE_ORDER[Math.min(MODE_ORDER.length - 1, idx + 1)];
  launchHoneycomb(next);
});
backMenuBtn.addEventListener('click', () => {
  clearAutoNext();
  clearMudLens();
  endOverlay.classList.add('hidden');
  homeOverlay.classList.remove('hidden');
  engine.initMenuBackdrop();
  engine.setTheme(activeTheme);
  audio.startMenuMusic();
});
menuBtn.addEventListener('click', () => {
  clearAutoNext();
  clearMudLens();
  audio.stopMusic();
  hudEl.classList.add('hidden');
  struggleBox.classList.add('hidden');
  homeOverlay.classList.remove('hidden');
  engine.initMenuBackdrop();
  engine.setTheme(activeTheme);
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

document
  .querySelectorAll('.home-play-cta, .hub-tile-btn, .special-mode-btn, .ema-card, .arcade-btn, .back-corner-btn, .settings-corner-btn')
  .forEach((btn) => {
    btn.addEventListener('mouseenter', () => { audio.unlock(); audio.playUiHover(); });
    btn.addEventListener('click', () => { audio.unlock(); audio.playUiClick(); });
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

settingsOpenBtn.addEventListener('click', () => settingsOverlay.classList.remove('hidden'));
settingsCloseBtn.addEventListener('click', () => settingsOverlay.classList.add('hidden'));
settingsMuteBtn.addEventListener('click', () => syncMuteUI(audio.toggleMute()));

let lastStruggleTapTs = 0;
function onStruggleTap(e) {
  e.preventDefault();
  e.stopPropagation();
  const now = performance.now();
  if (now - lastStruggleTapTs < 45) return;
  lastStruggleTapTs = now;
  input.triggerDash();
}
struggleBox.addEventListener('touchstart', onStruggleTap, { passive: false });
struggleBox.addEventListener('pointerdown', onStruggleTap, { passive: false });

peekBtn.addEventListener('click', () => input.triggerPeek());
muteBtn.addEventListener('click', () => syncMuteUI(audio.toggleMute()));

audio.startMenuMusic();
setTimeout(() => syncMuteUI(audio.muted), 250);
function unlockMenuAudioOnce() {
  audio.unlock();
  const inLobby = !homeOverlay.classList.contains('hidden') || !menuOverlay.classList.contains('hidden');
  if (inLobby && !audio.menuPlaying) audio.startMenuMusic();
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
if (window.visualViewport) window.visualViewport.addEventListener('resize', updateOrientationPrompt);
updateOrientationPrompt();

let lastTime = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  if (engine.running) {
    input.update(dt);
    engine.update(dt, input);
    engine.render();
  }
  if (previewRenderer && previewAvatar && !costumesOverlay.classList.contains('hidden')) {
    if (!previewDragging) previewAvatar.root.rotation.y += dt * 0.9;
    previewRenderer.render(previewScene, previewCamera);
  }
}
requestAnimationFrame(loop);
