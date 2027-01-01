import * as THREE from 'three';
import { createMudTexture } from './textures.js';
import { createContestantModel, createCastleBackdrop } from './models.js';

export const CRUMBLE_MODES = {
  easy: { id: 'easy', label: 'Easy Mode', surviveSec: 22, gridRadius: 3, crumbleDelay: 0.58, clearCoins: 15 },
  medium: { id: 'medium', label: 'Medium Mode', surviveSec: 30, gridRadius: 3, crumbleDelay: 0.44, clearCoins: 25 },
  crazy: { id: 'crazy', label: 'Crazy Mode', surviveSec: 38, gridRadius: 2, crumbleDelay: 0.34, clearCoins: 40 },
};

function angleDiff(a, b) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * MAP 3: CRUMBLE ROOF (3-Tier Floating Hexagonal Tatami Survival)
 * Every glowing hex tile you touch shakes and drops away 0.5s later!
 * Hop tile-to-tile across 3 stacked castle roof tiers and outlast the clock without falling into the Mud Pit!
 */
export class CrumbleRoofEngine {
  constructor(canvas, audio, callbacks, sharedRenderer = null) {
    this.canvas = canvas;
    this.audio = audio;
    this.callbacks = callbacks;
    this._sharedRenderer = sharedRenderer;

    this.running = false;
    this.phase = 'idle'; // 'playing' | 'mudLanded' | 'won' | 'lost'
    this.modeId = 'easy';
    this.modeCfg = CRUMBLE_MODES.easy;
    this.appearance = null;
    this.camSensitivity = 1.0;
    this.invertY = false;
    this.cameraView = 'tp';

    this.time = 0;
    this.elapsed = 0;
    this.coinsEarned = 0;
    this.coinCombo = 0;
    this.coinComboTimer = 0;
    this.tilesBroken = 0;
    this.dashUsed = false;
    this.screenShake = 0;
    this.bannerText = '';
    this.bannerType = 'alert';
    this.bannerTimer = 0;
    this._hudAccum = 0;
    this._pendingTimeouts = [];

    this.camYaw = 0;
    this.camPitch = 0.44;
    this.camPos = new THREE.Vector3();
    this.camLook = new THREE.Vector3();
    this._vTarget = new THREE.Vector3();
    this._vLook = new THREE.Vector3();

    this.tiles = [];
    this.coins = [];
    this.particles = [];
    this.mudBlobs = [];
    this.mudRings = [];
    this.victoryBalloons = [];

    this._hexGeo = new THREE.CylinderGeometry(1.12, 1.06, 0.32, 6);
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
    this.scene.background = new THREE.Color(0x6ec3ff);
    this.scene.fog = new THREE.Fog(0x98d4ff, 38, 120);
    this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 180);

