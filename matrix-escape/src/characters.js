/** The cast. Shapes are built from simple parts, then merged per figure. */
import * as THREE from "three";
import { makeSpeechBubble } from "./canvasFx.js";
import { litMat } from "./materials.js";
import { bake } from "./bake.js";
import { makeHand } from "./weapons.js";
import { ROOM_SIZE, AGENT_SPAWNS, AGENT_MARGIN, AGENT_HP } from "./constants.js";

function glowMat(hex, boost) {
  return new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(boost || 1) });
}

function buildTrinity(scene, game) {
  var trinityRoot = new THREE.Group();
  trinityRoot.position.set(7, 0, 54);
  // Face the hallway entrance (south / −world Z) while caged
  trinityRoot.rotation.y = Math.PI;
  var jailMat = litMat({
    color: 0x6a7478,
    metalness: 0.7,
    roughness: 0.3
  });
  var trinityJail = new THREE.Group();
  var trinityJailFallParts = [];
  var jBarR = 0.042;
  var jBarH = 2.28;
  var jBarY = jBarH * 0.5 + 0.02;
  function addJailBar(g, x, z) {
    var jb = new THREE.Mesh(new THREE.CylinderGeometry(jBarR, jBarR, jBarH, 6), jailMat);
    jb.position.set(x, jBarY, z);
    g.add(jb);
    trinityJailFallParts.push(jb);
  }
  for (var jwi = 0; jwi < 6; jwi++) addJailBar(trinityJail, -0.92, -0.72 + jwi * 0.29);
  for (var jei = 0; jei < 6; jei++) addJailBar(trinityJail, 0.92, -0.72 + jei * 0.29);
  for (var jni = 0; jni < 5; jni++) addJailBar(trinityJail, -0.58 + jni * 0.29, 0.9);
  var jTopL2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 1.75), jailMat);
  jTopL2.position.set(-0.92, 2.38, 0.05);
  trinityJail.add(jTopL2);
  var jTopR2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 1.75), jailMat);
  jTopR2.position.set(0.92, 2.38, 0.05);
  trinityJail.add(jTopR2);
  var jTopN2 = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.06, 0.06), jailMat);
  jTopN2.position.set(0, 2.38, 0.9);
  trinityJail.add(jTopN2);
  var gateL2 = new THREE.Group();
  gateL2.position.set(-0.86, jBarY, -0.9);
  for (var gli2 = 0; gli2 < 4; gli2++) {
    var gbL2 = new THREE.Mesh(new THREE.CylinderGeometry(jBarR, jBarR, jBarH, 6), jailMat);
    gbL2.position.set(0.16 + gli2 * 0.21, 0, 0);
    gateL2.add(gbL2);
  }
  trinityJail.add(gateL2);
  var gateR2 = new THREE.Group();
  gateR2.position.set(0.86, jBarY, -0.9);
  for (var gri2 = 0; gri2 < 4; gri2++) {
    var gbR2 = new THREE.Mesh(new THREE.CylinderGeometry(jBarR, jBarR, jBarH, 6), jailMat);
    gbR2.position.set(-0.16 - gri2 * 0.21, 0, 0);
    gateR2.add(gbR2);
  }
  trinityJail.add(gateR2);
  trinityJailFallParts.push(jTopL2, jTopR2, jTopN2, gateL2, gateR2);
  trinityJail.position.set(7, 0, 54);
  scene.add(trinityJail);
  game.trinityJailGroup = trinityJail;
  game.trinityJailFallParts = trinityJailFallParts;
  game.trinityJailGateL = gateL2;
  game.trinityJailGateR = gateR2;

  // Trinity (movie-inspired): black catsuit, short sleek hair, small oval sunglasses.
  var tSkin = litMat({
    color: 0xc7a48b
  });
  var tHair = litMat({
    color: 0x0f0f12
  });
  var tLeather = litMat({
    color: 0x050505
  });
  var tLeatherHi = litMat({
    color: 0x0b0b0b
  });
  var tBoot = litMat({
    color: 0x020202
  });
  var trinBody = new THREE.Group();
  var tHead = new THREE.Mesh(new THREE.SphereGeometry(0.158, 10, 10), tSkin);
  tHead.position.set(0, 1.68, 0);
  trinBody.add(tHead);
  // Sunglasses (small ovals)
  var tFrame = litMat({
    color: 0x050505
  });
  var tLens = litMat({
    color: 0x000000
  });
  var tGlasses = new THREE.Group();
  tGlasses.position.set(0, 1.688, 0.148);
  var ovalGeo = new THREE.TorusGeometry(0.038, 0.0048, 8, 18);
  var lensGeo = new THREE.CircleGeometry(0.031, 18);
  var gL = new THREE.Mesh(ovalGeo, tFrame);
  gL.scale.x = 1.25;
  gL.position.set(-0.052, 0, 0);
  tGlasses.add(gL);
  var gR = new THREE.Mesh(ovalGeo, tFrame);
  gR.scale.x = 1.25;
  gR.position.set(0.052, 0, 0);
  tGlasses.add(gR);
  var lL = new THREE.Mesh(lensGeo, tLens);
  lL.scale.x = 1.25;
  lL.position.set(-0.052, 0, 0.008);
  tGlasses.add(lL);
  var lR = new THREE.Mesh(lensGeo, tLens);
  lR.scale.x = 1.25;
  lR.position.set(0.052, 0, 0.008);
  tGlasses.add(lR);
  var gBridge = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.01, 0.012), tFrame);
  gBridge.position.set(0, 0, 0.006);
  tGlasses.add(gBridge);
  var gTempleL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.01, 0.01), tFrame);
  gTempleL.position.set(-0.15, 0, -0.03);
  gTempleL.rotation.y = 0.6;
  tGlasses.add(gTempleL);
  var gTempleR = gTempleL.clone();
  gTempleR.position.set(0.15, 0, -0.03);
  gTempleR.rotation.y = -0.6;
  tGlasses.add(gTempleR);
  trinBody.add(tGlasses);

  // Sleek short hair (pixie/bob)
  var hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.176, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
    tHair
  );
  hairCap.position.set(0, 1.76, -0.03);
  trinBody.add(hairCap);
  var hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.18), tHair);
  hairBack.position.set(0, 1.62, -0.15);
  trinBody.add(hairBack);
  var hairSideL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.18, 0.14), tHair);
  hairSideL.position.set(-0.15, 1.64, 0.02);
  trinBody.add(hairSideL);
  var hairSideR = hairSideL.clone();
  hairSideR.position.x = 0.15;
  trinBody.add(hairSideR);
  var hairFringe = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.12), tHair);
  hairFringe.position.set(0, 1.73, 0.08);
  trinBody.add(hairFringe);
  // Catsuit torso (lower collar)
  var tTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.17, 0.42, 10), tLeatherHi);
  tTorso.position.set(0, 1.28, 0);
  trinBody.add(tTorso);
  var tHips = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.55, 8), tLeather);
  tHips.position.set(0, 0.95, 0);
  trinBody.add(tHips);
  var tArmL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.55, 14), tLeather);
  tArmL.position.set(-0.22, 1.2, 0);
  trinBody.add(tArmL);
  var tArmR = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.55, 14), tLeather);
  tArmR.position.set(0.22, 1.2, 0);
  trinBody.add(tArmR);
  var tLegL = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.75, 14), tBoot);
  tLegL.position.set(-0.1, 0.38, 0);
  trinBody.add(tLegL);
  var tLegR = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.75, 14), tBoot);
  tLegR.position.set(0.1, 0.38, 0);
  trinBody.add(tLegR);
  trinityRoot.add(trinBody);
  game.trinityBodyRoot = trinBody;
  game.trinityFade = { value: 0 };
  bake(trinBody, { rim: 0x9fd8c0, rimAmt: 0.8, dissolve: game.trinityFade });
  game.trinityRoot = trinityRoot;
  scene.add(trinityRoot);
}

