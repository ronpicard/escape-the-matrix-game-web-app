/** Story objects: doors, weapon cases, keys, signs, and the small jokes on the walls. */
import * as THREE from "three";
import { KEY_MARGIN, keySpotFree } from "./logic.js";
import { litMat, codeMaterial } from "./materials.js";
import { makePistol, makeSmg } from "./weapons.js";
import {
  ROOM_H,
  DOOR_H,
  ROOM_SIZE,
  TRINITY_Z1,
  DOOR_DEFS,
  EXIT_HALL_CASE_X,
  EXIT_HALL_CASE_Z,
  KEY_DEFS,
  COLOR_MAP
} from "./constants.js";

function glow(hex, boost, opacity) {
  return new THREE.MeshBasicMaterial({
    color: new THREE.Color(hex).multiplyScalar(boost || 1),
    transparent: opacity != null,
    opacity: opacity != null ? opacity : 1
  });
}

function glassMat(hex) {
  return new THREE.MeshStandardMaterial({
    color: hex,
    transparent: true,
    opacity: 0.16,
    roughness: 0.05,
    metalness: 0.4,
    side: THREE.DoubleSide,
    depthWrite: false
  });
}

function canvasTexture(cv) {
  var t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** The way out: a sheet of white light that wakes up when the exit opens. */
function buildFinalExit(scene, game, pool) {
  var z = TRINITY_Z1 - 0.06;
  var h = ROOM_H - 1.1;
  var mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uOpen: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uTime, uOpen; varying vec2 vUv;
void main(){
  vec2 p = (vUv - 0.5) * vec2(1.0, 1.7);
  float d = length(p);
  float rays = 0.5 + 0.5 * sin(atan(p.y, p.x) * 14.0 + uTime * 0.7 + sin(d * 9.0 - uTime * 2.0));
  float core = exp(-d * 3.2) * 1.7 + 0.32 + rays * 0.16 * exp(-d * 1.4);
  float bars = 0.92 + 0.08 * sin(vUv.y * 190.0 - uTime * 6.0);
  float reveal = smoothstep(0.0, 0.06, uOpen * 0.62 - abs(vUv.x - 0.5));
  vec3 c = mix(vec3(0.25, 0.95, 0.85), vec3(1.0), clamp(core * 0.6, 0.0, 1.0)) * core * bars;
  // Shut: a ribbed gate with light leaking through the middle
  float rib = smoothstep(0.42, 0.5, abs(fract(vUv.y * 11.0) - 0.5));
  float leaf = smoothstep(0.02, 0.0, abs(abs(vUv.x - 0.5) - 0.25) - 0.004);
  vec3 gate = vec3(0.012, 0.05, 0.045) * (0.55 + 0.45 * vUv.y) * (1.0 - 0.75 * max(rib, leaf));
  float seam = exp(-abs(vUv.x - 0.5) * 34.0) * (0.75 + 0.25 * sin(vUv.y * 9.0 - uTime * 2.4));
  gate += vec3(0.12, 0.75, 0.62) * seam;
  gl_FragColor = vec4(mix(gate, c, reveal), 1.0);
}`,
    side: THREE.DoubleSide
  });
  var sheet = new THREE.Mesh(new THREE.PlaneGeometry(3.5, h), mat);
  sheet.position.set(7, h / 2, z);
  scene.add(sheet);
  game.finalExit = {
    uniforms: mat.uniforms,
    light: pool.add({ x: 7, y: 2.6, z: z - 1.4, color: 0xbffff4, power: 0, range: 16, room: 5 })
  };
  var cv = document.createElement("canvas");
  cv.width = 256;
  cv.height = 96;
  var c = cv.getContext("2d");
  c.fillStyle = "#001812";
  c.fillRect(0, 0, 256, 96);
  c.strokeStyle = "#00ffcc";
  c.lineWidth = 5;
  c.strokeRect(5, 5, 246, 86);
  c.font = "bold 54px ui-monospace, Menlo, Consolas, monospace";
  c.fillStyle = "#00ffcc";
  c.textAlign = "center";
  c.fillText("EXIT", 128, 66);
  var sign = new THREE.Mesh(
    new THREE.PlaneGeometry(1.7, 0.64),
    new THREE.MeshBasicMaterial({ map: canvasTexture(cv) })
  );
  sign.rotation.y = Math.PI;
  sign.position.set(7, h + 0.55, TRINITY_Z1 - 0.12);
  scene.add(sign);
}

/** Sliding doors. `open` runs 0 to 1; the panel lifts into the wall above. */
function buildDoors(scene, game, shared) {
  game.doors = {};
  function door(id, a, p, mn, mx, hex) {
    var g = new THREE.Group();
    var len = mx - mn - 0.12;
    var panel = new THREE.Mesh(
      new THREE.BoxGeometry(len, DOOR_H, 0.16),
      codeMaterial(shared, {
        base: 0x2a3330,
        base2: 0x161d1a,
        tint: hex,
        panel: [0.875, 1.7],
        rain: 0.9,
        seam: 0.5,
        rough: 0.4
      })
    );
    panel.position.y = DOOR_H / 2;
    g.add(panel);
    [-1, 1].forEach(function (s) {
      [0.35, 1.7, 3.05].forEach(function (y) {
        var bar = new THREE.Mesh(new THREE.BoxGeometry(len - 0.3, 0.05, 0.02), glow(hex, 1.2));
        bar.position.set(0, y, s * 0.09);
        g.add(bar);
      });
      var lock = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 10, 28), glow(hex, 1.3));
      lock.position.set(0, 1.7, s * 0.11);
      g.add(lock);
      var hub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.2, 0.2, 0.03, 24),
        litMat({ color: 0x0c100e, metalness: 0.5 })
      );
      hub.rotation.x = Math.PI / 2;
      hub.position.set(0, 1.7, s * 0.1);
      g.add(hub);
    });
    if (a === "x") {
      g.rotation.y = Math.PI / 2;
      g.position.set(p, 0, (mn + mx) / 2);
    } else g.position.set((mn + mx) / 2, 0, p);
    scene.add(g);
    game.doors[id] = { group: g, open: 0, target: 0 };
  }
  DOOR_DEFS.forEach(function (d) {
    door(d.id, d.a, d.p, d.mn, d.mx, COLOR_MAP[d.id]);
  });
  door("hall", "z", 28, 5, 9, 0xff5544);
  door("chamber", "z", 42, 5, 9, 0xff66cc);
  game.doors.chamber.open = game.doors.chamber.target = 1;
}

/** Lit name plates over each doorway, readable from both rooms. */
function buildSigns(scene) {
  function sign(text, x, z, rotY, color) {
    var sc = document.createElement("canvas");
    sc.width = 512;
    sc.height = 112;
    var c = sc.getContext("2d");
    c.fillStyle = "#060a08";
    c.fillRect(0, 0, 512, 112);
    c.strokeStyle = color;
    c.lineWidth = 5;
    c.strokeRect(5, 5, 502, 102);
    c.font = "bold 58px ui-monospace, Menlo, Consolas, monospace";
    c.fillStyle = color;
    c.textAlign = "center";
    c.fillText(text, 256, 77);
    var m = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 0.46),
      new THREE.MeshBasicMaterial({ map: canvasTexture(sc) })
    );
    m.position.set(x, 3.95, z);
    m.rotation.y = rotY;
    scene.add(m);
  }
  var E = Math.PI / 2;
  sign("OFFICE", 13.9, 7, -E, "#a6ff7a");
  sign("HUB", 14.1, 7, E, "#5dff8d");
  sign("SERVER ROOM", 7, 0.1, 0, "#5dff8d");
  sign("HUB", 7, -0.1, Math.PI, "#5dff8d");
  sign("ARCHIVE", 0.1, 7, E, "#ff7a6b");
  sign("HUB", -0.1, 7, -E, "#5dff8d");
  sign("EXIT HALL", 7, 13.9, Math.PI, "#7ab4ff");
  sign("HUB", 7, 14.1, 0, "#5dff8d");
  sign("EXIT", 7, 27.9, Math.PI, "#5dff8d");
  sign("EXIT HALL", 7, 28.1, 0, "#7ab4ff");
}

function buildPistolCase(scene, game, furnHits, pool) {
  pool.add({ x: 7, y: 2.3, z: 10.5, color: 0x66ccff, power: 7, range: 6, room: 0 });
  // Floating pistol in glass case — between pills and Exit Hall door
  var floatingGun = makePistol();
  floatingGun.scale.setScalar(1.7);
  floatingGun.position.set(7, 1.3, 10.5);
  scene.add(floatingGun);
  game.gunMesh = floatingGun;

  // Glass case around gun
  var caseGlass = glassMat(0x88ccff);
  var glassCase = new THREE.Group();
  var gcFront = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.8), caseGlass);
  gcFront.position.set(0, 0.9, 0.6);
  glassCase.add(gcFront);
  var gcBack = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.8), caseGlass);
  gcBack.position.set(0, 0.9, -0.6);
  glassCase.add(gcBack);
  var gcLeft = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.8), caseGlass);
  gcLeft.rotation.y = Math.PI / 2;
  gcLeft.position.set(-0.6, 0.9, 0);
  glassCase.add(gcLeft);
  var gcRight = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.8), caseGlass);
  gcRight.rotation.y = Math.PI / 2;
  gcRight.position.set(0.6, 0.9, 0);
  glassCase.add(gcRight);
  var gcTop = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), caseGlass);
  gcTop.rotation.x = Math.PI / 2;
  gcTop.position.set(0, 1.8, 0);
  glassCase.add(gcTop);
  var pedestal = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.15, 1.3), litMat({ color: 0x444444 }));
  pedestal.position.set(0, 0.075, 0);
  glassCase.add(pedestal);
  var gunFloorGlow = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.03, 8, 24), glow(0x00ccff, 1.2));
  gunFloorGlow.rotation.x = -Math.PI / 2;
  gunFloorGlow.position.set(0, 0.02, 0);
  glassCase.add(gunFloorGlow);
  glassCase.position.set(7, 0, 10.5);
  scene.add(glassCase);
  game.glassCase = glassCase;
  furnHits.push({ x: 7, z: 10.5, hw: 1.0, hd: 1.0 });
}

function buildArmoryCase(scene, game, furnHits, pool) {
  pool.add({
    x: EXIT_HALL_CASE_X,
    y: 2.4,
    z: EXIT_HALL_CASE_Z,
    color: 0xff8855,
    power: 9,
    range: 7,
    room: 4
  });
  // Exit Hall (room 4) — armory glass case + machine gun (opens when all agents there are dead)
  var exitHallCase = new THREE.Group();
  var ehGlassMat = glassMat(0xaaeeff);
  var ehFront = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.85), ehGlassMat);
  ehFront.position.set(0, 0.92, 0.65);
  exitHallCase.add(ehFront);
  var ehBack = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.85), ehGlassMat);
  ehBack.position.set(0, 0.92, -0.65);
  exitHallCase.add(ehBack);
  var ehLeft = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.85), ehGlassMat);
  ehLeft.rotation.y = Math.PI / 2;
  ehLeft.position.set(-0.65, 0.92, 0);
  exitHallCase.add(ehLeft);
  var ehRight = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.85), ehGlassMat);
  ehRight.rotation.y = Math.PI / 2;
  ehRight.position.set(0.65, 0.92, 0);
  exitHallCase.add(ehRight);
  var ehTop = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.35), ehGlassMat);
  ehTop.rotation.x = Math.PI / 2;
  ehTop.position.set(0, 1.85, 0);
  exitHallCase.add(ehTop);
  var ehPed = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.16, 1.4), litMat({ color: 0x3a3a3a }));
  ehPed.position.set(0, 0.08, 0);
  exitHallCase.add(ehPed);
  var ehGlow = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.035, 8, 24), glow(0xff6644, 1.2));
  ehGlow.rotation.x = -Math.PI / 2;
  ehGlow.position.set(0, 0.02, 0);
  exitHallCase.add(ehGlow);
  var machineGun = makeSmg();
  machineGun.scale.setScalar(2);
  machineGun.position.set(0, 1.38, 0);
  exitHallCase.add(machineGun);
  exitHallCase.position.set(EXIT_HALL_CASE_X, 0, EXIT_HALL_CASE_Z);
  scene.add(exitHallCase);
  game.exitHallGlassCase = exitHallCase;
  game.exitHallMGMesh = machineGun;
  game.exitHallGlassMeshes = [ehFront, ehBack, ehLeft, ehRight, ehTop];
  furnHits.push({ x: EXIT_HALL_CASE_X, z: EXIT_HALL_CASE_Z, hw: 1.05, hd: 1.05 });
}

function buildKeys(scene, game, furnHits, pool) {
  // Keys — actual key shapes at random positions in their rooms
  function randomKeyPos(rx, rz) {
    for (var attempt = 0; attempt < 30; attempt++) {
      var kx = rx + KEY_MARGIN + Math.random() * (ROOM_SIZE - KEY_MARGIN * 2);
      var kz = rz + KEY_MARGIN + Math.random() * (ROOM_SIZE - KEY_MARGIN * 2);
      if (keySpotFree(kx, kz, furnHits)) return { x: kx, z: kz };
    }
    return { x: rx + ROOM_SIZE / 2, z: rz + ROOM_SIZE / 2 };
  }

  for (var ki = 0; ki < KEY_DEFS.length; ki++) {
    var k = KEY_DEFS[ki];
    var kPos = randomKeyPos(k.rx, k.rz);
    k.x = kPos.x;
    k.z = kPos.z;

    var keyColor = COLOR_MAP[k.id];
    var keyMat = glow(keyColor, 1.25);
    var keyGroup = new THREE.Group();

    // Key bow (ring/handle at top)
    var bow = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.04, 8, 16), keyMat);
    bow.position.y = 0.25;
    keyGroup.add(bow);
    // Bow fill
    var bowFill = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.04, 8),
      glow(keyColor, 1, 0.3)
    );
    bowFill.rotation.x = Math.PI / 2;
    bowFill.position.y = 0.25;
    keyGroup.add(bowFill);

    // Key shaft
    var shaft = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.35, 0.03), keyMat);
    shaft.position.y = -0.07;
    keyGroup.add(shaft);

    // Key teeth (3 teeth on the shaft)
    var toothMat = keyMat;
    var tooth1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.03), toothMat);
    tooth1.position.set(0.05, -0.12, 0);
    keyGroup.add(tooth1);
    var tooth2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.04, 0.03), toothMat);
    tooth2.position.set(0.06, -0.2, 0);
    keyGroup.add(tooth2);
    var tooth3 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.03), toothMat);
    tooth3.position.set(0.04, -0.05, 0);
    keyGroup.add(tooth3);

    keyGroup.position.set(kPos.x, 1.3, kPos.z);
    scene.add(keyGroup);

    // Glow light
    var keyLight = pool.add({
      x: kPos.x,
      y: 1.5,
      z: kPos.z,
      color: keyColor,
      power: 12,
      range: 7,
      room: [1, 2, 3][ki]
    });

    // Glow ring on floor
    var floorGlow = new THREE.Mesh(
      new THREE.TorusGeometry(0.6, 0.03, 8, 24),
      glow(keyColor, 1, 0.6)
    );
    floorGlow.rotation.x = -Math.PI / 2;
    floorGlow.position.set(kPos.x, 0.03, kPos.z);
    scene.add(floorGlow);

    game.keyMeshes[k.id] = { mesh: keyGroup, ring: floorGlow, light: keyLight };
  }
}

function buildEggs(scene, game, pool) {
  // Floating spoon in Archive — "There is no spoon"
  var spoonGroup = new THREE.Group();
  spoonGroup.position.set(-8, 1.5, 5);
  var spoonMat = litMat({
    color: 0xcccccc
  });
  var spoonHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.3, 6), spoonMat);
  spoonHandle.position.y = -0.1;
  spoonGroup.add(spoonHandle);
  var spoonBowl = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), spoonMat);
  spoonBowl.position.y = 0.06;
  spoonBowl.scale.set(1, 0.4, 1);
  spoonGroup.add(spoonBowl);
  scene.add(spoonGroup);
  game.spoon = spoonGroup;

  // Red pill & Blue pill on Hub console
  var pillMat1 = litMat({
    color: 0xff0000
  });
  var pillRed = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 4), pillMat1);
  pillRed.position.set(6.8, 1.09, 6.72);
  pillRed.scale.set(1, 0.6, 1);
  scene.add(pillRed);
  var pillMat2 = litMat({
    color: 0x0044ff
  });
  var pillBlue = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 4), pillMat2);
  pillBlue.position.set(7.2, 1.09, 6.72);
  pillBlue.scale.set(1, 0.6, 1);
  scene.add(pillBlue);
  // Ringing phone in Server Room
  var phoneGrp = new THREE.Group();
  phoneGrp.position.set(10, 0.85, -10);
  phoneGrp.add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.12), litMat({ color: 0x222222 })));
  var phoneHandset = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.04, 0.18),
    litMat({ color: 0x111111 })
  );
  phoneHandset.position.y = 0.04;
  phoneGrp.add(phoneHandset);
  var phoneLight = pool.add({
    x: 10,
    y: 1.5,
    z: -10,
    color: 0x00ff41,
    power: 4,
    range: 5,
    room: 2
  });
  scene.add(phoneGrp);
  game.phone = { light: phoneLight, handset: phoneHandset };
}

function buildBooth(scene, game, pool) {
  // Phone booth in Hub corner
  var boothGroup = new THREE.Group();
  boothGroup.position.set(1.5, 0, 12.5);
  var boothMat = litMat({
    color: 0xcc2222
  });
  var boothFrame = litMat({
    color: 0x555555
  });
  var boothGlass = glassMat(0x88ffcc);
  // Base
  var boothBase = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.1, 1.0), boothFrame);
  boothBase.position.set(0, 0.05, 0);
  boothGroup.add(boothBase);
  // Back wall
  var backWall = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.8, 0.06), boothMat);
  backWall.position.set(0, 1.45, -0.47);
  boothGroup.add(backWall);
  // Side walls
  var sideL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.8, 1.0), boothMat);
  sideL.position.set(-0.47, 1.45, 0);
  boothGroup.add(sideL);
  var sideR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.8, 1.0), boothMat);
  sideR.position.set(0.47, 1.45, 0);
  boothGroup.add(sideR);
  // Roof
  var roof = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.08, 1.0), boothMat);
  roof.position.set(0, 2.84, 0);
  boothGroup.add(roof);
  // Glass panels on sides
  var glassL = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 2.0), boothGlass);
  glassL.rotation.y = Math.PI / 2;
  glassL.position.set(-0.44, 1.5, 0);
  boothGroup.add(glassL);
  var glassR = glassL.clone();
  glassR.position.set(0.44, 1.5, 0);
  boothGroup.add(glassR);
  // Phone inside — more visible
  var phoneMat = litMat({
    color: 0x222222
  });
  var phoneBox = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 0.1), phoneMat);
  phoneBox.position.set(0, 1.4, -0.4);
  boothGroup.add(phoneBox);
  // Coin slot
  var coinSlot = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.02, 0.02),
    litMat({ color: 0x444444 })
  );
  coinSlot.position.set(0, 1.52, -0.34);
  boothGroup.add(coinSlot);
  // Handset cradle
  var cradle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.06), phoneMat);
  cradle.position.set(0, 1.55, -0.36);
  boothGroup.add(cradle);
  // Handset — earpiece, body, mouthpiece
  var handsetMat = litMat({
    color: 0x111111
  });
  var hsEar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.06, 6), handsetMat);
  hsEar.position.set(0, 1.58, -0.4);
  boothGroup.add(hsEar);
  var hsBody = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.14, 6), handsetMat);
  hsBody.rotation.x = Math.PI / 2;
  hsBody.position.set(0, 1.58, -0.33);
  boothGroup.add(hsBody);
  var hsMouth = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.06, 6), handsetMat);
  hsMouth.position.set(0, 1.58, -0.26);
  boothGroup.add(hsMouth);
  // Cord
  var cord = new THREE.Mesh(
    new THREE.CylinderGeometry(0.006, 0.006, 0.25, 6),
    litMat({ color: 0x333333 })
  );
  cord.position.set(0, 1.42, -0.32);
  cord.rotation.x = 0.3;
  boothGroup.add(cord);
  // Number pad glow
  var padGlow = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.01), glow(0x33dd66, 1.2));
  padGlow.position.set(0, 1.35, -0.34);
  boothGroup.add(padGlow);
  // Interior light
  var boothLight = pool.add({
    x: 1.5,
    y: 2.3,
    z: 12.6,
    color: 0x7dffb0,
    power: 8,
    range: 5,
    room: 0
  });
  game.boothLight = boothLight;
  // "TELEPHONE" sign on top
  var telCanvas = document.createElement("canvas");
  telCanvas.width = 256;
  telCanvas.height = 48;
  var telCtx = telCanvas.getContext("2d");
  telCtx.fillStyle = "rgba(0,0,0,0.9)";
  telCtx.fillRect(0, 0, 256, 48);
  telCtx.font = "bold 16px monospace";
  telCtx.fillStyle = "#00ff41";
  telCtx.textAlign = "center";
  telCtx.fillText("TELEPHONE", 128, 32);
  var telTex = canvasTexture(telCanvas);
  var telSign = new THREE.Sprite(new THREE.SpriteMaterial({ map: telTex, transparent: true }));
  telSign.scale.set(1.0, 0.3, 1);
  telSign.position.set(0, 3.0, 0);
  boothGroup.add(telSign);
  scene.add(boothGroup);
  game.boothHandsetParts = [hsEar, hsBody, hsMouth];
}

function buildWallArt(scene, game) {
  // === WALL ART — Matrix-themed paintings ===
  function makeWallArt(lines, x, y, z, rotY, w, h, bgColor, textColor, frameColor) {
    var ac = document.createElement("canvas");
    ac.width = 512;
    ac.height = Math.round(512 * (h / w));
    var actx = ac.getContext("2d");
    actx.scale(2, 2);
    var aw = 256;
    var ah = ac.height / 2;
    // Background
    actx.fillStyle = bgColor || "rgba(5,5,5,0.95)";
    actx.fillRect(0, 0, aw, ah);
    // Frame border
    actx.strokeStyle = frameColor || "#00ff41";
    actx.lineWidth = 4;
    actx.strokeRect(4, 4, aw - 8, ah - 8);
    // Inner frame
    actx.strokeStyle = frameColor || "#00ff41";
    actx.lineWidth = 1;
    actx.globalAlpha = 0.3;
    actx.strokeRect(12, 12, aw - 24, ah - 24);
    actx.globalAlpha = 1;
    // Text lines
    actx.fillStyle = textColor || "#00ff41";
    actx.textAlign = "center";
    var lineH = ah / (lines.length + 2);
    for (var li = 0; li < lines.length; li++) {
      var fontSize = lines[li].size || 20;
      actx.font = (lines[li].bold ? "bold " : "") + fontSize + "px monospace";
      actx.fillStyle = lines[li].color || textColor || "#00ff41";
      actx.fillText(lines[li].text, aw / 2, lineH * (li + 1.5));
    }
    var atex = canvasTexture(ac);
    var artMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: atex, transparent: true, side: THREE.DoubleSide })
    );
    artMesh.position.set(x, y, z);
    artMesh.rotation.y = rotY || 0;
    scene.add(artMesh);
  }

  // HUB — Motivational poster
  makeWallArt(
    [
      { text: "WELCOME TO", size: 16 },
      { text: "THE MATRIX", size: 28, bold: true },
      { text: "", size: 10 },
      { text: "You are being watched.", size: 14, color: "#888888" },
      { text: "Have a nice day.", size: 14, color: "#888888" }
    ],
    3,
    2.0,
    0.05,
    0,
    2.0,
    1.4,
    "#050505",
    "#00ff41",
    "#00ff41"
  );

  // HUB — Wanted poster on west wall
  makeWallArt(
    [
      { text: "W A N T E D", size: 26, bold: true, color: "#ff4444" },
      { text: "", size: 8 },
      { text: "MR. ANDERSON", size: 22, bold: true },
      { text: 'a.k.a. "Neo"', size: 16 },
      { text: "", size: 8 },
      { text: "For crimes against", size: 14, color: "#888888" },
      { text: "the system", size: 14, color: "#888888" }
    ],
    0.05,
    1.8,
    1.5,
    Math.PI / 2,
    1.6,
    1.8,
    "#0a0500",
    "#ffcc00",
    "#ff4444"
  );

  // OFFICE — Employee of the month
  makeWallArt(
    [
      { text: "EMPLOYEE OF", size: 18 },
      { text: "THE MONTH", size: 22, bold: true },
      { text: "", size: 8 },
      { text: "AGENT SMITH", size: 20, bold: true, color: "#ffcc00" },
      { text: "", size: 8 },
      { text: '"Most humans deleted"', size: 12, color: "#888888" }
    ],
    21,
    2.0,
    0.05,
    0,
    1.6,
    1.6,
    "#050505",
    "#00ff41",
    "#ffaa00"
  );

  // OFFICE — Bug report
  makeWallArt(
    [
      { text: "THERE IS NO BUG", size: 20, bold: true },
      { text: "", size: 10 },
      { text: "ONLY", size: 16, color: "#888888" },
      { text: "", size: 8 },
      { text: "FEATURES", size: 24, bold: true, color: "#00ccff" }
    ],
    27.95,
    1.8,
    7,
    -Math.PI / 2,
    1.4,
    1.2,
    "#050510",
    "#00ff41",
    "#00ccff"
  );

  // SERVER ROOM — Uptime sign
  makeWallArt(
    [
      { text: "DAYS SINCE", size: 18 },
      { text: "LAST GLITCH", size: 18 },
      { text: "", size: 10 },
      { text: "0", size: 48, bold: true, color: "#ff4444" }
    ],
    7,
    1.8,
    -13.95,
    Math.PI,
    1.4,
    1.4,
    "#050000",
    "#00ff41",
    "#ff4444"
  );

  // SERVER ROOM — Emergency sign
  makeWallArt(
    [
      { text: "IN CASE OF", size: 16 },
      { text: "EMERGENCY", size: 20, bold: true, color: "#ff4444" },
      { text: "", size: 8 },
      { text: "TAKE THE", size: 14, color: "#888888" },
      { text: "RED PILL", size: 24, bold: true, color: "#ff0000" }
    ],
    13.95,
    1.8,
    -7,
    -Math.PI / 2,
    1.4,
    1.6,
    "#0a0000",
    "#ffcc00",
    "#ff0000"
  );

  // ARCHIVE — Filing notice
  makeWallArt(
    [
      { text: "NOTICE", size: 22, bold: true },
      { text: "", size: 8 },
      { text: "All memories are", size: 14, color: "#888888" },
      { text: "filed under", size: 14, color: "#888888" },
      { text: "", size: 8 },
      { text: '"SIMULATION"', size: 20, bold: true, color: "#00ccff" }
    ],
    -13.95,
    1.8,
    7,
    Math.PI / 2,
    1.4,
    1.6,
    "#050505",
    "#00ff41",
    "#00ccff"
  );

  // ARCHIVE — Spoon poster
  makeWallArt(
    [
      { text: "DO NOT BEND", size: 20, bold: true },
      { text: "THE SPOONS", size: 20, bold: true },
      { text: "", size: 10 },
      { text: "- Management", size: 14, color: "#666666" },
      { text: "", size: 8 },
      { text: "(They don't exist anyway)", size: 12, color: "#444444" }
    ],
    -7,
    2.0,
    13.95,
    Math.PI,
    1.5,
    1.4,
    "#050505",
    "#cccccc",
    "#888888"
  );

  // EXIT HALL — Last warning
  makeWallArt(
    [
      { text: "⚠ WARNING ⚠", size: 20, bold: true, color: "#ffaa00" },
      { text: "", size: 8 },
      { text: "Agents beyond", size: 16 },
      { text: "this point are", size: 16 },
      { text: "ARMED & CRANKY", size: 20, bold: true, color: "#ff4444" }
    ],
    0.05,
    1.8,
    21,
    Math.PI / 2,
    1.4,
    1.4,
    "#0a0500",
    "#00ff41",
    "#ffaa00"
  );

  makeWallArt(
    [
      { text: "THEY HAVE", size: 17, bold: true, color: "#ff66cc" },
      { text: "TRINITY", size: 22, bold: true, color: "#ffaaee" },
      { text: "", size: 6 },
      { text: "Negotiation: denied.", size: 11, color: "#888888" }
    ],
    3.05,
    1.85,
    50,
    Math.PI / 2,
    1.15,
    1.3,
    "#120510",
    "#ffccff",
    "#ff66cc"
  );

  makeWallArt(
    [
      { text: "EXIT", size: 18, bold: true, color: "#00ffff" },
      { text: "REAL WORLD", size: 14, color: "#88ffee" }
    ],
    11.95,
    1.9,
    58,
    -Math.PI / 2,
    1.0,
    1.1,
    "#001818",
    "#00ffcc",
    "#00ffff"
  );

  // Proximity text labels for easter eggs
  function makeProxLabel(text, x, y, z, color) {
    var lc = document.createElement("canvas");
    lc.width = 512;
    lc.height = 64;
    var lctx = lc.getContext("2d");
    lctx.font = "bold 22px monospace";
    lctx.fillStyle = color || "#00ff41";
    lctx.textAlign = "center";
    lctx.fillText(text, 256, 40);
    var ltex = canvasTexture(lc);
    var lsprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: ltex, transparent: true, depthTest: false })
    );
    lsprite.scale.set(2.5, 0.35, 1);
    lsprite.position.set(x, y, z);
    lsprite.material.opacity = 0;
    scene.add(lsprite);
    return lsprite;
  }
  game.proxLabels = [
    {
      sprite: makeProxLabel('"There is no spoon"', -8, 2.2, 5, "#cccccc"),
      x: -8,
      z: 5,
      range: 4
    },
    { sprite: makeProxLabel("Choose wisely...", 7, 1.7, 7, "#ffcc00"), x: 7, z: 7, range: 3 },
    {
      sprite: makeProxLabel("Follow the white rabbit", 20, 0.7, 7, "#ffffff"),
      x: 20,
      z: 7,
      range: 5
    },
    {
      sprite: makeProxLabel("Ring ring... pick up!", 10, 1.5, -10, "#00ff41"),
      x: 10,
      z: -10,
      range: 4
    },
    {
      sprite: makeProxLabel("The line is open, Neo...", 1.5, 2.0, 11.5, "#00ff41"),
      x: 1.5,
      z: 11.8,
      range: 2.5
    },
    {
      sprite: makeProxLabel("Break glass — collect all keys (pistol)", 7, 2.0, 10.5, "#00ccff"),
      x: 7,
      z: 10.5,
      range: 3
    },
    {
      sprite: makeProxLabel(
        "Armory — clear Exit Hall, then grab the MG",
        EXIT_HALL_CASE_X,
        2.1,
        EXIT_HALL_CASE_Z,
        "#ffaa66"
      ),
      x: EXIT_HALL_CASE_X,
      z: EXIT_HALL_CASE_Z,
      range: 5
    }
  ];
}

export {
  buildFinalExit,
  buildDoors,
  buildSigns,
  buildPistolCase,
  buildArmoryCase,
  buildKeys,
  buildEggs,
  buildBooth,
  buildWallArt
};
