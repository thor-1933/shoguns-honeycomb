import * as THREE from 'three';
import { createMudTexture, createHoneycombFloorTexture } from './textures.js';
import { createContestantModel, createCastleBackdrop } from './models.js';

export const LASER_MODES = {
  easy: { id: 'easy', label: 'Easy Mode', surviveSec: 24, baseSpeed: 9.5, spawnInterval: 1.75, clearCoins: 15 },
  medium: { id: 'medium', label: 'Medium Mode', surviveSec: 32, baseSpeed: 11.8, spawnInterval: 1.38, clearCoins: 25 },
  crazy: { id: 'crazy', label: 'Crazy Mode', surviveSec: 42, baseSpeed: 14.0, spawnInterval: 1.05, clearCoins: 40 },
};

function angleDiff(a, b) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * MAP 5: LASER DOJO (3D Incoming Laser Walls & Sweeper Survival)
 * Stand on a floating Samurai Dojo deck rushing over a Mud Canyon while glowing laser beams
 * and gap-walls slide straight at you! Jump low lasers, sprint through gaps, and survive the clock!
 */
export class LaserDojoEngine {
  constructor(canvas, audio, callbacks, sharedRenderer = null) {
    this.canvas = canvas;
    this.audio = audio;
    this.callbacks = callbacks;
    this._sharedRenderer = sharedRenderer;

    this.running = false;
    this.phase = 'idle'; // 'playing' | 'knocked' | 'mudLanded' | 'won' | 'lost'
    this.modeId = 'easy';
    this.modeCfg = LASER_MODES.easy;
    this.appearance = null;
    this.camSensitivity = 1.0;
    this.invertY = false;
    this.cameraView = 'tp';

    this.time = 0;
    this.elapsed = 0;
    this.coinsEarned = 0;
    this.coinCombo = 0;
    this.coinComboTimer = 0;
    this.wavesDodged = 0;
    this.spawnTimer = 0;
    this.coinSpawnTimer = 0;
    this.speedTier = 0;
    this.dashUsed = false;
    this.screenShake = 0;
    this.bannerText = '';
    this.bannerType = 'alert';
    this.bannerTimer = 0;
    this._hudAccum = 0;
    this._pendingTimeouts = [];

    this.camYaw = 0;
    this.camPitch = 0.34;
    this.camPos = new THREE.Vector3();
    this.camLook = new THREE.Vector3();
    this._vTarget = new THREE.Vector3();
    this._vLook = new THREE.Vector3();

    this.obstacles = [];
    this.pillars = [];
    this.coins = [];
    this.particles = [];
    this.mudBlobs = [];
    this.mudRings = [];
    this.victoryBalloons = [];

    this._particleGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
    this._particleMats = new Map();
    this._mudBlobGeo = new THREE.SphereGeometry(1, 8, 6);
    this._mudBlobMats = [0x4a2810, 0x5e3415, 0x73431e].map(
      (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.14, metalness: 0.08 })
    );
    this._balloonGeo = new THREE.SphereGeometry(0.26, 8, 6);
    this._coinGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.08, 12);
    this._coinGeo.rotateZ(Math.PI / 2);
    this._coinMat = new THREE.MeshStandardMaterial({
      color: 0xffd238,
      emissive: 0xff9900,
      emissiveIntensity: 0.35,
      roughness: 0.22,
      metalness: 0.65,
    });
    this._laserLowMat = new THREE.MeshStandardMaterial({
      color: 0xff2a55,
      emissive: 0xff1144,
      emissiveIntensity: 0.85,
      roughness: 0.15,
    });
    this._laserWallMat = new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      emissive: 0x00b8ff,
      emissiveIntensity: 0.65,
      roughness: 0.2,
      transparent: true,
      opacity: 0.88,
    });

    this._initThree();
    this.resize();
  }

  _initThree() {
    if (this._sharedRenderer) {
      this.renderer = this._sharedRenderer;
    } else {
      this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.12;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.0));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFShadowMap;
    }

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x221b38);
    this.scene.fog = new THREE.Fog(0x2d2248, 34, 95);
    this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 170);

    this.scene.add(new THREE.HemisphereLight(0xb8d8ff, 0x5c361a, 1.1));
    this.sun = new THREE.DirectionalLight(0xffe9c2, 1.45);
    this.sun.position.set(14, 28, 18);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(512, 512);
    this.scene.add(this.sun);

    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);
    this.particleGroup = new THREE.Group();
    this.scene.add(this.particleGroup);

    this.textures = {
      mud: createMudTexture(),
      wood: createHoneycombFloorTexture(),
    };
    const maxAniso = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    Object.values(this.textures).forEach((t) => { t.anisotropy = maxAniso; });
  }

  resize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
  }

  setAppearance(app) { this.appearance = app; }
  setCameraSensitivity(s) { this.camSensitivity = Math.max(0.4, Math.min(2.2, Number(s) || 1.0)); }
  setInvertY(inv) { this.invertY = Boolean(inv); }
  setCameraView(v) { this.cameraView = v === 'fp' ? 'fp' : 'tp'; }
  toggleCameraView() { this.cameraView = this.cameraView === 'fp' ? 'tp' : 'fp'; return this.cameraView; }
  setGraphicsQuality(q) {
    const low = q === 'low';
    this.renderer.shadowMap.enabled = !low;
    this.renderer.setPixelRatio(low ? Math.min(window.devicePixelRatio || 1, 1.35) : Math.min(window.devicePixelRatio || 1, 2.0));
  }
  rotateCamera(dx, dy) {
    this.camYaw -= dx * this.camSensitivity;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * this.camSensitivity * (this.invertY ? -1 : 1), 0.14, 0.85);
  }

  stop() {
    this.running = false;
    this._clearTimers();
  }

  _clearTimers() {
    for (const id of this._pendingTimeouts) clearTimeout(id);
    this._pendingTimeouts = [];
  }

  _disposeGroup(group) {
    const sharedG = new Set([this._particleGeo, this._mudBlobGeo, this._balloonGeo, this._coinGeo]);
    const sharedM = new Set([
      ...this._particleMats.values(),
      ...this._mudBlobMats,
      this._coinMat,
      this._laserLowMat,
      this._laserWallMat,
    ]);
    const sharedT = new Set(Object.values(this.textures));
    group.traverse((o) => {
      if (o.geometry && !sharedG.has(o.geometry)) o.geometry.dispose();
      if (o.material) {
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        ms.forEach((mt) => {
          if (!mt || sharedM.has(mt)) return;
          if (mt.map && !sharedT.has(mt.map)) mt.map.dispose();
          mt.dispose();
        });
      }
    });
    while (group.children.length > 0) group.remove(group.children[0]);
  }

  _showBanner(text, dur = 2.4, type = 'alert') {
    this.bannerText = text;
    this.bannerType = type;
    this.bannerTimer = dur;
  }

  startMode(modeId = 'easy') {
    this._clearTimers();
    const cfg = LASER_MODES[modeId] || LASER_MODES.easy;
    this.modeId = cfg.id;
    this.modeCfg = cfg;
    this.phase = 'playing';
    this.time = 0;
    this.elapsed = 0;
    this.coinsEarned = 0;
    this.coinCombo = 0;
    this.coinComboTimer = 0;
    this.wavesDodged = 0;
    this.spawnTimer = 1.0;
    this.coinSpawnTimer = 1.6;
    this.speedTier = 0;
    this.dashUsed = false;
    this.screenShake = 0;
    this.camYaw = 0;
    this.camPitch = 0.34;

    this._disposeGroup(this.worldGroup);
    this._disposeGroup(this.particleGroup);
    this.obstacles = [];
    this.pillars = [];
    this.coins = [];
    this.particles = [];
    this.mudBlobs = [];
    this.mudRings = [];
    this.victoryBalloons = [];

    this._buildDojoArena();

    const model = createContestantModel(this.appearance || undefined);
    this.worldGroup.add(model.root);
    this.player = {
      model,
      x: 0,
      y: 0,
      z: 1.5,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: Math.PI,
      speed: 0,
      grounded: true,
      coyoteTimer: 0,
    };
    model.root.position.set(0, 0, 1.5);

    this.camPos.set(0, 4.6, 9.2);
    this.camLook.set(0, 1.2, -5.0);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    this.running = true;
    this.audio.unlock();
    this.audio.playStartWhistle();
    this.audio.startMusic(true);
    this._showBanner(`JUMP RED LASERS · DODGE CYAN WALLS (${cfg.surviveSec}s)!`, 3.0, 'alert');
    this._pushHUD();
  }

  _buildDojoArena() {
    this.deckHalfW = 4.5;
    this.deckMinZ = -5.5;
    this.deckMaxZ = 5.5;

    // Swirling mud canyon floor below
    const mudMat = new THREE.MeshStandardMaterial({ map: this.textures.mud, roughness: 0.25, metalness: 0.08 });
    const mud = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), mudMat);
    mud.rotation.x = -Math.PI / 2;
    mud.position.y = -3.0;
    this.worldGroup.add(mud);

    // Floating Samurai Dojo Raft Deck (9m wide x 11m long)
    const deckMat = new THREE.MeshStandardMaterial({ map: this.textures.wood, color: 0xffe4b8, roughness: 0.65 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(this.deckHalfW * 2, 0.8, 11.2), deckMat);
    deck.position.set(0, -0.4, 0);
    deck.receiveShadow = true;
    this.worldGroup.add(deck);

    // Glowing neon trim borders on the dojo deck
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xffc824, emissive: 0xff8800, emissiveIntensity: 0.45 });
    for (const s of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.3, 11.4), trimMat);
      rail.position.set(s * (this.deckHalfW + 0.14), 0.1, 0);
      this.worldGroup.add(rail);
    }

    // Passing Torii/Temple Pillars along the sides to give blazing speed sensation!
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0xc81d25, roughness: 0.45 });
    for (let i = 0; i < 8; i++) {
      const z = -42 + i * 9;
      for (const s of [-1, 1]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 10, 8), pillarMat);
        p.position.set(s * 7.8, 1.5, z);
        this.worldGroup.add(p);
        this.pillars.push(p);
      }
    }

    const castle = createCastleBackdrop();
    castle.position.set(0, -3.0, -56);
    this.worldGroup.add(castle);
  }

  _spawnObstacleWave() {
    const speed = this.modeCfg.baseSpeed + this.speedTier * 1.45;
    const roll = Math.random();
    const startZ = -34;

    if (roll < 0.44) {
      // Type 1: LOW RED JUMP LASER across entire deck!
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, this.deckHalfW * 2 + 0.6, 10), this._laserLowMat);
      mesh.rotation.z = Math.PI / 2;
      mesh.position.set(0, 0.52, startZ);
      this.worldGroup.add(mesh);
      this.obstacles.push({
        type: 'low',
        mesh,
        z: startZ,
        speed,
        scored: false,
      });
    } else {
      // Type 2: CYAN LASER WALL with 1 wide safe doorway gap!
      const gapCenter = -2.6 + Math.random() * 5.2;
      const gapHalfW = this.modeId === 'crazy' ? 1.15 : 1.42;
      const leftW = (gapCenter - gapHalfW) - (-this.deckHalfW);
      const rightW = this.deckHalfW - (gapCenter + gapHalfW);
      const grp = new THREE.Group();
      grp.position.set(0, 0, startZ);

      if (leftW > 0.25) {
        const lm = new THREE.Mesh(new THREE.BoxGeometry(leftW, 2.4, 0.42), this._laserWallMat);
        lm.position.set(-this.deckHalfW + leftW / 2, 1.2, 0);
        grp.add(lm);
      }
      if (rightW > 0.25) {
        const rm = new THREE.Mesh(new THREE.BoxGeometry(rightW, 2.4, 0.42), this._laserWallMat);
        rm.position.set(gapCenter + gapHalfW + rightW / 2, 1.2, 0);
        grp.add(rm);
      }
      this.worldGroup.add(grp);
      this.obstacles.push({
        type: 'gap',
        mesh: grp,
        z: startZ,
        gapCenter,
        gapHalfW,
        speed,
        scored: false,
      });
    }
  }

  _spawnCoin() {
    const cx = (Math.random() - 0.5) * (this.deckHalfW * 1.55);
    const cz = (Math.random() - 0.5) * 6.5;
    const coin = new THREE.Mesh(this._coinGeo, this._coinMat);
    coin.position.set(cx, 1.05, cz);
    this.worldGroup.add(coin);
    this.coins.push({ mesh: coin, x: cx, z: cz, collected: false, life: 6.5, phase: Math.random() * Math.PI * 2 });
  }

  update(dt, input) {
    if (!this.running) return;
    this.time += dt;
    if (this.bannerTimer > 0) this.bannerTimer = Math.max(0, this.bannerTimer - dt);
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 2.5);
    if (this.coinComboTimer > 0) {
      this.coinComboTimer -= dt;
      if (this.coinComboTimer <= 0) this.coinCombo = 0;
    }

    // Scroll side temple pillars for fast forward motion illusion
    const scrollSpd = (this.modeCfg.baseSpeed + this.speedTier * 1.45) * 1.25;
    for (const pil of this.pillars) {
      pil.position.z += scrollSpd * dt;
      if (pil.position.z > 20) pil.position.z -= 72;
    }

    if (this.phase === 'playing') {
      this.elapsed += dt;

      // Speed up every 7 seconds!
      const nextTier = Math.floor(this.elapsed / 7);
      if (nextTier > this.speedTier) {
        this.speedTier = nextTier;
        this._showBanner('LASER SPEED UP!!', 1.6, 'alert');
        this.audio.playWarningBeep();
      }

      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this._spawnObstacleWave();
        this.spawnTimer = Math.max(0.68, this.modeCfg.spawnInterval - this.speedTier * 0.11);
      }

      this.coinSpawnTimer -= dt;
      if (this.coinSpawnTimer <= 0) {
        this._spawnCoin();
        this.coinSpawnTimer = 2.0;
      }

      this._updatePlayer(dt, input);
      this._updateObstacles(dt);
      this._updateCoins(dt);

      if (this.elapsed >= this.modeCfg.surviveSec) {
        this._triggerWin();
      }
    } else if (this.phase === 'knocked') {
      this._updateKnocked(dt);
    } else if (this.phase === 'mudLanded') {
      this.mudLandTimer -= dt;
      this.player.model.root.position.y = -2.85 + Math.sin(this.time * 8) * 0.05;
      this.player.model.limbs.leftLeg.rotation.x = Math.sin(this.time * 16) * 0.9;
      this.player.model.limbs.rightLeg.rotation.x = -Math.sin(this.time * 16) * 0.9;
      if (this.mudLandTimer <= 0) {
        this._endRound(false, `A Samurai Laser knocked you off the Dojo after ${this.elapsed.toFixed(1)}s!`);
      }
    } else if (this.phase === 'won') {
      this.player.model.root.position.y = Math.abs(Math.sin(this.time * 9)) * 0.65;
      this.player.model.root.rotation.y += dt * 4.5;
      this.player.model.limbs.leftArm.rotation.x = -2.6;
      this.player.model.limbs.rightArm.rotation.x = -2.6;
    }

    this._updateParticles(dt);
    this._updateMudBlobs(dt);
    this._updateMudRings(dt);
    this._updateBalloons(dt);
    this._updateCamera(dt);

    this._hudAccum += dt;
    if (this._hudAccum >= 0.05) {
      this._hudAccum = 0;
      this._pushHUD();
    }
  }

  _updatePlayer(dt, input) {
    const p = this.player;
    if (input.turnX) this.camYaw -= input.turnX * 2.1 * this.camSensitivity * dt;

    let mx = 0;
    let mz = 0;
    const len = Math.hypot(input.moveX, input.moveY);
    if (len > 0.05) {
      const nx = input.moveX / Math.max(1, len);
      const ny = input.moveY / Math.max(1, len);
      const sin = Math.sin(this.camYaw);
      const cos = Math.cos(this.camYaw);
      mx = nx * cos + ny * sin;
      mz = -nx * sin + ny * cos;
    }

    const moveSpeed = 7.6;
    const accel = p.grounded ? 16 : 8.5;
    p.vx += (mx * moveSpeed - p.vx) * Math.min(1, accel * dt);
    p.vz += (mz * moveSpeed - p.vz) * Math.min(1, accel * dt);

    if (p.grounded) p.coyoteTimer = 0.14;
    else p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);

    if (input.consumeDash() && (p.grounded || p.coyoteTimer > 0)) {
      this.dashUsed = true;
      p.vy = 9.0;
      p.grounded = false;
      p.coyoteTimer = 0;
      this.audio.playDashWhoosh();
      this._spawnBurst(p.x, p.y + 0.2, p.z, 0xffe066, 7);
    }

    p.vy -= 23.0 * dt;
    p.x = THREE.MathUtils.clamp(p.x + p.vx * dt, -this.deckHalfW + 0.4, this.deckHalfW - 0.4);
    p.z = THREE.MathUtils.clamp(p.z + p.vz * dt, this.deckMinZ + 0.5, this.deckMaxZ - 0.5);
    p.y += p.vy * dt;

    if (p.y <= 0) {
      p.y = 0;
      p.vy = 0;
      p.grounded = true;
    } else {
      p.grounded = false;
    }

    p.speed = Math.hypot(p.vx, p.vz);
    if (p.speed > 0.3) {
      const ty = Math.atan2(p.vx, p.vz);
      p.yaw += angleDiff(p.yaw, ty) * Math.min(1, dt * 14);
    }

    p.model.root.position.set(p.x, p.y, p.z);
    p.model.root.rotation.y = p.yaw;

    const limbs = p.model.limbs;
    if (!p.grounded) {
      limbs.leftLeg.rotation.x = 0.55;
      limbs.rightLeg.rotation.x = -0.45;
      limbs.leftArm.rotation.x = -1.7;
      limbs.rightArm.rotation.x = -1.7;
    } else if (p.speed > 0.4) {
      const ph = this.time * 13;
      limbs.leftLeg.rotation.x = Math.sin(ph) * 0.85;
      limbs.rightLeg.rotation.x = -Math.sin(ph) * 0.85;
      limbs.leftArm.rotation.x = -Math.sin(ph) * 0.7;
      limbs.rightArm.rotation.x = Math.sin(ph) * 0.7;
    } else {
      limbs.leftLeg.rotation.x *= 0.8;
      limbs.rightLeg.rotation.x *= 0.8;
      limbs.leftArm.rotation.x *= 0.8;
      limbs.rightArm.rotation.x *= 0.8;
    }
  }

  _updateObstacles(dt) {
    const p = this.player;
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const ob = this.obstacles[i];
      ob.z += ob.speed * dt;
      ob.mesh.position.z = ob.z;

      if (!ob.scored && ob.z > p.z + 1.0) {
        ob.scored = true;
        this.wavesDodged++;
        this.coinsEarned += 2;
        this.audio.playCoinPickup(2);
      }

      // Collision check when laser passes player's Z!
      if (Math.abs(ob.z - p.z) < 0.55) {
        if (ob.type === 'low') {
          if (p.y < 0.72) {
            this._triggerLaserKnock();
            return;
          }
        } else if (ob.type === 'gap') {
          if (Math.abs(p.x - ob.gapCenter) > ob.gapHalfW - 0.25 && p.y < 2.2) {
            this._triggerLaserKnock();
            return;
          }
        }
      }

      if (ob.z > 12) {
        this.worldGroup.remove(ob.mesh);
        this.obstacles.splice(i, 1);
      }
    }
  }

  _triggerLaserKnock() {
    const p = this.player;
    this.phase = 'knocked';
    this.screenShake = 0.7;
    p.vx = (Math.random() - 0.5) * 6;
    p.vy = 7.5;
    p.vz = 13.0;
    this.audio.playLockedBonk();
    this.audio.playMudTossWhistle();
    this._spawnBurst(p.x, p.y + 0.9, p.z, 0xff2a55, 20);
    this._showBanner('ZAPPED!! KNOCKED OFF THE DOJO!!', 2.0, 'bonk');
  }

  _updateKnocked(dt) {
    const p = this.player;
    p.vy -= 21 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    p.model.root.position.set(p.x, p.y, p.z);
    p.model.root.rotation.x += dt * 11;
    p.model.root.rotation.z += dt * 8;

    if (p.y <= -2.85) {
      p.y = -2.85;
      this.phase = 'mudLanded';
      this.mudLandTimer = 1.15;
      this.screenShake = 0.6;
      this.audio.playMudSplash();
      this._spawnMudSplash(p.x, p.z);
      if (this.callbacks.onMudLensSplat) this.callbacks.onMudLensSplat();
    }
  }

  _updateCoins(dt) {
    const p = this.player;
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      c.life -= dt;
      c.mesh.rotation.y += dt * 3.4;
      c.mesh.position.y = 1.05 + Math.sin(this.time * 4 + c.phase) * 0.16;
      if (!c.collected && Math.hypot(p.x - c.x, p.z - c.z) < 1.15) {
        c.collected = true;
        this.worldGroup.remove(c.mesh);
        this.coins.splice(i, 1);
        this.coinCombo++;
        this.coinComboTimer = 3.5;
        const gain = this.coinCombo >= 4 ? 3 : this.coinCombo >= 2 ? 2 : 1;
        this.coinsEarned += gain;
        this.audio.playCoinPickup(this.coinCombo);
        this._spawnBurst(c.x, 1.1, c.z, 0xffd238, 10);
        continue;
      }
      if (c.life <= 0) {
        this.worldGroup.remove(c.mesh);
        this.coins.splice(i, 1);
      }
    }
  }

  _triggerWin() {
    this.phase = 'won';
    this.coinsEarned += this.modeCfg.clearCoins;
    for (const ob of this.obstacles) this.worldGroup.remove(ob.mesh);
    this.obstacles = [];
    this.audio.playVictoryFanfare();
    this.audio.playPartyPopper();
    this._showBanner(`LASER DOJO MASTERED!! +${this.modeCfg.clearCoins} COINS!`, 3.2, 'win');
    this._spawnBurst(this.player.x, 1.5, this.player.z, 0xffd238, 28);
    this._spawnBalloons(this.player.x, 1.0, this.player.z, 10);
    this._pendingTimeouts.push(
      setTimeout(() => {
        if (this.phase === 'won') {
          this._endRound(true, `You dodged ${this.wavesDodged} Samurai Laser waves for ${this.modeCfg.surviveSec}s!`);
        }
      }, 2000)
    );
  }

  _endRound(won, reason) {
    this.running = false;
    this.phase = won ? 'won' : 'lost';
    this.audio.stopMusic();
    this.callbacks.onRoundEnd({
      won,
      modeId: this.modeId,
      modeLabel: `Laser · ${this.modeCfg.label}`,
      time: this.elapsed.toFixed(1),
      doorsOpened: this.wavesDodged,
      coinsEarned: this.coinsEarned,
      reason,
    });
  }

  _updateCamera(dt) {
    const p = this.player;
    if (this.cameraView === 'fp' && this.phase === 'playing') {
      this._vTarget.set(p.x, p.y + 1.55, p.z);
      this.camPos.lerp(this._vTarget, Math.min(1, dt * 18));
      this._vLook.set(
        p.x - Math.sin(this.camYaw) * 12,
        p.y + 1.35 - Math.sin(this.camPitch - 0.18) * 5,
        p.z - Math.cos(this.camYaw) * 12
      );
      this.camLook.lerp(this._vLook, Math.min(1, dt * 18));
    } else {
      const dist = 7.6;
      this._vTarget.set(
        p.x * 0.55 + Math.sin(this.camYaw) * dist,
        Math.max(2.0, p.y + 3.8 + Math.sin(this.camPitch) * 2.4),
        p.z + Math.cos(this.camYaw) * dist
      );
      this.camPos.lerp(this._vTarget, Math.min(1, dt * 10));
      this._vLook.set(p.x * 0.5, 1.0, p.z - 6.0);
      this.camLook.lerp(this._vLook, Math.min(1, dt * 12));
    }
    this.camera.position.copy(this.camPos);
    if (this.screenShake > 0) {
      this.camera.position.x += (Math.random() - 0.5) * this.screenShake * 0.45;
      this.camera.position.y += (Math.random() - 0.5) * this.screenShake * 0.45;
    }
    this.camera.lookAt(this.camLook);
  }

  _spawnBurst(x, y, z, color, count) {
    let mat = this._particleMats.get(color);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color });
      this._particleMats.set(color, mat);
    }
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this._particleGeo, mat);
      m.position.set(x, y, z);
      this.particleGroup.add(m);
      const a = Math.random() * Math.PI * 2;
      const sp = 2 + Math.random() * 4.5;
      this.particles.push({ mesh: m, vx: Math.cos(a) * sp, vy: 2.5 + Math.random() * 4.5, vz: Math.sin(a) * sp, life: 0.7 + Math.random() * 0.4 });
    }
  }

  _spawnMudSplash(x, z) {
    for (let i = 0; i < 22; i++) {
      const m = new THREE.Mesh(this._mudBlobGeo, this._mudBlobMats[i % 3]);
      m.scale.setScalar(0.14 + Math.random() * 0.16);
      m.position.set(x, -2.7, z);
      this.particleGroup.add(m);
      const a = Math.random() * Math.PI * 2;
      const sp = 2 + Math.random() * 4.5;
      this.mudBlobs.push({ mesh: m, vx: Math.cos(a) * sp, vy: 3.5 + Math.random() * 5, vz: Math.sin(a) * sp, life: 0.9 + Math.random() * 0.4 });
    }
    const rMat = new THREE.MeshBasicMaterial({ color: 0x73431e, side: THREE.DoubleSide, transparent: true, opacity: 0.75 });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.85, 24), rMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, -2.95, z);
    this.particleGroup.add(ring);
    this.mudRings.push({ mesh: ring, scale: 1, speed: 5, life: 0.9 });
  }

  _spawnBalloons(x, y, z, count) {
    const colors = [0xff4757, 0xffd238, 0x2ed573, 0x1e90ff, 0xff6b81];
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this._balloonGeo, new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.25 }));
      m.position.set(x + (Math.random() - 0.5) * 2.2, y, z + (Math.random() - 0.5) * 2.2);
      this.particleGroup.add(m);
      this.victoryBalloons.push({ mesh: m, vy: 2.2 + Math.random() * 1.6, life: 2.6 });
    }
  }

  _updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt; pt.vy -= 9.8 * dt;
      pt.mesh.position.x += pt.vx * dt; pt.mesh.position.y += pt.vy * dt; pt.mesh.position.z += pt.vz * dt;
      if (pt.life <= 0) { this.particleGroup.remove(pt.mesh); this.particles.splice(i, 1); }
    }
  }

  _updateMudBlobs(dt) {
    for (let i = this.mudBlobs.length - 1; i >= 0; i--) {
      const b = this.mudBlobs[i];
      b.life -= dt; b.vy -= 13.5 * dt;
      b.mesh.position.x += b.vx * dt; b.mesh.position.y += b.vy * dt; b.mesh.position.z += b.vz * dt;
      if (b.life <= 0) { this.particleGroup.remove(b.mesh); this.mudBlobs.splice(i, 1); }
    }
  }

  _updateMudRings(dt) {
    for (let i = this.mudRings.length - 1; i >= 0; i--) {
      const r = this.mudRings[i];
      r.life -= dt; r.scale += r.speed * dt;
      r.mesh.scale.setScalar(r.scale); r.mesh.material.opacity = Math.max(0, r.life * 0.7);
      if (r.life <= 0) { r.mesh.material.dispose(); this.particleGroup.remove(r.mesh); this.mudRings.splice(i, 1); }
    }
  }

  _updateBalloons(dt) {
    for (let i = this.victoryBalloons.length - 1; i >= 0; i--) {
      const b = this.victoryBalloons[i];
      b.life -= dt; b.mesh.position.y += b.vy * dt;
      if (b.life <= 0) { b.mesh.material.dispose(); this.particleGroup.remove(b.mesh); this.victoryBalloons.splice(i, 1); }
    }
  }

  _pushHUD() {
    const rem = Math.max(0, this.modeCfg.surviveSec - this.elapsed);
    this.callbacks.onHUD({
      modeLabel: `Laser · ${this.modeCfg.label}`,
      modeId: this.modeId,
      elapsed: rem,
      escapesLeft: 1,
      maxEscapes: 1,
      doorsOpened: this.wavesDodged,
      safeDoorsLeft: 0,
      coinsEarned: this.coinsEarned,
      coinCombo: this.coinCombo,
      cameraView: this.cameraView,
      phase: this.phase,
      struggleProgress: 0,
      struggleTimeFrac: 0,
      dashReady: this.player.grounded,
      dashFrac: this.player.grounded ? 1 : 0.3,
      suggestSpace: !this.dashUsed,
      peekReady: false,
      peekActive: false,
      peekCooldown: 0,
      peekFrac: 0,
      cAbilityType: 'none',
      suggestC: false,
      bannerText: this.bannerTimer > 0 ? this.bannerText : '',
      bannerType: this.bannerType,
    });
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}