function buildAgents(scene, game) {
  // Agents — black suits, red eye glow
  game.agents = [];
  var headMat = litMat({
    color: 0x998877
  });
  var suitMat = litMat({
    color: 0x1a1d1e
  });

  function addPart(group, geo, mat, px2, py, pz2, rx, ry, rz) {
    var m = new THREE.Mesh(geo, mat);
    m.position.set(px2, py, pz2);
    if (rx) m.rotation.x = rx;
    if (ry) m.rotation.y = ry;
    if (rz) m.rotation.z = rz;
    group.add(m);
  }

  function makeAgentHpBar(maxHp) {
    var cv2 = document.createElement("canvas");
    cv2.width = 128;
    cv2.height = 24;
    var ctx2 = cv2.getContext("2d");
    var tex2 = new THREE.CanvasTexture(cv2);
    tex2.minFilter = THREE.LinearFilter;
    var spr2 = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: tex2,
        depthTest: false,
        depthWrite: false
      })
    );
    spr2.scale.set(1.2, 0.22, 1);
    spr2.position.set(0, 2.35, 0);
    function drawHp(hp) {
      ctx2.clearRect(0, 0, cv2.width, cv2.height);
      ctx2.fillStyle = "rgba(0,0,0,0.55)";
      ctx2.fillRect(2, 6, 124, 12);
      ctx2.strokeStyle = "rgba(255,255,255,0.25)";
      ctx2.lineWidth = 2;
      ctx2.strokeRect(2, 6, 124, 12);
      var p = Math.max(0, Math.min(1, (hp || 0) / (maxHp || 1)));
      ctx2.fillStyle = p > 0.34 ? "rgba(0,255,65,0.8)" : "rgba(255,120,60,0.85)";
      ctx2.fillRect(4, 8, Math.round(120 * p), 8);
      tex2.needsUpdate = true;
    }
    drawHp(maxHp);
    return { sprite: spr2, draw: drawHp };
  }

  for (var ai = 0; ai < AGENT_SPAWNS.length; ai++) {
    var asp = AGENT_SPAWNS[ai];
    var ag = new THREE.Group();
    var charge = null;
    ag.position.set(asp.x, 0, asp.z);
    var eyeMat = glowMat(0xff3322, 1.4);
    var dissolve = { value: 0 };

    // Head with skin tone
    addPart(ag, new THREE.SphereGeometry(0.18, 18, 14), headMat, 0, 1.72, 0);
    // Black hair on top
    var hairMat = litMat({
      color: 0x111111
    });
    var hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.19, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.45),
      hairMat
    );
    hair.position.set(0, 1.72, -0.02);
    ag.add(hair);
    // Sunglasses — black visor
    var glassesMat = litMat({
      color: 0x000000
    });
    var glassesFrame = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 0.1), glassesMat);
    glassesFrame.position.set(0, 1.74, 0.16);
    ag.add(glassesFrame);
    var lensL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.05), litMat({ color: 0x050505 }));
    lensL.position.set(-0.09, 1.74, 0.19);
    ag.add(lensL);
    var lensR = lensL.clone();
    lensR.position.set(0.09, 1.74, 0.19);
    ag.add(lensR);
    // Nose bridge
    var bridge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.05), glassesMat);
    bridge.position.set(0, 1.73, 0.19);
    ag.add(bridge);
    // Ear pieces
    var earL = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.025, 0.18), glassesMat);
    earL.position.set(-0.19, 1.74, 0.1);
    ag.add(earL);
    var earR = earL.clone();
    earR.position.set(0.19, 1.74, 0.1);
    ag.add(earR);
    // Red eye glow behind glasses
    var eyeGlowL = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), eyeMat);
    eyeGlowL.position.set(-0.09, 1.742, 0.2);
    ag.add(eyeGlowL);
    var eyeGlowR = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), eyeMat);
    eyeGlowR.position.set(0.09, 1.742, 0.2);
    ag.add(eyeGlowR);
    // Neck
    addPart(ag, new THREE.CylinderGeometry(0.07, 0.09, 0.12, 14), suitMat, 0, 1.58, 0, 0, 0, 0);
    // Torso — suit body
    addPart(ag, new THREE.BoxGeometry(0.5, 0.45, 0.22), suitMat, 0, 1.3, 0, 0, 0, 0);
    addPart(ag, new THREE.BoxGeometry(0.4, 0.35, 0.2), suitMat, 0, 0.95, 0, 0, 0, 0);
    addPart(ag, new THREE.BoxGeometry(0.38, 0.15, 0.2), suitMat, 0, 0.72, 0, 0, 0, 0);

    // Suit details — black suit, white shirt accents
    var suitDark = litMat({
      color: 0x0a0a0a
    });
    var tieMat = litMat({
      color: 0x080808
    });
    var whiteMat = litMat({
      color: 0xeeeeee
    });
    var metalMat = litMat({
      color: 0xaaaaaa
    });
    // Shoulder pads
    var shoulderL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.24), suitDark);
    shoulderL.position.set(-0.26, 1.5, 0);
    ag.add(shoulderL);
    var shoulderR = shoulderL.clone();
    shoulderR.position.set(0.26, 1.5, 0);
    ag.add(shoulderR);
    // Collar/shirt
    var collarL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, 0.03), whiteMat);
    collarL.position.set(-0.08, 1.52, 0.11);
    collarL.rotation.z = 0.3;
    ag.add(collarL);
    var collarR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, 0.03), whiteMat);
    collarR.position.set(0.08, 1.52, 0.11);
    collarR.rotation.z = -0.3;
    ag.add(collarR);
    // Lapels
    var lapelL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.32, 0.02), suitDark);
    lapelL.position.set(-0.17, 1.3, 0.12);
    lapelL.rotation.z = 0.08;
    ag.add(lapelL);
    var lapelR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.32, 0.02), suitDark);
    lapelR.position.set(0.17, 1.3, 0.12);
    lapelR.rotation.z = -0.08;
    ag.add(lapelR);
    // Tie
    var tieKnot = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.025), tieMat);
    tieKnot.position.set(0, 1.49, 0.12);
    ag.add(tieKnot);
    var tieBody = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.28, 0.02), tieMat);
    tieBody.position.set(0, 1.22, 0.12);
    ag.add(tieBody);
    var tieTip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.02), tieMat);
    tieTip.position.set(0, 1.05, 0.12);
    tieTip.rotation.z = Math.PI / 4;
    ag.add(tieTip);
    // Belt
    var belt = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.22), suitDark);
    belt.position.set(0, 0.78, 0);
    ag.add(belt);
    var buckle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.03), metalMat);
    buckle.position.set(0, 0.78, 0.12);
    ag.add(buckle);
    // Pocket square
    var pocket = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.02), whiteMat);
    pocket.position.set(-0.18, 1.45, 0.12);
    ag.add(pocket);
    // Jacket edges
    var jeCol = litMat({
      color: 0x222222
    });
    var jeL = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.5, 0.01), jeCol);
    jeL.position.set(-0.12, 1.25, 0.12);
    ag.add(jeL);
    var jeR = jeL.clone();
    jeR.position.set(0.12, 1.25, 0.12);
    ag.add(jeR);
    // Cuffs (white at wrist)

    // Earpiece — coiled wire and earphone
    var earpiece = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 6), metalMat);
    earpiece.position.set(-0.18, 1.72, -0.04);
    ag.add(earpiece);
    var earWire = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 4), metalMat);
    earWire.position.set(-0.19, 1.6, -0.04);
    ag.add(earWire);
    var earWire2 = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 4), metalMat);
    earWire2.position.set(-0.2, 1.48, 0);
    earWire2.rotation.x = 0.5;
    ag.add(earWire2);

    // Arms — suit sleeves
    var leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(-0.28, 1.35, 0);
    addPart(
      leftArmPivot,
      new THREE.CylinderGeometry(0.06, 0.055, 0.35, 14),
      suitMat,
      0,
      -0.18,
      0,
      0,
      0,
      0
    );
    addPart(
      leftArmPivot,
      new THREE.CylinderGeometry(0.05, 0.045, 0.3, 14),
      suitMat,
      -0.02,
      -0.48,
      0.03,
      0,
      0,
      0
    );
    ag.add(leftArmPivot);

    var rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(0.28, 1.35, 0);
    addPart(
      rightArmPivot,
      new THREE.CylinderGeometry(0.06, 0.055, 0.35, 14),
      suitMat,
      0,
      -0.18,
      0,
      0,
      0,
      0
    );
    addPart(
      rightArmPivot,
      new THREE.CylinderGeometry(0.05, 0.045, 0.3, 14),
      suitMat,
      0.02,
      -0.48,
      0.03,
      0,
      0,
      0
    );
    ag.add(rightArmPivot);

    // Legs — suit pants
    var leftLegPivot = new THREE.Group();
    leftLegPivot.position.set(-0.12, 0.65, 0);
    addPart(
      leftLegPivot,
      new THREE.CylinderGeometry(0.08, 0.07, 0.4, 14),
      suitMat,
      0,
      -0.2,
      0,
      0,
      0,
      0
    );
    addPart(
      leftLegPivot,
      new THREE.CylinderGeometry(0.065, 0.06, 0.35, 14),
      suitMat,
      0,
      -0.52,
      0.02,
      0,
      0,
      0
    );
    addPart(
      leftLegPivot,
      new THREE.BoxGeometry(0.09, 0.05, 0.16),
      suitMat,
      0,
      -0.67,
      0.03,
      0,
      0,
      0
    );
    ag.add(leftLegPivot);

    var rightLegPivot = new THREE.Group();
    rightLegPivot.position.set(0.12, 0.65, 0);
    addPart(
      rightLegPivot,
      new THREE.CylinderGeometry(0.08, 0.07, 0.4, 14),
      suitMat,
      0,
      -0.2,
      0,
      0,
      0,
      0
    );
    addPart(
      rightLegPivot,
      new THREE.CylinderGeometry(0.065, 0.06, 0.35, 14),
      suitMat,
      0,
      -0.52,
      0.02,
      0,
      0,
      0
    );
    addPart(
      rightLegPivot,
      new THREE.BoxGeometry(0.09, 0.05, 0.16),
      suitMat,
      0,
      -0.67,
      0.03,
      0,
      0,
      0
    );
    ag.add(rightLegPivot);

    // Agent red glow — cosmetic only

    // Speech bubble
    var bubble = makeSpeechBubble();
    ag.add(bubble.sprite);

    // Gun for exit hall + Trinity chamber agents
    if (asp.room === 4 || asp.room === 5) {
      var gunMat = litMat({
        color: 0x222222
      });
      var gunBody = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.2), gunMat);
      gunBody.position.set(0.02, -0.45, 0.15);
      rightArmPivot.add(gunBody);
      var gunHandle = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.1, 0.04), gunMat);
      gunHandle.position.set(0.02, -0.48, 0.08);
      rightArmPivot.add(gunHandle);
      var gunBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.08, 14), gunMat);
      gunBarrel.rotation.x = Math.PI / 2;
      gunBarrel.position.set(0.02, -0.44, 0.27);
      rightArmPivot.add(gunBarrel);
      charge = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), glowMat(0xff6a2a, 2));
      charge.position.set(0.02, -0.44, 0.34);
      charge.visible = false;
      rightArmPivot.add(charge);
    }

    var look = { rim: 0x3dff8a, rimAmt: 0.5, dissolve: dissolve };
    [ag, leftArmPivot, rightArmPivot, leftLegPivot, rightLegPivot].forEach(function (g) {
      bake(g, look);
    });
    scene.add(ag);
    var rw = asp.rw != null ? asp.rw : ROOM_SIZE;
    var rd = asp.rd != null ? asp.rd : ROOM_SIZE;
    var patrolX = asp.rx + AGENT_MARGIN + Math.random() * (rw - AGENT_MARGIN * 2);
    var patrolZ = asp.rz + AGENT_MARGIN + Math.random() * (rd - AGENT_MARGIN * 2);
    var hasGunRoom = asp.room === 4 || asp.room === 5;
    game.agents.push({
      group: ag,
      x: asp.x,
      z: asp.z,
      minX: asp.rx + AGENT_MARGIN,
      maxX: asp.rx + rw - AGENT_MARGIN,
      minZ: asp.rz + AGENT_MARGIN,
      maxZ: asp.rz + rd - AGENT_MARGIN,
      roomId: asp.room,
      speed: asp.speed,
      targetX: patrolX,
      targetZ: patrolZ,
      patrolTimer: 0,
      bubble: bubble,
      sayTimer: Math.random() * 3,
      walkPhase: Math.random() * Math.PI * 2,
      leftArm: leftArmPivot,
      rightArm: rightArmPivot,
      leftLeg: leftLegPivot,
      rightLeg: rightLegPivot,
      eyes: eyeMat,
      charge: charge,
      dissolve: dissolve,
      hasGun: hasGunRoom,
      shootTimer: 0.6 + Math.random() * 1.4,
      aimTimer: 0,
      hp: AGENT_HP,
      hurtTimer: 0,
      hitReactTimer: 0,
      hitReactDir: 1,
      alert: 0,
      strike: 0,
      strikeCd: 0,
      moving: 0,
      path: [],
      pathTimer: Math.random() * 0.4,
      dead: false,
      deathTimer: 0
    });
    // HP bar (hidden until player picks up hub pistol)
    var hpBar = makeAgentHpBar(AGENT_HP);
    hpBar.sprite.visible = false;
    ag.add(hpBar.sprite);
    game.agents[game.agents.length - 1].hpBar = hpBar;
  }
}

