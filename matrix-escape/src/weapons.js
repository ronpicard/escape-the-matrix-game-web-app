/** The two weapons, and the first-person view of whatever is in hand. */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { litMat } from "./materials.js";
import { bake } from "./bake.js";

function makePistol() {
  var floatingGun = new THREE.Group();
  var gunMetal = litMat({
    color: 0x7d868a,
    metalness: 0.6,
    roughness: 0.35
  });
  var gunDark = litMat({
    color: 0x1c2022,
    metalness: 0.6,
    roughness: 0.35
  });
  // Slide + frame
  var pSlide = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.28), gunMetal);
  pSlide.position.set(0, 0.03, 0.02);
  floatingGun.add(pSlide);
  var pFrame = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.26), gunDark);
  pFrame.position.set(0, -0.01, 0.02);
  floatingGun.add(pFrame);
  // Barrel
  var pBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.22, 8), gunDark);
  pBarrel.rotation.x = Math.PI / 2;
  pBarrel.position.set(0, 0.02, 0.18);
  floatingGun.add(pBarrel);
  // Grip
  var pGrip = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.18, 0.1), gunDark);
  pGrip.position.set(0, -0.14, -0.08);
  pGrip.rotation.x = 0.08;
  floatingGun.add(pGrip);
  // Trigger guard
  var pGuard = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 14, Math.PI), gunMetal);
  pGuard.rotation.x = Math.PI / 2;
  pGuard.position.set(0, -0.07, -0.02);
  floatingGun.add(pGuard);
  // Muzzle block
  var pMuzzle = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.05, 0.05), gunMetal);
  pMuzzle.position.set(0, 0.03, 0.16);
  floatingGun.add(pMuzzle);
  bake(floatingGun, { rim: 0x9fe8ff, rimAmt: 0.4 });
  return floatingGun;
}

function makeSmg() {
  var mgMetal = litMat({
    color: 0x5e666a,
    metalness: 0.6,
    roughness: 0.35
  });
  var mgDark = litMat({
    color: 0x1c2022,
    metalness: 0.6,
    roughness: 0.35
  });
  // Compact Uzi-style SMG: stubby receiver, short barrel, front mag, pistol grip, top charging knob.
  var machineGun = new THREE.Group();
  var uzBody = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.075, 0.22), mgMetal);
  uzBody.position.set(0, 0.02, 0.02);
  machineGun.add(uzBody);
  var uzTop = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.04, 0.18), mgDark);
  uzTop.position.set(0, 0.065, 0.03);
  machineGun.add(uzTop);
  var uzCharge = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.04, 8), mgMetal);
  uzCharge.rotation.z = Math.PI / 2;
  uzCharge.position.set(0.045, 0.08, -0.02);
  machineGun.add(uzCharge);
  var uzBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.14, 10), mgDark);
  uzBarrel.rotation.x = Math.PI / 2;
  uzBarrel.position.set(0, 0.03, 0.22);
  machineGun.add(uzBarrel);
  var uzMuzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.04, 8), mgMetal);
  uzMuzzle.rotation.x = Math.PI / 2;
  uzMuzzle.position.set(0, 0.03, 0.31);
  machineGun.add(uzMuzzle);
  var uzGrip = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.11, 0.055), mgDark);
  uzGrip.position.set(0, -0.1, -0.06);
  uzGrip.rotation.x = -0.35;
  machineGun.add(uzGrip);
  var uzMag = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.14, 0.065), mgDark);
  uzMag.position.set(0, -0.12, 0.1);
  uzMag.rotation.x = 0.12;
  machineGun.add(uzMag);
  var uzStockRod = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.16, 8), mgMetal);
  uzStockRod.rotation.x = Math.PI / 2;
  uzStockRod.position.set(0, 0.025, -0.16);
  machineGun.add(uzStockRod);
  var uzStockPlate = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.02), mgDark);
  uzStockPlate.position.set(0, 0.025, -0.25);
  machineGun.add(uzStockPlate);
  var uzTrig = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.005, 6, 12, Math.PI * 0.85), mgDark);
  uzTrig.rotation.x = Math.PI / 2;
  uzTrig.position.set(0, -0.04, -0.01);
  machineGun.add(uzTrig);
  bake(machineGun, { rim: 0xffb080, rimAmt: 0.4 });
  return machineGun;
}

