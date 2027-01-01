import * as THREE from 'three';
import { createMudTexture, createGrassTexture, createHoneycombFloorTexture } from './textures.js';
import { createContestantModel, createCastleBackdrop } from './models.js';

export const STONES_MODES = {
  easy: { id: 'easy', label: 'Easy Mode', rows: 6, cols: 4, stoneR: 1.05, spacingZ: 3.1, sinkSpeed: 3.2, hintTint: true, clearCoins: 10 },
  medium: { id: 'medium', label: 'Medium Mode', rows: 8, cols: 4, stoneR: 0.92, spacingZ: 3.25, sinkSpeed: 4.5, hintTint: false, clearCoins: 20 },
  crazy: { id: 'crazy', label: 'Crazy Mode', rows: 10, cols: 4, stoneR: 0.84, spacingZ: 3.35, sinkSpeed: 6.0, hintTint: false, clearCoins: 35 },
};

function angleDiff(a, b) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * MAP 2: SKIPPING STONES (3D Mud Lake Crossing)
 * Sprint & jump across stepping stones over the mud lake!
 * Real rocks hold your weight; fake foam stones wobble & sink straight into the mud!
 */
export class SkippingStonesEngine {
  constructor(canvas, audio, callbacks, sharedRenderer = null) {
    this.canvas = canvas;
    this.audio = audio;
    this.callbacks = callbacks;
    this._sharedRenderer = sharedRenderer;

    this.running = false;
    this.phase = 'idle'; // 'playing' | 'mudLanded' | 'won' | 'lost'
    this.modeId = 'easy';
    this.modeCfg = STONES_MODES.easy;
    this.appearance = null;
    this.camSensitivity = 1.0;
    this.invertY = false;
    this.cameraView = 'tp';

    this.time = 0;
    this.elapsed = 0;
    this.coinsEarned = 0;
    this.coinCombo = 0;
    this.coinComboTimer = 0;
    this.rowsCleared = 0;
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
    this._vPivot = new THREE.Vector3();
    this._vTarget = new THREE.Vector3();
    this._vLook = new THREE.Vector3();

    this.stones = [];
    this.coins = [];
    this.particles = [];
    this.mudBlobs = [];
    this.mudRings = [];
    this.victoryBalloons = [];
    this.partyCannons = [];
    this.dizzyStars = null;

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
    this.scene.fog = new THREE.Fog(0x9cd6ff, 42, 115);
    this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 180);

    this.scene.add(new THREE.HemisphereLight(0xd9f2ff, 0x7a9955, 1.0));
    this.sun = new THREE.DirectionalLight(0xfff5dc, 1.55);
    this.sun.position.set(18, 34, 22);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(512, 512);
    this.sun.shadow.camera.left = -24;
    this.sun.shadow.camera.right = 24;
    this.sun.shadow.camera.top = 24;
    this.sun.shadow.camera.bottom = -24;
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
    const sharedG = new Set([this._particleGeo, this._mudBlobGeo, this._balloonGeo, this._coinGeo]);
    const sharedM = new Set([...this._particleMats.values(), ...this._mudBlobMats, this._coinMat]);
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
    const cfg = STONES_MODES[modeId] || STONES_MODES.easy;
    this.modeId = cfg.id;
    this.modeCfg = cfg;
    this.phase = 'playing';
    this.time = 0;
    this.elapsed = 0;
    this.coinsEarned = 0;
    this.coinCombo = 0;
    this.coinComboTimer = 0;
    this.rowsCleared = 0;
    this.dashUsed = false;
    this.screenShake = 0;
    this.camYaw = 0;
    this.camPitch = 0.36;

    this._disposeGroup(this.worldGroup);
    this._disposeGroup(this.particleGroup);
    this.stones = [];
    this.coins = [];
    this.particles = [];
    this.mudBlobs = [];
    this.mudRings = [];
    this.victoryBalloons = [];
    this.partyCannons = [];
    this.dizzyStars = null;

    this._buildLakeArena();