function buildCats(scene, game) {
  // Black cats in the Hub — wandering with funny text
  game.cats = [];
  var catMat = litMat({
    color: 0x222222
  });
  var catEyeMat = glowMat(0x00ff41, 1.6);
  var catSpawns = [
    { x: 5, z: 10 },
    { x: 9, z: 4 }
  ];

  for (var ci = 0; ci < catSpawns.length; ci++) {
    var cs = catSpawns[ci];
    var catGrp = new THREE.Group();
    catGrp.position.set(cs.x, 0, cs.z);

    // Body
    var catBody = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.4, 8), catMat);
    catBody.rotation.x = Math.PI / 2;
    catBody.position.set(0, 0.22, 0);
    catGrp.add(catBody);

    // Head
    var catHead = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), catMat);
    catHead.position.set(0, 0.28, 0.22);
    catGrp.add(catHead);

    // Ears (small triangular cones)
    var earGeo = new THREE.ConeGeometry(0.04, 0.08, 4);
    var earL2 = new THREE.Mesh(earGeo, catMat);
    earL2.position.set(-0.06, 0.38, 0.22);
    catGrp.add(earL2);
    var earR2 = new THREE.Mesh(earGeo, catMat);
    earR2.position.set(0.06, 0.38, 0.22);
    catGrp.add(earR2);

    // Eyes (green glowing)
    var ceL = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 6), catEyeMat);
    ceL.position.set(-0.04, 0.3, 0.3);
    catGrp.add(ceL);
    var ceR = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 6), catEyeMat);
    ceR.position.set(0.04, 0.3, 0.3);
    catGrp.add(ceR);

    // Tail (curved thin cylinder)
    var tailGeo = new THREE.CylinderGeometry(0.015, 0.01, 0.3, 14);
    var catTail = new THREE.Mesh(tailGeo, catMat);
    catTail.position.set(0, 0.32, -0.25);
    catTail.rotation.x = -0.5;
    catGrp.add(catTail);

    // 4 legs
    var legGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.15, 14);
    var catLeg1 = new THREE.Mesh(legGeo, catMat);
    catLeg1.position.set(-0.07, 0.08, 0.12);
    catGrp.add(catLeg1);
    var catLeg2 = new THREE.Mesh(legGeo, catMat);
    catLeg2.position.set(0.07, 0.08, 0.12);
    catGrp.add(catLeg2);
    var catLeg3 = new THREE.Mesh(legGeo, catMat);
    catLeg3.position.set(-0.07, 0.08, -0.12);
    catGrp.add(catLeg3);
    var catLeg4 = new THREE.Mesh(legGeo, catMat);
    catLeg4.position.set(0.07, 0.08, -0.12);
    catGrp.add(catLeg4);

    // Speech bubble
    var catBubble = makeSpeechBubble();
    catBubble.sprite.position.y = 1.5;
    catBubble.sprite.scale.set(2.0, 0.6, 1);
    catGrp.add(catBubble.sprite);

    bake(catGrp, { rim: 0x39d070, rimAmt: 0.5 });
    scene.add(catGrp);
    game.cats.push({
      group: catGrp,
      x: cs.x,
      z: cs.z,
      minX: 0.8,
      maxX: 13.2,
      minZ: 0.8,
      maxZ: 13.2,
      targetX: 1 + Math.random() * 12,
      targetZ: 1 + Math.random() * 12,
      patrolTimer: 0,
      bubble: catBubble,
      sayTimer: Math.random() * 2,
      speed: 1.0 + Math.random() * 0.5
    });
  }
}