/** Side profile (z forward along +x of the shape) pushed out to a thickness, with beveled edges. */
function profile(points, width, bevel, mat) {
  var sh = new THREE.Shape();
  points.forEach(function (p, i) {
    if (i) sh.lineTo(p[0], p[1]);
    else sh.moveTo(p[0], p[1]);
  });
  var g = new THREE.ExtrudeGeometry(sh, {
    depth: width - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 2
  });
  g.translate(0, 0, -(width - bevel * 2) / 2);
  g.rotateY(Math.PI / 2);
  return new THREE.Mesh(g, mat);
}

function part(geo, mat, x, y, z) {
  var m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}

/** The pistol as seen down its own sights; the muzzle points along -z. */
function makeSidearm() {
  var steel = litMat({ color: 0x3d4448, metalness: 0.55, roughness: 0.34 });
  var dark = litMat({ color: 0x131618, metalness: 0.3, roughness: 0.55 });
  var glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 2.2, 0.8) });
  var g = new THREE.Group();
  g.add(
    profile(
      [
        [-0.115, 0.012],
        [-0.115, 0.043],
        [-0.106, 0.05],
        [0.142, 0.05],
        [0.158, 0.04],
        [0.158, 0.012]
      ],
      0.034,
      0.004,
      steel
    ),
    profile(
      [
        [-0.105, -0.012],
        [-0.112, 0.01],
        [0.135, 0.01],
        [0.135, -0.004],
        [0.02, -0.014]
      ],
      0.029,
      0.003,
      dark
    ),
    profile(
      [
        [-0.1, 0],
        [-0.035, 0],
        [-0.055, -0.115],
        [-0.122, -0.115]
      ],
      0.032,
      0.006,
      dark
    ),
    profile(
      [
        [-0.052, -0.004],
        [0.026, -0.004],
        [0.022, -0.046],
        [-0.042, -0.05],
        [-0.042, -0.043],
        [0.013, -0.039],
        [0.017, -0.01],
        [-0.052, -0.01]
      ],
      0.012,
      0.002,
      dark
    )
  );
  // Grip serrations, ejection port, barrel, hammer
  for (var i = 0; i < 6; i++) {
    g.add(part(new THREE.BoxGeometry(0.0352, 0.026, 0.003), dark, 0, 0.029, 0.1 - i * 0.008));
  }
  g.add(
    part(new THREE.BoxGeometry(0.02, 0.012, 0.05), dark, 0.0085, 0.0455, -0.01),
    part(new THREE.BoxGeometry(0.008, 0.018, 0.012), steel, 0, 0.036, 0.118)
  );
  var bore = part(new THREE.CylinderGeometry(0.0095, 0.0095, 0.012, 16), dark, 0, 0.03, -0.16);
  bore.rotation.x = Math.PI / 2;
  g.add(bore);
  // Sights
  g.add(
    part(new THREE.BoxGeometry(0.009, 0.011, 0.012), dark, -0.0105, 0.055, 0.098),
    part(new THREE.BoxGeometry(0.009, 0.011, 0.012), dark, 0.0105, 0.055, 0.098),
    part(new THREE.BoxGeometry(0.005, 0.011, 0.014), dark, 0, 0.055, -0.138)
  );
  bake(g, { rim: 0xbfffd8, rimAmt: 0.22 });
  g.add(
    part(new THREE.BoxGeometry(0.003, 0.003, 0.001), glow, -0.0105, 0.056, 0.1045),
    part(new THREE.BoxGeometry(0.003, 0.003, 0.001), glow, 0.0105, 0.056, 0.1045),
    part(new THREE.BoxGeometry(0.003, 0.003, 0.001), glow, 0, 0.0575, -0.1305)
  );
  return g;
}