    this.scene.add(new THREE.HemisphereLight(0xe6f5ff, 0x6b4b2a, 1.05));
    this.sun = new THREE.DirectionalLight(0xfff5dc, 1.55);
    this.sun.position.set(16, 36, 20);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(512, 512);
    this.scene.add(this.sun);

    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);
    this.particleGroup = new THREE.Group();
    this.scene.add(this.particleGroup);

    this.textures = { mud: createMudTexture() };
    this.textures.mud.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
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
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * this.camSensitivity * (this.invertY ? -1 : 1), 0.16, 0.92);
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
    const sharedG = new Set([this._hexGeo, this._particleGeo, this._mudBlobGeo, this._balloonGeo, this._coinGeo]);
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
    const cfg = CRUMBLE_MODES[modeId] || CRUMBLE_MODES.easy;
    this.modeId = cfg.id;
    this.modeCfg = cfg;
    this.phase = 'playing';
    this.time = 0;
    this.elapsed = 0;
    this.coinsEarned = 0;
    this.coinCombo = 0;
    this.coinComboTimer = 0;
    this.tilesBroken = 0;
    this.dashUsed = false;
    this.screenShake = 0;
    this.camYaw = 0;
    this.camPitch = 0.44;

    this._disposeGroup(this.worldGroup);
    this._disposeGroup(this.particleGroup);
    this.tiles = [];
    this.coins = [];
    this.particles = [];
    this.mudBlobs = [];
    this.mudRings = [];
    this.victoryBalloons = [];

    this._buildCrumbleArena();

    const model = createContestantModel(this.appearance || undefined);
    this.worldGroup.add(model.root);
    this.player = {
      model,
      x: 0,
      y: 7.2,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: Math.PI,
      speed: 0,
      grounded: false,
      coyoteTimer: 0,
    };
    model.root.position.set(0, 7.2, 0);

    this.camPos.set(0, 11.5, 7.5);
    this.camLook.set(0, 6.2, 0);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    this.running = true;
    this.audio.unlock();
    this.audio.playStartWhistle();
    this.audio.startMusic(true);
    this._showBanner(`SURVIVE ${cfg.surviveSec}s — TILES VANISH UNDER YOU!`, 2.8, 'alert');
    this._pushHUD();
  }

  _buildCrumbleArena() {
    const cfg = this.modeCfg;
    const mudMat = new THREE.MeshStandardMaterial({ map: this.textures.mud, roughness: 0.25, metalness: 0.08 });
    const mud = new THREE.Mesh(new THREE.PlaneGeometry(150, 150), mudMat);
    mud.rotation.x = -Math.PI / 2;
    mud.position.y = -3.4;
    this.worldGroup.add(mud);

    // 3 Stacked Hexagonal Roof Tiers!
    const tiers = [
      { y: 6.4, color: 0xffc636, emissive: 0x6b3a00 }, // Top Tier: Shogun Gold
      { y: 3.2, color: 0x26c485, emissive: 0x0a4d32 }, // Mid Tier: Jade Bamboo
      { y: 0.0, color: 0xe84855, emissive: 0x5c0c14 }, // Bottom Tier: Crimson
    ];
    const R = cfg.gridRadius;
    const spacing = 2.08;

    tiers.forEach((tier, tIdx) => {
      for (let q = -R; q <= R; q++) {
        for (let r = -R; r <= R; r++) {
          if (Math.abs(q + r) > R) continue;
          const x = spacing * (Math.sqrt(3) * q + (Math.sqrt(3) / 2) * r) * 0.62;
          const z = spacing * (1.5 * r) * 0.62;
          const mat = new THREE.MeshStandardMaterial({
            color: tier.color,
            emissive: tier.emissive,
            emissiveIntensity: 0.22,
            roughness: 0.35,
            metalness: 0.15,
          });
          const mesh = new THREE.Mesh(this._hexGeo, mat);
          mesh.position.set(x, tier.y - 0.16, z);
          mesh.receiveShadow = true;
          this.worldGroup.add(mesh);

          this.tiles.push({
            mesh,
            x,
            y: tier.y,
            z,
            tier: tIdx,
            baseColor: tier.color,
            state: 'solid', // 'solid' | 'shaking' | 'gone'
            timer: 0,
            fallVy: 0,
          });

          // Scatter floating Golden Coins on ~22% of tiles
          if ((q !== 0 || r !== 0) && Math.random() < 0.22) {
            const coin = new THREE.Mesh(this._coinGeo, this._coinMat);
            coin.position.set(x, tier.y + 0.95, z);
            this.worldGroup.add(coin);
            this.coins.push({ mesh: coin, x, y: tier.y + 0.95, z, collected: false, phase: Math.random() * Math.PI * 2 });
          }
        }
      }
    });

    const castle = createCastleBackdrop();
    castle.position.set(0, -3.4, -36);
    this.worldGroup.add(castle);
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
      this._updatePlayer(dt, input);
      this._updateTiles(dt);
      this._updateCoins(dt);
      if (this.elapsed >= this.modeCfg.surviveSec) {
        this._triggerWin();
      }
    } else if (this.phase === 'mudLanded') {
      this.mudLandTimer -= dt;
      this.player.model.root.position.y = -3.2 + Math.sin(this.time * 8) * 0.05;
      this.player.model.limbs.leftLeg.rotation.x = Math.sin(this.time * 16) * 0.9;
      this.player.model.limbs.rightLeg.rotation.x = -Math.sin(this.time * 16) * 0.9;
      if (this.mudLandTimer <= 0) {
        this._endRound(false, `You survived ${this.elapsed.toFixed(1)}s before plunging into the Mud Pit!`);
      }
    } else if (this.phase === 'won') {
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

    const moveSpeed = 6.9;
    const accel = p.grounded ? 14 : 7.5;
    p.vx += (mx * moveSpeed - p.vx) * Math.min(1, accel * dt);
    p.vz += (mz * moveSpeed - p.vz) * Math.min(1, accel * dt);

    if (p.grounded) p.coyoteTimer = 0.14;
    else p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);

    if (input.consumeDash() && (p.grounded || p.coyoteTimer > 0)) {
      this.dashUsed = true;
      p.vy = 8.4;
      p.grounded = false;
      p.coyoteTimer = 0;
      this.audio.playDashWhoosh();
      this._spawnBurst(p.x, p.y + 0.2, p.z, 0xffe066, 7);
    }

    const prevY = p.y;
    p.vy -= 22.0 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    p.speed = Math.hypot(p.vx, p.vz);

    // Check landing on any non-gone hex tile
    let landedTile = null;
    if (p.vy <= 0.1) {
      for (const t of this.tiles) {
        if (t.state === 'gone') continue;
        if (Math.hypot(p.x - t.x, p.z - t.z) <= 1.24) {
          if (prevY >= t.y - 0.35 && p.y <= t.y + 0.15) {
            if (!landedTile || t.y > landedTile.y) landedTile = t;
          }
        }
      }
    }

    if (landedTile) {
      p.y = landedTile.y;
      p.vy = 0;
      p.grounded = true;
      if (landedTile.state === 'solid') {
        landedTile.state = 'shaking';
        landedTile.timer = this.modeCfg.crumbleDelay;
        landedTile.mesh.material.color.setHex(0xffffff);
        landedTile.mesh.material.emissive.setHex(0xff3322);
        landedTile.mesh.material.emissiveIntensity = 0.65;
        this.audio.playUiHover();
      }
    } else {
      p.grounded = false;
    }

    // Mud pit plunge!
    if (p.y <= -3.2) {
      p.y = -3.2;
      this.phase = 'mudLanded';
      this.mudLandTimer = 1.15;
      this.screenShake = 0.6;
      this.audio.playMudSplash();
      this._spawnMudSplash(p.x, p.z);
      this._showBanner('ROOF COLLAPSED!! INTO THE MUD!!', 2.0, 'mud');
      if (this.callbacks.onMudLensSplat) this.callbacks.onMudLensSplat();
      return;
    }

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

  _updateTiles(dt) {
    for (const t of this.tiles) {
      if (t.state === 'shaking') {
        t.timer -= dt;
        t.mesh.position.x = t.x + (Math.random() - 0.5) * 0.14;
        t.mesh.position.z = t.z + (Math.random() - 0.5) * 0.14;
        if (t.timer <= 0) {
          t.state = 'gone';
          t.fallVy = -1.2;
          this.tilesBroken++;
          this._spawnBurst(t.x, t.y, t.z, t.baseColor, 6);
        }
      } else if (t.state === 'gone' && t.mesh.visible) {
        t.fallVy -= 16 * dt;
        t.mesh.position.y += t.fallVy * dt;
        t.mesh.rotation.x += dt * 2.5;
        if (t.mesh.position.y < -4.2) t.mesh.visible = false;
      }
    }
  }

  _updateCoins(dt) {
    const p = this.player;
    for (const c of this.coins) {
      if (c.collected) continue;
      c.mesh.rotation.y += dt * 3.2;
      c.mesh.position.y = c.y + Math.sin(this.time * 4 + c.phase) * 0.16;
      if (Math.hypot(p.x - c.x, p.z - c.z) < 1.1 && Math.abs(p.y + 0.8 - c.y) < 1.5) {
        c.collected = true;
        c.mesh.visible = false;
        this.coinCombo++;
        this.coinComboTimer = 3.5;
        const gain = this.coinCombo >= 4 ? 3 : this.coinCombo >= 2 ? 2 : 1;
        this.coinsEarned += gain;
        this.audio.playCoinPickup(this.coinCombo);
        this._spawnBurst(c.x, c.y, c.z, 0xffd238, 10);
      }
    }
  }

  _triggerWin() {
    this.phase = 'won';
    this.coinsEarned += this.modeCfg.clearCoins;
    this.audio.playVictoryFanfare();
    this.audio.playPartyPopper();
    this._showBanner(`ROOF SURVIVED!! +${this.modeCfg.clearCoins} COINS!`, 3.2, 'win');
    this._spawnBurst(this.player.x, this.player.y + 1.5, this.player.z, 0xffd238, 28);
    this._spawnBalloons(this.player.x, this.player.y + 1.0, this.player.z, 10);
    this._pendingTimeouts.push(
      setTimeout(() => {
        if (this.phase === 'won') {
          this._endRound(true, `You survived Crumble Roof for ${this.modeCfg.surviveSec}s!`);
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
      modeLabel: `Crumble · ${this.modeCfg.label}`,
      time: this.elapsed.toFixed(1),
      doorsOpened: this.tilesBroken,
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
        p.x - Math.sin(this.camYaw) * 10,
        p.y + 1.2 - Math.sin(this.camPitch) * 5,
        p.z - Math.cos(this.camYaw) * 10
      );
      this.camLook.lerp(this._vLook, Math.min(1, dt * 18));
    } else {
      const dist = 7.6;
      this._vTarget.set(
        p.x + Math.sin(this.camYaw) * dist,
        p.y + 4.4 + Math.sin(this.camPitch) * 3.0,
        p.z + Math.cos(this.camYaw) * dist
      );
      this.camPos.lerp(this._vTarget, Math.min(1, dt * 9));
      this._vLook.set(p.x, p.y + 0.6, p.z - 1.5);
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
      const sp = 2 + Math.random() * 4;
      this.particles.push({ mesh: m, vx: Math.cos(a) * sp, vy: 2 + Math.random() * 4, vz: Math.sin(a) * sp, life: 0.7 + Math.random() * 0.4 });
    }
  }

  _spawnMudSplash(x, z) {
    for (let i = 0; i < 22; i++) {
      const m = new THREE.Mesh(this._mudBlobGeo, this._mudBlobMats[i % 3]);
      m.scale.setScalar(0.14 + Math.random() * 0.16);
      m.position.set(x, -3.1, z);
      this.particleGroup.add(m);
      const a = Math.random() * Math.PI * 2;
      const sp = 2 + Math.random() * 4.5;
      this.mudBlobs.push({ mesh: m, vx: Math.cos(a) * sp, vy: 3.5 + Math.random() * 5, vz: Math.sin(a) * sp, life: 0.9 + Math.random() * 0.4 });
    }
    const rMat = new THREE.MeshBasicMaterial({ color: 0x73431e, side: THREE.DoubleSide, transparent: true, opacity: 0.75 });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.85, 24), rMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, -3.35, z);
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
      modeLabel: `Crumble · ${this.modeCfg.label}`,
      modeId: this.modeId,
      elapsed: rem, // Countdown timer!
      escapesLeft: 1,
      maxEscapes: 1,
      doorsOpened: this.tilesBroken,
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