function buildRabbit(scene, game) {
  // White rabbit hopping in the Office — "Follow the white rabbit"
  var rabbitGrp = new THREE.Group();
  rabbitGrp.position.set(20, 0, 7);
  var rabbitMat = litMat({
    color: 0xeeeeee
  });
  var rBody = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), rabbitMat);
  rBody.position.y = 0.18;
  rBody.scale.set(1, 0.8, 1.2);
  rabbitGrp.add(rBody);
  var rHead = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), rabbitMat);
  rHead.position.set(0, 0.28, 0.12);
  rabbitGrp.add(rHead);
  var rEarL = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.015, 0.15, 14), rabbitMat);
  rEarL.position.set(-0.04, 0.4, 0.1);
  rEarL.rotation.z = 0.15;
  rabbitGrp.add(rEarL);
  var rEarR = rEarL.clone();
  rEarR.position.set(0.04, 0.4, 0.1);
  rEarR.rotation.z = -0.15;
  rabbitGrp.add(rEarR);
  var rTail = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), rabbitMat);
  rTail.position.set(0, 0.16, -0.14);
  rabbitGrp.add(rTail);
  var rEye = glowMat(0xff2020, 1.3);
  var rEL = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 6), rEye);
  rEL.position.set(-0.04, 0.3, 0.18);
  rabbitGrp.add(rEL);
  var rER = rEL.clone();
  rER.position.set(0.04, 0.3, 0.18);
  rabbitGrp.add(rER);
  bake(rabbitGrp, { rim: 0xffffff, rimAmt: 0.3 });
  scene.add(rabbitGrp);
  game.rabbit = {
    group: rabbitGrp,
    x: 20,
    z: 7,
    minX: 14.8,
    maxX: 27.2,
    minZ: 0.8,
    maxZ: 13.2,
    targetX: 22,
    targetZ: 10,
    timer: 0,
    hopPhase: 0
  };
}

