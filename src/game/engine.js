import * as THREE from 'three';
import {
  generateHoneycombMaze,
  findNearestCell,
  findHexPath,
  canGuardSeePlayer,
  resolveMazeCollision,
  DOOR_HALF_W,
} from './honeycomb.js';
import {
  createHoneycombFloorTexture,
  createHoneycombWallTexture,
  createShojiDoorTexture,
  createMudTexture,
  createGrassTexture,
} from './textures.js';
import { createContestantModel, createGuardModel, createCastleBackdrop } from './models.js';

const WALL_H = 2.75;
const WALL_T = 0.24;

export const ARENA_THEMES = {
  courtyard: { id: 'courtyard', name: 'Sunlit Courtyard', sky: 0x7ac7ff, fog: 0x9cd6ff, sun: 0xfff5dc, sunInt: 1.55, hemiSky: 0xd9f2ff, hemiGround: 0x7a9955, price: 0 },
  lantern: { id: 'lantern', name: 'Night Lantern Maze', sky: 0x161b3a, fog: 0x242854, sun: 0xffb35c, sunInt: 1.25, hemiSky: 0x7b8cff, hemiGround: 0x3b2618, price: 60 },
  snow: { id: 'snow', name: 'Snowy Bamboo', sky: 0xcce8ff, fog: 0xdff2ff, sun: 0xffffff, sunInt: 1.6, hemiSky: 0xeef8ff, hemiGround: 0x9fb8c9, price: 100 },
  palace: { id: 'palace', name: 'Royal Gold Palace', sky: 0xffb85c, fog: 0xffd28a, sun: 0xffe9a8, sunInt: 1.7, hemiSky: 0xfff2cc, hemiGround: 0x96581c, price: 150 },
};

export const MODE_CONFIGS = {
  easy: {
    id: 'easy',
    label: 'Easy Mode',
    hexRadius: 2,
    hexR: 4.6,
    guardCount: 2,
    patrolSpeed: 2.55,
    chaseSpeed: 3.7,
    whistlePause: 0.5,
    clearCoins: 10,
    showBeacon: true,
    goldenExitDoor: true,
    extraLoopChance: 0.18,
    safeFirstDoors: 0,
    escapes: 3,
    struggleRequired: 4,
    struggleTime: 2.0,
  },
  medium: {
    id: 'medium',
    label: 'Medium Mode',
    hexRadius: 3,
    hexR: 4.7,
    guardCount: 2,
    patrolSpeed: 3.1,
    chaseSpeed: 4.35,
    whistlePause: 0.34,
    clearCoins: 20,
    showBeacon: false,
    goldenExitDoor: true,
    extraLoopChance: 0.12,
    safeFirstDoors: 0,
    escapes: 2,
    struggleRequired: 5,
    struggleTime: 1.75,
  },
  crazy: {
    id: 'crazy',
    label: 'Crazy Mode',
    hexRadius: 3,
    hexR: 4.1,
    guardCount: 4,
    patrolSpeed: 3.45,
    chaseSpeed: 4.75,
    whistlePause: 0.26,
    clearCoins: 35,
    showBeacon: false,
    goldenExitDoor: false,
    extraLoopChance: 0.08,
    safeFirstDoors: 2,
    escapes: 3,
    struggleRequired: 5,
    struggleTime: 1.6,
  },
  daily: {
    id: 'daily',
    label: 'Daily Maze',
    hexRadius: 3,
    hexR: 4.5,
    guardCount: 3,
    patrolSpeed: 3.15,
    chaseSpeed: 4.45,
    whistlePause: 0.34,
    clearCoins: 45,
    showBeacon: false,
    goldenExitDoor: true,
    extraLoopChance: 0.12,
    safeFirstDoors: 1,
    escapes: 3,
    struggleRequired: 5,
    struggleTime: 1.8,
  },
  campaign: {
    id: 'campaign',
    label: 'Level 1 / 100',
    hexRadius: 2,
    hexR: 4.6,
    guardCount: 2,
    patrolSpeed: 2.6,
    chaseSpeed: 3.75,
    whistlePause: 0.48,
    clearCoins: 15,
    showBeacon: true,
    goldenExitDoor: true,
    extraLoopChance: 0.17,
    safeFirstDoors: 0,
    escapes: 3,
    struggleRequired: 4,
    struggleTime: 2.0,
  },
  endless: {
    id: 'endless',
    label: 'Endless Floor 1',
    hexRadius: 2,
    hexR: 4.5,
    guardCount: 2,
    patrolSpeed: 2.8,
    chaseSpeed: 3.95,
    whistlePause: 0.42,
    clearCoins: 15,
    showBeacon: true,
    goldenExitDoor: true,
    extraLoopChance: 0.15,
    safeFirstDoors: 0,
    escapes: 3,
    struggleRequired: 4,
    struggleTime: 1.9,
  },
};

