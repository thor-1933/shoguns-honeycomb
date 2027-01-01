import * as THREE from 'three';
import { createMudTexture, createGrassTexture, createHoneycombFloorTexture } from './textures.js';
import { createContestantModel, createGuardModel, createCastleBackdrop } from './models.js';

export const BRIDGE_MODES = {
  easy: { id: 'easy', label: 'Easy Mode', bridgeLen: 34, bridgeW: 3.2, swayAmp: 0.08, fireInterval: 1.45, ballSpeed: 10.5, clearCoins: 10 },
  medium: { id: 'medium', label: 'Medium Mode', bridgeLen: 42, bridgeW: 2.65, swayAmp: 0.13, fireInterval: 1.05, ballSpeed: 12.8, clearCoins: 20 },
  crazy: { id: 'crazy', label: 'Crazy Mode', bridgeLen: 50, bridgeW: 2.25, swayAmp: 0.18, fireInterval: 0.72, ballSpeed: 15.2, clearCoins: 35 },
};

function angleDiff(a, b) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * MAP 3: BRIDGE BLITZ (3D Swaying Mud Bridge)
 * Sprint across a swaying suspension bridge over the Mud Canyon while watchtower Guards
 * fire giant golden & crimson foam cannonballs across your path!
 */
export class BridgeBlitzEngine {
  constructor(canvas, audio, callbacks, sharedRenderer = null) {
    this.canvas = canvas;
    this.audio = audio;
    this.callbacks = callbacks;
    this._sharedRenderer = sharedRenderer;

    this.running = false;
    this.phase = 'idle'; // 'playing' | 'knocked' | 'mudLanded' | 'won' | 'lost'
    this.modeId = 'easy';
    this.modeCfg = BRIDGE_MODES.easy;
    this.appearance = null;
    this.camSensitivity = 1.0;
    this.invertY = false;
    this.cameraView = 'tp';

    this.time = 0;
    this.elapsed = 0;
    this.coinsEarned = 0;
    this.coinCombo = 0;
    this.coinComboTimer = 0;
    this.dashUsed = false;
    this.fireTimer = 0;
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

    this.bridgeGroup = null;
    this.cannonballs = [];
    this.coins = [];
    this.particles = [];
    this.mudBlobs = [];
    this.mudRings = [];
    this.victoryBalloons = [];
    this.partyCannons = [];

    this._particleGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
    this._particleMats = new Map();
    this._mudBlobGeo = new THREE.SphereGeometry(1, 8, 6);
    this._mudBlobMats = [0x4a2810, 0x5e3415, 0x73431e].map(
      (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.14, metalness: 0.08 })
    );
    this._ballGeo = new THREE.SphereGeometry(0.58, 12, 10);
    this._ballMats = [
      new THREE.MeshStandardMaterial({ color: 0xffbe26, roughness: 0.25, metalness: 0.2 }),
      new THREE.MeshStandardMaterial({ color: 0xe63232, roughness: 0.25, metalness: 0.15 }),
    ];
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

