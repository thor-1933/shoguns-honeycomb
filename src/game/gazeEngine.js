import * as THREE from 'three';
import { createMudTexture, createGrassTexture, createHoneycombFloorTexture } from './textures.js';
import { createContestantModel, createCastleBackdrop } from './models.js';

export const GAZE_MODES = {
  easy: { id: 'easy', label: 'Easy Mode', courseLen: 34, warnTime: 0.85, greenMin: 2.2, greenMax: 3.4, redMin: 1.5, redMax: 2.1, moveTol: 0.55, clearCoins: 15 },
  medium: { id: 'medium', label: 'Medium Mode', courseLen: 44, warnTime: 0.62, greenMin: 1.6, greenMax: 2.7, redMin: 1.4, redMax: 2.2, moveTol: 0.38, clearCoins: 25 },
  crazy: { id: 'crazy', label: 'Crazy Mode', courseLen: 54, warnTime: 0.45, greenMin: 1.1, greenMax: 2.2, redMin: 1.3, redMax: 2.3, moveTol: 0.25, clearCoins: 40 },
};

function angleDiff(a, b) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * MAP 2: SHOGUN'S GAZE (Daruma Freeze — 3D Courtyard Sprint)
 * Sprint toward the Giant Mechanical Shogun Statue while its back is turned.
 * When the gong rings and its eyes glow LASER RED — FREEZE!
 * Move even an inch during RED and the Shogun's shoulder foam cannon blasts you into the mud!
 */