/** The machine gun from behind: boxy receiver, magazine through the grip, stubby barrel. */
function makeSmgView() {
  var steel = litMat({ color: 0x343b3f, metalness: 0.5, roughness: 0.36 });
  var dark = litMat({ color: 0x121517, metalness: 0.3, roughness: 0.55 });
  var hot = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1, 0.3) });
  var g = new THREE.Group();
  g.add(
    profile(
      [
        [-0.13, 0.002],
        [-0.13, 0.05],
        [-0.118, 0.06],
        [0.2, 0.06],
        [0.21, 0.05],
        [0.21, 0.002]
      ],
      0.05,
      0.005,
      steel
    ),
    profile(
      [
        [-0.09, -0.02],
        [-0.1, 0.004],
        [0.19, 0.004],
        [0.19, -0.016]
      ],
      0.042,
      0.004,
      dark
    ),
    part(new RoundedBoxGeometry(0.036, 0.13, 0.06, 2, 0.007), dark, 0, -0.075, 0.03),
    part(new THREE.BoxGeometry(0.026, 0.11, 0.042), steel, 0, -0.185, 0.026),
    part(new THREE.BoxGeometry(0.03, 0.008, 0.046), dark, 0, -0.243, 0.026)
  );
  var barrel = part(new THREE.CylinderGeometry(0.0125, 0.0125, 0.12, 16), dark, 0, 0.032, -0.265);
  var nut = part(new THREE.CylinderGeometry(0.021, 0.021, 0.03, 16), steel, 0, 0.032, -0.222);
  var tip = part(new THREE.CylinderGeometry(0.0165, 0.0165, 0.035, 16), steel, 0, 0.032, -0.31);
  [barrel, nut, tip].forEach(function (m) {
    m.rotation.x = Math.PI / 2;
    g.add(m);
  });
  // Cooling slots along the receiver, cocking knob, sights
  for (var i = 0; i < 5; i++) {
    g.add(part(new THREE.BoxGeometry(0.0515, 0.011, 0.02), dark, 0, 0.034, -0.17 + i * 0.03));
  }
  g.add(
    part(new THREE.CylinderGeometry(0.011, 0.008, 0.02, 14), dark, 0, 0.07, -0.05),
    part(new THREE.BoxGeometry(0.006, 0.02, 0.014), dark, -0.014, 0.069, 0.108),
    part(new THREE.BoxGeometry(0.006, 0.02, 0.014), dark, 0.014, 0.069, 0.108),
    part(new THREE.BoxGeometry(0.006, 0.02, 0.012), dark, 0, 0.069, -0.19)
  );
  bake(g, { rim: 0xffc79a, rimAmt: 0.22 });
  g.add(part(new THREE.BoxGeometry(0.0035, 0.0035, 0.001), hot, 0, 0.075, -0.1835));
  return g;
}

/** A hand closed around a grip at the origin, with its forearm. side: 1 right, -1 left. */
function makeHand(side, skin, sleeve) {
  var g = new THREE.Group();
  function finger(w, x, y, z, ry) {
    var m = part(new RoundedBoxGeometry(w, 0.021, 0.022, 3, 0.0095), skin, x * side, y, z);
    m.rotation.y = ry * side;
    g.add(m);
  }
  // Palm and heel behind the grip
  var palm = part(
    new RoundedBoxGeometry(0.036, 0.088, 0.062, 4, 0.016),
    skin,
    0.021 * side,
    0,
    0.03
  );
  g.add(palm);
  // Three fingers wrap the front; their tips show on the far side
  for (var i = 0; i < 3; i++) {
    var y = 0.022 - i * 0.0225;
    finger(0.05, 0.004, y, -0.034 + i * 0.004, 0);
    finger(0.04, -0.021, y, -0.016 + i * 0.004, 1.35);
  }
  // Thumb along the far side
  var thumb = part(
    new RoundedBoxGeometry(0.02, 0.022, 0.066, 3, 0.0095),
    skin,
    -0.022 * side,
    0.041,
    0.004
  );
  thumb.rotation.x = 0.12;
  g.add(thumb);
  var web = part(new RoundedBoxGeometry(0.05, 0.03, 0.036, 3, 0.014), skin, 0, 0.034, 0.045);
  g.add(web);
  var fore = new THREE.Group();
  fore.position.set(0.016 * side, -0.012, 0.055);
  fore.rotation.set(0.42, 0.2 * side, 0);
  var wrist = part(new THREE.CylinderGeometry(0.027, 0.031, 0.09, 16), skin, 0, 0, 0.035);
  wrist.rotation.x = Math.PI / 2;
  wrist.scale.x = 0.85;
  var cuff = part(new THREE.CylinderGeometry(0.041, 0.066, 0.62, 18), sleeve, 0, 0, 0.375);
  cuff.rotation.x = Math.PI / 2;
  fore.add(wrist, cuff);
  g.add(fore);
  return g;
}