function angleDiff(a, b) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export class HoneycombGameEngine {
  constructor(canvas, audio, callbacks) {
    this.canvas = canvas;
    this.audio = audio;
    this.callbacks = callbacks;

    this.running = false;
    this.phase = 'menu'; // 'menu' | 'playing' | 'struggle' | 'carried' | 'tossed' | 'won' | 'lost'
    this.modeId = 'easy';
    this.modeCfg = MODE_CONFIGS.easy;
    this.appearance = null;
    this.upgrades = { speed: 0, grip: 0, cooldown: 0, magnet: 0 };
    this.themeId = 'courtyard';
    this.endlessFloor = 1;
    this.dailySeed = null;
    this.chiliTimer = 0;
    this.powerups = [];
    this.decoyObj = null;
    this.slipTraps = [];
    this._powerupGeo = new THREE.OctahedronGeometry(0.42, 0);
    this.camSensitivity = 1.0;
    this.invertY = false;
    this.cameraView = 'tp'; // 'tp' (3rd-person) | 'fp' (1st-person)
    this.coins = [];
    this.coinsEarned = 0;
    this.coinCombo = 0;
    this.coinComboTimer = 0;
    this._coinGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.08, 12);
    this._coinGeo.rotateZ(Math.PI / 2);
    this._coinMat = new THREE.MeshStandardMaterial({
      color: 0xffd238,
      emissive: 0xff9900,
      emissiveIntensity: 0.35,
      roughness: 0.22,
      metalness: 0.65,
    });
    this.partyCannons = [];
    this.victoryBalloons = [];
    this._pendingTimeouts = [];
    this._hudAccum = 0;
    this._particleGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
    this._particleMats = new Map();
    this._mudBlobGeo = new THREE.SphereGeometry(1, 8, 6);
    this._mudBlobMats = [0x4a2810, 0x5e3415, 0x73431e].map(
      (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.14, metalness: 0.08 })
    );
    this._balloonGeo = new THREE.SphereGeometry(0.26, 8, 6);
    this._smokeGeo = new THREE.SphereGeometry(0.65, 8, 6);
    this._mudCrownGeo = new THREE.SphereGeometry(0.28, 8, 6);
    this._mudCrownMat = new THREE.MeshStandardMaterial({ color: 0x593114, roughness: 0.14, metalness: 0.08 });
    this._mudBubbleGeo = new THREE.SphereGeometry(0.16, 8, 6);
    this._mudBubbleMat = new THREE.MeshStandardMaterial({ color: 0x6b3d1a, roughness: 0.1, metalness: 0.12 });
    this._mudRingGeo = new THREE.RingGeometry(0.32, 0.72, 24);
    this._vPivot = new THREE.Vector3();
    this._vBackDir = new THREE.Vector3();
    this._vTargetPos = new THREE.Vector3();
    this._vLookTarget = new THREE.Vector3();
    this.time = 0;
    this.elapsed = 0;
    this.escapesLeft = 3;
    this.openedDoorIds = new Set();
    this.crazyAlerted = false;

    // Wiggle-free struggle & Overhead Carry / Mud Toss state
    this.grabbingGuard = null;
    this.struggleTimer = 0;
    this.struggleMaxTime = 1.65;
    this.struggleTaps = 0;
    this.struggleRequired = 5;
    this.carryTimer = 0;
    this.carryTarget = null;
    this.tossStart = new THREE.Vector3();
    this.tossEnd = new THREE.Vector3();
    this.tossProgress = 0;
    this.mudLandTimer = 0;
    this.mudLossReason = '';
    this.mudRings = [];
    this.mudBlobs = [];
    this.mudCrownPlumes = [];
    this.mudBubbles = [];
    this.smokeClouds = [];
    this.victoryBalloons = [];
    this.partyCannons = [];
    this.coins = [];
    this.coinsEarned = 0;
    this.coinCombo = 0;
    this.coinComboTimer = 0;
    this.cAbilityType = 'cam';
    this.cAbilityUsed = false;
    this.dashUsed = false;
    this.anyChasing = false;
    this.hitStopTimer = 0;
    this.dizzyStars = null;

    this.maze = null;
    this.player = null;
    this.guards = [];
    this.particles = [];

    // Camera state (3rd-person follow + TV Helicopter Overhead Peek!)
    this.camYaw = 0; // 0 looks North (-Z)
    this.camPitch = 0.34;
    this.camPos = new THREE.Vector3();
    this.camLook = new THREE.Vector3();
    this.peekTimer = 0;
    this.peekCooldown = 0;
    this.screenShake = 0;

    this.bannerText = '';
    this.bannerType = 'alert';
    this.bannerTimer = 0;

    this._initThree();
    this.resize();
    this.initMenuBackdrop();
  }

  /**
   * Builds a live, sunlit 3D Honeycomb Maze immediately so the landing page
   * has a gorgeous orbiting 3D Japanese game-show backdrop!
   */
  _clearPendingTimeouts() {
    for (const id of this._pendingTimeouts) clearTimeout(id);
    this._pendingTimeouts = [];
  }

  _disposeGroup(group) {
    const sharedGeos = new Set([
      this._particleGeo,
      this._mudBlobGeo,
      this._balloonGeo,
      this._smokeGeo,
      this._mudCrownGeo,
      this._mudBubbleGeo,
      this._mudRingGeo,
      this._coinGeo,
    ]);
    const sharedMats = new Set([
      ...this._particleMats.values(),
      ...this._mudBlobMats,
      this._mudCrownMat,
      this._mudBubbleMat,
      this._coinMat,
    ]);
    const sharedTextures = new Set(Object.values(this.textures || {}));

    group.traverse((obj) => {
      if (obj.geometry && !sharedGeos.has(obj.geometry)) {
        obj.geometry.dispose();
      }
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of mats) {
          if (!mat || sharedMats.has(mat)) continue;
          if (mat.map && !sharedTextures.has(mat.map)) mat.map.dispose();
          mat.dispose();
        }
      }
    });
    while (group.children.length > 0) group.remove(group.children[0]);
  }

  initMenuBackdrop() {
    this._clearPendingTimeouts();
    this.phase = 'menu';
    this.running = true;
    this.modeCfg = MODE_CONFIGS.easy;
    this._disposeGroup(this.worldGroup);
    this._disposeGroup(this.particleGroup);
    this.wallMeshes = [];
    this.menuActors = [];
    this.sakuraPetals = [];
    this.maze = generateHoneycombMaze(2, 4.5, 0.25);
    this._build3DArena();

    // Live animated Contestant + 2 Samurai Guards sprinting around the sunlit arena behind the menu!
    const hero = createContestantModel(this.appearance || undefined);
    this.worldGroup.add(hero.root);
    this.menuActors.push({ model: hero, angle: 0, speed: 0.72, radius: 5.2, isHero: true });

    for (let i = 0; i < 2; i++) {
      const guard = createGuardModel();
      this.worldGroup.add(guard.root);
      this.menuActors.push({ model: guard, angle: -0.65 - i * 2.8, speed: 0.72, radius: 5.2, isHero: false });
    }

    // 36 drifting Japanese Sakura cherry-blossom petals floating across the live 3D sky!
    const petalGeo = new THREE.PlaneGeometry(0.32, 0.2);
    const petalMat = new THREE.MeshBasicMaterial({
      color: 0xffb7d5,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });
    for (let i = 0; i < 36; i++) {
      const p = new THREE.Mesh(petalGeo, petalMat);
      p.position.set(
        (Math.random() - 0.5) * 34,
        2 + Math.random() * 14,
        (Math.random() - 0.5) * 34
      );
      this.particleGroup.add(p);
      this.sakuraPetals.push({
        mesh: p,
        vx: 0.7 + Math.random() * 0.9,
        vy: -0.55 - Math.random() * 0.5,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  stop() {
    this.running = false;
    this._clearPendingTimeouts();
  }

  _initThree() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.0));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    // Prevent fatal tab crash on WebGL context loss & auto-recover cleanly
    this.canvas.addEventListener(
      'webglcontextlost',
      (e) => {
        e.preventDefault();
        this.running = false;
      },
      false
    );
    this.canvas.addEventListener(
      'webglcontextrestored',
      () => {
        this.running = true;
        if (this.phase === 'menu') this.initMenuBackdrop();
        else this.startMode(this.modeId);
      },
      false
    );

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x7ac7ff);
    this.scene.fog = new THREE.Fog(0x9cd6ff, 42, 115);

    this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 180);

    // Bright, joyful sunlit Japanese game-show outdoor lighting!
    this.hemi = new THREE.HemisphereLight(0xd9f2ff, 0x7a9955, 0.95);
    this.scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight(0xfff5dc, 1.55);
    this.sun.position.set(22, 36, 20);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(512, 512);
    this.sun.shadow.camera.left = -28;
    this.sun.shadow.camera.right = 28;
    this.sun.shadow.camera.top = 28;
    this.sun.shadow.camera.bottom = -28;
    this.sun.shadow.camera.near = 4;
    this.sun.shadow.camera.far = 90;
    this.sun.shadow.bias = -0.0008;
    this.scene.add(this.sun);

    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);
    this.particleGroup = new THREE.Group();
    this.scene.add(this.particleGroup);

    this.textures = {
      floor: createHoneycombFloorTexture(),
      wall: createHoneycombWallTexture(),
      shoji: createShojiDoorTexture(false),
      goldShoji: createShojiDoorTexture(true),
      mud: createMudTexture(),
      grass: createGrassTexture(),
    };
    // Crisp anisotropic filtering so angled walls, floors & EXIT signs stay razor-sharp on mobile & laptop!
    const maxAniso = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    Object.values(this.textures).forEach((tex) => {
      tex.anisotropy = maxAniso;
    });

    this.raycaster = new THREE.Raycaster();
    this.wallMeshes = [];
  }

  resize() {
    this.viewW = window.innerWidth;
    this.viewH = window.innerHeight;
    this.camera.aspect = this.viewW / this.viewH;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.viewW, this.viewH, false);
  }

  rotateCamera(dx, dy) {
    this.camYaw -= dx * this.camSensitivity;
    const ySign = this.invertY ? -1 : 1;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * this.camSensitivity * ySign, 0.14, 0.85);
  }

  setAppearance(appearance) {
    this.appearance = appearance;
  }

  setUpgrades(upgrades) {
    this.upgrades = { speed: 0, grip: 0, cooldown: 0, magnet: 0, ...(upgrades || {}) };
  }

  setTheme(themeId) {
    const t = ARENA_THEMES[themeId] || ARENA_THEMES.courtyard;
    this.themeId = t.id;
    if (this.scene) {
      this.scene.background = new THREE.Color(t.sky);
      this.scene.fog = new THREE.Fog(t.fog, 36, 128);
    }
    if (this.sun) {
      this.sun.color.setHex(t.sun);
      this.sun.intensity = t.sunInt;
    }
    if (this.hemi) {
      this.hemi.color.setHex(t.hemiSky);
      this.hemi.groundColor.setHex(t.hemiGround);
    }
  }

  reviveCurrentRun() {
    if (!this.player || !this.maze) return;
    this._clearPendingTimeouts();
    const p = this.player;
    const sc = this.maze.startCell;
    p.x = sc.x;
    p.z = sc.z;
    p.y = 0;
    p.vx = 0;
    p.vz = 0;
    p.mudTimer = 0;
    p.shoveTimer = 0;
    p.invulnTimer = 3.2;
    p.model.body.position.y = 0;
    p.model.body.rotation.set(0, 0, 0);
    p.model.root.position.set(p.x, 0, p.z);
    if (this.dizzyStars) {
      this.particleGroup.remove(this.dizzyStars);
      this.dizzyStars = null;
    }
    // Push guards away from start cell so revive is 100% fair!
    for (const g of this.guards) {
      if (Math.hypot(g.x - sc.x, g.z - sc.z) < 7.0) {
        g.state = 'STUNNED';
        g.stunTimer = 3.0;
      }
    }
    this.escapesLeft = Math.max(1, this.escapesLeft + 1);
    this.phase = 'playing';
    this.running = true;
    this.audio.playEscapePop();
    this.audio.startMusic();
    this._showBanner('REVIVED!! +1 HEART & 3s SHIELD!', 2.6, 'win');
    this._pushHUD();
  }

  setGraphicsQuality(quality) {
    const isLow = quality === 'low';
    this.renderer.shadowMap.enabled = !isLow;
    this.renderer.setPixelRatio(
      isLow
        ? Math.min(window.devicePixelRatio || 1, 1.35)
        : Math.min(window.devicePixelRatio || 1, 2.0)
    );
  }

  setCameraSensitivity(sens) {
    this.camSensitivity = Math.max(0.4, Math.min(2.2, Number(sens) || 1.0));
  }

  setInvertY(inv) {
    this.invertY = Boolean(inv);
  }

  setCameraView(view) {
    this.cameraView = view === 'fp' ? 'fp' : 'tp';
  }

  toggleCameraView() {
    this.cameraView = this.cameraView === 'fp' ? 'tp' : 'fp';
    return this.cameraView;
  }

  startMode(modeId = 'easy', opts = {}) {
    this._clearPendingTimeouts();
    const baseCfg = MODE_CONFIGS[modeId] || MODE_CONFIGS.easy;
    const floor = Math.max(1, Number(opts.floor) || 1);
    this.endlessFloor = floor;
    this.dailySeed = opts.seed || null;
    if (opts.upgrades) this.setUpgrades(opts.upgrades);

    // Build dynamic config for 1-to-100 Level Campaign OR Endless Floor Gauntlet!
    const cfg = { ...baseCfg };
    const lv = Math.max(1, Math.min(100, Number(opts.level) || floor));
    this.campaignLevel = lv;
    if (cfg.id === 'campaign') {
      const isBossLv = lv % 5 === 0 || lv === 100;
      const t = (lv - 1) / 99; // 0.0 -> 1.0 across 100 levels
      cfg.label = isBossLv ? `BOSS LV ${lv}/100` : `LEVEL ${lv} / 100`;
      cfg.hexRadius = lv <= 5 ? 2 : 3;
      cfg.hexR = Math.max(4.05, 4.65 - t * 0.55);
      cfg.guardCount = lv <= 6 ? 2 : lv <= 25 ? 3 : lv <= 65 ? 4 : 5;
      cfg.patrolSpeed = Math.min(4.15, 2.55 + t * 1.55);
      cfg.chaseSpeed = Math.min(5.25, 3.7 + t * 1.5);
      cfg.whistlePause = Math.max(0.22, 0.48 - t * 0.24);
      cfg.clearCoins = lv === 100 ? 500 : isBossLv ? 35 + Math.floor(lv * 0.6) : 12 + Math.floor(lv * 0.4);
      cfg.showBeacon = lv <= 3;
      cfg.goldenExitDoor = lv <= 45;
      cfg.extraLoopChance = Math.max(0.08, 0.18 - t * 0.1);
      cfg.safeFirstDoors = lv >= 20 ? 2 : lv >= 8 ? 1 : 0;
      cfg.escapes = 3;
      cfg.struggleRequired = lv <= 10 ? 4 : 5;
      cfg.struggleTime = Math.max(1.55, 2.0 - t * 0.42);
      const chapterTheme =
        lv <= 10 ? 'courtyard' : lv <= 25 ? 'lantern' : lv <= 50 ? 'snow' : lv <= 75 ? 'palace' : ['courtyard', 'lantern', 'snow', 'palace'][lv % 4];
      this.setTheme(opts.theme && opts.theme !== 'auto' ? opts.theme : chapterTheme);
    } else if (cfg.id === 'endless') {
      const f = floor - 1;
      cfg.label = `Endless Floor ${floor}`;
      cfg.hexRadius = floor >= 2 ? 3 : 2;
      cfg.hexR = Math.max(4.1, 4.6 - f * 0.08);
      cfg.guardCount = Math.min(5, 2 + Math.floor(floor / 2));
      cfg.patrolSpeed = Math.min(4.1, 2.75 + f * 0.22);
      cfg.chaseSpeed = Math.min(5.2, 3.85 + f * 0.24);
      cfg.clearCoins = 15 + f * 10;
      cfg.showBeacon = floor === 1;
      cfg.goldenExitDoor = floor <= 3;
      cfg.escapes = 3;
      const themeOrder = ['courtyard', 'lantern', 'snow', 'palace'];
      this.setTheme(opts.theme || themeOrder[f % themeOrder.length]);
    } else {
      this.setTheme(opts.theme || this.themeId || 'courtyard');
    }

    this.modeId = cfg.id;
    this.modeCfg = cfg;
    this.phase = 'playing';
    this.time = 0;
    this.elapsed = 0;
    this.escapesLeft = cfg.escapes;
    const gripLv = this.upgrades.grip || 0;
    this.struggleRequired = Math.max(2, cfg.struggleRequired - Math.floor((gripLv + 1) / 2));
    this.struggleMaxTime = cfg.struggleTime + gripLv * 0.14;
    this.openedDoorIds = new Set();
    this.crazyAlerted = false;
    this.grabbingGuard = null;
    this.struggleTimer = 0;
    this.struggleTaps = 0;
    this.carryTimer = 0;
    this.tossProgress = 0;
    this.peekTimer = 0;
    this.peekCooldown = 0;
    this.chiliTimer = 0;
    this.screenShake = 0;
    this.camYaw = 0;
    this.camPitch = 0.34;

    this._disposeGroup(this.worldGroup);
    this._disposeGroup(this.particleGroup);
    this.particles = [];
    this.mudRings = [];
    this.mudBlobs = [];
    this.mudCrownPlumes = [];
    this.mudBubbles = [];
    this.smokeClouds = [];
    this.victoryBalloons = [];
    this.partyCannons = [];
    this.coins = [];
    this.powerups = [];
    this.decoyObj = null;
    this.slipTraps = [];
    this.coinsEarned = 0;
    this.coinCombo = 0;
    this.coinComboTimer = 0;
    this.cAbilityType = cfg.id === 'easy' || (cfg.id === 'campaign' && lv <= 3) ? 'cam' : 'smoke';
    this.cAbilityUsed = false;
    this.dashUsed = false;
    this.anyChasing = false;
    this.hitStopTimer = 0;
    this.dizzyStars = null;
    this.mudLandTimer = 0;
    this.wallMeshes = [];

    this.maze = generateHoneycombMaze(cfg.hexRadius, cfg.hexR, cfg.extraLoopChance, this.dailySeed);
    this._build3DArena();
    this._spawnMazeCoins();
    this._spawnPowerUps();

    const contestantModel = createContestantModel(this.appearance || undefined);
    this.worldGroup.add(contestantModel.root);
    const sc = this.maze.startCell;
    this.player = {
      model: contestantModel,
      x: sc.x,
      z: sc.z,
      y: 0,
      vx: 0,
      vz: 0,
      yaw: Math.PI,
      speed: 0,
      radius: 0.44,
      stride: 0,
      lastStepHalf: 0,
      dashTimer: 0,
      dashCooldown: 0,
      dashDirX: 0,
      dashDirZ: -1,
      invulnTimer: 1.0,
      shoveTimer: 0,
      shoveVx: 0,
      shoveVz: 0,
      bonkCooldown: 0,
      mudTimer: 0,
      safeX: sc.x,
      safeZ: sc.z,
    };
    contestantModel.root.position.set(sc.x, 0, sc.z);

    this.guards = [];
    const minSpawnDist = this.maze.hexR * (cfg.safeFirstDoors > 0 ? 3.2 : 2.3);
    const candidates = this.maze.cellList
      .filter((c) => Math.hypot(c.x - sc.x, c.z - sc.z) > minSpawnDist)
      .sort(() => Math.random() - 0.5);

    for (let i = 0; i < cfg.guardCount; i++) {
      const cell = candidates[i % candidates.length];
      const model = createGuardModel();
      const isBoss =
        i === 0 &&
        (cfg.id === 'crazy' ||
          (cfg.id === 'endless' && floor >= 2) ||
          (cfg.id === 'campaign' && (lv % 5 === 0 || lv === 100)));
      if (isBoss) {
        model.root.scale.setScalar(1.52);
      }
      model.root.position.set(cell.x, 0, cell.z);
      this.worldGroup.add(model.root);

      this.guards.push({
        model,
        x: cell.x,
        z: cell.z,
        yaw: 0,
        radius: isBoss ? 0.62 : 0.52,
        speed: 0,
        isBoss,
        patrolSpeed: cfg.patrolSpeed * (isBoss ? 1.08 : 1.0),
        chaseSpeed: cfg.chaseSpeed * (isBoss ? 1.06 : 1.0),
        state: 'PATROL',
        whistleTimer: 0,
        stunTimer: 0,
        lastSeenCell: null,
        path: [],
        repathTimer: 0,
        whistleCooldown: 0,
        stride: 0,
        swingPhase: 0,
      });
    }

    this.camPos.set(sc.x, 4.5, sc.z + 5.5);
    this.camLook.set(sc.x, 1.2, sc.z);

    this.audio.playStartGong();
    this.audio.startMusic();
    if (cfg.id === 'campaign') {
      const isBossLv = lv % 5 === 0 || lv === 100;
      this._showBanner(
        lv === 100
          ? 'LEVEL 100 GRAND FINALE!! +500 CROWN COINS!'
          : isBossLv
            ? `BOSS LEVEL ${lv}/100 — GIANT SAMURAI GUARD PATROLLING!`
            : `LEVEL ${lv} / 100 — ESCAPE THE HONEYCOMB!`,
        3.6,
        isBossLv ? 'alert' : 'escape'
      );
    } else if (cfg.id === 'daily') {
      this._showBanner(`DAILY MAZE #${opts.dailyNum || 1} — 3X COINS & GLOBAL SEED!`, 4.0, 'win');
    } else if (cfg.id === 'endless') {
      this._showBanner(`ENDLESS FLOOR ${floor}${floor >= 2 ? ' · GIANT BOSS GUARD!' : ''} — ESCAPE!`, 3.6, 'alert');
    } else if (cfg.id === 'easy') {
      this._showBanner('EASY MODE: Follow the Golden Pillar — Press [C] for TV Cam!', 4.0, 'cam');
    } else if (cfg.id === 'crazy') {
      this._showBanner('CRAZY MODE: First 2 doors safe! Giant Boss Guard patrolling!', 4.2, 'escape');
    } else {
      this._showBanner('MEDIUM MODE: Grab Power-Ups & Press [C] for Ninja Smoke Bomb!', 4.2, 'escape');
    }
    this.running = true;
  }

  _build3DArena() {
    const ar = this.maze.arenaRadius;

    // 1. Huge sunlit emerald grass arena field (fast Lambert shading!)
    const grass = new THREE.Mesh(
      new THREE.PlaneGeometry(240, 240),
      new THREE.MeshLambertMaterial({ map: this.textures.grass })
    );
    grass.rotation.x = -Math.PI / 2;
    grass.position.y = -0.58;
    grass.receiveShadow = true;
    this.worldGroup.add(grass);

    // 2. Iconic glossy brown MUD MOAT encircling the Honeycomb Maze!
    const mudMoat = new THREE.Mesh(
      new THREE.CylinderGeometry(ar + 5.2, ar + 5.2, 0.24, 32),
      new THREE.MeshStandardMaterial({ map: this.textures.mud, roughness: 0.35, metalness: 0.12 })
    );
    mudMoat.position.y = -0.46;
    mudMoat.receiveShadow = true;
    this.worldGroup.add(mudMoat);

    // 3. BATCHED InstancedMesh for ALL Hexagonal Floors + Corner Lacquer Pillars (2 draw calls total!)
    const dummy = new THREE.Object3D();
    const floorMat = new THREE.MeshLambertMaterial({ map: this.textures.floor });
    const trimMat = new THREE.MeshLambertMaterial({ color: 0xb87624 });
    const hexGeo = new THREE.CylinderGeometry(this.maze.hexR + 0.04, this.maze.hexR + 0.04, 0.56, 6);
    const hexInst = new THREE.InstancedMesh(hexGeo, [trimMat, floorMat, trimMat], this.maze.cellList.length);
    hexInst.receiveShadow = true;

    const pillarCoords = [];
    const placedPillars = new Set();
    this.maze.cellList.forEach((c, idx) => {
      dummy.position.set(c.x, -0.28, c.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      hexInst.setMatrixAt(idx, dummy.matrix);

      for (let k = 0; k < 6; k++) {
        const a = ((60 * k - 30) * Math.PI) / 180;
        const vx = c.x + this.maze.hexR * Math.cos(a);
        const vz = c.z + this.maze.hexR * Math.sin(a);
        const pKey = `${Math.round(vx * 2)},${Math.round(vz * 2)}`;
        if (!placedPillars.has(pKey)) {
          placedPillars.add(pKey);
          pillarCoords.push([vx, vz]);
        }
      }
    });
    hexInst.instanceMatrix.needsUpdate = true;
    this.worldGroup.add(hexInst);

    const pillarGeo = new THREE.CylinderGeometry(0.16, 0.18, WALL_H + 0.18, 6);
    const pillarMat = new THREE.MeshLambertMaterial({ color: 0x5c1812 });
    const pillarInst = new THREE.InstancedMesh(pillarGeo, pillarMat, pillarCoords.length);
    pillarCoords.forEach(([vx, vz], idx) => {
      dummy.position.set(vx, WALL_H / 2 + 0.04, vz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      pillarInst.setMatrixAt(idx, dummy.matrix);
    });
    pillarInst.instanceMatrix.needsUpdate = true;
    this.worldGroup.add(pillarInst);

    // 4. BATCHED InstancedMesh for ALL Honeycomb Walls & Fake Locked Door Panels (2 draw calls total!)
    const wallMat = new THREE.MeshLambertMaterial({ map: this.textures.wall });
    const fakeDoorMat = new THREE.MeshLambertMaterial({ map: this.textures.shoji });
    const unitWallGeo = new THREE.BoxGeometry(WALL_T, WALL_H, 1);
    const wallInst = new THREE.InstancedMesh(unitWallGeo, wallMat, this.maze.wallSegments.length);
    wallInst.receiveShadow = true;

    const lockedSegs = [];
    this.maze.wallSegments.forEach((s, idx) => {
      const dx = s.bx - s.ax;
      const dz = s.bz - s.az;
      const len = Math.hypot(dx, dz);
      const mx = (s.ax + s.bx) / 2;
      const mz = (s.az + s.bz) / 2;
      const yaw = Math.atan2(dx, dz);

      dummy.position.set(mx, WALL_H / 2, mz);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, len + 0.08);
      dummy.updateMatrix();
      wallInst.setMatrixAt(idx, dummy.matrix);

      if (s.isLocked) lockedSegs.push({ mx, mz, yaw });
    });
    wallInst.instanceMatrix.needsUpdate = true;
    this.worldGroup.add(wallInst);

    if (lockedSegs.length > 0) {
      const fakePanelGeo = new THREE.BoxGeometry(WALL_T + 0.06, 2.05, DOOR_HALF_W * 1.85);
      const fakeInst = new THREE.InstancedMesh(fakePanelGeo, fakeDoorMat, lockedSegs.length);
      lockedSegs.forEach((ls, idx) => {
        dummy.position.set(ls.mx, 1.04, ls.mz);
        dummy.rotation.set(0, ls.yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        fakeInst.setMatrixAt(idx, dummy.matrix);
      });
      fakeInst.instanceMatrix.needsUpdate = true;
      this.worldGroup.add(fakeInst);
    }

    // 5. BATCHED Door Frames (Lintels, Eaves, Posts -> 3 InstancedMeshes!) + Shared-Geo Swinging Leaves!
    const openDoorMat = new THREE.MeshLambertMaterial({ map: this.textures.shoji });
    const goldDoorMat = new THREE.MeshStandardMaterial({
      map: this.textures.goldShoji,
      roughness: 0.32,
      metalness: 0.18,
      emissive: 0xffb822,
      emissiveIntensity: 0.48,
    });
    const postMat = new THREE.MeshLambertMaterial({ color: 0x99261b });
    const goldPostMat = new THREE.MeshStandardMaterial({
      color: 0xffcc33,
      roughness: 0.28,
      metalness: 0.5,
      emissive: 0xffaa00,
      emissiveIntensity: 0.4,
    });
    const brassMat = new THREE.MeshLambertMaterial({ color: 0xffd24c });
    const lanternMat = new THREE.MeshBasicMaterial({ color: 0xffe999 });

    const leafW = DOOR_HALF_W - 0.04;
    const leafH = 2.12;
    const lintelGeo = new THREE.BoxGeometry(WALL_T + 0.18, WALL_H - leafH + 0.08, DOOR_HALF_W * 2 + 0.42);
    const eaveGeo = new THREE.BoxGeometry(WALL_T + 0.42, 0.12, DOOR_HALF_W * 2 + 0.66);
    const postGeo = new THREE.BoxGeometry(WALL_T + 0.14, WALL_H + 0.08, 0.2);
    const leafGeo = new THREE.BoxGeometry(0.095, leafH, leafW);
    const handleGeo = new THREE.BoxGeometry(0.14, 0.24, 0.08);

    const stdDoors = [];
    for (const d of this.maze.doors) {
      const isGoldenExit = d.type === 'exit' && Boolean(this.modeCfg.goldenExitDoor);
      const doorMat = isGoldenExit ? goldDoorMat : openDoorMat;

      if (isGoldenExit) {
        const lintel = new THREE.Mesh(lintelGeo, goldPostMat);
        lintel.position.set(d.x, leafH + (WALL_H - leafH) / 2, d.z);
        lintel.rotation.y = d.edgeAngle;
        this.worldGroup.add(lintel);

        const eave = new THREE.Mesh(eaveGeo, goldPostMat);
        eave.position.set(d.x, WALL_H + 0.06, d.z);
        eave.rotation.y = d.edgeAngle;
        this.worldGroup.add(eave);

        for (const [px, pz] of [[d.j1x, d.j1z], [d.j2x, d.j2z]]) {
          const post = new THREE.Mesh(postGeo, goldPostMat);
          post.position.set(px, WALL_H / 2, pz);
          post.rotation.y = d.edgeAngle;
          this.worldGroup.add(post);

          const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), lanternMat);
          lantern.scale.set(1, 1.3, 1);
          lantern.position.set(px + d.nx * 0.32, 2.38, pz + d.nz * 0.32);
          this.worldGroup.add(lantern);
        }
      } else {
        stdDoors.push(d);
      }

      // Left hinged Shoji leaf + brass handle plate (shared geometries!)
      const hingeL = new THREE.Group();
      hingeL.position.set(d.j1x, 0, d.j1z);
      hingeL.rotation.y = d.edgeAngle;
      const meshL = new THREE.Mesh(leafGeo, doorMat);
      meshL.position.set(0, leafH / 2, leafW / 2);
      hingeL.add(meshL);
      const handleL = new THREE.Mesh(handleGeo, brassMat);
      handleL.position.set(0, 1.05, leafW - 0.12);
      hingeL.add(handleL);
      this.worldGroup.add(hingeL);
      d.meshL = hingeL;

      // Right hinged Shoji leaf + brass handle plate (shared geometries!)
      const hingeR = new THREE.Group();
      hingeR.position.set(d.j2x, 0, d.j2z);
      hingeR.rotation.y = d.edgeAngle;
      const meshR = new THREE.Mesh(leafGeo, doorMat);
      meshR.position.set(0, leafH / 2, -leafW / 2);
      hingeR.add(meshR);
      const handleR = new THREE.Mesh(handleGeo, brassMat);
      handleR.position.set(0, 1.05, -(leafW - 0.12));
      hingeR.add(handleR);
      this.worldGroup.add(hingeR);
      d.meshR = hingeR;
    }

    if (stdDoors.length > 0) {
      const lintelInst = new THREE.InstancedMesh(lintelGeo, postMat, stdDoors.length);
      const eaveInst = new THREE.InstancedMesh(eaveGeo, pillarMat, stdDoors.length);
      const postInst = new THREE.InstancedMesh(postGeo, postMat, stdDoors.length * 2);
      stdDoors.forEach((d, idx) => {
        dummy.scale.set(1, 1, 1);
        dummy.rotation.set(0, d.edgeAngle, 0);

        dummy.position.set(d.x, leafH + (WALL_H - leafH) / 2, d.z);
        dummy.updateMatrix();
        lintelInst.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(d.x, WALL_H + 0.06, d.z);
        dummy.updateMatrix();
        eaveInst.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(d.j1x, WALL_H / 2, d.j1z);
        dummy.updateMatrix();
        postInst.setMatrixAt(idx * 2, dummy.matrix);

        dummy.position.set(d.j2x, WALL_H / 2, d.j2z);
        dummy.updateMatrix();
        postInst.setMatrixAt(idx * 2 + 1, dummy.matrix);
      });
      lintelInst.instanceMatrix.needsUpdate = true;
      eaveInst.instanceMatrix.needsUpdate = true;
      postInst.instanceMatrix.needsUpdate = true;
      this.worldGroup.add(lintelInst, eaveInst, postInst);
    }

    // 6. NORMAL EMERALD GRASS VICTORY LAND (strictly OUTSIDE exit door — ZERO floor clipping!)
    const pod = this.maze.exitPodium;
    const exitDoor = this.maze.doors.find((d) => d.type === 'exit');
    const outX = exitDoor ? exitDoor.nx : 0;
    const outZ = exitDoor ? exitDoor.nz : -1;
    const outYaw = Math.atan2(outX, outZ);
    const doorX = exitDoor ? exitDoor.x : pod.x;
    const doorZ = exitDoor ? exitDoor.z : pod.z;

    // Starts cleanly 0.25m OUTSIDE the exit door and extends 11.0m outward over the mud moat!
    const landLen = 11.0;
    const landCenterDist = 0.25 + landLen / 2;
    const victoryLand = new THREE.Mesh(
      new THREE.BoxGeometry(11.5, 0.72, landLen),
      new THREE.MeshStandardMaterial({ map: this.textures.grass, roughness: 0.88 })
    );
    victoryLand.position.set(doorX + outX * landCenterDist, -0.39, doorZ + outZ * landCenterDist);
    victoryLand.rotation.y = outYaw;
    victoryLand.receiveShadow = true;
    this.worldGroup.add(victoryLand);

    const landTrim = new THREE.Mesh(
      new THREE.BoxGeometry(11.8, 0.18, landLen + 0.2),
      new THREE.MeshStandardMaterial({ color: 0x8a5226, roughness: 0.72 })
    );
    landTrim.position.set(doorX + outX * landCenterDist, -0.48, doorZ + outZ * landCenterDist);
    landTrim.rotation.y = outYaw;
    this.worldGroup.add(landTrim);

    // Festive red carpet walkway strictly outside the exit gate
    const carpet = new THREE.Mesh(
      new THREE.BoxGeometry(2.5, 0.05, 6.4),
      new THREE.MeshStandardMaterial({ color: 0xe63232, roughness: 0.68 })
    );
    carpet.position.set(doorX + outX * 3.55, 0.0, doorZ + outZ * 3.55);
    carpet.rotation.y = outYaw;
    this.worldGroup.add(carpet);

    // Two Giant 3D Party Popper Cannons flanking the exit gate!
    this.partyCannons = [];
    const perpX = -outZ;
    const perpZ = outX;
    for (const side of [-1, 1]) {
      const cx = pod.x + perpX * side * 2.25 - outX * 0.4;
      const cz = pod.z + perpZ * side * 2.25 - outZ * 0.4;
      const cannonGroup = new THREE.Group();
      cannonGroup.position.set(cx, 0, cz);
      const barrel = new THREE.Mesh(
        new THREE.ConeGeometry(0.32, 0.95, 12),
        new THREE.MeshStandardMaterial({ color: side === -1 ? 0xff3b5c : 0x2d8cff, roughness: 0.3 })
      );
      barrel.position.y = 0.52;
      barrel.rotation.z = side * 0.32;
      cannonGroup.add(barrel);
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(0.32, 0.05, 8, 16),
        new THREE.MeshStandardMaterial({ color: 0xffd24c, roughness: 0.25, metalness: 0.55 })
      );
      rim.position.set(-side * 0.14, 0.96, 0);
      rim.rotation.x = Math.PI / 2;
      rim.rotation.y = side * 0.32;
      cannonGroup.add(rim);
      this.worldGroup.add(cannonGroup);
      this.partyCannons.push({ x: cx, z: cz });
    }

    // Floating Golden Victory Star + Tall Golden Beacon Light Pillar
    // Visible from start in Easy Mode; automatically revealed in Medium & Crazy after losing 1 life!
    this.victoryStar = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.85, 0),
      new THREE.MeshStandardMaterial({
        color: 0xffe047,
        emissive: 0xffaa00,
        emissiveIntensity: 0.95,
        roughness: 0.2,
        metalness: 0.5,
      })
    );
    this.victoryStar.position.set(pod.x, 6.2, pod.z);
    this.victoryStar.visible = Boolean(this.modeCfg.showBeacon);
    this.worldGroup.add(this.victoryStar);

    this.beaconBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 1.45, 16, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffdd55,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.beaconBeam.position.set(pod.x, 8.0, pod.z);
    this.beaconBeam.visible = Boolean(this.modeCfg.showBeacon);
    this.worldGroup.add(this.beaconBeam);

    // 7. Scenic Japanese Castle Pagoda, Festival Banners & Clouds
    this.worldGroup.add(createCastleBackdrop(ar));
  }

  _showBanner(text, dur = 2.6, type = 'alert') {
    this.bannerText = text;
    this.bannerType = type;
    this.bannerTimer = dur;
  }

  update(dt, input) {
    if (!this.running) return;
    this.time += dt;

    if (this.bannerTimer > 0) this.bannerTimer = Math.max(0, this.bannerTimer - dt);
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 16);
    if (this.victoryStar && this.victoryStar.visible) {
      this.victoryStar.rotation.y += dt * 2.2;
      this.victoryStar.position.y = 6.2 + Math.sin(this.time * 3) * 0.28;
    }

    // Brief comic impact freeze-frame (hit-stop) for punchy cartoon mud slam!
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 10);
      this._updateCamera(dt);
      return;
    }

    // Update particles, glossy 3D mud droplets, splash crown, bubbles & ripples!
    this._updateParticles(dt);
    this._updateMudRings(dt);
    this._updateMudBlobs(dt);
    this._updateMudCrown(dt);
    this._updateMudBubbles(dt);
    this._updateSmokeClouds(dt);
    this._updateVictoryBalloons(dt);
    this._updateMazeCoins(dt);
    this._updatePowerUps(dt);

    if (this.phase === 'menu') {
      // Live animated 3D Contestant & Guards sprinting + drifting Sakura petals + cinematic sweeping orbit!
      if (this.menuActors) {
        for (const a of this.menuActors) {
          a.angle += a.speed * dt;
          const x = Math.cos(a.angle) * a.radius;
          const z = Math.sin(a.angle) * a.radius;
          a.model.root.position.set(x, 0, z);
          a.model.root.rotation.y = Math.atan2(-Math.sin(a.angle), Math.cos(a.angle));
          const s = Math.sin(this.time * 10 + a.angle);
          a.model.body.position.y = Math.abs(Math.cos(this.time * 10 + a.angle)) * 0.14;
          a.model.legL.hip.rotation.x = s * 0.85;
          a.model.legR.hip.rotation.x = -s * 0.85;
          a.model.armL.shoulder.rotation.x = -s * 0.9;
          a.model.armR.shoulder.rotation.x = a.isHero ? s * 0.9 : -1.5 + Math.sin(this.time * 12) * 0.4;
        }
      }
      if (this.sakuraPetals) {
        for (const sk of this.sakuraPetals) {
          sk.mesh.position.x += (sk.vx + Math.sin(this.time + sk.phase) * 0.4) * dt;
          sk.mesh.position.y += sk.vy * dt;
          sk.mesh.rotation.x += dt * 1.8;
          sk.mesh.rotation.y += dt * 2.3;
          if (sk.mesh.position.y < 0.4) {
            sk.mesh.position.y = 15 + Math.random() * 4;
            sk.mesh.position.x = (Math.random() - 0.5) * 34;
          }
        }
      }
      const orbitA = this.time * 0.17;
      const dist = 22.5 + Math.sin(this.time * 0.35) * 2.2;
      const camH = 14.5 + Math.sin(this.time * 0.4) * 1.6;
      this.camera.position.set(Math.sin(orbitA) * dist, camH, Math.cos(orbitA) * dist);
      this.camera.lookAt(0, 1.4, -1.5);
      return;
    }

    if (this.phase === 'won') {
      this._animateVictoryDance(dt);
      this._updateCamera(dt);
      return;
    }
    if (this.phase === 'lost') {
      this._updateCamera(dt);
      return;
    }

    // --- WIGGLE-FREE MINI-CHANCE! ---
    if (this.phase === 'struggle') {
      this._updateStruggle(dt, input);
      this._updateDoorPhysics(dt);
      this._updateCamera(dt);
      this._pushHUD();
      return;
    }

    // --- OVERHEAD CARRY TO MUD PIT ---
    if (this.phase === 'carried') {
      this._updateCarried(dt);
      this._updateDoorPhysics(dt);
      this._updateCamera(dt);
      this._pushHUD();
      return;
    }

    // --- HIGH-ARC MUD PIT TOSS ---
    if (this.phase === 'tossed') {
      this._updateTossed(dt);
      this._updateCamera(dt);
      this._pushHUD();
      return;
    }

    // --- DRAMATIC MUD SPLAT & DIZZY FLAIL BEFORE SCORECARD ---
    if (this.phase === 'mudLanded') {
      this._updateMudLanded(dt);
      this._updateCamera(dt);
      this._pushHUD();
      return;
    }

    this.elapsed += dt;

    // [C] Special Ability: TV Helicopter Cam (Easy) OR Ninja Smoke Bomb (Medium & Crazy)!
    if (this.peekCooldown > 0) this.peekCooldown = Math.max(0, this.peekCooldown - dt);
    if (this.peekTimer > 0) this.peekTimer = Math.max(0, this.peekTimer - dt);
    if (input.consumePeek() && this.peekCooldown <= 0 && this.peekTimer <= 0) {
      this.cAbilityUsed = true;
      if (this.cAbilityType === 'cam') {
        this.peekTimer = 2.4;
        this.peekCooldown = 9.0;
        this.audio.playPeekCamera();
        this._showBanner('TV HELICOPTER CAM — Spot the Golden Exit!', 2.2, 'cam');
      } else {
        this._triggerSmokeBomb();
      }
    }

    this._updatePlayer(dt, input);
    this._updateGuards(dt);
    this._updateDoorPhysics(dt);
    this._updateCamera(dt);

    // Kick chasing music into high gear whenever a Guard is actively chasing you!
    this.anyChasing = this.guards.some((g) => g.state === 'CHASE' || g.state === 'WHISTLE');
    this.audio.setChaseIntensity(this.anyChasing);

    // Throttle DOM HUD updates to ~16 Hz to eliminate 60 FPS layout thrashing!
    this._hudAccum += dt;
    if (this._hudAccum >= 0.06) {
      this._hudAccum = 0;
      this._pushHUD();
    }
  }

  _triggerSmokeBomb() {
    const p = this.player;
    const cdMult = Math.max(0.4, 1 - (this.upgrades.cooldown || 0) * 0.12);
    this.peekCooldown = 9.0 * cdMult;
    this.audio.playSmokeBomb();
    this.screenShake = 0.22;

    // Spawn 14 billowing 3D translucent ninja smoke clouds (shared geometry, disposed cleanly on expire!)
    for (let i = 0; i < 14; i++) {
      const mat = new THREE.MeshLambertMaterial({
        color: i % 3 === 0 ? 0xdad8e8 : 0xf2f0fa,
        transparent: true,
        opacity: 0.85,
      });
      const mesh = new THREE.Mesh(this._smokeGeo, mat);
      const a = Math.random() * Math.PI * 2;
      const rad = Math.random() * 0.9;
      mesh.position.set(p.x + Math.cos(a) * rad, 0.5 + Math.random() * 0.9, p.z + Math.sin(a) * rad);
      mesh.scale.setScalar(0.45);
      this.particleGroup.add(mesh);
      const sp = 1.2 + Math.random() * 2.4;
      this.smokeClouds.push({
        mesh,
        vx: Math.cos(a) * sp,
        vy: 0.6 + Math.random() * 1.1,
        vz: Math.sin(a) * sp,
        t: 0,
        dur: 2.1 + Math.random() * 0.6,
      });
    }

    // Blind & stun nearby or chasing Guards for 3.2 seconds!
    let blindedCount = 0;
    for (const g of this.guards) {
      const dist = Math.hypot(g.x - p.x, g.z - p.z);
      if (dist < 7.2 || (g.state === 'CHASE' && dist < 9.5)) {
        g.state = 'STUNNED';
        g.stunTimer = 3.2;
        g.path = [];
        blindedCount++;
      }
    }

    if (blindedCount > 0) {
      this._showBanner(`NINJA SMOKE BOMB!! ${blindedCount} GUARD${blindedCount > 1 ? 'S' : ''} BLINDED!`, 2.2, 'escape');
    } else {
      this._showBanner('NINJA SMOKE BOMB DROPPED!', 1.8, 'escape');
    }
  }

  _updateSmokeClouds(dt) {
    for (let i = this.smokeClouds.length - 1; i >= 0; i--) {
      const c = this.smokeClouds[i];
      c.t += dt;
      const u = Math.min(1, c.t / c.dur);
      c.vx *= Math.exp(-2.2 * dt);
      c.vz *= Math.exp(-2.2 * dt);
      c.mesh.position.x += c.vx * dt;
      c.mesh.position.y += c.vy * dt * (1 - u * 0.7);
      c.mesh.position.z += c.vz * dt;
      const sc = 0.5 + Math.sin(Math.min(1, u * 1.5) * (Math.PI / 2)) * 2.1;
      c.mesh.scale.setScalar(sc);
      c.mesh.material.opacity = Math.max(0, (1 - u) * 0.82);
      if (u >= 1) {
        c.mesh.material.dispose();
        this.particleGroup.remove(c.mesh);
        this.smokeClouds.splice(i, 1);
      }
    }
  }

  _pushHUD() {
    this.callbacks.onHUD({
      modeLabel: this.modeCfg.label,
      modeId: this.modeId,
      elapsed: this.elapsed,
      escapesLeft: this.escapesLeft,
      maxEscapes: this.modeCfg.escapes,
      doorsOpened: this.openedDoorIds.size,
      safeDoorsLeft: Math.max(0, this.modeCfg.safeFirstDoors - this.openedDoorIds.size),
      coinsEarned: this.coinsEarned,
      coinCombo: this.coinCombo,
      cameraView: this.cameraView,
      phase: this.phase,
      struggleProgress: this.struggleTaps / this.struggleRequired,
      struggleTimeFrac: Math.max(0, this.struggleTimer / this.struggleMaxTime),
      dashReady: this.player.dashCooldown <= 0,
      dashFrac: Math.max(0, Math.min(1, 1 - this.player.dashCooldown / 2.6)),
      suggestSpace: !this.dashUsed && this.player.dashCooldown <= 0,
      peekReady: this.peekCooldown <= 0,
      peekActive: this.peekTimer > 0,
      peekCooldown: this.peekCooldown,
      peekFrac: Math.max(0, Math.min(1, 1 - this.peekCooldown / 9.0)),
      cAbilityType: this.cAbilityType,
      suggestC:
        this.peekCooldown <= 0 &&
        this.peekTimer <= 0 &&
        (!this.cAbilityUsed || (this.cAbilityType === 'smoke' && this.anyChasing)),
      bannerText: this.bannerTimer > 0 ? this.bannerText : '',
      bannerType: this.bannerType,
    });
  }

  _updateStruggle(dt, input) {
    const p = this.player;
    const g = this.grabbingGuard;
    this.struggleTimer -= dt;

    // Hold contestant right in front of the Guard, flailing arms & legs!
    const fx = Math.sin(g.yaw);
    const fz = Math.cos(g.yaw);
    p.x = g.x + fx * 0.72;
    p.z = g.z + fz * 0.72;
    p.y = 0.45 + Math.sin(this.time * 28) * 0.08;
    p.model.root.position.set(p.x, p.y, p.z);
    p.model.root.rotation.y = g.yaw + Math.sin(this.time * 32) * 0.25;
    p.model.armL.shoulder.rotation.x = -2.2 + Math.sin(this.time * 28) * 0.7;
    p.model.armR.shoulder.rotation.x = -2.2 - Math.sin(this.time * 28) * 0.7;
    p.model.legL.hip.rotation.x = Math.sin(this.time * 30) * 0.9;
    p.model.legR.hip.rotation.x = -Math.sin(this.time * 30) * 0.9;

    // Guard holds contestant tightly
    g.model.armL.shoulder.rotation.x = -1.4;
    g.model.armR.shoulder.rotation.x = -1.4;

    if (input.consumeDash()) {
      this.struggleTaps++;
      this.screenShake = 0.14;
      this.audio.playWiggleTap(this.struggleTaps / this.struggleRequired);
      this._spawnParticles(p.x, 1.3, p.z, 0xffe047, 5, 2.8);

      if (this.struggleTaps >= this.struggleRequired) {
        // ESCAPED!! Kick free and stun the Guard!
        this.escapesLeft--;
        this.phase = 'playing';
        g.state = 'STUNNED';
        g.stunTimer = 2.6;
        p.y = 0;
        p.model.body.rotation.set(0, 0, 0);
        p.x = g.x + fx * 1.4;
        p.z = g.z + fz * 1.4;
        resolveMazeCollision(p, p.radius, this.maze.wallSegments);
        p.invulnTimer = 2.2;
        this.grabbingGuard = null;
        this.audio.playEscapePop();
        this._spawnParticles(p.x, 1.1, p.z, 0x45ff88, 16, 4.5);

        // Reveal Golden Exit Beacon in Medium & Crazy Mode once 1 life is lost!
        if (this.beaconBeam && !this.beaconBeam.visible) {
          this.beaconBeam.visible = true;
          if (this.victoryStar) this.victoryStar.visible = true;
          this._showBanner('GOLDEN EXIT BEACON REVEALED!', 2.8, 'win');
        } else {
          this._showBanner('ESCAPED!! RUN FOR IT!', 2.0, 'escape');
        }
        return;
      }
    }

    if (this.struggleTimer <= 0) {
      // Failed to wiggle free -> Overhead Carry & Mud-Pit Toss!
      this._beginOverheadCarry(g);
    }
  }

  _beginOverheadCarry(g) {
    this.phase = 'carried';
    this.carryTimer = 1.05;
    this.spinningUp = false;
    this.spinTimer = 0;
    this.spinAngle = g.yaw;
    this.audio.playGuardWhistle();
    this._showBanner('CAUGHT!! TO THE MUD PIT YOU GO!', 2.2, 'alert');

    // Pick nearest outer Mud-Pit Door (or outer perimeter) to march toward!
    let bestDoor = null;
    let bestD = Infinity;
    for (const d of this.maze.doors) {
      if (d.type !== 'mud') continue;
      const dist = Math.hypot(d.x - g.x, d.z - g.z);
      if (dist < bestD) {
        bestD = dist;
        bestDoor = d;
      }
    }
    this.carryTarget = bestDoor;
    const guardCell = findNearestCell(this.maze, g.x, g.z);
    g.path = bestDoor ? findHexPath(guardCell, bestDoor.cellA) : [];
  }

  _updateCarried(dt) {
    const p = this.player;
    const g = this.grabbingGuard;
    const gm = g.model;

    if (!this.spinningUp) {
      this.carryTimer -= dt;

      // Guard marches toward nearest outer mud rim carrying contestant high overhead!
      let tx = this.carryTarget ? this.carryTarget.x : g.x * 1.6;
      let tz = this.carryTarget ? this.carryTarget.z : g.z * 1.6;
      if (g.path && g.path.length > 0) {
        tx = g.path[0].x;
        tz = g.path[0].z;
        if (Math.hypot(tx - g.x, tz - g.z) < 0.9) g.path.shift();
      }

      const dx = tx - g.x;
      const dz = tz - g.z;
      const dist = Math.hypot(dx, dz) || 1;
      const spd = 4.8;
      g.x += (dx / dist) * spd * dt;
      g.z += (dz / dist) * spd * dt;
      g.yaw = Math.atan2(dx, dz);
      resolveMazeCollision(g, g.radius, this.maze.wallSegments);

      for (const d of this.maze.doors) {
        if (Math.hypot(g.x - d.x, g.z - d.z) < 1.2) {
          this._pushDoor(d, (dx / dist) * spd, (dz / dist) * spd, false);
        }
      }

      g.stride += (spd * dt) / 0.85;
      const s = Math.sin(g.stride);
      gm.root.position.set(g.x, 0, g.z);
      gm.root.rotation.y = g.yaw;
      gm.legL.hip.rotation.x = s * 0.7;
      gm.legR.hip.rotation.x = -s * 0.7;
      gm.armL.shoulder.rotation.x = -2.85;
      gm.armR.shoulder.rotation.x = -2.85;

      // Contestant hoisted high overhead flailing wildly!
      p.x = g.x;
      p.z = g.z;
      p.y = 2.48;
      p.model.root.position.set(p.x, p.y, p.z);
      p.model.root.rotation.y = g.yaw + Math.PI / 2;
      p.model.body.rotation.set(0, 0, Math.PI / 2);
      p.model.armL.shoulder.rotation.x = Math.sin(this.time * 28) * 1.1;
      p.model.armR.shoulder.rotation.x = -Math.sin(this.time * 28) * 1.1;
      p.model.legL.hip.rotation.x = Math.cos(this.time * 28) * 0.9;
      p.model.legR.hip.rotation.x = -Math.cos(this.time * 28) * 0.9;

      // Start the hilarious Olympic Hammer-Throw Helicopter Spin Wind-Up!
      if (this.carryTimer <= 0 || (this.carryTarget && Math.hypot(g.x - this.carryTarget.x, g.z - this.carryTarget.z) < 2.1)) {
        this.spinningUp = true;
        this.spinTimer = 0.82;
        this.spinAngle = g.yaw;
        this.audio.playSpinWindup();
        this._showBanner('ROUND & ROUND... 1... 2... YEET!!', 1.5, 'spin');
      }
      return;
    }

    // --- HILARIOUS OLYMPIC HAMMER-THROW HELICOPTER SPIN! ---
    this.spinTimer -= dt;
    const progress = 1 - Math.max(0, this.spinTimer) / 0.82;
    const spinSpeed = 7 + progress * 22;
    this.spinAngle += spinSpeed * dt;

    gm.root.position.set(g.x, Math.abs(Math.sin(this.time * 18)) * 0.08, g.z);
    gm.root.rotation.y = this.spinAngle;
    gm.armL.shoulder.rotation.x = -1.65;
    gm.armR.shoulder.rotation.x = -1.65;
    gm.legL.hip.rotation.x = 0.25;
    gm.legR.hip.rotation.x = -0.25;

    // Contestant swung horizontally outward like a cartoon airplane!
    const swingR = 1.25 + progress * 0.35;
    p.x = g.x + Math.sin(this.spinAngle) * swingR;
    p.z = g.z + Math.cos(this.spinAngle) * swingR;
    p.y = 1.55 + progress * 0.4;
    p.model.root.position.set(p.x, p.y, p.z);
    p.model.root.rotation.y = this.spinAngle;
    p.model.body.rotation.set(Math.PI / 2, 0, 0);
    p.model.armL.shoulder.rotation.x = -2.6 + Math.sin(this.time * 34) * 0.5;
    p.model.armR.shoulder.rotation.x = -2.6 - Math.sin(this.time * 34) * 0.5;
    p.model.legL.hip.rotation.x = Math.sin(this.time * 36) * 0.8;
    p.model.legR.hip.rotation.x = -Math.sin(this.time * 36) * 0.8;

    if (Math.random() < 0.55) {
      this._spawnParticles(p.x, p.y, p.z, 0xffffff, 1, 1.8);
    }

    if (this.spinTimer <= 0) {
      this.phase = 'tossed';
      this.tossProgress = 0;
      this.tossStart.set(p.x, p.y, p.z);

      // Compute landing spot out in the glossy Mud Moat!
      const outLen = Math.hypot(g.x, g.z) || 1;
      const outX = this.carryTarget ? this.carryTarget.nx : g.x / outLen;
      const outZ = this.carryTarget ? this.carryTarget.nz : g.z / outLen;
      this.tossOutDir = { x: outX, z: outZ };
      const moatR = this.maze.arenaRadius + 2.2;
      this.tossEnd.set(
        this.carryTarget ? this.carryTarget.x + outX * 3.4 : outX * moatR,
        -0.3,
        this.carryTarget ? this.carryTarget.z + outZ * 3.4 : outZ * moatR
      );

      this.audio.playTossLaunch();
      this.screenShake = 0.25;
      this._showBanner('YEET!! GOODBYE CONTESTANT #42!!', 2.0, 'spin');
    }
  }

  _updateTossed(dt) {
    const p = this.player;
    this.tossProgress = Math.min(1, this.tossProgress + dt / 0.96);
    const t = this.tossProgress;

    // Sky-high cartoon parabolic toss over the honeycomb walls into the Mud Moat!
    p.x = THREE.MathUtils.lerp(this.tossStart.x, this.tossEnd.x, t);
    p.z = THREE.MathUtils.lerp(this.tossStart.z, this.tossEnd.z, t);
    p.y = THREE.MathUtils.lerp(this.tossStart.y, this.tossEnd.y, t) + Math.sin(t * Math.PI) * 7.2;

    p.model.root.position.set(p.x, p.y, p.z);
    p.model.body.rotation.x += dt * 15;
    p.model.body.rotation.z += dt * 11;
    // Starfish flailing limbs mid-air!
    p.model.armL.shoulder.rotation.x = -2.4 + Math.sin(this.time * 32) * 0.9;
    p.model.armR.shoulder.rotation.x = -2.4 - Math.sin(this.time * 32) * 0.9;
    p.model.legL.hip.rotation.x = Math.sin(this.time * 32) * 1.0;
    p.model.legR.hip.rotation.x = -Math.sin(this.time * 32) * 1.0;

    // Guard jumps up and down laughing & waving his giant club in victory!
    if (this.grabbingGuard) {
      const gm = this.grabbingGuard.model;
      gm.body.position.y = Math.abs(Math.sin(this.time * 13)) * 0.34;
      gm.armR.shoulder.rotation.x = -2.7 + Math.sin(this.time * 18) * 0.45;
      gm.armL.shoulder.rotation.x = -2.4 - Math.sin(this.time * 18) * 0.35;
    }

    // Trailing comic panic puffs
    if (Math.random() < 0.55) {
      this._spawnParticles(p.x, p.y, p.z, 0xffffff, 1, 1.6);
    }

    if (this.tossProgress >= 1) {
      this._triggerMudSplat('Shogun\'s Guard spun you like a helicopter and YEETED you head-first into the Mud Pit!');
    }
  }

  _triggerMudSplat(reason) {
    const p = this.player;
    this.phase = 'mudLanded';
    this.mudStage = 'skip';
    this.mudStageTimer = 0.34;
    this.mudLossReason = reason;
    this.mudSkipStart = new THREE.Vector3(p.x, -0.22, p.z);
    const ox = this.tossOutDir ? this.tossOutDir.x : p.x / (Math.hypot(p.x, p.z) || 1);
    const oz = this.tossOutDir ? this.tossOutDir.z : p.z / (Math.hypot(p.x, p.z) || 1);
    this.mudSkipEnd = new THREE.Vector3(p.x + ox * 1.7, -0.22, p.z + oz * 1.7);

    this.audio.stopMusic();
    this.audio.playBoingSkip();
    this.screenShake = 0.42;

    // First glossy 3D liquid mud skip splash!
    this._spawnMudBlobs(p.x, -0.1, p.z, 18, 5.4);
    this._spawnMudRing(p.x, p.z, 4.2, 0.9);
    this._showBanner('BOING!! SKIPPED ACROSS THE MUD!!', 1.2, 'mud');
  }

  _spawnMudRing(x, z, speed, life) {
    const ring = new THREE.Mesh(
      this._mudRingGeo,
      new THREE.MeshBasicMaterial({
        color: 0x6b3e1b,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, -0.31, z);
    this.particleGroup.add(ring);
    this.mudRings.push({ mesh: ring, scale: 1, speed, life });
  }

  _spawnMudBlobs(x, y, z, count, speed) {
    for (let i = 0; i < count; i++) {
      const r = 0.08 + Math.random() * 0.16;
      const mesh = new THREE.Mesh(this._mudBlobGeo, this._mudBlobMats[i % this._mudBlobMats.length]);
      mesh.scale.set(r, r, r);
      mesh.position.set(x + (Math.random() - 0.5) * 0.5, y, z + (Math.random() - 0.5) * 0.5);
      this.particleGroup.add(mesh);
      const a = Math.random() * Math.PI * 2;
      const sp = (0.35 + Math.random() * 0.85) * speed;
      this.mudBlobs.push({
        mesh,
        r,
        vx: Math.cos(a) * sp,
        vy: 3.4 + Math.random() * 5.2,
        vz: Math.sin(a) * sp,
        life: 0.9 + Math.random() * 0.55,
      });
    }
  }

  _spawnMudCrown(x, z) {
    // 14-plume 3D sculpted liquid mud splash crown (shared geo & mat — zero GPU leak!)
    const count = 14;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const mesh = new THREE.Mesh(this._mudCrownGeo, this._mudCrownMat);
      mesh.position.set(x + Math.cos(a) * 0.55, -0.2, z + Math.sin(a) * 0.55);
      mesh.scale.set(0.85, 1.8, 0.85);
      this.particleGroup.add(mesh);
      this.mudCrownPlumes.push({
        mesh,
        x0: x,
        z0: z,
        angle: a,
        t: 0,
        dur: 0.62 + (i % 3) * 0.07,
        peakH: 1.85 + (i % 2) * 0.55,
        outR: 1.65 + (i % 3) * 0.25,
      });
    }

    // 3D raised glossy mud crater rim right around the faceplant spot!
    const crater = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.18, 8, 20),
      this._mudCrownMat
    );
    crater.rotation.x = Math.PI / 2;
    crater.position.set(x, -0.32, z);
    this.particleGroup.add(crater);
  }

  _spawnMudBubble(x, z) {
    const mesh = new THREE.Mesh(this._mudBubbleGeo, this._mudBubbleMat);
    const a = Math.random() * Math.PI * 2;
    const dist = 0.45 + Math.random() * 0.85;
    mesh.position.set(x + Math.cos(a) * dist, -0.34, z + Math.sin(a) * dist);
    mesh.scale.setScalar(0.2);
    this.particleGroup.add(mesh);
    this.mudBubbles.push({ mesh, t: 0, dur: 0.45 + Math.random() * 0.25 });
  }

  _attachMudWig(model) {
    // Attach glossy 3D mud globs to the contestant's head & shoulders when they pop back up!
    const mudMat = new THREE.MeshStandardMaterial({ color: 0x4a270f, roughness: 0.12, metalness: 0.1 });
    const splats = [
      [0, 0.28, 0.04, 0.24, 0.12, 0.24],
      [-0.14, 0.16, 0.15, 0.11, 0.16, 0.1],
      [0.16, 0.12, 0.14, 0.09, 0.14, 0.09],
    ];
    for (const [x, y, z, sx, sy, sz] of splats) {
      const glob = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), mudMat);
      glob.scale.set(sx, sy, sz);
      glob.position.set(x, y, z);
      model.head.add(glob);
    }
  }

  _enterUpsideDownFaceplant() {
    const p = this.player;
    this.mudStage = 'upsideDown';
    this.mudStageTimer = 1.35;
    this.hitStopTimer = 0.11; // Crisp cartoon impact freeze-frame!
    this.audio.playMudSplash();
    this.screenShake = 0.62;
    if (this.callbacks.onMudLensSplat) this.callbacks.onMudLensSplat();

    // HILARIOUS HEAD-FIRST UPSIDE-DOWN FACEPLANT! Only legs & red sneakers stick out of the mud!
    p.y = 0.92;
    p.model.root.position.set(p.x, p.y, p.z);
    p.model.body.position.y = 0;
    p.model.body.rotation.set(Math.PI, 0, 0.06);

    // Sculpted 3D liquid mud crown + glossy 3D spherical mud blobs + golden stars + ripples!
    this._spawnMudCrown(p.x, p.z);
    this._spawnMudBlobs(p.x, -0.05, p.z, 36, 6.8);
    this._spawnParticles(p.x, 0.7, p.z, 0xffe047, 14, 4.6);
    this._spawnMudRing(p.x, p.z, 3.6, 1.3);
    this._spawnMudRing(p.x, p.z, 5.4, 1.5);
    this._spawnMudRing(p.x, p.z, 7.2, 1.7);

    // 5 orbiting golden dizzy stars around the kicking sneakers!
    const starRing = new THREE.Group();
    starRing.position.set(p.x, 1.22, p.z);
    const starGeo = new THREE.OctahedronGeometry(0.15, 0);
    const starMat = new THREE.MeshBasicMaterial({ color: 0xffe047 });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const st = new THREE.Mesh(starGeo, starMat);
      st.position.set(Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62);
      starRing.add(st);
    }
    this.particleGroup.add(starRing);
    this.dizzyStars = starRing;

    this._showBanner('SPLAT!! HEAD-FIRST IN THE MUD PIT!!', 1.6, 'mud');
  }

  _updateMudLanded(dt) {
    const p = this.player;
    this.mudStageTimer -= dt;

    if (this.mudStage === 'skip') {
      // Smooth center-of-mass pebble bounce across the mud pit before faceplanting!
      const u = 1 - Math.max(0, this.mudStageTimer) / 0.34;
      p.x = THREE.MathUtils.lerp(this.mudSkipStart.x, this.mudSkipEnd.x, u);
      p.z = THREE.MathUtils.lerp(this.mudSkipStart.z, this.mudSkipEnd.z, u);
      p.y = -0.15 + Math.sin(u * Math.PI) * 1.45;
      p.model.root.position.set(p.x, p.y, p.z);
      p.model.body.position.y = 0.5;
      p.model.body.rotation.x += dt * 13;
      if (this.mudStageTimer <= 0) {
        this._enterUpsideDownFaceplant();
      }
      return;
    }

    if (this.mudStage === 'upsideDown') {
      // Sneakers kicking furiously in the air while head is buried in mud + popping mud bubbles!
      p.model.legL.hip.rotation.x = Math.sin(this.time * 28) * 0.95;
      p.model.legL.knee.rotation.x = 0.45 + Math.cos(this.time * 28) * 0.4;
      p.model.legR.hip.rotation.x = -Math.sin(this.time * 28) * 0.95;
      p.model.legR.knee.rotation.x = 0.45 - Math.cos(this.time * 28) * 0.4;
      p.model.body.rotation.z = Math.sin(this.time * 16) * 0.12;
      if (this.dizzyStars) {
        this.dizzyStars.rotation.y += dt * 6.5;
      }
      if (Math.random() < 0.22) {
        this._spawnMudBubble(p.x, p.z);
      }
      if (this.mudStageTimer <= 0) {
        // Pop upright waist-deep in the mud, covered in a 3D mud wig!
        this.mudStage = 'popUp';
        this.mudStageTimer = 1.15;
        p.y = -0.62;
        p.model.root.position.set(p.x, p.y, p.z);
        p.model.body.rotation.set(0.18, 0, 0);
        p.model.legL.hip.rotation.x = 0;
        p.model.legR.hip.rotation.x = 0;
        this._attachMudWig(p.model);
        this._spawnMudBlobs(p.x, 0.25, p.z, 14, 4.2);
        this._showBanner('MUD WIPEOUT!! BETTER LUCK NEXT TIME!', 1.5, 'mud');
      }
      return;
    }

    // Stage C: Popped upright waist-deep, shaking mud off dizzy head & waving arms!
    p.model.armL.shoulder.rotation.x = -2.45 + Math.sin(this.time * 20) * 0.7;
    p.model.armR.shoulder.rotation.x = -2.45 - Math.sin(this.time * 20) * 0.7;
    p.model.head.rotation.y = Math.sin(this.time * 14) * 0.58;
    if (this.dizzyStars) {
      this.dizzyStars.position.set(p.x, 1.12, p.z);
      this.dizzyStars.rotation.y += dt * 5.5;
    }

    if (this.mudStageTimer <= 0) {
      this._triggerLoss(this.mudLossReason);
    }
  }

  _updateMudBlobs(dt) {
    for (let i = this.mudBlobs.length - 1; i >= 0; i--) {
      const b = this.mudBlobs[i];
      b.life -= dt;
      b.vy -= 13.5 * dt;
      b.mesh.position.x += b.vx * dt;
      b.mesh.position.y += b.vy * dt;
      b.mesh.position.z += b.vz * dt;
      // Liquid teardrop stretch based on vertical velocity!
      const stretch = 1 + Math.min(1.4, Math.abs(b.vy) * 0.14);
      b.mesh.scale.set(b.r / Math.sqrt(stretch), b.r * stretch, b.r / Math.sqrt(stretch));
      if (b.mesh.position.y < -0.34) {
        b.mesh.position.y = -0.34;
        b.vx *= 0.2;
        b.vz *= 0.2;
        b.vy = 0;
        b.mesh.scale.set(b.r * 1.9, b.r * 0.28, b.r * 1.9);
      }
      if (b.life <= 0) {
        this.particleGroup.remove(b.mesh);
        this.mudBlobs.splice(i, 1);
      }
    }
  }

  _updateMudCrown(dt) {
    for (let i = this.mudCrownPlumes.length - 1; i >= 0; i--) {
      const c = this.mudCrownPlumes[i];
      c.t += dt;
      const u = Math.min(1, c.t / c.dur);
      const arc = Math.sin(u * Math.PI);
      const r = 0.55 + u * c.outR;
      c.mesh.position.set(
        c.x0 + Math.cos(c.angle) * r,
        -0.3 + arc * c.peakH,
        c.z0 + Math.sin(c.angle) * r
      );
      c.mesh.scale.set(0.75 + u * 0.35, 0.6 + arc * 2.1, 0.75 + u * 0.35);
      if (u >= 1) {
        this.particleGroup.remove(c.mesh);
        this.mudCrownPlumes.splice(i, 1);
      }
    }
  }

  _updateMudBubbles(dt) {
    for (let i = this.mudBubbles.length - 1; i >= 0; i--) {
      const b = this.mudBubbles[i];
      b.t += dt;
      const u = Math.min(1, b.t / b.dur);
      const s = 0.25 + u * 1.35;
      b.mesh.scale.set(s, s * (0.85 + Math.sin(u * Math.PI) * 0.3), s);
      b.mesh.position.y = -0.34 + u * 0.14;
      if (u >= 1) {
        // Pop into 3 tiny glossy mud droplets!
        this._spawnMudBlobs(b.mesh.position.x, -0.15, b.mesh.position.z, 3, 2.2);
        this.particleGroup.remove(b.mesh);
        this.mudBubbles.splice(i, 1);
      }
    }
  }

  _updateMudRings(dt) {
    for (let i = this.mudRings.length - 1; i >= 0; i--) {
      const r = this.mudRings[i];
      r.life -= dt;
      r.scale += r.speed * dt;
      r.mesh.scale.setScalar(r.scale);
      r.mesh.material.opacity = Math.max(0, r.life * 0.7);
      if (r.life <= 0) {
        r.mesh.material.dispose();
        this.particleGroup.remove(r.mesh);
        this.mudRings.splice(i, 1);
      }
    }
  }

  _updatePlayer(dt, input) {
    const p = this.player;
    if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.bonkCooldown > 0) p.bonkCooldown = Math.max(0, p.bonkCooldown - dt);

    // Handle comical Mud Pit Splash -> MUD WIPEOUT!
    if (p.mudTimer > 0) {
      p.mudTimer -= dt;
      p.model.root.position.set(p.x, p.y, p.z);
      p.model.body.rotation.x += dt * 11;
      p.model.body.position.y = Math.max(-0.42, p.model.body.position.y - dt * 1.3);
      if (p.mudTimer <= 0) {
        this._triggerLoss('SPLASH!! You ended up face-first in the Mud Pit!');
      }
      return;
    }

    // Handle Guard SHOVE flying knockback toward the Mud Pit!
    if (p.shoveTimer > 0) {
      p.shoveTimer -= dt;
      p.x += p.shoveVx * dt;
      p.z += p.shoveVz * dt;
      // Friction slows the flying shove
      p.shoveVx *= Math.exp(-2.8 * dt);
      p.shoveVz *= Math.exp(-2.8 * dt);

      resolveMazeCollision(p, p.radius, this.maze.wallSegments);

      // Push through any open or mud doors while being shoved!
      for (const d of this.maze.doors) {
        if (Math.hypot(p.x - d.x, p.z - d.z) < 1.15) {
          this._pushDoor(d, p.shoveVx, p.shoveVz, true);
          if (d.type === 'mud') {
            const dotOut = (p.x - d.x) * d.nx + (p.z - d.z) * d.nz;
            if (dotOut > 0.2) {
              p.shoveTimer = 0;
              this._enterMudPit(d);
              return;
            }
          }
        }
      }

      // Comical flying tumble animation while shoved!
      p.model.root.position.set(p.x, p.y, p.z);
      p.model.body.rotation.x += dt * 10;
      p.model.body.position.y = Math.sin((p.shoveTimer / 0.58) * Math.PI) * 0.72;
      if (p.shoveTimer <= 0) {
        p.model.body.rotation.set(0, 0, 0);
        p.model.body.position.y = 0;
      }
      return;
    }

    // Camera-relative movement direction
    const fwdX = -Math.sin(this.camYaw);
    const fwdZ = -Math.cos(this.camYaw);
    const rightX = Math.cos(this.camYaw);
    const rightZ = -Math.sin(this.camYaw);

    const moveFwd = -input.moveY;
    const moveRight = input.moveX;
    const mag = Math.min(1, Math.hypot(moveRight, moveFwd));

    // Dive-Roll Dash!
    if (input.consumeDash() && p.dashCooldown <= 0 && p.dashTimer <= 0) {
      this.dashUsed = true;
      p.dashTimer = 0.36;
      p.dashCooldown = 2.6;
      if (mag > 0.1) {
        let dx = fwdX * moveFwd + rightX * moveRight;
        let dz = fwdZ * moveFwd + rightZ * moveRight;
        const l = Math.hypot(dx, dz) || 1;
        p.dashDirX = dx / l;
        p.dashDirZ = dz / l;
      } else {
        p.dashDirX = Math.sin(p.yaw);
        p.dashDirZ = Math.cos(p.yaw);
      }
      p.yaw = Math.atan2(p.dashDirX, p.dashDirZ);
      this.audio.playDash();
      this._spawnParticles(p.x, 0.25, p.z, 0xffffff, 8, 2.5);

      // GOOFY GUARD JUKE + CLOSE-CALL COMBO BONUS!
      for (const g of this.guards) {
        if (g.state === 'CHASE' || g.state === 'WHISTLE') {
          const gd = Math.hypot(g.x - p.x, g.z - p.z);
          if (gd < 3.0) {
            g.state = 'STUNNED';
            g.stunTimer = 1.35;
            g.path = [];
            this.coinsEarned += 5;
            this.audio.playCloseCall();
            this._spawnParticles(g.x, 1.5, g.z, 0xffe047, 12, 4.2);
            this._showBanner('CLOSE CALL JUKE!! +5 COINS!', 1.7, 'win');
          }
        }
      }
    }

    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      const dashSpeed = 10.6;
      p.vx = p.dashDirX * dashSpeed;
      p.vz = p.dashDirZ * dashSpeed;
      p.speed = dashSpeed;
    } else if (mag > 0.05) {
      let wx = fwdX * moveFwd + rightX * moveRight;
      let wz = fwdZ * moveFwd + rightZ * moveRight;
      const len = Math.hypot(wx, wz) || 1;
      wx /= len;
      wz /= len;

      const speedMult = (1 + (this.upgrades.speed || 0) * 0.05) * (this.chiliTimer > 0 ? 1.42 : 1.0);
      const runSpeed = 6.2 * speedMult;
      if (this.chiliTimer > 0 && Math.random() < 0.35) {
        this._spawnParticles(p.x, 0.3, p.z, 0xff4500, 2, 2.2);
      }
      const blend = 1 - Math.exp(-15 * dt);
      p.vx += (wx * runSpeed * mag - p.vx) * blend;
      p.vz += (wz * runSpeed * mag - p.vz) * blend;
      p.speed = Math.hypot(p.vx, p.vz);

      const targetYaw = Math.atan2(wx, wz);
      p.yaw += angleDiff(p.yaw, targetYaw) * Math.min(1, dt * 15);

      // Smoothly auto-rotate camera angle along with WASD / joystick left-right movement!
      if (Math.abs(moveRight) > 0.15) {
        this.camYaw -= moveRight * dt * 1.38;
      }
    } else {
      const stopBlend = 1 - Math.exp(-18 * dt);
      p.vx += (0 - p.vx) * stopBlend;
      p.vz += (0 - p.vz) * stopBlend;
      p.speed = Math.hypot(p.vx, p.vz);
    }

    p.x += p.vx * dt;
    p.z += p.vz * dt;

    // Collide with honeycomb walls & locked doors
    const bonkedLocked = resolveMazeCollision(p, p.radius, this.maze.wallSegments);
    if (bonkedLocked && p.speed > 2.2 && p.bonkCooldown <= 0) {
      p.bonkCooldown = 0.55;
      this.audio.playLockedBonk();
      this.screenShake = 0.14;
      this._showBanner('BONK! That door is LOCKED!', 1.2, 'bonk');
    }

    // Track safe position inside nearest cell
    const currCell = findNearestCell(this.maze, p.x, p.z);
    if (Math.hypot(p.x - currCell.x, p.z - currCell.z) < this.maze.hexR * 0.72) {
      p.safeX = currCell.x;
      p.safeZ = currCell.z;
    }

    // Push open swinging doors & track opened doors for Crazy Mode's safe-first-2-doors grace!
    for (const d of this.maze.doors) {
      const dist = Math.hypot(p.x - d.x, p.z - d.z);
      if (dist < 1.2) {
        this._pushDoor(d, p.vx, p.vz, true);

        if (d.type === 'open') {
          this.openedDoorIds.add(d.id);
          if (
            this.modeCfg.safeFirstDoors > 0 &&
            !this.crazyAlerted &&
            this.openedDoorIds.size >= this.modeCfg.safeFirstDoors
          ) {
            this.crazyAlerted = true;
            this.audio.playGuardWhistle();
            this._showBanner('2 DOORS PASSED — THE 4 GUARDS ARE NOW SEARCHING!', 2.8, 'alert');
          }
        }

        if (d.type === 'exit') {
          // Check if contestant crossed outside the Golden Exit Door!
          const dotOut = (p.x - d.x) * d.nx + (p.z - d.z) * d.nz;
          if (dotOut > 0.35) {
            this._triggerVictory();
            return;
          }
        } else if (d.type === 'mud') {
          // Burst through a fake outer door -> SPLASH into the Mud Pit!
          const dotOut = (p.x - d.x) * d.nx + (p.z - d.z) * d.nz;
          if (dotOut > 0.35) {
            this._enterMudPit(d);
            return;
          }
        }
      }
    }

    // Footstep sound & dust puffs
    if (p.speed > 1.2 && p.dashTimer <= 0) {
      p.stride += (p.speed * dt) / 0.95;
      const half = Math.floor(p.stride / Math.PI);
      if (half !== p.lastStepHalf) {
        p.lastStepHalf = half;
        this.audio.playFootstep();
        if (Math.random() < 0.45) {
          this._spawnParticles(p.x, 0.1, p.z, 0xf2e4c9, 2, 1.2);
        }
      }
    }

    // Animate Contestant 3D Rig!
    this._animateContestant(dt);
  }

  _animateContestant(dt) {
    const p = this.player;
    const m = p.model;
    m.root.position.set(p.x, p.y, p.z);
    m.root.rotation.y = p.yaw;

    // Blink briefly when invulnerable after getting whacked
    m.root.visible = p.invulnTimer <= 0 || Math.floor(this.time * 16) % 2 === 0;

    if (p.dashTimer > 0) {
      const u = 1 - p.dashTimer / 0.36;
      m.body.rotation.x = u * Math.PI * 2;
      m.body.position.y = Math.sin(u * Math.PI) * 0.55;
      m.armL.shoulder.rotation.x = -1.2;
      m.armR.shoulder.rotation.x = -1.2;
      m.armL.elbow.rotation.x = -0.7;
      m.armR.elbow.rotation.x = -0.7;
      m.legL.hip.rotation.x = -0.8;
      m.legR.hip.rotation.x = -0.8;
      m.legL.knee.rotation.x = 1.1;
      m.legR.knee.rotation.x = 1.1;
      return;
    }

    m.body.rotation.x = 0;
    const runFrac = Math.min(1, p.speed / 6.0);
    const s = Math.sin(p.stride);
    const c = Math.cos(p.stride);

    if (runFrac > 0.12) {
      // Crisp 2-segment athletic sprint with bending knees & pumping elbows!
      m.body.position.y = Math.abs(c) * 0.14 * runFrac;
      m.torso.rotation.x = 0.24 * runFrac;
      m.torso.rotation.y = s * 0.18 * runFrac;

      m.legL.hip.rotation.x = s * 0.95 * runFrac;
      m.legL.knee.rotation.x = Math.max(0, -c) * 1.15 * runFrac;
      m.legR.hip.rotation.x = -s * 0.95 * runFrac;
      m.legR.knee.rotation.x = Math.max(0, c) * 1.15 * runFrac;

      m.armL.shoulder.rotation.x = -s * 1.05 * runFrac;
      m.armL.elbow.rotation.x = -0.95 * runFrac;
      m.armR.shoulder.rotation.x = s * 1.05 * runFrac;
      m.armR.elbow.rotation.x = -0.95 * runFrac;

      m.head.rotation.y = -s * 0.14 * runFrac;
      m.tailL.rotation.y = Math.sin(this.time * 18) * 0.38;
      m.tailR.rotation.y = Math.cos(this.time * 18) * 0.38;
    } else {
      m.body.position.y = Math.sin(this.time * 4.2) * 0.035;
      m.torso.rotation.x = THREE.MathUtils.lerp(m.torso.rotation.x, 0, 10 * dt);
      m.torso.rotation.y = 0;
      m.legL.hip.rotation.x = THREE.MathUtils.lerp(m.legL.hip.rotation.x, 0, 12 * dt);
      m.legL.knee.rotation.x = THREE.MathUtils.lerp(m.legL.knee.rotation.x, 0, 12 * dt);
      m.legR.hip.rotation.x = THREE.MathUtils.lerp(m.legR.hip.rotation.x, 0, 12 * dt);
      m.legR.knee.rotation.x = THREE.MathUtils.lerp(m.legR.knee.rotation.x, 0, 12 * dt);
      m.armL.shoulder.rotation.x = THREE.MathUtils.lerp(m.armL.shoulder.rotation.x, 0.15, 10 * dt);
      m.armL.elbow.rotation.x = THREE.MathUtils.lerp(m.armL.elbow.rotation.x, -0.35, 10 * dt);
      m.armR.shoulder.rotation.x = THREE.MathUtils.lerp(m.armR.shoulder.rotation.x, 0.15, 10 * dt);
      m.armR.elbow.rotation.x = THREE.MathUtils.lerp(m.armR.elbow.rotation.x, -0.35, 10 * dt);
      m.head.rotation.y = Math.sin(this.time * 1.9) * 0.38;
      m.tailL.rotation.y = Math.sin(this.time * 5) * 0.12;
      m.tailR.rotation.y = Math.cos(this.time * 5) * 0.12;
    }
  }

  _enterMudPit(door) {
    const p = this.player;
    p.x = door.x + door.nx * 2.6;
    p.z = door.z + door.nz * 2.6;
    this._triggerMudSplat('SPLASH!! You burst straight through a fake Mud-Pit door!');
  }

  _animateVictoryDance(dt) {
    const p = this.player;
    const m = p.model;
    const pod = this.maze.exitPodium;
    p.x = THREE.MathUtils.lerp(p.x, pod.x, 4 * dt);
    p.z = THREE.MathUtils.lerp(p.z, pod.z, 4 * dt);
    m.root.position.set(p.x, 0.06, p.z);
    m.root.rotation.y += dt * 3.0;
    m.body.rotation.x = 0;
    m.body.position.y = Math.abs(Math.sin(this.time * 9)) * 0.65;
    m.armL.shoulder.rotation.x = -2.65 + Math.sin(this.time * 15) * 0.35;
    m.armR.shoulder.rotation.x = -2.65 - Math.sin(this.time * 15) * 0.35;
    m.armL.elbow.rotation.x = -0.25;
    m.armR.elbow.rotation.x = -0.25;
    m.legL.hip.rotation.x = Math.sin(this.time * 9) * 0.35;
    m.legR.hip.rotation.x = -Math.sin(this.time * 9) * 0.35;
    m.legL.knee.rotation.x = 0.3;
    m.legR.knee.rotation.x = 0.3;

    if (Math.random() < 0.48) {
      const colors = [0xff4747, 0xffd238, 0x38b6ff, 0x45d66e, 0xff6bd6, 0x9b5de5];
      this._spawnParticles(
        pod.x + (Math.random() - 0.5) * 4.5,
        3.2,
        pod.z + (Math.random() - 0.5) * 4.5,
        colors[Math.floor(Math.random() * colors.length)],
        4,
        4.8
      );
    }
  }

  _updateGuards(dt) {
    const p = this.player;
    const playerCell = findNearestCell(this.maze, p.x, p.z);

    for (const g of this.guards) {
      if (g.repathTimer > 0) g.repathTimer = Math.max(0, g.repathTimer - dt);
      if (g.whistleCooldown > 0) g.whistleCooldown = Math.max(0, g.whistleCooldown - dt);

      // Dizzy stunned Guard after contestant wiggled free!
      if (g.state === 'STUNNED') {
        g.stunTimer -= dt;
        g.model.root.rotation.y += dt * 5;
        g.model.body.rotation.z = Math.sin(this.time * 14) * 0.22;
        if (g.stunTimer <= 0) {
          g.state = 'PATROL';
          g.model.body.rotation.z = 0;
        }
        continue;
      }

      const guardCell = findNearestCell(this.maze, g.x, g.z);
      const isCrazySafePhase =
        this.modeCfg.safeFirstDoors > 0 && this.openedDoorIds.size < this.modeCfg.safeFirstDoors;

      // Check Decoy Dummy attraction & Mud Slip Traps!
      if (this.decoyObj && this.decoyObj.life > 0) {
        const dd = Math.hypot(g.x - this.decoyObj.x, g.z - this.decoyObj.z);
        if (dd < 8.5) {
          const decoyCell = findNearestCell(this.maze, this.decoyObj.x, this.decoyObj.z);
          g.state = 'CHASE';
          g.path = findHexPath(guardCell, decoyCell);
          if (dd < 1.15) {
            g.state = 'STUNNED';
            g.stunTimer = 2.4;
            this.audio.playBoingSkip();
            this._spawnParticles(this.decoyObj.x, 1.0, this.decoyObj.z, 0x00e5ff, 12, 4.0);
            this._showBanner('GUARD TACKLED YOUR DECOY!! +8 COINS!', 1.8, 'win');
            this.coinsEarned += 8;
            this.decoyObj.life = 0;
            this.worldGroup.remove(this.decoyObj.model.root);
            this.decoyObj = null;
          }
        }
      }
      for (let si = this.slipTraps.length - 1; si >= 0; si--) {
        const trap = this.slipTraps[si];
        if (Math.hypot(g.x - trap.x, g.z - trap.z) < 1.15) {
          g.state = 'STUNNED';
          g.stunTimer = 3.5;
          g.path = [];
          this.coinsEarned += 10;
          this.audio.playBoingSkip();
          this._spawnParticles(trap.x, 0.6, trap.z, 0xa3e635, 14, 4.2);
          this._showBanner('GUARD SLIPPED ON MUD TRAP!! +10 COINS!', 2.0, 'win');
          this.worldGroup.remove(trap.mesh);
          this.slipTraps.splice(si, 1);
          break;
        }
      }

      // TRUE FAIR LINE-OF-SIGHT: Guards NEVER know your location through solid walls!
      const seesPlayer =
        !isCrazySafePhase &&
        p.mudTimer <= 0 &&
        p.shoveTimer <= 0 &&
        canGuardSeePlayer(guardCell, playerCell);

      if (g.state === 'WHISTLE') {
        g.whistleTimer -= dt;
        g.speed = 0;
        g.yaw = Math.atan2(p.x - g.x, p.z - g.z);
        g.model.root.rotation.y = g.yaw;
        g.model.armR.shoulder.rotation.x = -1.9 + Math.sin(this.time * 22) * 0.35;
        if (g.whistleTimer <= 0) {
          g.state = 'CHASE';
        }
        continue;
      }

      if (seesPlayer) {
        if (g.state !== 'CHASE') {
          g.state = 'WHISTLE';
          g.whistleTimer = this.modeCfg.whistlePause;
          if (g.whistleCooldown <= 0) {
            g.whistleCooldown = 4.5;
            this.audio.playGuardWhistle();
            this._showBanner('GUARD SPOTTED YOU! RUN!', 1.8, 'alert');
          }
          g.lastSeenCell = playerCell;
          g.path = findHexPath(guardCell, playerCell);
          continue;
        }
        g.lastSeenCell = playerCell;
        if (g.repathTimer <= 0) {
          g.path = findHexPath(guardCell, playerCell);
          g.repathTimer = 0.35;
        }
      } else if (g.state === 'CHASE') {
        if (g.path.length === 0) {
          // Goofy clumsy Guard loses you and spins confused briefly before patrolling!
          g.state = 'STUNNED';
          g.stunTimer = 0.85;
          g.lastSeenCell = null;
        }
      }

      if (g.state === 'PATROL' && g.path.length === 0) {
        const pool = isCrazySafePhase
          ? this.maze.cellList.filter(
              (c) => Math.hypot(c.x - this.maze.startCell.x, c.z - this.maze.startCell.z) > this.maze.hexR * 2.5
            )
          : this.maze.cellList;
        const randCell = pool[Math.floor(Math.random() * pool.length)] || this.maze.exitCell;
        g.path = findHexPath(guardCell, randCell);
      }

      // Target point: directly toward player if in same room, otherwise center of next open hex room!
      let tx = g.x;
      let tz = g.z;
      if (g.state === 'CHASE' && guardCell === playerCell) {
        tx = p.x;
        tz = p.z;
      } else if (g.path.length > 0) {
        tx = g.path[0].x;
        tz = g.path[0].z;
        if (Math.hypot(tx - g.x, tz - g.z) < 0.85) {
          g.path.shift();
        }
      }

      const dx = tx - g.x;
      const dz = tz - g.z;
      const dist = Math.hypot(dx, dz);
      const spd = g.state === 'CHASE' ? g.chaseSpeed : g.patrolSpeed;

      if (dist > 0.15) {
        const ux = dx / dist;
        const uz = dz / dist;
        g.x += ux * spd * dt;
        g.z += uz * spd * dt;
        g.speed = spd;
        const targetYaw = Math.atan2(ux, uz);
        g.yaw += angleDiff(g.yaw, targetYaw) * Math.min(1, dt * 10);
        resolveMazeCollision(g, g.radius, this.maze.wallSegments);

        // Guards physically burst through swinging shoji doors too!
        for (const d of this.maze.doors) {
          if (d.type === 'open' && Math.hypot(g.x - d.x, g.z - d.z) < 1.15) {
            this._pushDoor(d, ux * spd, uz * spd, false);
          }
        }
      } else {
        g.speed = 0;
      }

      // Animate Guard (heavy 2-segment stomping sprint + giant bopper bat swing!)
      g.stride += (g.speed * dt) / 0.85;
      const s = Math.sin(g.stride);
      const c = Math.cos(g.stride);
      const gm = g.model;
      gm.root.position.set(g.x, 0, g.z);
      gm.root.rotation.y = g.yaw;
      gm.body.position.y = Math.abs(c) * 0.12;
      gm.torso.rotation.x = g.state === 'CHASE' ? 0.24 : 0.1;
      gm.legL.hip.rotation.x = s * 0.85;
      gm.legL.knee.rotation.x = Math.max(0, -c) * 0.95;
      gm.legR.hip.rotation.x = -s * 0.85;
      gm.legR.knee.rotation.x = Math.max(0, c) * 0.95;
      gm.armL.shoulder.rotation.x = -s * 0.85;
      gm.armL.elbow.rotation.x = -0.75;
      gm.armR.shoulder.rotation.x =
        g.state === 'CHASE' ? -1.45 + Math.sin(this.time * 16) * 0.55 : -0.45 + s * 0.4;
      gm.armR.elbow.rotation.x = -0.45;

      // Guard GRAB -> Wiggle-Free Mini-Chance (1st catch) OR Straight to Overhead Mud-Pit Toss!
      if (
        p.invulnTimer <= 0 &&
        p.mudTimer <= 0 &&
        p.dashTimer <= 0 &&
        Math.hypot(p.x - g.x, p.z - g.z) < p.radius + g.radius + 0.14
      ) {
        this.grabbingGuard = g;
        this.audio.playWhack();
        this.screenShake = 0.28;
        this._spawnParticles(p.x, 1.2, p.z, 0xffe047, 14, 4.2);

        if (this.escapesLeft > 0) {
          this.phase = 'struggle';
          this.struggleTimer = this.struggleMaxTime;
          this.struggleTaps = 0;
          this._showBanner('PRESS SPACE TO ESCAPE', 1.8, 'alert');
        } else {
          this._beginOverheadCarry(g);
        }
        return;
      }
    }
  }

  _pushDoor(d, vx, vz, isPlayer) {
    const pushDir = vx * d.nx + vz * d.nz;
    const sign = pushDir >= 0 ? 1 : -1;
    const targetImpulse = sign * 8.5;
    if (Math.abs(d.velL) < 2.0 && isPlayer) {
      this.audio.playDoorSwing();
    }
    d.velL = targetImpulse;
    d.velR = -targetImpulse;
  }

  _updateDoorPhysics(dt) {
    // Spring-damper saloon swinging door physics!
    const stiffness = 24;
    const damping = 5.5;
    for (const d of this.maze.doors) {
      d.velL += (-stiffness * d.swingL - damping * d.velL) * dt;
      d.velR += (-stiffness * d.swingR - damping * d.velR) * dt;
      d.swingL = THREE.MathUtils.clamp(d.swingL + d.velL * dt, -1.45, 1.45);
      d.swingR = THREE.MathUtils.clamp(d.swingR + d.velR * dt, -1.45, 1.45);

      if (d.meshL) d.meshL.rotation.y = d.edgeAngle + d.swingL;
      if (d.meshR) d.meshR.rotation.y = d.edgeAngle + d.swingR;
    }
  }

  _updateCamera(dt) {
    const p = this.player;
    const shakeX = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake : 0;
    const shakeY = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake : 0;

    if (this.phase === 'carried' || this.phase === 'tossed' || this.phase === 'mudLanded') {
      // Dramatic TV Broadcast Cinematic Camera following the Spin Wind-Up, Sky-High YEET & Upside-Down Mud Splat!
      const outLen = Math.hypot(p.x, p.z) || 1;
      const ox = p.x / outLen;
      const oz = p.z / outLen;
      const distOut = this.phase === 'mudLanded' ? 4.4 : 6.0;
      const camH = this.phase === 'mudLanded' ? 2.5 : Math.max(4.4, p.y + 3.4);
      const camTarget = new THREE.Vector3(
        p.x + ox * distOut + shakeX,
        camH + shakeY,
        p.z + oz * distOut
      );
      this.camPos.lerp(camTarget, 1 - Math.exp(-6.0 * dt));
      this.camLook.lerp(new THREE.Vector3(p.x, Math.max(0.5, p.y + 0.6), p.z), 1 - Math.exp(-10 * dt));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      return;
    }

    if (this.peekTimer > 0) {
      // Iconic Shogun Castle TV Helicopter Overhead View!
      const highPos = new THREE.Vector3(p.x * 0.35, 28, p.z * 0.35 + 14);
      const highLook = new THREE.Vector3(p.x * 0.35, 0, p.z * 0.35);
      this.camPos.lerp(highPos, 1 - Math.exp(-6 * dt));
      this.camLook.lerp(highLook, 1 - Math.exp(-6 * dt));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      return;
    }

    // Toggle player mesh visibility for 1st-Person vs 3rd-Person (auto-shows in 3rd-person during Mud Toss / Victory!)
    const useFirstPerson = this.cameraView === 'fp' && this.phase === 'playing' && this.peekTimer <= 0;
    if (p && p.model) {
      p.model.root.visible = !useFirstPerson && (p.invulnTimer <= 0 || Math.floor(this.time * 16) % 2 === 0);
    }

    if (useFirstPerson) {
      // Immersive 1st-Person Eye-Level Camera inside the Honeycomb Chambers!
      const bob = p.speed > 0.6 ? Math.abs(Math.sin(p.stride)) * 0.09 : 0;
      const eyeY = (p.dashTimer > 0 ? 0.88 : 1.48) + bob;
      const lookX = p.x - Math.sin(this.camYaw) * 6.0;
      const lookZ = p.z - Math.cos(this.camYaw) * 6.0;
      const lookY = eyeY - (this.camPitch - 0.34) * 3.2;
      this.camera.position.set(p.x + shakeX * 0.4, eyeY + shakeY * 0.4, p.z);
      this.camera.lookAt(lookX, lookY, lookZ);
      return;
    }

    // Zero-allocation per-frame 3rd-person camera update!
    this._vPivot.set(p.x, 1.55, p.z);
    const desiredDist = this.phase === 'won' ? 6.2 : 4.8;
    this._vBackDir
      .set(
        Math.sin(this.camYaw) * Math.cos(this.camPitch),
        Math.sin(this.camPitch) + 0.18,
        Math.cos(this.camYaw) * Math.cos(this.camPitch)
      )
      .normalize();

    // Ultra-fast 2D segment-ray intersection against maze walls (0.01ms vs slow Three.js Raycaster!)
    const safeDist = this._raycastMazeWalls2D(p.x, p.z, this._vBackDir.x, this._vBackDir.z, desiredDist);

    this._vTargetPos.copy(this._vPivot).addScaledVector(this._vBackDir, safeDist);
    this._vTargetPos.x += shakeX;
    this._vTargetPos.y = Math.max(0.8, this._vTargetPos.y + shakeY);
    this._vLookTarget.set(p.x, 1.25, p.z);

    const camBlend = 1 - Math.exp(-14 * dt);
    this.camPos.lerp(this._vTargetPos, camBlend);
    this.camLook.lerp(this._vLookTarget, camBlend);

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  _raycastMazeWalls2D(ox, oz, dx, dz, maxDist) {
    let best = maxDist;
    const segs = this.maze ? this.maze.wallSegments : [];
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      const sx = s.bx - s.ax;
      const sz = s.bz - s.az;
      const denom = dx * sz - dz * sx;
      if (Math.abs(denom) < 1e-6) continue;
      const qx = s.ax - ox;
      const qz = s.az - oz;
      const t = (qx * sz - qz * sx) / denom;
      const u = (qx * dz - qz * dx) / denom;
      if (t > 0.1 && t < best && u >= -0.02 && u <= 1.02) {
        best = t;
      }
    }
    return best < maxDist ? Math.max(1.3, best - 0.32) : maxDist;
  }

  _spawnParticles(x, y, z, color, count, speed) {
    let mat = this._particleMats.get(color);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color });
      this._particleMats.set(color, mat);
    }
    const maxAllowed = Math.max(0, 160 - this.particles.length);
    const n = Math.min(count, maxAllowed);
    for (let i = 0; i < n; i++) {
      const mesh = new THREE.Mesh(this._particleGeo, mat);
      mesh.position.set(x, y, z);
      this.particleGroup.add(mesh);
      const a = Math.random() * Math.PI * 2;
      const sp = (0.4 + Math.random() * 0.8) * speed;
      this.particles.push({
        mesh,
        vx: Math.cos(a) * sp,
        vy: 2.2 + Math.random() * 3.5,
        vz: Math.sin(a) * sp,
        life: 0.65 + Math.random() * 0.45,
      });
    }
  }

  _updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.vy -= 9.8 * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y += pt.vy * dt;
      pt.mesh.position.z += pt.vz * dt;
      pt.mesh.rotation.x += dt * 7;
      pt.mesh.rotation.y += dt * 5;
      if (pt.life <= 0) {
        this.particleGroup.remove(pt.mesh);
        this.particles.splice(i, 1);
      }
    }
  }

  _firePartyPoppers() {
    const colors = [0xff3b5c, 0xffd238, 0x2d8cff, 0x22c55e, 0xff6bd6, 0x9b5de5, 0xffffff];
    const sources =
      this.partyCannons.length > 0 ? this.partyCannons : [{ x: this.player.x, z: this.player.z }];
    for (const s of sources) {
      for (const c of colors) {
        this._spawnParticles(s.x, 1.05, s.z, c, 6, 6.8);
      }
      // Rising festive party balloons!
      for (let i = 0; i < 5; i++) {
        const bMat = new THREE.MeshStandardMaterial({
          color: colors[(i + Math.floor(Math.random() * colors.length)) % colors.length],
          roughness: 0.2,
          metalness: 0.12,
        });
        const balloon = new THREE.Mesh(this._balloonGeo, bMat);
        balloon.scale.set(1, 1.2, 1);
        balloon.position.set(
          s.x + (Math.random() - 0.5) * 1.4,
          1.1 + Math.random() * 0.5,
          s.z + (Math.random() - 0.5) * 1.4
        );
        this.particleGroup.add(balloon);
        this.victoryBalloons.push({
          mesh: balloon,
          vy: 2.2 + Math.random() * 1.8,
          sway: Math.random() * Math.PI * 2,
          life: 3.2,
        });
      }
    }
  }

  _updateVictoryBalloons(dt) {
    for (let i = this.victoryBalloons.length - 1; i >= 0; i--) {
      const b = this.victoryBalloons[i];
      b.life -= dt;
      b.mesh.position.y += b.vy * dt;
      b.mesh.position.x += Math.sin(this.time * 4 + b.sway) * 0.6 * dt;
      if (b.life <= 0) {
        b.mesh.material.dispose();
        this.particleGroup.remove(b.mesh);
        this.victoryBalloons.splice(i, 1);
      }
    }
  }

  _spawnMazeCoins() {
    this.coins = [];
    for (const c of this.maze.cellList) {
      if (c === this.maze.startCell) continue;
      // Place spinning 3D Golden Coins in ~65% of rooms!
      if (Math.random() > 0.65 && c !== this.maze.exitCell) continue;
      const mesh = new THREE.Mesh(this._coinGeo, this._coinMat);
      const ox = (Math.random() - 0.5) * (this.maze.hexR * 0.65);
      const oz = (Math.random() - 0.5) * (this.maze.hexR * 0.65);
      mesh.position.set(c.x + ox, 0.95, c.z + oz);
      this.worldGroup.add(mesh);
      this.coins.push({ mesh, x: c.x + ox, z: c.z + oz, collected: false, phase: Math.random() * Math.PI * 2 });
    }
  }

  _updateMazeCoins(dt) {
    if (this.coinComboTimer > 0) {
      this.coinComboTimer = Math.max(0, this.coinComboTimer - dt);
      if (this.coinComboTimer <= 0) this.coinCombo = 0;
    }
    if (!this.coins || this.coins.length === 0) return;
    const p = this.player;
    for (let i = 0; i < this.coins.length; i++) {
      const cn = this.coins[i];
      if (cn.collected) continue;
      cn.mesh.rotation.y += dt * 3.2;
      cn.mesh.position.y = 0.92 + Math.sin(this.time * 4 + cn.phase) * 0.14;
      if (this.phase === 'playing' && p) {
        const dist = Math.hypot(p.x - cn.x, p.z - cn.z);
        const magRange = 1.0 + (this.upgrades.magnet || 0) * 1.15;
        if (dist < magRange && dist > 0.95) {
          const pull = Math.min(1, dt * 8.5);
          cn.x += (p.x - cn.x) * pull;
          cn.z += (p.z - cn.z) * pull;
          cn.mesh.position.x = cn.x;
          cn.mesh.position.z = cn.z;
        }
        if (dist < 0.95) {
          cn.collected = true;
          cn.mesh.visible = false;
          this.coinCombo = Math.min(3, this.coinCombo + 1);
          this.coinComboTimer = 3.6;
          const mult = this.modeId === 'daily' ? 3 : this.modeId === 'endless' ? Math.min(3, 1 + Math.floor((this.endlessFloor - 1) / 2)) : 1;
          const gained = this.coinCombo * mult;
          this.coinsEarned += gained;
          this.audio.playCoinPickup(this.coinCombo);
          this._spawnParticles(cn.x, 1.0, cn.z, 0xffd238, 7, 3.2);
          if (this.coinCombo >= 2) {
            this._showBanner(`COIN COMBO ${this.coinCombo}X!! +${gained} COINS`, 1.1, 'win');
          }
        }
      }
    }
  }

  _spawnPowerUps() {
    this.powerups = [];
    const types = [
      { kind: 'chili', color: 0xff2e3b, label: 'TURBO CHILI!! 5s BLAZING SPEED!' },
      { kind: 'decoy', color: 0x00e5ff, label: 'DECOY DUMMY DROPPED!! GUARDS FOOLED!' },
      { kind: 'slip', color: 0xa3e635, label: 'MUD SLIP TRAP SET BEHIND YOU!' },
    ];
    const pool = this.maze.cellList
      .filter((c) => c !== this.maze.startCell && c !== this.maze.exitCell)
      .sort(() => Math.random() - 0.5);
    for (let i = 0; i < Math.min(3, pool.length); i++) {
      const c = pool[i];
      const spec = types[i % types.length];
      const mat = new THREE.MeshStandardMaterial({
        color: spec.color,
        emissive: spec.color,
        emissiveIntensity: 0.65,
        roughness: 0.2,
        metalness: 0.35,
      });
      const mesh = new THREE.Mesh(this._powerupGeo, mat);
      mesh.position.set(c.x, 1.15, c.z);
      this.worldGroup.add(mesh);
      this.powerups.push({ mesh, x: c.x, z: c.z, kind: spec.kind, label: spec.label, color: spec.color, collected: false });
    }
  }

  _updatePowerUps(dt) {
    if (this.chiliTimer > 0) this.chiliTimer = Math.max(0, this.chiliTimer - dt);
    if (this.decoyObj) {
      this.decoyObj.life -= dt;
      this.decoyObj.model.root.rotation.y += dt * 3;
      if (this.decoyObj.life <= 0) {
        this.worldGroup.remove(this.decoyObj.model.root);
        this.decoyObj = null;
      }
    }
    if (!this.powerups || this.powerups.length === 0 || this.phase !== 'playing') return;
    const p = this.player;
    for (const pu of this.powerups) {
      if (pu.collected) continue;
      pu.mesh.rotation.y += dt * 2.8;
      pu.mesh.position.y = 1.15 + Math.sin(this.time * 4.5 + pu.x) * 0.18;
      if (p && Math.hypot(p.x - pu.x, p.z - pu.z) < 1.15) {
        pu.collected = true;
        pu.mesh.visible = false;
        this.audio.playCloseCall();
        this._spawnParticles(pu.x, 1.2, pu.z, pu.color, 16, 4.5);
        this._showBanner(pu.label, 2.4, 'win');
        if (pu.kind === 'chili') {
          this.chiliTimer = 5.0;
        } else if (pu.kind === 'decoy') {
          if (this.decoyObj) this.worldGroup.remove(this.decoyObj.model.root);
          const dm = createContestantModel({ ...(this.appearance || {}), shirt: '#00e5ff' });
          dm.root.position.set(p.x, 0, p.z);
          this.worldGroup.add(dm.root);
          this.decoyObj = { model: dm, x: p.x, z: p.z, life: 6.5 };
        } else if (pu.kind === 'slip') {
          const tMesh = new THREE.Mesh(
            new THREE.CylinderGeometry(0.95, 1.0, 0.08, 16),
            new THREE.MeshStandardMaterial({ color: 0x6b3d1a, emissive: 0xa3e635, emissiveIntensity: 0.35, roughness: 0.12 })
          );
          tMesh.position.set(p.x, 0.04, p.z);
          this.worldGroup.add(tMesh);
          this.slipTraps.push({ mesh: tMesh, x: p.x, z: p.z });
        }
      }
    }
  }

  _triggerVictory() {
    this.phase = 'won';
    const clearBonus = this.modeCfg.clearCoins || 10;
    const sBonus = this.elapsed < 22 ? 10 : 0;
    this.coinsEarned += clearBonus + sBonus;
    this.audio.stopMusic();
    this.audio.playVictoryFanfare();
    this.screenShake = 0.24;
    this._firePartyPoppers();
    this._pendingTimeouts.push(
      setTimeout(() => {
        if (this.phase === 'won') this._firePartyPoppers();
      }, 380)
    );
    this._showBanner(`PARTY TIME!! +${clearBonus + sBonus} CLEAR COINS!`, 4.0, 'win');
    this._pendingTimeouts.push(
      setTimeout(() => {
        if (this.phase !== 'won') return;
        this.callbacks.onRoundEnd({
          won: true,
          modeId: this.modeId,
          modeLabel: this.modeCfg.label,
          time: this.elapsed.toFixed(1),
          doorsOpened: this.openedDoorIds.size,
          escapesLeft: this.escapesLeft,
          coinsEarned: this.coinsEarned,
          reason: `You conquered ${this.modeCfg.label} of Shogun's Honeycomb!`,
        });
      }, 2100)
    );
  }

  _triggerLoss(reason) {
    this.phase = 'lost';
    this.audio.stopMusic();
    this.callbacks.onRoundEnd({
      won: false,
      modeId: this.modeId,
      modeLabel: this.modeCfg.label,
      time: this.elapsed.toFixed(1),
      doorsOpened: this.openedDoorIds.size,
      escapesLeft: this.escapesLeft,
      coinsEarned: this.coinsEarned,
      reason,
    });
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}
