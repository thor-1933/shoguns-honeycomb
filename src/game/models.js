import * as THREE from 'three';
import { createBibTexture } from './textures.js';

const m = (color, roughness = 0.48, metalness = 0.08, emissive = 0x000000, emissiveIntensity = 0) =>
  new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    emissive,
    emissiveIntensity,
  });

export const DEFAULT_APPEARANCE = {
  skin: '#ffd4b0',
  hairColor: '#1c1816',
  hairStyle: 'spiky',
  shirt: '#1f7aff',
  shorts: '#1a2640',
  shoes: '#eb2f38',
  headgear: 'band',
  bib: '42',
};

/**
 * Fully Customizable 3D Shogun Castle Contestant (Player):
 * Supports custom Skin/Face color, Hair Style (Spiky, Topknot, Twin Buns, Mohawk) & Hair Color,
 * Shirt color, Shorts color, Shoes color, and 3D Headgear (Hachimaki, Panda Ears, Crown, Straw Hat)!
 */
export function createContestantModel(appearance = DEFAULT_APPEARANCE) {
  const cfg = { ...DEFAULT_APPEARANCE, ...(typeof appearance === 'object' ? appearance : {}) };
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const jerseyMat = m(cfg.shirt, 0.42, 0.08);
  const stripeMat = m(0xffd238, 0.35, 0.15);
  const pantsMat = m(cfg.shorts, 0.56);
  const skinMat = m(cfg.skin, 0.5);
  const shoeMat = m(cfg.shoes, 0.36, 0.08);
  const headbandMat = m(0xff2e3b, 0.45);
  const whiteMat = m(0xffffff, 0.38);
  const hairMat = m(cfg.hairColor, 0.62);

  const bibTex = createBibTexture(cfg.bib || '42');
  const bibMat = new THREE.MeshStandardMaterial({ map: bibTex, roughness: 0.45 });

  // Torso
  const torso = new THREE.Group();
  torso.position.y = 0.94;
  body.add(torso);

  const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.245, 0.34, 12, 18), jerseyMat);
  chest.castShadow = true;
  torso.add(chest);

  // Gold athletic side racing stripes & white zip-up collar
  for (const sx of [-1, 1]) {
    const sideStripe = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, 0.1), stripeMat);
    sideStripe.position.set(sx * 0.23, 0, 0);
    torso.add(sideStripe);
  }

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.048, 10, 18), whiteMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.29;
  torso.add(collar);

  // Crisp #42 Bib front & back
  const bibFront = new THREE.Mesh(new THREE.PlaneGeometry(0.29, 0.27), bibMat);
  bibFront.position.set(0, 0.02, 0.252);
  torso.add(bibFront);
  const bibBack = new THREE.Mesh(new THREE.PlaneGeometry(0.29, 0.27), bibMat);
  bibBack.position.set(0, 0.02, -0.252);
  bibBack.rotation.y = Math.PI;
  torso.add(bibBack);

  // Belt / waist trim
  const waistTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.07, 16), whiteMat);
  waistTrim.position.y = -0.22;
  torso.add(waistTrim);

  // Head + Expressive Face + Layered Hair + Hachimaki!
  const head = new THREE.Group();
  head.position.set(0, 0.5, 0);
  torso.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.25, 20, 18), skinMat);
  skull.castShadow = true;
  head.add(skull);

  // Optional 3D Costume Headgear (Panda Ears, Golden Shogun Crown, or Woven Straw Kasa Hat!)
  if (cfg.headgear === 'panda') {
    const earMat = m(0x18181b, 0.55);
    for (const sx of [-1, 1]) {
      const pEar = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), earMat);
      pEar.position.set(sx * 0.2, 0.24, 0.02);
      head.add(pEar);
    }
  } else if (cfg.headgear === 'crown') {
    const crownMat = m(0xffd238, 0.22, 0.65, 0xffaa00, 0.18);
    const bandC = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.09, 8), crownMat);
    bandC.position.set(0, 0.26, 0);
    head.add(bandC);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.13, 6), crownMat);
      spike.position.set(Math.cos(a) * 0.15, 0.34, Math.sin(a) * 0.15);
      head.add(spike);
    }
  } else if (cfg.headgear === 'kasa') {
    const strawMat = m(0xe3b868, 0.78);
    const kasa = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.2, 16), strawMat);
    kasa.position.set(0, 0.28, 0);
    head.add(kasa);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.025, 8, 20), m(0x996523, 0.8));
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, 0.18, 0);
    head.add(rim);
  }

  // Ears & cute sculpted nose
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), skinMat);
    ear.scale.set(0.6, 1.0, 0.8);
    ear.position.set(sx * 0.24, 0, 0);
    head.add(ear);
  }
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), skinMat);
  nose.position.set(0, -0.015, 0.245);
  head.add(nose);

  // Determined bright smile
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.014, 8, 12, Math.PI), m(0xb84848, 0.5));
  mouth.rotation.z = Math.PI;
  mouth.position.set(0, -0.065, 0.22);
  head.add(mouth);

  // Custom Hair Style (Spiky, Samurai Topknot, Twin Buns, or Mohawk!)
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.264, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  hairCap.position.y = 0.02;
  head.add(hairCap);

  if (cfg.hairStyle === 'spiky') {
    for (const [sx, sz, rotZ] of [
      [-0.1, 0.19, 0.3],
      [0, 0.215, 0],
      [0.1, 0.19, -0.3],
      [-0.06, -0.18, -0.2],
      [0.06, -0.18, 0.2],
    ]) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.16, 7), hairMat);
      spike.position.set(sx, 0.22, sz);
      spike.rotation.x = sz > 0 ? 0.45 : -0.45;
      spike.rotation.z = rotZ;
      head.add(spike);
    }
  } else if (cfg.hairStyle === 'topknot') {
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.018, 8, 12), headbandMat);
    tie.rotation.x = Math.PI / 2;
    tie.position.set(0, 0.28, -0.04);
    head.add(tie);
    const bun = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.1, 8, 10), hairMat);
    bun.position.set(0, 0.34, 0.01);
    bun.rotation.x = 0.55;
    head.add(bun);
  } else if (cfg.hairStyle === 'buns') {
    for (const sx of [-1, 1]) {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), hairMat);
      bun.position.set(sx * 0.21, 0.21, -0.03);
      head.add(bun);
      const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.018, 8, 12), headbandMat);
      wrap.position.set(sx * 0.2, 0.2, -0.03);
      wrap.rotation.y = sx * 0.8;
      head.add(wrap);
    }
  } else if (cfg.hairStyle === 'mohawk') {
    for (let i = 0; i < 5; i++) {
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.2, 6), hairMat);
      fin.position.set(0, 0.27 - Math.abs(i - 2) * 0.025, 0.18 - i * 0.095);
      fin.rotation.x = (2 - i) * 0.28;
      head.add(fin);
    }
  }

  // Glossy expressive eyes with double highlights + eyebrows + rosy cheeks
  for (const sx of [-1, 1]) {
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), whiteMat);
    sclera.scale.set(1, 1.12, 0.55);
    sclera.position.set(sx * 0.088, 0.025, 0.215);
    head.add(sclera);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), m(0x141722, 0.08));
    pupil.position.set(sx * 0.088, 0.025, 0.232);
    head.add(pupil);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), whiteMat);
    glint.position.set(sx * 0.088 + 0.012, 0.04, 0.255);
    head.add(glint);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.024, 0.02), hairMat);
    brow.position.set(sx * 0.088, 0.088, 0.228);
    brow.rotation.z = -sx * 0.15;
    head.add(brow);

    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 6), m(0xff9494, 0.7));
    cheek.scale.set(1.25, 0.6, 0.35);
    cheek.position.set(sx * 0.135, -0.032, 0.205);
    head.add(cheek);
  }

  // Hachimaki headband + knot + dual fluttering tails (visible when headgear is 'band')
  const bandGroup = new THREE.Group();
  bandGroup.visible = cfg.headgear === 'band';
  head.add(bandGroup);

  const band = new THREE.Mesh(new THREE.TorusGeometry(0.256, 0.038, 10, 22), headbandMat);
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.1;
  bandGroup.add(band);

  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), whiteMat);
  knot.position.set(0, 0.1, -0.255);
  bandGroup.add(knot);

  const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.022, 0.38), headbandMat);
  tailL.position.set(-0.075, 0.085, -0.39);
  bandGroup.add(tailL);
  const tailR = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.022, 0.32), headbandMat);
  tailR.position.set(0.075, 0.085, -0.36);
  bandGroup.add(tailR);

  // 2-Segment Articulated Arms with sweatbands & white athletic gloves
  const makeArm = (side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.315, 0.18, 0);

    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), stripeMat);
    shoulder.add(cap);

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.074, 0.16, 8, 12), jerseyMat);
    upper.position.y = -0.11;
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.23;
    shoulder.add(elbow);

    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.14, 8, 12), skinMat);
    fore.position.y = -0.09;
    elbow.add(fore);

    const sweatband = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.065, 12), headbandMat);
    sweatband.position.y = -0.14;
    elbow.add(sweatband);

    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), whiteMat);
    glove.scale.set(0.95, 1.05, 1.1);
    glove.position.y = -0.22;
    elbow.add(glove);

    torso.add(shoulder);
    return { shoulder, elbow };
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);

  // 2-Segment Articulated Legs with knee pads & detailed red/white high-top sneakers
  const makeLeg = (side) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.138, 0.64, 0);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.18, 8, 12), pantsMat);
    thigh.position.y = -0.14;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.29;
    hip.add(knee);

    const kneePad = new THREE.Mesh(new THREE.SphereGeometry(0.102, 10, 8), whiteMat);
    kneePad.scale.set(0.95, 1.1, 0.7);
    kneePad.position.set(0, 0, 0.06);
    knee.add(kneePad);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.18, 8, 12), pantsMat);
    shin.position.y = -0.14;
    shin.castShadow = true;
    knee.add(shin);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.125, 0.31), shoeMat);
    shoe.position.set(0, -0.29, 0.06);
    shoe.castShadow = true;
    knee.add(shoe);

    const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8), whiteMat);
    toeCap.scale.set(1, 0.7, 0.8);
    toeCap.position.set(0, -0.3, 0.19);
    knee.add(toeCap);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.042, 0.32), whiteMat);
    sole.position.set(0, -0.345, 0.06);
    knee.add(sole);

    body.add(hip);
    return { hip, knee };
  };
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  return {
    root,
    body,
    torso,
    head,
    armL,
    armR,
    legL,
    legR,
    tailL,
    tailR,
    limbs: { leftLeg: legL.hip, rightLeg: legR.hip, leftArm: armL.shoulder, rightArm: armR.shoulder },
  };
}