    const model = createContestantModel(this.appearance || undefined);
    this.worldGroup.add(model.root);
    this.player = {
      model,
      x: 0,
      y: 0,
      z: 3.2,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: Math.PI,
      speed: 0,
      grounded: true,
      coyoteTimer: 0,
      stride: 0,
      lastStepHalf: 0,
      jumpCooldown: 0,
    };
    model.root.position.set(0, 0, 3.2);
    this.camPos.set(0, 4.2, 8.2);
    this.camLook.set(0, 1.0, 0);

    this.audio.playStartGong();
    this.audio.startMusic();
    this._showBanner('SKIPPING STONES! Jump [SPACE] across the lake — avoid fake foam stones!', 4.0, 'cam');
    this.running = true;
    this._pushHUD();
  }

  _buildLakeArena() {
    const cfg = this.modeCfg;
    const lakeLen = cfg.rows * cfg.spacingZ + 4.5;
    this.finishZ = -lakeLen + 1.5;

    // Grass horizon
    const grass = new THREE.Mesh(
      new THREE.PlaneGeometry(240, 240),
      new THREE.MeshLambertMaterial({ map: this.textures.grass })
    );
    grass.rotation.x = -Math.PI / 2;
    grass.position.y = -0.62;
    this.worldGroup.add(grass);

    // Huge Glossy Mud Lake!
    const lake = new THREE.Mesh(
      new THREE.BoxGeometry(22, 0.3, lakeLen + 4),
      new THREE.MeshStandardMaterial({ map: this.textures.mud, roughness: 0.28, metalness: 0.14 })
    );
    lake.position.set(0, -0.45, -lakeLen / 2 + 1.5);
    lake.receiveShadow = true;
    this.worldGroup.add(lake);

    // Start Wooden Pier (z from +0.8 to +6.4)
    const startPier = new THREE.Mesh(
      new THREE.BoxGeometry(11.5, 0.65, 5.6),
      new THREE.MeshLambertMaterial({ map: this.textures.wood })
    );
    startPier.position.set(0, -0.325, 3.6);
    startPier.receiveShadow = true;
    this.worldGroup.add(startPier);

    // Victory Grass Land & Red Carpet at finishZ!
    const winLand = new THREE.Mesh(
      new THREE.BoxGeometry(14, 0.7, 10),
      new THREE.MeshLambertMaterial({ map: this.textures.grass })
    );
    winLand.position.set(0, -0.35, this.finishZ - 5.0);
    winLand.receiveShadow = true;
    this.worldGroup.add(winLand);

    const carpet = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.06, 6.5),
      new THREE.MeshLambertMaterial({ color: 0xe63232 })
    );
    carpet.position.set(0, 0.03, this.finishZ - 3.3);
    this.worldGroup.add(carpet);

    // 2 Party Popper Cannons flanking the Finish Line
    for (const side of [-1, 1]) {
      const cx = side * 3.0;
      const cz = this.finishZ - 0.6;
      const g = new THREE.Group();
      g.position.set(cx, 0, cz);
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

    // Generate Guaranteed-Solvable Rows of Stepping Stones (Solid Rock vs Fake Sinking Foam!)
    const stoneGeo = new THREE.CylinderGeometry(cfg.stoneR, cfg.stoneR * 1.12, 0.52, 10);
    const solidMat = new THREE.MeshLambertMaterial({ color: 0xc2bcb0 });
    const easySolidMat = new THREE.MeshLambertMaterial({ color: 0xb7c2b0 }); // subtle mossy hint in Easy!
    const fakeMat = new THREE.MeshLambertMaterial({ color: 0xc7bfb2 });

    let prevSafeCol = Math.floor(Math.random() * cfg.cols);
    const colSpacing = 2.85;

    for (let r = 0; r < cfg.rows; r++) {
      const z = -1.6 - r * cfg.spacingZ;
      // Pick 1 guaranteed adjacent safe stone + 1 extra random safe stone on Easy/Medium
      const adj = [prevSafeCol];
      if (prevSafeCol > 0) adj.push(prevSafeCol - 1);
      if (prevSafeCol < cfg.cols - 1) adj.push(prevSafeCol + 1);
      const mainSafe = adj[Math.floor(Math.random() * adj.length)];
      prevSafeCol = mainSafe;

      const safeSet = new Set([mainSafe]);
      if (cfg.id !== 'crazy') {
        const extra = Math.floor(Math.random() * cfg.cols);
        safeSet.add(extra);
      }

      for (let c = 0; c < cfg.cols; c++) {
        const x = (c - (cfg.cols - 1) / 2) * colSpacing + (Math.random() - 0.5) * 0.35;
        const isSolid = safeSet.has(c);
        const mat = isSolid ? (cfg.hintTint ? easySolidMat : solidMat) : fakeMat;
        const mesh = new THREE.Mesh(stoneGeo, mat);
        mesh.position.set(x, -0.24, z);
        mesh.receiveShadow = true;
        this.worldGroup.add(mesh);

        this.stones.push({
          mesh,
          x,
          z,
          baseY: -0.24,
          y: -0.24,
          radius: cfg.stoneR,
          isSolid,
          sinking: false,
          row: r,
          bobPhase: Math.random() * Math.PI * 2,
        });

        // Spawn spinning 3D Golden Coin on ~55% of solid stones!
        if (isSolid && Math.random() < 0.65) {
          const cm = new THREE.Mesh(this._coinGeo, this._coinMat);
          cm.position.set(x, 0.9, z);
          this.worldGroup.add(cm);
          this.coins.push({ mesh: cm, x, z, collected: false, phase: Math.random() * Math.PI * 2 });
        }
      }
    }

    this.worldGroup.add(createCastleBackdrop(24));
  }

  update(dt, input) {
    if (!this.running) return;
    this.time += dt;
    if (this.bannerTimer > 0) this.bannerTimer = Math.max(0, this.bannerTimer - dt);
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 15);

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
    if (this.phase === 'mudLanded') {
      this._updateMudLanded(dt);
      this._updateCamera(dt);
      return;
    }
    if (this.phase !== 'playing') return;

    this.elapsed += dt;
    this._updateStones(dt);
    this._updatePlayer(dt, input);
    this._updateCamera(dt);

    this._hudAccum += dt;
    if (this._hudAccum >= 0.06) {
      this._hudAccum = 0;
      this._pushHUD();
    }
  }

  _updateStones(dt) {
    for (const st of this.stones) {
      if (st.sinking) {
        st.y -= this.modeCfg.sinkSpeed * dt;
        st.mesh.position.y = st.y;
        st.mesh.rotation.x += dt * 3.8;
        st.mesh.rotation.z += dt * 2.4;
      } else if (!st.isSolid) {
        // Subtle foam bobbing on the mud surface
        st.mesh.position.y = st.baseY + Math.sin(this.time * 3.5 + st.bobPhase) * 0.035;
      }
    }
  }

  _updatePlayer(dt, input) {
    const p = this.player;
    if (p.jumpCooldown > 0) p.jumpCooldown = Math.max(0, p.jumpCooldown - dt);

    const fwdX = -Math.sin(this.camYaw);
    const fwdZ = -Math.cos(this.camYaw);
    const rightX = Math.cos(this.camYaw);
    const rightZ = -Math.sin(this.camYaw);
    const moveFwd = -input.moveY;
    const moveRight = input.moveX;
    const mag = Math.min(1, Math.hypot(moveRight, moveFwd));

    if (mag > 0.05) {
      let wx = fwdX * moveFwd + rightX * moveRight;
      let wz = fwdZ * moveFwd + rightZ * moveRight;
      const l = Math.hypot(wx, wz) || 1;
      wx /= l;
      wz /= l;
      const spd = p.grounded ? 6.0 : 5.4;
      const blend = 1 - Math.exp((p.grounded ? -14 : -7) * dt);
      p.vx += (wx * spd * mag - p.vx) * blend;
      p.vz += (wz * spd * mag - p.vz) * blend;
      p.yaw += angleDiff(p.yaw, Math.atan2(wx, wz)) * Math.min(1, dt * 14);
      if (Math.abs(moveRight) > 0.2) this.camYaw -= moveRight * dt * 1.1;
    } else if (p.grounded) {
      const stopB = 1 - Math.exp(-16 * dt);
      p.vx += (0 - p.vx) * stopB;
      p.vz += (0 - p.vz) * stopB;
    }

    p.speed = Math.hypot(p.vx, p.vz);

    // Crisp Jump with Coyote Time!
    if (p.grounded) p.coyoteTimer = 0.14;
    else p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);

    if (input.consumeDash() && p.coyoteTimer > 0 && p.jumpCooldown <= 0) {
      this.dashUsed = true;
      p.vy = 8.4;
      p.grounded = false;
      p.coyoteTimer = 0;
      p.jumpCooldown = 0.22;
      this.audio.playDash();
      this._spawnParticles(p.x, p.y + 0.1, p.z, 0xffffff, 7, 2.4);
    }
    input.consumePeek(); // clear unused C press

    // Gravity & Move
    p.vy -= 21.5 * dt;
    p.x = THREE.MathUtils.clamp(p.x + p.vx * dt, -9.2, 9.2);
    p.z = Math.min(6.0, p.z + p.vz * dt);
    p.y += p.vy * dt;

    // Ground support check: Start Pier, Victory Land, or Stepping Stones!
    let supportY = -10;
    let landedStone = null;
    if (p.z >= 0.7 && p.z <= 6.4 && Math.abs(p.x) <= 5.8) {
      supportY = 0;
    } else if (p.z <= this.finishZ) {
      supportY = 0;
    } else {
      for (const st of this.stones) {
        if (Math.hypot(p.x - st.x, p.z - st.z) <= st.radius + 0.28) {
          const topY = st.y + 0.26;
          if (topY > supportY && p.y >= topY - 0.55) {
            supportY = topY;
            landedStone = st;
          }
        }
      }
    }

    if (p.y <= supportY && p.vy <= 0 && supportY > -0.22) {
      p.y = supportY;
      p.vy = 0;
      p.grounded = true;
      if (landedStone) {
        this.rowsCleared = Math.max(this.rowsCleared, landedStone.row + 1);
        if (!landedStone.isSolid && !landedStone.sinking) {
          landedStone.sinking = true;
          this.audio.playBoingSkip();
          this.screenShake = 0.22;
          this._showBanner('FAKE FOAM STONE!! JUMP QUICK!!', 1.1, 'mud');
        }
      }
    } else {
      p.grounded = false;
    }

    // Check Victory Land!
    if (p.z <= this.finishZ - 0.4 && p.grounded) {
      this._triggerVictory();
      return;
    }

    // Check Fell into the Mud Lake!
    if (p.y < -0.28) {
      this._triggerMudSplat('SPLASH!! You stepped on a fake foam stone and plunged into the Mud Lake!');
      return;
    }

    // Animate Contestant
    const m = p.model;
    m.root.position.set(p.x, p.y, p.z);
    m.root.rotation.y = p.yaw;
    if (!p.grounded) {
      m.body.rotation.x = 0.22;
      m.armL.shoulder.rotation.x = -2.1;
      m.armR.shoulder.rotation.x = -2.1;
      m.legL.hip.rotation.x = -0.55;
      m.legR.hip.rotation.x = 0.45;
    } else {
      m.body.rotation.x = 0;
      const runF = Math.min(1, p.speed / 5.5);
      p.stride += (p.speed * dt) / 0.9;
      const s = Math.sin(p.stride);
      m.body.position.y = Math.abs(Math.cos(p.stride)) * 0.12 * runF;
      m.legL.hip.rotation.x = s * 0.9 * runF;
      m.legR.hip.rotation.x = -s * 0.9 * runF;
      m.armL.shoulder.rotation.x = -s * 0.95 * runF;
      m.armR.shoulder.rotation.x = s * 0.95 * runF;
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
    p.model.root.visible = true;
    p.model.root.position.set(p.x, p.y, p.z);
    p.model.body.rotation.set(Math.PI, 0, 0.08);
    p.model.body.position.y = 0;

    this._spawnMudBlobs(p.x, -0.1, p.z, 32, 6.5);
    this._spawnParticles(p.x, 0.5, p.z, 0xffe047, 14, 4.5);
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.35, 0.7, 20),
        new THREE.MeshBasicMaterial({ color: 0x6b3e1b, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(p.x, -0.28, p.z);
      this.particleGroup.add(ring);
      this.mudRings.push({ mesh: ring, scale: 1, speed: 3.8 + i * 1.8, life: 1.3 });
    }
    this._showBanner('SPLAT!! FACE-FIRST IN THE MUD LAKE!', 1.8, 'mud');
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
        gameId: 'stones',
        modeId: this.modeId,
        modeLabel: this.modeCfg.label,
        time: this.elapsed.toFixed(1),
        doorsOpened: this.rowsCleared,
        coinsEarned: this.coinsEarned,
        reason: this.mudReason,
      });
    }
  }

  _triggerVictory() {
    this.phase = 'won';
    const clearBonus = this.modeCfg.clearCoins + (this.elapsed < 16 ? 10 : 0);
    this.coinsEarned += clearBonus;
    this.audio.stopMusic();
    this.audio.playVictoryFanfare();
    this.screenShake = 0.24;
    this._firePartyPoppers();
    this._showBanner(`LAKE CROSSED!! +${clearBonus} CLEAR COINS!`, 3.5, 'win');
    this._pendingTimeouts.push(
      setTimeout(() => {
        if (this.phase !== 'won') return;
        this.callbacks.onRoundEnd({
          won: true,
          gameId: 'stones',
          modeId: this.modeId,
          modeLabel: this.modeCfg.label,
          time: this.elapsed.toFixed(1),
          doorsOpened: this.rowsCleared,
          coinsEarned: this.coinsEarned,
          reason: `You leaped across the Mud Lake in ${this.modeCfg.label}!`,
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
      for (const col of colors) this._spawnParticles(c.x, 1.0, c.z, col, 6, 6.5);
      for (let i = 0; i < 4; i++) {
        const b = new THREE.Mesh(
          this._balloonGeo,
          new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.2 })
        );
        b.position.set(c.x + (Math.random() - 0.5) * 1.2, 1.1, c.z);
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
      const eyeY = p.y + 1.5;
      this.camera.position.set(p.x + shakeX * 0.4, eyeY + shakeY * 0.4, p.z);
      this.camera.lookAt(p.x - Math.sin(this.camYaw) * 6, eyeY - (this.camPitch - 0.34) * 3.5, p.z - Math.cos(this.camYaw) * 6);
      return;
    }

    const dist = this.phase === 'mudLanded' ? 4.8 : 5.6;
    const h = this.phase === 'mudLanded' ? 2.6 : 3.2;
    this._vTarget.set(p.x + Math.sin(this.camYaw) * dist + shakeX, Math.max(1.2, p.y + h) + shakeY, p.z + Math.cos(this.camYaw) * dist);
    this._vLook.set(p.x, Math.max(0.4, p.y + 1.0), p.z - 1.2);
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
      cn.mesh.position.y = 0.9 + Math.sin(this.time * 4 + cn.phase) * 0.14;
      if (this.phase === 'playing' && p && Math.hypot(p.x - cn.x, p.z - cn.z) < 1.05 && Math.abs(p.y - 0.5) < 1.6) {
        cn.collected = true;
        cn.mesh.visible = false;
        this.coinCombo = Math.min(3, this.coinCombo + 1);
        this.coinComboTimer = 3.5;
        this.coinsEarned += this.coinCombo;
        this.audio.playCoinPickup(this.coinCombo);
        this._spawnParticles(cn.x, 1.0, cn.z, 0xffd238, 6, 3.0);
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
      modeLabel: `Stones · ${this.modeCfg.label}`,
      modeId: this.modeId,
      elapsed: this.elapsed,
      escapesLeft: 1,
      maxEscapes: 1,
      doorsOpened: this.rowsCleared,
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