/** Weapon in hand. Drawn at a third of life size right by the lens, so walls never cut it. */
function createViewModel(camera) {
  var holder = new THREE.Group();
  holder.scale.setScalar(0.3);
  camera.add(holder);
  var rig = new THREE.Group();
  holder.add(rig);
  var skin = litMat({ color: 0xc79a78, roughness: 0.6 }, { rimAmt: 0.12 });
  var sleeve = litMat({ color: 0x101314, roughness: 0.42 }, { rimAmt: 0.3 });
  function hand(side, x, y, z) {
    var h = makeHand(side, skin, sleeve);
    h.position.set(x, y, z);
    return h;
  }
  var pistol = new THREE.Group();
  var right = hand(1, 0, -0.06, 0.082);
  right.rotation.x = 0.16;
  // Trigger finger, straight along the frame
  var index = part(
    new RoundedBoxGeometry(0.02, 0.021, 0.075, 3, 0.0095),
    skin,
    0.021,
    -0.012,
    0.018
  );
  pistol.add(makeSidearm(), right, index);
  var smg = new THREE.Group();
  var left = hand(-1, 0, -0.055, -0.125);
  left.rotation.set(0.05, -0.12, 0);
  smg.add(makeSmgView(), hand(1, 0, -0.062, 0.035), left);
  rig.add(pistol, smg);

  var flashMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(1.1, 0.85, 0.42),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  var flash = new THREE.Group();
  for (var i = 0; i < 3; i++) {
    var p = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.3, 4, 1, true), flashMat);
    p.rotation.set(-Math.PI / 2, 0, (i / 3) * Math.PI);
    p.position.z = -0.12;
    flash.add(p);
  }
  var star = new THREE.Mesh(new THREE.CircleGeometry(0.09, 5), flashMat);
  flash.add(star);
  flash.visible = false;
  rig.add(flash);

  var kick = 0;
  var flashT = 0;
  var raise = 0;
  var swayX = 0;
  var swayY = 0;
  var muzzle = new THREE.Vector3();
  return {
    /** World position of the muzzle. */
    muzzle: function () {
      flash.updateWorldMatrix(true, false);
      return muzzle.setFromMatrixPosition(flash.matrixWorld);
    },
    fire: function (auto) {
      kick = Math.min(1.3, kick + (auto ? 0.42 : 1));
      flashT = 0.045;
      flash.rotation.z = Math.random() * 6;
    },
    /** s: { weapon: null | "pistol" | "smg", yawRate, pitchRate, bob, bobAmt, calm, narrow } */
    update: function (dt, s) {
      var want = s.weapon ? 1 : 0;
      raise += (want - raise) * Math.min(1, dt * 8);
      kick *= Math.exp(-dt * 13);
      flashT -= dt;
      flash.visible = flashT > 0;
      var k = Math.min(1, dt * 10);
      swayX += (Math.max(-0.06, Math.min(0.06, s.yawRate * 0.012)) - swayX) * k;
      swayY += (Math.max(-0.05, Math.min(0.05, s.pitchRate * 0.012)) - swayY) * k;
      rig.visible = raise > 0.02;
      if (s.weapon) {
        pistol.visible = s.weapon === "pistol";
        smg.visible = s.weapon === "smg";
      }
      var bx = s.calm ? 0 : Math.sin(s.bob * 0.5) * 0.016 * s.bobAmt;
      var by = s.calm ? 0 : -Math.abs(Math.cos(s.bob * 0.5)) * 0.016 * s.bobAmt;
      rig.position.set(
        (s.narrow ? 0.13 : 0.24) + swayX + bx,
        -0.2 + swayY + by - (1 - raise) * 0.5,
        -0.54 + kick * 0.075
      );
      rig.rotation.set(kick * 0.13 - (1 - raise) * 0.9, (s.narrow ? 0.06 : 0.05) + swayX * 0.8, 0);
      flash.position.set(0, 0.03, pistol.visible ? -0.2 : -0.36);
    }
  };
}

export { makePistol, makeSmg, makeHand, createViewModel };