/**
 * Upgraded Towering Shogun Castle EMERALD SAMURAI GUARD (Seeker):
 * Fierce Oni Kabuki war-paint face with gritting teeth & handlebar mustache,
 * ornate tiered Kabuto helmet with golden crescent & twin demon horns,
 * layered emerald-and-gold samurai armor + waist tassets (kusazuri),
 * armored shin guards, and a giant studded red-and-gold bopper club!
 */
export function createGuardModel() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  root.scale.setScalar(1.24);

  const armorGreen = m(0x189c52, 0.32, 0.32);
  const armorDarkGreen = m(0x0f6b37, 0.42, 0.25);
  const armorBlack = m(0x181b22, 0.48, 0.32);
  const goldMat = m(0xffce3b, 0.22, 0.68);
  const crimsonMat = m(0xe62e36, 0.42);
  const skinMat = m(0xe8b288, 0.54);
  const whiteMat = m(0xf8f6f0, 0.4);

  const torso = new THREE.Group();
  torso.position.y = 0.99;
  body.add(torso);

  const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.38, 12, 18), armorBlack);
  chest.castShadow = true;
  torso.add(chest);

  // Layered Samurai Breastplate (Do) + golden chest rivets + crimson obi sash
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.31, 0.46, 14), armorGreen);
  torso.add(plate);

  for (const ry of [0.12, -0.02]) {
    const trim = new THREE.Mesh(new THREE.TorusGeometry(0.345, 0.022, 8, 18), goldMat);
    trim.rotation.x = Math.PI / 2;
    trim.position.y = ry;
    torso.add(trim);
  }

  const obi = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.13, 14), crimsonMat);
  obi.position.y = -0.22;
  torso.add(obi);

  // Tiered samurai waist tassets (kusazuri armor flaps)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.06), armorDarkGreen);
    flap.position.set(Math.sin(a) * 0.33, -0.34, Math.cos(a) * 0.33);
    flap.rotation.y = a;
    flap.rotation.x = -0.18;
    torso.add(flap);
  }

  // Head + Fierce Oni Kabuki Face + Ornate Horned Samurai Kabuto!
  const head = new THREE.Group();
  head.position.set(0, 0.54, 0);
  torso.add(head);

  const face = new THREE.Mesh(new THREE.SphereGeometry(0.255, 18, 16), skinMat);
  head.add(face);

  // Fierce eyes with dark pupils + thick angry brows + red kabuki war-paint!
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.044, 10, 8),
      m(0xfff066, 0.15, 0, 0xffaa00, 1.8)
    );
    eye.position.set(sx * 0.09, 0.025, 0.225);
    head.add(eye);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), armorBlack);
    pupil.position.set(sx * 0.09, 0.025, 0.262);
    head.add(pupil);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.042, 0.045), armorBlack);
    brow.position.set(sx * 0.09, 0.088, 0.24);
    brow.rotation.z = -sx * 0.38;
    head.add(brow);

    const warPaint = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.036, 0.03), crimsonMat);
    warPaint.position.set(sx * 0.135, -0.035, 0.218);
    warPaint.rotation.z = sx * 0.28;
    head.add(warPaint);
  }

  // Gritting fanged mouth + thick handlebar mustache & goatee
  const grittingMouth = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.055, 0.04), whiteMat);
  grittingMouth.position.set(0, -0.1, 0.225);
  head.add(grittingMouth);

  const stache = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.046, 0.045), armorBlack);
  stache.position.set(0, -0.06, 0.242);
  head.add(stache);

  const goatee = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.12, 6), armorBlack);
  goatee.rotation.x = Math.PI;
  goatee.position.set(0, -0.19, 0.2);
  head.add(goatee);

  // Ornate Samurai Kabuto Helmet + Neck Guard (Shikoro) + Golden Crescent & Twin Horns!
  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.285, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
    armorBlack
  );
  helmet.position.y = 0.045;
  head.add(helmet);

  const neckGuard = new THREE.Mesh(
    new THREE.CylinderGeometry(0.29, 0.36, 0.16, 12, 1, true, Math.PI * 0.65, Math.PI * 1.7),
    armorDarkGreen
  );
  neckGuard.position.set(0, -0.02, -0.02);
  head.add(neckGuard);

  // Golden Samurai Crescent Moon Crest!
  const crescent = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.028, 8, 16, Math.PI * 1.2), goldMat);
  crescent.rotation.z = Math.PI * 0.9;
  crescent.position.set(0, 0.27, 0.24);
  head.add(crescent);

  for (const sx of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.38, 10), goldMat);
    horn.position.set(sx * 0.22, 0.31, 0.08);
    horn.rotation.z = -sx * 0.48;
    horn.rotation.x = 0.25;
    head.add(horn);
  }

  // 2-Segment Articulated Arms + Layered Pauldrons + Studded Giant Bopper Club
  const makeArm = (side, hasBat) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.41, 0.21, 0);

    const pauldron1 = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.16, 0.28), armorGreen);
    pauldron1.rotation.z = -side * 0.25;
    shoulder.add(pauldron1);
    const pauldron2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.26), goldMat);
    pauldron2.position.y = -0.11;
    pauldron2.rotation.z = -side * 0.2;
    shoulder.add(pauldron2);

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.2, 8, 12), armorBlack);
    upper.position.y = -0.14;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.26;
    shoulder.add(elbow);

    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.18, 8, 12), armorBlack);
    fore.position.y = -0.11;
    elbow.add(fore);

    const gauntlet = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), goldMat);
    gauntlet.position.y = -0.22;
    elbow.add(gauntlet);

    if (hasBat) {
      const bat = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.062, 1.12, 14), crimsonMat);
      bat.position.set(0, -0.22, 0.46);
      bat.rotation.x = Math.PI * 0.45;
      bat.castShadow = true;
      elbow.add(bat);

      for (const bz of [0.58, 0.8]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.022, 8, 14), goldMat);
        ring.position.set(0, -0.24 - (bz - 0.58) * 0.12, bz);
        ring.rotation.x = 0.12;
        elbow.add(ring);
      }
    }

    torso.add(shoulder);
    return { shoulder, elbow };
  };
  const armL = makeArm(-1, false);
  const armR = makeArm(1, true);

  // 2-Segment Articulated Legs + Armored Shin Guards
  const makeLeg = (side) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.165, 0.65, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.18, 8, 12), armorBlack);
    thigh.position.y = -0.14;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.29;
    hip.add(knee);

    const kneeGuard = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), goldMat);
    kneeGuard.position.set(0, 0, 0.05);
    knee.add(kneeGuard);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.098, 0.18, 8, 12), armorGreen);
    shin.position.y = -0.14;
    knee.add(shin);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.145, 0.33), armorBlack);
    boot.position.set(0, -0.3, 0.06);
    knee.add(boot);

    body.add(hip);
    return { hip, knee };
  };
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  return {
    root,
    body,
    torso,
    head,
    armL,
    armR,
    legL,
    legR,
    limbs: { leftLeg: legL.hip, rightLeg: legR.hip, leftArm: armL.shoulder, rightArm: armR.shoulder },
  };
}