export class ShogunsGazeEngine {
  constructor(canvas, audio, callbacks, sharedRenderer = null) {
    this.canvas = canvas;
    this.audio = audio;
    this.callbacks = callbacks;
    this._sharedRenderer = sharedRenderer;

    this.running = false;
    this.phase = 'idle'; // 'playing' | 'blasted' | 'mudLanded' | 'won' | 'lost'
    this.modeId = 'easy';
    this.modeCfg = GAZE_MODES.easy;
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
    this.screenShake = 0;
    this.bannerText = '';
    this.bannerType = 'alert';
    this.bannerTimer = 0;
    this._hudAccum = 0;
    this._pendingTimeouts = [];

    // Gaze state machine: 'green' | 'warn' | 'red'
    this.gazeState = 'green';
    this.gazeTimer = 2.6;
    this.redGrace = 0;
    this.statueHead = null;
    this.eyeMeshes = [];
    this.laserBeams = [];
    this.signalOrb = null;
    this.cannonBall = null;

    this.camYaw = 0;
    this.camPitch = 0.30;
    this.camPos = new THREE.Vector3();
    this.camLook = new THREE.Vector3();
    this._vTarget = new THREE.Vector3();
    this._vLook = new THREE.Vector3();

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
      this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.12;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.0));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFShadowMap;
    }

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x7ac7ff);
    this.scene.fog = new THREE.Fog(0x9cd6ff, 48, 135);
    this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 195);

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
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * this.camSensitivity * (this.invertY ? -1 : 1), 0.14, 0.82);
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
    const cfg = GAZE_MODES[modeId] || GAZE_MODES.easy;
    this.modeId = cfg.id;
    this.modeCfg = cfg;
    this.phase = 'playing';
    this.time = 0;
    this.elapsed = 0;
    this.coinsEarned = 0;
    this.coinCombo = 0;
    this.coinComboTimer = 0;
    this.dashUsed = false;
    this.screenShake = 0;
    this.camYaw = 0;
    this.camPitch = 0.28;
    this.gazeState = 'green';
    this.gazeTimer = 2.6;
    this.redGrace = 0;

    this._disposeGroup(this.worldGroup);
    this._disposeGroup(this.particleGroup);
    this.coins = [];
    this.particles = [];
    this.mudBlobs = [];
    this.mudRings = [];
    this.victoryBalloons = [];
    this.partyCannons = [];
    this.eyeMeshes = [];
    this.laserBeams = [];
    this.cannonBall = null;

    this._buildCourtyardArena();

    const model = createContestantModel(this.appearance || undefined);
    this.worldGroup.add(model.root);
    this.player = {
      model,
      x: 0,
      y: 0,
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
    };
    model.root.position.set(0, 0, 2.5);

    this.camPos.set(0, 3.6, 8.8);
    this.camLook.set(0, 1.8, -6);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    this.running = true;
    this.audio.unlock();
    this.audio.playStartWhistle();
    this.audio.startMusic(false);
    this._showBanner('GREEN LIGHT — SPRINT! FREEZE ON RED!!', 2.8, 'escape');
    this._pushHUD();
  }

  _buildCourtyardArena() {
    const cfg = this.modeCfg;
    const len = cfg.courseLen;
    this.finishZ = -len;

    // Vast mud pit surrounding the courtyard
    const mudMat = new THREE.MeshStandardMaterial({ map: this.textures.mud, roughness: 0.25, metalness: 0.08 });
    const mud = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), mudMat);
    mud.rotation.x = -Math.PI / 2;
    mud.position.set(0, -1.2, -len / 2);
    this.worldGroup.add(mud);

    // Main sunlit stone/wood courtyard runway (width 11m)
    const deckMat = new THREE.MeshStandardMaterial({ map: this.textures.wood, color: 0xf7e8c8, roughness: 0.72 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(11.4, 1.4, len + 10), deckMat);
    deck.position.set(0, -0.7, -len / 2 + 1.5);
    deck.receiveShadow = true;
    this.worldGroup.add(deck);

    // Crimson festival curb lines along left & right edges
    const curbMat = new THREE.MeshStandardMaterial({ color: 0xc81d25, roughness: 0.45 });
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.35, len + 10), curbMat);
      curb.position.set(side * 5.7, 0.12, -len / 2 + 1.5);
      this.worldGroup.add(curb);
    }

    // Distance marker stripes every 8m
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xffd238, roughness: 0.5 });
    for (let z = -6; z > this.finishZ + 2; z -= 8) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.04, 0.35), stripeMat);
      stripe.position.set(0, 0.01, z);
      this.worldGroup.add(stripe);
    }

    // Golden Victory Land & Finish Line
    const grassMat = new THREE.MeshStandardMaterial({ map: this.textures.grass, roughness: 0.85 });
    const goalDeck = new THREE.Mesh(new THREE.BoxGeometry(14, 1.4, 10), grassMat);
    goalDeck.position.set(0, -0.68, this.finishZ - 5);
    goalDeck.receiveShadow = true;
    this.worldGroup.add(goalDeck);

    const finishLine = new THREE.Mesh(
      new THREE.BoxGeometry(11.2, 0.06, 0.75),
      new THREE.MeshStandardMaterial({ color: 0xffd238, emissive: 0xff9900, emissiveIntensity: 0.45 })
    );
    finishLine.position.set(0, 0.02, this.finishZ);
    this.worldGroup.add(finishLine);

    // Giant Mechanical Shogun Statue behind finish line!
    this._buildShogunStatue(this.finishZ - 5.2);

    // Party Popper Cannons on victory platform
    const cannonMat = new THREE.MeshStandardMaterial({ color: 0xd92525, roughness: 0.4 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xffd238, metalness: 0.5, roughness: 0.25 });
    for (const side of [-1, 1]) {
      const cg = new THREE.Group();
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 1.1, 10), cannonMat);
      barrel.rotation.z = side * 0.4;
      barrel.position.y = 0.55;
      cg.add(barrel);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.05, 8, 12), trimMat);
      ring.position.set(-side * 0.2, 0.95, 0);
      cg.add(ring);
      cg.position.set(side * 4.6, 0, this.finishZ - 1.5);
      this.worldGroup.add(cg);
      this.partyCannons.push(cg);
    }

    // Floating Golden Coins along the runway
    for (let z = -4; z > this.finishZ + 2; z -= 4.5) {
      const cx = (Math.random() - 0.5) * 7.6;
      const coin = new THREE.Mesh(this._coinGeo, this._coinMat);
      coin.position.set(cx, 1.05, z);
      this.worldGroup.add(coin);
      this.coins.push({ mesh: coin, x: cx, z, collected: false, phase: Math.random() * Math.PI * 2 });
    }

    const castle = createCastleBackdrop();
    castle.position.set(0, -1, this.finishZ - 32);
    this.worldGroup.add(castle);
  }

  _buildShogunStatue(zPos) {
    const statue = new THREE.Group();
    statue.position.set(0, 0, zPos);

    const armorMat = new THREE.MeshStandardMaterial({ color: 0x1b5e43, roughness: 0.35, metalness: 0.3 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xffc824, roughness: 0.25, metalness: 0.65 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xc81d25, roughness: 0.4 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x261a14, roughness: 0.6 });

    // Pedestal
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.8, 1.2, 8), darkMat);
    ped.position.y = 0.6;
    statue.add(ped);

    // Armored Torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(3.6, 3.8, 2.2), armorMat);
    torso.position.y = 3.1;
    statue.add(torso);

    // Chest crest
    const crest = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.25, 6), goldMat);
    crest.rotation.x = Math.PI / 2;
    crest.position.set(0, 3.4, 1.15);
    statue.add(crest);

    // Twin Shoulder Foam Cannons
    for (const s of [-1, 1]) {
      const shoulder = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 1.4), redMat);
      shoulder.position.set(s * 2.35, 4.4, 0.2);
      statue.add(shoulder);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.44, 1.6, 12), darkMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(s * 2.35, 4.4, 1.2);
      statue.add(barrel);
    }

    // Signal Orb above statue (Green = RUN, Yellow = WARN, Red = FREEZE!)
    const orbMat = new THREE.MeshStandardMaterial({
      color: 0x22e568,
      emissive: 0x22e568,
      emissiveIntensity: 0.85,
      roughness: 0.2,
    });
    this.signalOrb = new THREE.Mesh(new THREE.SphereGeometry(0.9, 14, 12), orbMat);
    this.signalOrb.position.set(0, 9.2, 0);
    statue.add(this.signalOrb);

    // Rotating Samurai Head + Kabuto Helmet + Laser Eyes!
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 6.0, 0);
    headGroup.rotation.y = Math.PI; // Starts facing AWAY (Green Light)
    statue.add(headGroup);
    this.statueHead = headGroup;

    const face = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.0, 2.0), new THREE.MeshStandardMaterial({ color: 0xf7cfa0, roughness: 0.55 }));
    headGroup.add(face);

    // Kabuto Helmet
    const helm = new THREE.Mesh(new THREE.SphereGeometry(1.42, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), redMat);
    helm.position.y = 0.45;
    headGroup.add(helm);

    // Giant Golden V-Horns
    for (const s of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.6, 0.2), goldMat);
      horn.position.set(s * 0.65, 1.65, 1.05);
      horn.rotation.z = -s * 0.48;
      headGroup.add(horn);
    }

    // Glowing Eyes + Red Laser Beams
    for (const s of [-1, 1]) {
      const eyeMat = new THREE.MeshStandardMaterial({
        color: 0x22e568,
        emissive: 0x22e568,
        emissiveIntensity: 0.8,
      });
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.26, 0.14), eyeMat);
      eye.position.set(s * 0.48, 0.15, 1.02);
      headGroup.add(eye);
      this.eyeMeshes.push(eye);

      const beamMat = new THREE.MeshBasicMaterial({ color: 0xff2233, transparent: true, opacity: 0.55 });
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.28, this.modeCfg.courseLen + 8, 8), beamMat);
      beam.rotation.x = Math.PI / 2;
      beam.position.set(s * 0.48, -1.6, (this.modeCfg.courseLen + 8) / 2 + 1.0);
      beam.rotation.x = Math.PI / 2 + 0.08;
      beam.visible = false;
      headGroup.add(beam);
      this.laserBeams.push(beam);
    }

    this.worldGroup.add(statue);
  }

  _setGazeState(next) {
    this.gazeState = next;
    const cfg = this.modeCfg;
    if (next === 'green') {
      this.gazeTimer = cfg.greenMin + Math.random() * (cfg.greenMax - cfg.greenMin);
      this.signalOrb.material.color.setHex(0x22e568);
      this.signalOrb.material.emissive.setHex(0x22e568);
      this.eyeMeshes.forEach((e) => { e.material.color.setHex(0x22e568); e.material.emissive.setHex(0x22e568); });
      this.laserBeams.forEach((b) => { b.visible = false; });
      this._showBanner('GREEN LIGHT — RUN!!', 1.4, 'escape');
      this.audio.playDoorSwing();
    } else if (next === 'warn') {
      this.gazeTimer = cfg.warnTime;
      this.signalOrb.material.color.setHex(0xffbe26);
      this.signalOrb.material.emissive.setHex(0xffbe26);
      this.eyeMeshes.forEach((e) => { e.material.color.setHex(0xffbe26); e.material.emissive.setHex(0xffbe26); });
      this._showBanner('WATCH OUT — STOP!!', cfg.warnTime, 'alert');
      this.audio.playWarningBeep();
    } else if (next === 'red') {
      this.gazeTimer = cfg.redMin + Math.random() * (cfg.redMax - cfg.redMin);
      this.redGrace = 0.22; // tiny reaction grace window
      this.signalOrb.material.color.setHex(0xff2233);
      this.signalOrb.material.emissive.setHex(0xff2233);
      this.eyeMeshes.forEach((e) => { e.material.color.setHex(0xff2233); e.material.emissive.setHex(0xff2233); });
      this.laserBeams.forEach((b) => { b.visible = true; });
      this._showBanner('RED LIGHT — FREEZE!!', 1.6, 'bonk');
      this.audio.playLockedBonk();
    }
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

    if (this.phase === 'playing') {
      this.elapsed += dt;
      this._updateGazeCycle(dt);
      this._updatePlayer(dt, input);
      this._updateCoins(dt);
    } else if (this.phase === 'blasted') {
      this._updateBlasted(dt);
    } else if (this.phase === 'mudLanded') {
      this.mudLandTimer -= dt;
      this.player.model.root.position.y = -1.05 + Math.sin(this.time * 8) * 0.05;
      this.player.model.limbs.leftLeg.rotation.x = Math.sin(this.time * 16) * 0.9;
      this.player.model.limbs.rightLeg.rotation.x = -Math.sin(this.time * 16) * 0.9;
      if (this.mudLandTimer <= 0) this._endRound(false, 'The Giant Shogun caught you moving on RED LIGHT!');
    } else if (this.phase === 'won') {
      this.player.model.root.position.y = Math.abs(Math.sin(this.time * 9)) * 0.65;
      this.player.model.root.rotation.y += dt * 4;
      this.player.model.limbs.leftArm.rotation.x = -2.6;
      this.player.model.limbs.rightArm.rotation.x = -2.6;
    }

    this._updateParticles(dt);
    this._updateMudBlobs(dt);
    this._updateMudRings(dt);
    this._updateBalloons(dt);
    this._updateCamera(dt, input);

    this._hudAccum += dt;
    if (this._hudAccum >= 0.05) {
      this._hudAccum = 0;
      this._pushHUD();
    }
  }

  _updateGazeCycle(dt) {
    this.gazeTimer -= dt;
    if (this.redGrace > 0) this.redGrace = Math.max(0, this.redGrace - dt);

    const targetHeadY = this.gazeState === 'green' ? Math.PI : this.gazeState === 'warn' ? Math.PI * 0.45 : 0;
    if (this.statueHead) {
      const diff = angleDiff(this.statueHead.rotation.y, targetHeadY);
      this.statueHead.rotation.y += diff * Math.min(1, dt * 11);
    }

    if (this.gazeState === 'red') {
      // Sweep lasers slightly left-right for drama
      const sweep = Math.sin(this.time * 4.5) * 0.16;
      this.laserBeams.forEach((b) => { b.rotation.z = sweep; });
    }

    if (this.gazeTimer <= 0) {
      if (this.gazeState === 'green') this._setGazeState('warn');
      else if (this.gazeState === 'warn') this._setGazeState('red');
      else this._setGazeState('green');
    }
  }

  _updatePlayer(dt, input) {
    const p = this.player;
    if (input.turnX) this.camYaw -= input.turnX * 2.1 * this.camSensitivity * dt;
    if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);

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

    if (input.consumeDash() && p.dashCooldown <= 0 && p.dashTimer <= 0) {
      this.dashUsed = true;
      p.dashTimer = 0.28;
      p.dashCooldown = 1.9;
      p.dashDirX = len > 0.1 ? mx : -Math.sin(this.camYaw);
      p.dashDirZ = len > 0.1 ? mz : -Math.cos(this.camYaw);
      this.audio.playDashWhoosh();
      this._spawnBurst(p.x, 0.5, p.z, 0xffe066, 8);
    }

    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      p.vx = p.dashDirX * 13.8;
      p.vz = p.dashDirZ * 13.8;
    } else {
      const spd = 7.8;
      const tvx = mx * spd;
      const tvz = mz * spd;
      const accel = len > 0.05 ? 16 : 24; // snappy stop on release!
      p.vx += (tvx - p.vx) * Math.min(1, accel * dt);
      p.vz += (tvz - p.vz) * Math.min(1, accel * dt);
    }

    p.x = THREE.MathUtils.clamp(p.x + p.vx * dt, -5.2, 5.2);
    p.z = Math.min(3.5, p.z + p.vz * dt);
    p.speed = Math.hypot(p.vx, p.vz);

    if (p.speed > 0.35) {
      const ty = Math.atan2(p.vx, p.vz);
      p.yaw += angleDiff(p.yaw, ty) * Math.min(1, dt * 14);
    }

    p.model.root.position.set(p.x, p.y, p.z);
    p.model.root.rotation.y = p.yaw;
    p.model.root.rotation.x = p.dashTimer > 0 ? 0.55 : 0;

    // Limb run / freeze pose
    const limbs = p.model.limbs;
    if (p.speed > 0.4) {
      const ph = this.time * 13;
      limbs.leftLeg.rotation.x = Math.sin(ph) * 0.85;
      limbs.rightLeg.rotation.x = -Math.sin(ph) * 0.85;
      limbs.leftArm.rotation.x = -Math.sin(ph) * 0.7;
      limbs.rightArm.rotation.x = Math.sin(ph) * 0.7;
    } else {
      limbs.leftLeg.rotation.x *= 0.75;
      limbs.rightLeg.rotation.x *= 0.75;
      limbs.leftArm.rotation.x *= 0.75;
      limbs.rightArm.rotation.x *= 0.75;
    }

    // Check RED LIGHT violation!
    if (this.gazeState === 'red' && this.redGrace <= 0 && p.speed > this.modeCfg.moveTol) {
      this._triggerCaughtBlast();
      return;
    }

    // Check Victory!
    if (p.z <= this.finishZ) {
      this._triggerWin();
    }
  }

  _triggerCaughtBlast() {
    const p = this.player;
    this.phase = 'blasted';
    this.screenShake = 0.7;
    const side = p.x >= 0 ? 1 : -1;
    p.vx = side * 12.5;
    p.vy = 8.5;
    p.vz = 4.0;
    this.audio.playMudTossWhistle();
    this._spawnBurst(p.x, 1.2, p.z, 0xff3b3b, 20);
    this._showBanner('SPOTTED!! CANNON BLASTED!!', 2.2, 'bonk');
  }

  _updateBlasted(dt) {
    const p = this.player;
    p.vy -= 21 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    p.model.root.position.set(p.x, p.y, p.z);
    p.model.root.rotation.x += dt * 11;
    p.model.root.rotation.z += dt * 9;

    if (p.y <= -1.05) {
      p.y = -1.05;
      this.phase = 'mudLanded';
      this.mudLandTimer = 1.15;
      this.screenShake = 0.6;
      this.audio.playMudSplash();
      this._spawnMudSplash(p.x, p.z);
      if (this.callbacks.onMudLensSplat) this.callbacks.onMudLensSplat();
    }
  }

  _triggerWin() {
    this.phase = 'won';
    this.laserBeams.forEach((b) => { b.visible = false; });
    this.coinsEarned += this.modeCfg.clearCoins;
    this.audio.playVictoryFanfare();
    this.audio.playPartyPopper();
    this._showBanner(`SHOGUN DEFEATED!! +${this.modeCfg.clearCoins} COINS!`, 3.2, 'win');
    for (const c of this.partyCannons) {
      this._spawnBurst(c.position.x, 1.4, c.position.z, 0xffd238, 22);
      this._spawnBurst(c.position.x, 1.4, c.position.z, 0xff3b6b, 16);
      this._spawnBalloons(c.position.x, 1.2, c.position.z, 6);
    }
    this._pendingTimeouts.push(
      setTimeout(() => {
        if (this.phase === 'won') {
          this._endRound(true, `You beat the Giant Shogun's Gaze in ${this.elapsed.toFixed(1)}s!`);
        }
      }, 2100)
    );
  }

  _endRound(won, reason) {
    this.running = false;
    this.phase = won ? 'won' : 'lost';
    this.audio.stopMusic();
    this.callbacks.onRoundEnd({
      won,
      modeId: this.modeId,
      modeLabel: `Gaze · ${this.modeCfg.label}`,
      time: this.elapsed.toFixed(1),
      doorsOpened: Math.max(0, Math.round(-this.player.z)),
      coinsEarned: this.coinsEarned,
      reason,
    });
  }

  _updateCoins(dt) {
    const p = this.player;
    for (const c of this.coins) {
      if (c.collected) continue;
      c.mesh.rotation.y += dt * 3.2;
      c.mesh.position.y = 1.05 + Math.sin(this.time * 4 + c.phase) * 0.16;
      if (Math.hypot(p.x - c.x, p.z - c.z) < 1.15) {
        c.collected = true;
        c.mesh.visible = false;
        this.coinCombo++;
        this.coinComboTimer = 3.5;
        const gain = this.coinCombo >= 4 ? 3 : this.coinCombo >= 2 ? 2 : 1;
        this.coinsEarned += gain;
        this.audio.playCoinPickup(this.coinCombo);
        this._spawnBurst(c.x, 1.1, c.z, 0xffd238, 10);
      }
    }
  }

  _updateCamera(dt) {
    const p = this.player;
    if (this.cameraView === 'fp' && this.phase === 'playing') {
      this._vTarget.set(p.x, p.y + 1.55, p.z);
      this.camPos.lerp(this._vTarget, Math.min(1, dt * 18));
      this._vLook.set(
        p.x - Math.sin(this.camYaw) * 14,
        p.y + 1.45 - Math.sin(this.camPitch - 0.18) * 6,
        p.z - Math.cos(this.camYaw) * 14
      );
      this.camLook.lerp(this._vLook, Math.min(1, dt * 18));
    } else {
      const dist = 6.2;
      this._vTarget.set(
        p.x + Math.sin(this.camYaw) * dist,
        Math.max(1.2, p.y + 2.7 + Math.sin(this.camPitch) * 2.5),
        p.z + Math.cos(this.camYaw) * dist
      );
      this.camPos.lerp(this._vTarget, Math.min(1, dt * 10));
      this._vLook.set(p.x, p.y + 1.8, p.z - 6.0);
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
      m.position.set(x, -0.9, z);
      this.particleGroup.add(m);
      const a = Math.random() * Math.PI * 2;
      const sp = 2 + Math.random() * 4.5;
      this.mudBlobs.push({ mesh: m, vx: Math.cos(a) * sp, vy: 3.5 + Math.random() * 5, vz: Math.sin(a) * sp, life: 0.9 + Math.random() * 0.4 });
    }
    const rMat = new THREE.MeshBasicMaterial({ color: 0x73431e, side: THREE.DoubleSide, transparent: true, opacity: 0.75 });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.85, 24), rMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, -1.14, z);
    this.particleGroup.add(ring);
    this.mudRings.push({ mesh: ring, scale: 1, speed: 5, life: 0.9 });
  }

  _spawnBalloons(x, y, z, count) {
    const colors = [0xff4757, 0xffd238, 0x2ed573, 0x1e90ff, 0xff6b81];
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this._balloonGeo, new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.25 }));
      m.position.set(x + (Math.random() - 0.5) * 1.4, y, z + (Math.random() - 0.5) * 1.4);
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
    this.callbacks.onHUD({
      modeLabel: `Gaze · ${this.modeCfg.label}`,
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
      dashFrac: Math.max(0, Math.min(1, 1 - this.player.dashCooldown / 1.9)),
      suggestSpace: !this.dashUsed && this.gazeState === 'green',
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