    this._initThree();
    this.resize();
  }

  _initThree() {
    if (this._sharedRenderer) {
      this.renderer = this._sharedRenderer;
    } else {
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
    }

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x7ac7ff);
    this.scene.fog = new THREE.Fog(0x9cd6ff, 46, 130);
    this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 190);

    this.scene.add(new THREE.HemisphereLight(0xd9f2ff, 0x7a9955, 1.0));
    this.sun = new THREE.DirectionalLight(0xfff5dc, 1.55);
    this.sun.position.set(18, 34, 22);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(512, 512);
    this.scene.add(this.sun);

    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);
    this.particleGroup = new THREE.Group();
    this.scene.add(this.particleGroup);

    this.textures = {
      mud: createMudTexture(),
      grass: createGrassTexture(),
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
    const sharedG = new Set([this._particleGeo, this._mudBlobGeo, this._ballGeo, this._balloonGeo, this._coinGeo]);
    const sharedM = new Set([...this._particleMats.values(), ...this._mudBlobMats, ...this._ballMats, this._coinMat]);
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
    const cfg = BRIDGE_MODES[modeId] || BRIDGE_MODES.easy;
    this.modeId = cfg.id;
    this.modeCfg = cfg;
    this.phase = 'playing';
    this.time = 0;
    this.elapsed = 0;
    this.coinsEarned = 0;
    this.coinCombo = 0;
    this.coinComboTimer = 0;
    this.dashUsed = false;
    this.fireTimer = 0.7;
    this.screenShake = 0;
    this.camYaw = 0;
    this.camPitch = 0.34;

    this._disposeGroup(this.worldGroup);
    this._disposeGroup(this.particleGroup);
    this.cannonballs = [];
    this.coins = [];
    this.particles = [];
    this.mudBlobs = [];
    this.mudRings = [];
    this.victoryBalloons = [];
    this.partyCannons = [];

    this._buildBridgeArena();

    const model = createContestantModel(this.appearance || undefined);
    this.worldGroup.add(model.root);
    this.player = {
      model,
      x: 0,
      y: 2.2,
      z: 2.5,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: Math.PI,
      speed: 0,
      dashTimer: 0,
      dashCooldown: 0,
      dashDirX: 0,
      dashDirZ: -1,
      stride: 0,
    };
    model.root.position.set(0, 2.2, 2.5);
    this.camPos.set(0, 5.4, 7.6);
    this.camLook.set(0, 2.8, -2);

    this.audio.playStartGong();
    this.audio.startMusic();
    this._showBanner('BRIDGE BLITZ! Sprint across & Dive-Roll [SPACE] past the cannonballs!', 4.0, 'alert');
    this.running = true;
    this._pushHUD();
  }

  _buildBridgeArena() {
    const cfg = this.modeCfg;
    this.bridgeY = 2.2;
    this.finishZ = -cfg.bridgeLen;

    // Deep Mud Canyon floor at y = -0.45
    const mudFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(240, 240),
      new THREE.MeshStandardMaterial({ map: this.textures.mud, roughness: 0.3, metalness: 0.12 })
    );
    mudFloor.rotation.x = -Math.PI / 2;
    mudFloor.position.y = -0.45;
    this.worldGroup.add(mudFloor);

    // Start Cliff Terrace
    const startCliff = new THREE.Mesh(
      new THREE.BoxGeometry(14, 2.8, 7),
      new THREE.MeshLambertMaterial({ map: this.textures.grass })
    );
    startCliff.position.set(0, 0.8, 3.5);
    this.worldGroup.add(startCliff);

    // Victory Grass Cliff & Red Carpet!
    const winCliff = new THREE.Mesh(
      new THREE.BoxGeometry(14, 2.8, 10),
      new THREE.MeshLambertMaterial({ map: this.textures.grass })
    );
    winCliff.position.set(0, 0.8, this.finishZ - 5.0);
    this.worldGroup.add(winCliff);

    const carpet = new THREE.Mesh(
      new THREE.BoxGeometry(3.0, 0.06, 6.4),
      new THREE.MeshLambertMaterial({ color: 0xe63232 })
    );
    carpet.position.set(0, this.bridgeY + 0.03, this.finishZ - 3.2);
    this.worldGroup.add(carpet);

    // 2 Party Popper Cannons at Victory Cliff
    for (const side of [-1, 1]) {
      const cx = side * 2.8;
      const cz = this.finishZ - 0.8;
      const g = new THREE.Group();
      g.position.set(cx, this.bridgeY, cz);
      const barrel = new THREE.Mesh(
        new THREE.ConeGeometry(0.32, 0.95, 10),
        new THREE.MeshStandardMaterial({ color: side === -1 ? 0xff3b5c : 0x2d8cff, roughness: 0.3 })
      );
      barrel.position.y = 0.52;
      barrel.rotation.z = side * 0.32;
      g.add(barrel);
      this.worldGroup.add(g);
      this.partyCannons.push({ x: cx, z: cz });
    }

    // Swaying Wooden Suspension Bridge!
    this.bridgeGroup = new THREE.Group();
    this.bridgeGroup.position.set(0, this.bridgeY, 0);
    this.worldGroup.add(this.bridgeGroup);

    const plankMat = new THREE.MeshLambertMaterial({ map: this.textures.wood });
    const ropeMat = new THREE.MeshLambertMaterial({ color: 0xd9a05b });
    const postMat = new THREE.MeshLambertMaterial({ color: 0x7a3e1a });

    const deck = new THREE.Mesh(new THREE.BoxGeometry(cfg.bridgeW, 0.24, cfg.bridgeLen + 0.6), plankMat);
    deck.position.set(0, -0.12, -cfg.bridgeLen / 2);
    deck.receiveShadow = true;
    this.bridgeGroup.add(deck);

    // Side Suspension Ropes & Posts
    for (const side of [-1, 1]) {
      const rx = side * (cfg.bridgeW / 2 + 0.08);
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, cfg.bridgeLen, 6), ropeMat);
      rail.rotation.x = Math.PI / 2;
      rail.position.set(rx, 0.85, -cfg.bridgeLen / 2);
      this.bridgeGroup.add(rail);

      for (let z = 0; z >= -cfg.bridgeLen; z -= 6.5) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.15, 0.16), postMat);
        post.position.set(rx, 0.45, z);
        this.bridgeGroup.add(post);
      }
    }

    // Flanking Wooden Watchtowers with Emerald Samurai Guards firing cannonballs!
    const towerMat = new THREE.MeshLambertMaterial({ color: 0x6b3818 });
    this.towers = [];
    for (let z = -6; z > -cfg.bridgeLen + 3; z -= 9) {
      for (const side of [-1, 1]) {
        const tx = side * 9.5;
        const tower = new THREE.Mesh(new THREE.BoxGeometry(2.4, 5.2, 2.4), towerMat);
        tower.position.set(tx, 2.0, z);
        this.worldGroup.add(tower);

        const guard = createGuardModel();
        guard.root.position.set(tx, 4.6, z);
        guard.root.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
        this.worldGroup.add(guard.root);
        this.towers.push({ x: tx, z, side });
      }
    }

    // Golden Coins lined along the bridge!
    for (let z = -4; z > this.finishZ + 2; z -= 4.2) {
      const cx = (Math.random() - 0.5) * (cfg.bridgeW * 0.7);
      const cm = new THREE.Mesh(this._coinGeo, this._coinMat);
      cm.position.set(cx, this.bridgeY + 0.9, z);
      this.worldGroup.add(cm);
      this.coins.push({ mesh: cm, x: cx, z, collected: false, phase: Math.random() * Math.PI * 2 });
    }

    this.worldGroup.add(createCastleBackdrop(34));
  }

  _fireCannonball() {
    if (!this.player) return;
    const side = Math.random() < 0.5 ? -1 : 1;
    // Aim ahead of the player's Z position so they have to dodge!
    const targetZ = THREE.MathUtils.clamp(
      this.player.z - 2.5 - Math.random() * 7.5,
      this.finishZ + 2.5,
      -2.0
    );
    const startX = side * 9.0;
    const vx = -side * this.modeCfg.ballSpeed;

    const mesh = new THREE.Mesh(this._ballGeo, this._ballMats[Math.floor(Math.random() * 2)]);
    mesh.position.set(startX, this.bridgeY + 1.15, targetZ);
    this.particleGroup.add(mesh);

    // Warning ring on the bridge right where the ball will cross!
    const warn = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.75, 16),
      new THREE.MeshBasicMaterial({ color: 0xff3b3b, side: THREE.DoubleSide, transparent: true, opacity: 0.8 })
    );
    warn.rotation.x = -Math.PI / 2;
    warn.position.set(0, this.bridgeY + 0.04, targetZ);
    this.particleGroup.add(warn);

    this.audio.playWhack();
    this.cannonballs.push({ mesh, warn, x: startX, y: this.bridgeY + 1.15, z: targetZ, vx, life: 2.2 });
  }

  update(dt, input) {
    if (!this.running) return;
    this.time += dt;
    if (this.bannerTimer > 0) this.bannerTimer = Math.max(0, this.bannerTimer - dt);
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 15);

    if (this.bridgeGroup) {
      this.bridgeGroup.rotation.z = Math.sin(this.time * 1.8) * this.modeCfg.swayAmp;
    }

    this._updateParticles(dt);
    this._updateMudBlobs(dt);
    this._updateMudRings(dt);
    this._updateBalloons(dt);
    this._updateCoins(dt);

    if (this.phase === 'won') {
      this._animateVictory(dt);
      this._updateCamera(dt);
      return;
    }
    if (this.phase === 'knocked') {
      this._updateKnocked(dt);
      this._updateCamera(dt);
      return;
    }
    if (this.phase === 'mudLanded') {
      this._updateMudLanded(dt);
      this._updateCamera(dt);
      return;
    }
    if (this.phase !== 'playing') return;

    this.elapsed += dt;
    this.fireTimer -= dt;
    if (this.fireTimer <= 0) {
      this.fireTimer = this.modeCfg.fireInterval * (0.8 + Math.random() * 0.4);
      this._fireCannonball();
    }

    this._updateCannonballs(dt);
    this._updatePlayer(dt, input);
    this._updateCamera(dt);

    this._hudAccum += dt;
    if (this._hudAccum >= 0.06) {
      this._hudAccum = 0;
      this._pushHUD();
    }
  }

  _updateCannonballs(dt) {
    const p = this.player;
    for (let i = this.cannonballs.length - 1; i >= 0; i--) {
      const b = this.cannonballs[i];
      b.life -= dt;
      b.x += b.vx * dt;
      b.mesh.position.set(b.x, b.y, b.z);
      b.mesh.rotation.z -= b.vx * dt * 1.2;

      // Hit check with Contestant (Dive-Roll ducks under / grants brief dodge!)
      if (this.phase === 'playing' && p && p.dashTimer <= 0.1) {
        const d = Math.hypot(p.x - b.x, p.z - b.z);
        if (d < 0.88) {
          this._triggerKnockOff(Math.sign(b.vx) || 1);
          return;
        }
      }

      if (b.life <= 0 || Math.abs(b.x) > 13) {
        this.particleGroup.remove(b.mesh);
        b.warn.material.dispose();
        this.particleGroup.remove(b.warn);
        this.cannonballs.splice(i, 1);
      }
    }
  }

  _updatePlayer(dt, input) {
    const p = this.player;
    if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);

    const fwdX = -Math.sin(this.camYaw);
    const fwdZ = -Math.cos(this.camYaw);
    const rightX = Math.cos(this.camYaw);
    const rightZ = -Math.sin(this.camYaw);
    const moveFwd = -input.moveY;
    const moveRight = input.moveX;
    const mag = Math.min(1, Math.hypot(moveRight, moveFwd));

    if (input.consumeDash() && p.dashCooldown <= 0 && p.dashTimer <= 0) {
      this.dashUsed = true;
      p.dashTimer = 0.36;
      p.dashCooldown = 2.0;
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
      this._spawnParticles(p.x, p.y + 0.2, p.z, 0xffffff, 7, 2.5);
    }
    input.consumePeek();

    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      p.vx = p.dashDirX * 10.4;
      p.vz = p.dashDirZ * 10.4;
    } else if (mag > 0.05) {
      let wx = fwdX * moveFwd + rightX * moveRight;
      let wz = fwdZ * moveFwd + rightZ * moveRight;
      const l = Math.hypot(wx, wz) || 1;
      wx /= l;
      wz /= l;
      const blend = 1 - Math.exp(-15 * dt);
      p.vx += (wx * 6.3 * mag - p.vx) * blend;
      p.vz += (wz * 6.3 * mag - p.vz) * blend;
      p.yaw += angleDiff(p.yaw, Math.atan2(wx, wz)) * Math.min(1, dt * 14);
    } else {
      const stopB = 1 - Math.exp(-18 * dt);
      p.vx += (0 - p.vx) * stopB;
      p.vz += (0 - p.vz) * stopB;
    }

    p.x += p.vx * dt;
    p.z = Math.min(5.5, p.z + p.vz * dt);
    p.speed = Math.hypot(p.vx, p.vz);

    // Check if fell off the narrow bridge edge!
    const onStartOrEnd = p.z >= 0.0 || p.z <= this.finishZ;
    const halfW = onStartOrEnd ? 6.5 : this.modeCfg.bridgeW / 2 + 0.15;
    if (Math.abs(p.x) > halfW) {
      this._triggerKnockOff(Math.sign(p.x) || 1);
      return;
    }

    // Check Victory Cliff!
    if (p.z <= this.finishZ - 0.5) {
      this._triggerVictory();
      return;
    }

    // Animate Contestant
    const m = p.model;
    m.root.position.set(p.x, p.y, p.z);
    m.root.rotation.y = p.yaw;
    if (p.dashTimer > 0) {
      const u = 1 - p.dashTimer / 0.36;
      m.body.rotation.x = u * Math.PI * 2;
      m.body.position.y = Math.sin(u * Math.PI) * 0.5;
    } else {
      m.body.rotation.x = 0;
      const runF = Math.min(1, p.speed / 6.0);
      p.stride += (p.speed * dt) / 0.9;
      const s = Math.sin(p.stride);
      m.body.position.y = Math.abs(Math.cos(p.stride)) * 0.12 * runF;
      m.legL.hip.rotation.x = s * 0.9 * runF;
      m.legR.hip.rotation.x = -s * 0.9 * runF;
      m.armL.shoulder.rotation.x = -s * 0.95 * runF;
      m.armR.shoulder.rotation.x = s * 0.95 * runF;
    }
  }

  _triggerKnockOff(dirX) {
    const p = this.player;
    this.phase = 'knocked';
    p.vx = dirX * 7.2;
    p.vy = 5.4;
    p.vz = 0;
    p.model.root.visible = true;
    this.audio.playBoingSkip();
    this.audio.playTossLaunch();
    this.screenShake = 0.45;
    this._spawnParticles(p.x, p.y + 0.8, p.z, 0xffe047, 14, 5.0);
    this._showBanner('BOING!! KNOCKED OFF THE BRIDGE!!', 1.6, 'spin');
  }

  _updateKnocked(dt) {
    const p = this.player;
    p.vy -= 18 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.model.root.position.set(p.x, p.y, p.z);
    p.model.body.rotation.x += dt * 14;
    p.model.body.rotation.z += dt * 10;
    if (p.y <= -0.25) {
      this._triggerMudSplat('A giant foam cannonball sent you flying off the bridge into the Mud Canyon!');
    }
  }

  _triggerMudSplat(reason) {
    const p = this.player;
    this.phase = 'mudLanded';
    this.mudTimer = 1.9;
    this.mudReason = reason;
    this.audio.stopMusic();
    this.audio.playMudSplash();
    this.screenShake = 0.55;
    if (this.callbacks.onMudLensSplat) this.callbacks.onMudLensSplat();

    p.y = 0.78;
    p.model.root.position.set(p.x, p.y, p.z);
    p.model.body.rotation.set(Math.PI, 0, 0.08);
    p.model.body.position.y = 0;
    this._spawnMudBlobs(p.x, -0.1, p.z, 32, 6.5);
    this._spawnParticles(p.x, 0.5, p.z, 0xffe047, 14, 4.5);
    this._showBanner('SPLAT!! FACE-FIRST IN THE MUD CANYON!', 1.8, 'mud');
  }

  _updateMudLanded(dt) {
    const p = this.player;
    this.mudTimer -= dt;
    p.model.legL.hip.rotation.x = Math.sin(this.time * 28) * 0.95;
    p.model.legR.hip.rotation.x = -Math.sin(this.time * 28) * 0.95;
    if (this.mudTimer <= 0) {
      this.phase = 'lost';
      this.callbacks.onRoundEnd({
        won: false,
        gameId: 'bridge',
        modeId: this.modeId,
        modeLabel: this.modeCfg.label,
        time: this.elapsed.toFixed(1),
        doorsOpened: Math.max(0, Math.round(-p.z)),
        coinsEarned: this.coinsEarned,
        reason: this.mudReason,
      });
    }
  }

  _triggerVictory() {
    this.phase = 'won';
    const clearBonus = this.modeCfg.clearCoins + (this.elapsed < 12 ? 10 : 0);
    this.coinsEarned += clearBonus;
    this.audio.stopMusic();
    this.audio.playVictoryFanfare();
    this.screenShake = 0.24;
    this._firePartyPoppers();
    this._showBanner(`BRIDGE CLEARED!! +${clearBonus} CLEAR COINS!`, 3.5, 'win');
    this._pendingTimeouts.push(
      setTimeout(() => {
        if (this.phase !== 'won') return;
        this.callbacks.onRoundEnd({
          won: true,
          gameId: 'bridge',
          modeId: this.modeId,
          modeLabel: this.modeCfg.label,
          time: this.elapsed.toFixed(1),
          doorsOpened: this.modeCfg.bridgeLen,
          coinsEarned: this.coinsEarned,
          reason: `You survived the cannonball barrage on ${this.modeCfg.label}!`,
        });
      }, 2000)
    );
  }

  _animateVictory(dt) {
    const p = this.player;
    p.model.root.visible = true;
    p.model.root.rotation.y += dt * 3.2;
    p.model.body.position.y = Math.abs(Math.sin(this.time * 9)) * 0.6;
    p.model.armL.shoulder.rotation.x = -2.6;
    p.model.armR.shoulder.rotation.x = -2.6;
  }

  _firePartyPoppers() {
    const colors = [0xff3b5c, 0xffd238, 0x2d8cff, 0x22c55e, 0xff6bd6];
    for (const c of this.partyCannons) {
      for (const col of colors) this._spawnParticles(c.x, this.bridgeY + 1.0, c.z, col, 6, 6.5);
      for (let i = 0; i < 4; i++) {
        const b = new THREE.Mesh(
          this._balloonGeo,
          new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.2 })
        );
        b.position.set(c.x + (Math.random() - 0.5) * 1.2, this.bridgeY + 1.1, c.z);
        this.particleGroup.add(b);
        this.victoryBalloons.push({ mesh: b, vy: 2.3 + Math.random() * 1.4, life: 3.0 });
      }
    }
  }

  _updateCamera(dt) {
    const p = this.player;
    if (!p) return;
    const shakeX = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake : 0;
    const shakeY = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake : 0;

    const useFP = this.cameraView === 'fp' && this.phase === 'playing';
    p.model.root.visible = !useFP;
    if (useFP) {
      const eyeY = p.y + 1.48;
      this.camera.position.set(p.x + shakeX * 0.4, eyeY + shakeY * 0.4, p.z);
      this.camera.lookAt(p.x - Math.sin(this.camYaw) * 6, eyeY - (this.camPitch - 0.34) * 3.2, p.z - Math.cos(this.camYaw) * 6);
      return;
    }

    const dist = this.phase === 'mudLanded' ? 5.0 : 5.4;
    const h = this.phase === 'mudLanded' ? 2.6 : 3.0;
    this._vTarget.set(p.x + Math.sin(this.camYaw) * dist + shakeX, p.y + h + shakeY, p.z + Math.cos(this.camYaw) * dist);
    this._vLook.set(p.x, p.y + 1.0, p.z - 2.0);
    const b = 1 - Math.exp(-10 * dt);
    this.camPos.lerp(this._vTarget, b);
    this.camLook.lerp(this._vLook, b);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  _updateCoins(dt) {
    if (this.coinComboTimer > 0) {
      this.coinComboTimer = Math.max(0, this.coinComboTimer - dt);
      if (this.coinComboTimer <= 0) this.coinCombo = 0;
    }
    const p = this.player;
    for (const cn of this.coins) {
      if (cn.collected) continue;
      cn.mesh.rotation.y += dt * 3.2;
      cn.mesh.position.y = this.bridgeY + 0.9 + Math.sin(this.time * 4 + cn.phase) * 0.14;
      if (this.phase === 'playing' && p && Math.hypot(p.x - cn.x, p.z - cn.z) < 1.05) {
        cn.collected = true;
        cn.mesh.visible = false;
        this.coinCombo = Math.min(3, this.coinCombo + 1);
        this.coinComboTimer = 3.5;
        this.coinsEarned += this.coinCombo;
        this.audio.playCoinPickup(this.coinCombo);
        this._spawnParticles(cn.x, this.bridgeY + 1.0, cn.z, 0xffd238, 6, 3.0);
      }
    }
  }

  _spawnParticles(x, y, z, color, count, speed) {
    let mat = this._particleMats.get(color);
    if (!mat) { mat = new THREE.MeshBasicMaterial({ color }); this._particleMats.set(color, mat); }
    for (let i = 0; i < Math.min(count, Math.max(0, 120 - this.particles.length)); i++) {
      const mesh = new THREE.Mesh(this._particleGeo, mat);
      mesh.position.set(x, y, z);
      this.particleGroup.add(mesh);
      const a = Math.random() * Math.PI * 2;
      const sp = (0.4 + Math.random() * 0.8) * speed;
      this.particles.push({ mesh, vx: Math.cos(a) * sp, vy: 2.2 + Math.random() * 3.5, vz: Math.sin(a) * sp, life: 0.7 });
    }
  }

  _spawnMudBlobs(x, y, z, count, speed) {
    for (let i = 0; i < count; i++) {
      const r = 0.08 + Math.random() * 0.16;
      const mesh = new THREE.Mesh(this._mudBlobGeo, this._mudBlobMats[i % this._mudBlobMats.length]);
      mesh.scale.setScalar(r);
      mesh.position.set(x, y, z);
      this.particleGroup.add(mesh);
      const a = Math.random() * Math.PI * 2;
      const sp = (0.35 + Math.random() * 0.85) * speed;
      this.mudBlobs.push({ mesh, vx: Math.cos(a) * sp, vy: 3.4 + Math.random() * 4.5, vz: Math.sin(a) * sp, life: 1.0 });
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
    this.callbacks.onHUD({
      modeLabel: `Bridge · ${this.modeCfg.label}`,
      modeId: this.modeId,
      elapsed: this.elapsed,
      escapesLeft: 1,
      maxEscapes: 1,
      doorsOpened: Math.max(0, Math.round(-this.player.z)),
      safeDoorsLeft: 0,
      coinsEarned: this.coinsEarned,
      coinCombo: this.coinCombo,
      cameraView: this.cameraView,
      phase: this.phase,
      struggleProgress: 0,
      struggleTimeFrac: 0,
      dashReady: this.player.dashCooldown <= 0,
      dashFrac: Math.max(0, Math.min(1, 1 - this.player.dashCooldown / 2.0)),
      suggestSpace: !this.dashUsed && this.player.dashCooldown <= 0,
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