/**
 * Scenic Japanese Castle Pagoda, festival banners, and clouds.
 */
export function createCastleBackdrop(arenaRadius = 18) {
  const g = new THREE.Group();
  const castleZ = -(arenaRadius + 16);
  const whiteWall = m(0xf7f2e6, 0.8);
  const roofTeal = m(0x285a68, 0.65);
  const goldTrim = m(0xffc93b, 0.35, 0.5);

  const stoneBase = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 11.5, 5.5, 8), m(0x6e737a, 0.9));
  stoneBase.position.set(0, 2.75, castleZ);
  g.add(stoneBase);

  const tiers = [
    { y: 7.2, w: 10.5, h: 3.6, rw: 14.5 },
    { y: 11.6, w: 7.6, h: 3.2, rw: 11.2 },
    { y: 15.4, w: 5.0, h: 2.8, rw: 7.8 },
  ];
  for (const t of tiers) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, t.w), whiteWall);
    wall.position.set(0, t.y, castleZ);
    g.add(wall);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(t.rw * 0.68, 2.1, 4), roofTeal);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(0, t.y + t.h * 0.5 + 0.85, castleZ);
    g.add(roof);
  }

  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.4, 8), goldTrim);
  spire.position.set(0, 19.6, castleZ);
  g.add(spire);

  const flagColors = [0xff4747, 0xffc838, 0x38b6ff, 0x45d66e, 0xff6bd6];
  const bannerCount = 14;
  for (let i = 0; i < bannerCount; i++) {
    const a = (i / bannerCount) * Math.PI * 2;
    const dist = arenaRadius + 7.5;
    const px = Math.cos(a) * dist;
    const pz = Math.sin(a) * dist;

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 5.8, 6), m(0x6b4728));
    pole.position.set(px, 2.9, pz);
    g.add(pole);

    const flag = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 2.6, 0.06),
      m(flagColors[i % flagColors.length], 0.6)
    );
    flag.position.set(px, 4.3, pz);
    flag.rotation.y = -a + Math.PI / 2;
    g.add(flag);
  }

  const cloudMat = m(0xffffff, 0.9);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.3;
    const dist = arenaRadius + 24 + (i % 3) * 10;
    const cg = new THREE.Group();
    cg.position.set(Math.cos(a) * dist, 20 + (i % 3) * 3.5, Math.sin(a) * dist);
    for (const [cx, cy, cz, cr] of [[0, 0, 0, 2.8], [2.4, -0.3, 0.4, 2.1], [-2.3, -0.4, -0.2, 2.2]]) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(cr, 10, 8), cloudMat);
      puff.position.set(cx, cy, cz);
      cg.add(puff);
    }
    g.add(cg);
  }

  return g;
}