function buildMorpheus(scene, game, playerSpawnX, playerSpawnZ, morpheusAheadZ) {
  // Morpheus — intro NPC (leather coat, shades); spawns in front of player
  var morpheusRoot = new THREE.Group();
  morpheusRoot.position.set(playerSpawnX, 0, playerSpawnZ + morpheusAheadZ);
  morpheusRoot.rotation.y = Math.atan2(
    playerSpawnX - morpheusRoot.position.x,
    playerSpawnZ - morpheusRoot.position.z
  );
  var morSkin = litMat({ color: 0x5c4a3a });
  var morLeather = litMat({ color: 0x060608 });
  var morLeatherHi = litMat({ color: 0x14141a });
  var morShades = litMat({ color: 0x020202 });
  var morBoot = litMat({ color: 0x101010 });
  var morHead = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 8), morSkin);
  morHead.position.set(0, 1.74, 0);
  morpheusRoot.add(morHead);
  var morLensL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.056, 0.042), morShades);
  morLensL.position.set(-0.085, 1.752, 0.152);
  morpheusRoot.add(morLensL);
  var morLensR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.056, 0.042), morShades);
  morLensR.position.set(0.085, 1.752, 0.152);
  morpheusRoot.add(morLensR);
  var morSpecBr = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.022, 0.028), morShades);
  morSpecBr.position.set(0, 1.752, 0.138);
  morpheusRoot.add(morSpecBr);
  var morTempleL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.018, 0.12), morShades);
  morTempleL.position.set(-0.195, 1.752, 0.1);
  morTempleL.rotation.z = 0.12;
  morpheusRoot.add(morTempleL);
  var morTempleR = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.018, 0.12), morShades);
  morTempleR.position.set(0.195, 1.752, 0.1);
  morTempleR.rotation.z = -0.12;
  morpheusRoot.add(morTempleR);
  var morTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.22, 0.5, 8), morLeather);
  morTorso.position.set(0, 1.36, 0);
  morpheusRoot.add(morTorso);
  var morShoulders = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.26), morLeather);
  morShoulders.position.set(0, 1.58, 0.02);
  morpheusRoot.add(morShoulders);
  var morCollar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.2), morLeatherHi);
  morCollar.position.set(0, 1.82, -0.06);
  morCollar.rotation.x = 0.35;
  morpheusRoot.add(morCollar);
  var morLapelL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.36, 0.04), morLeatherHi);
  morLapelL.position.set(-0.1, 1.42, 0.17);
  morLapelL.rotation.z = 0.22;
  morLapelL.rotation.y = -0.08;
  morpheusRoot.add(morLapelL);
  var morLapelR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.36, 0.04), morLeatherHi);
  morLapelR.position.set(0.1, 1.42, 0.17);
  morLapelR.rotation.z = -0.22;
  morLapelR.rotation.y = 0.08;
  morpheusRoot.add(morLapelR);
  var morHips = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.48, 8), morLeather);
  morHips.position.set(0, 0.96, 0.04);
  morpheusRoot.add(morHips);
  var morSkirtL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.42, 0.06), morLeather);
  morSkirtL.position.set(-0.16, 0.62, 0.08);
  morSkirtL.rotation.z = 0.08;
  morSkirtL.rotation.x = -0.12;
  morpheusRoot.add(morSkirtL);
  var morSkirtR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.42, 0.06), morLeather);
  morSkirtR.position.set(0.16, 0.62, 0.08);
  morSkirtR.rotation.z = -0.08;
  morSkirtR.rotation.x = -0.12;
  morpheusRoot.add(morSkirtR);
  var morArmL = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.058, 0.58, 14), morLeather);
  morArmL.position.set(-0.27, 1.2, 0);
  morpheusRoot.add(morArmL);
  var morArmR = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.058, 0.58, 14), morLeather);
  morArmR.position.set(0.27, 1.2, 0);
  morpheusRoot.add(morArmR);
  var morGunProp = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.1, 0.14),
    litMat({ color: 0x2a2a2a })
  );
  morGunProp.position.set(0.02, -0.22, 0.1);
  morGunProp.rotation.x = 0.35;
  morGunProp.rotation.z = -0.12;
  morGunProp.visible = false;
  morArmR.add(morGunProp);
  game.morpheusGunProp = morGunProp;
  var morLegL = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.78, 14), morBoot);
  morLegL.position.set(-0.11, 0.39, 0);
  morpheusRoot.add(morLegL);
  var morLegR = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.78, 14), morBoot);
  morLegR.position.set(0.11, 0.39, 0);
  morpheusRoot.add(morLegR);
  game.morpheusFade = { value: 0 };
  bake(morpheusRoot, { rim: 0x8fd8a8, rimAmt: 0.6, dissolve: game.morpheusFade });
  game.morpheusRoot = morpheusRoot;
  scene.add(morpheusRoot);
}

function buildPunchArm(camera, game) {
  // Drawn small and close to the lens, so it never pokes through a wall.
  var holder = new THREE.Group();
  holder.scale.setScalar(0.3);
  camera.add(holder);
  var skin = litMat({ color: 0xc79a78, roughness: 0.6 }, { rimAmt: 0.12 });
  var sleeve = litMat({ color: 0x101314, roughness: 0.42 }, { rimAmt: 0.3 });
  var right = new THREE.Group();
  right.visible = false;
  right.add(makeHand(1, skin, sleeve));
  var left = new THREE.Group();
  left.add(makeHand(-1, skin, sleeve));
  holder.add(right, left);
  game.punchVisualGroup = right;
  game.guardGroup = left;
}

export { buildTrinity, buildAgents, buildCats, buildRabbit, buildMorpheus, buildPunchArm };
