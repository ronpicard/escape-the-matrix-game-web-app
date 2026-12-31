/** Architecture, furniture and room lighting. Collision data stays in constants.js. */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { codeMaterial, litMat } from "./materials.js";
import {
  ROOM_H,
  DOOR_H,
  WALL_SEGS,
  DOOR_DEFS,
  COLOR_MAP,
  FURNITURE,
  CHAIRS,
  TRINITY_X0,
  TRINITY_X1,
  TRINITY_Z0,
  TRINITY_Z1
} from "./constants.js";

/** Each space has its own surfaces and light, so the rooms are easy to tell apart. */
var SPACES = [
  {
    id: 0,
    x0: 0,
    x1: 14,
    z0: 0,
    z1: 14,
    wall: { base: 0x26352f, base2: 0x15201c, tint: 0x18ff62, panel: [1.75, 1.75], rain: 0.85 },
    floor: { base: 0x1b2622, base2: 0x101815, tint: 0x18ff62, panel: [1.4, 1.4], rain: 0.12 },
    lamp: 0xb8ffd0,
    power: 34
  },
  {
    id: 1,
    x0: 14,
    x1: 28,
    z0: 0,
    z1: 14,
    wall: {
      base: 0x55584a,
      base2: 0x3b4034,
      tint: 0x86ff5c,
      panel: [2.8, 1.16],
      rain: 0.4,
      seam: 0.03
    },
    floor: {
      base: 0x2b3029,
      base2: 0x1e231d,
      tint: 0x86ff5c,
      panel: [0.7, 0.7],
      rain: 0.05,
      rough: 0.8,
      seam: 0.0
    },
    lamp: 0xf2ffd8,
    power: 40
  },
  {
    id: 2,
    x0: 0,
    x1: 14,
    z0: -14,
    z1: 0,
    wall: {
      base: 0x1b2a30,
      base2: 0x0e171b,
      tint: 0x28ffc4,
      panel: [0.875, 2.33],
      rain: 0.95,
      rough: 0.4
    },
    floor: {
      base: 0x182226,
      base2: 0x0c1215,
      tint: 0x28ffc4,
      panel: [0.7, 0.7],
      rain: 0.1,
      rough: 0.35,
      seam: 0.3
    },
    lamp: 0x9df4ff,
    power: 26
  },
  {
    id: 3,
    x0: -14,
    x1: 0,
    z0: 0,
    z1: 14,
    wall: {
      base: 0x4a3824,
      base2: 0x2c2116,
      tint: 0xa8ff4a,
      panel: [0.9, 0.35],
      stagger: 0.5,
      rain: 0.4,
      rough: 0.85,
      seam: 0.02
    },
    floor: {
      base: 0x33261a,
      base2: 0x20170f,
      tint: 0xa8ff4a,
      panel: [2.2, 0.28],
      stagger: 0.37,
      rain: 0.05,
      rough: 0.55,
      seam: 0.0
    },
    lamp: 0xffc07a,
    power: 36
  },
  {
    id: 4,
    x0: 0,
    x1: 14,
    z0: 14,
    z1: 28,
    wall: {
      base: 0x59625c,
      base2: 0x3f4743,
      tint: 0x3cff7a,
      panel: [2.33, 2.33],
      rain: 0.32,
      rough: 0.35,
      vein: 0.5,
      seam: 0.05
    },
    floor: {
      base: 0x343b37,
      base2: 0x151a18,
      tint: 0x3cff7a,
      panel: [1.75, 1.75],
      rain: 0.04,
      rough: 0.25,
      vein: 0.5,
      seam: 0.05
    },
    lamp: 0xe2fff0,
    power: 42
  },
  {
    id: 99,
    x0: 5,
    x1: 9,
    z0: 28,
    z1: 42,
    wall: {
      base: 0x121b17,
      base2: 0x0b110f,
      tint: 0x20ff6a,
      panel: [1.0, 7.0],
      rain: 1.35,
      seam: 0.4
    },
    floor: {
      base: 0x121916,
      base2: 0x0b100e,
      tint: 0x20ff6a,
      panel: [4.0, 1.0],
      rain: 0.2,
      rough: 0.25,
      seam: 0.4
    },
    lamp: 0x4dff94,
    power: 16
  },
  {
    id: 5,
    x0: TRINITY_X0,
    x1: TRINITY_X1,
    z0: TRINITY_Z0,
    z1: TRINITY_Z1,
    wall: {
      base: 0x242833,
      base2: 0x151821,
      tint: 0x38ffb0,
      panel: [2.0, 3.5],
      rain: 0.8,
      rough: 0.45,
      seam: 0.2
    },
    floor: {
      base: 0x20242d,
      base2: 0x101219,
      tint: 0x38ffb0,
      panel: [2.0, 2.0],
      rain: 0.1,
      rough: 0.25,
      seam: 0.2
    },
    lamp: 0xff8fd8,
    power: 30
  }
];

/** Collision handles the chamber's end wall by itself, so it is only drawn from here. */
var DRAWN_WALLS = WALL_SEGS.concat([
  { a: "z", p: TRINITY_Z1, mn: TRINITY_X0, mx: 5.25 },
  { a: "z", p: TRINITY_Z1, mn: 8.75, mx: TRINITY_X1 }
]);

/** Every opening in a wall: axis, plane, and extent. */
var OPENINGS = DOOR_DEFS.map(function (d) {
  return { a: d.a, p: d.p, mn: d.mn, mx: d.mx, color: COLOR_MAP[d.id] };
}).concat([
  { a: "x", p: 14, mn: 5.25, mx: 8.75, color: 0x86ff5c },
  { a: "z", p: 28, mn: 5, mx: 9, color: 0xff4444 },
  { a: "z", p: TRINITY_Z0, mn: 5, mx: 9, color: 0xff66cc },
  { a: "z", p: TRINITY_Z1, mn: 5.25, mx: 8.75, color: 0x66ffee, tall: ROOM_H - 1.1 }
]);

/** Collects simple shapes per material and merges each set into one mesh. */
function createKit(scene) {
  var sets = {};
  function put(key, geo, x, y, z, ry, rx, rz) {
    var m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)),
      new THREE.Vector3(1, 1, 1)
    );
    geo.applyMatrix4(m);
    (sets[key] = sets[key] || []).push(geo.index ? geo.toNonIndexed() : geo);
  }
  return {
    box: function (key, w, h, d, x, y, z, ry, rx, rz) {
      put(key, new THREE.BoxGeometry(w, h, d), x, y, z, ry, rx, rz);
    },
    cyl: function (key, r1, r2, h, x, y, z, rx, rz, seg) {
      put(key, new THREE.CylinderGeometry(r1, r2, h, seg || 10), x, y, z, 0, rx, rz);
    },
    plane: function (key, w, h, x, y, z, ry, rx) {
      put(key, new THREE.PlaneGeometry(w, h), x, y, z, ry, rx);
    },
    build: function (mats) {
      Object.keys(sets).forEach(function (k) {
        var mesh = new THREE.Mesh(mergeGeometries(sets[k]), mats[k]);
        if (!mats[k]) throw new Error("Unknown material " + k);
        mesh.name = "kit:" + k;
        scene.add(mesh);
      });
    }
  };
}

/** Night skyline seen through the office windows. */
function makeSkyline() {
  var cv = document.createElement("canvas");
  cv.width = 1024;
  cv.height = 384;
  var c = cv.getContext("2d");
  var g = c.createLinearGradient(0, 0, 0, 384);
  g.addColorStop(0, "#04110d");
  g.addColorStop(0.7, "#0d3a29");
  g.addColorStop(1, "#1f6a48");
  c.fillStyle = g;
  c.fillRect(0, 0, 1024, 384);
  for (var layer = 0; layer < 3; layer++) {
    var x = -20;
    while (x < 1040) {
      var w = 34 + Math.random() * 60;
      var h = 90 + layer * -8 + Math.random() * (210 - layer * 50);
      c.fillStyle = ["#0f3a2a", "#08231a", "#03100c"][layer];
      c.fillRect(x, 384 - h, w, h);
      if (Math.random() > 0.7) c.fillRect(x + w / 2 - 1, 384 - h - 26, 3, 26);
      for (var wy = 384 - h + 8; wy < 380; wy += 9) {
        for (var wx = x + 5; wx < x + w - 6; wx += 8) {
          if (Math.random() > 0.72) {
            c.fillStyle = Math.random() > 0.25 ? "rgba(190,255,170,0.75)" : "rgba(255,220,150,0.8)";
            c.fillRect(wx, wy, 3, 4);
          }
        }
      }
      x += w + (layer === 2 ? Math.random() * 40 : 2);
    }
  }
  var t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Draw one furniture entry from constants.js as a real object. */
function addFurniture(kit, f) {
  var x = f.x,
    z = f.z,
    w = f.w,
    d = f.d,
    h = f.h,
    i;
  switch (f.kind) {
    case "console":
      kit.box("dark", w, h * 0.82, d * 0.7, x, h * 0.41, z);
      kit.box("metal", w + 0.1, 0.07, d, x, h, z);
      kit.box("glowG", w - 0.1, 0.025, 0.02, x, 0.16, z - d * 0.36);
      kit.box("glowG", w - 0.1, 0.025, 0.02, x, 0.16, z + d * 0.36);
      for (i = -1; i <= 1; i += 2) {
        kit.box("dark", 0.72, 0.46, 0.05, x + i * 0.95, h + 0.34, z + 0.22, 0, -0.14);
        kit.box("screen", 0.66, 0.4, 0.02, x + i * 0.95, h + 0.34, z + 0.19, 0, -0.14);
        kit.box("screen", 0.66, 0.4, 0.02, x + i * 0.95, h + 0.34, z + 0.255, 0, -0.14);
      }
      kit.box("metal", 0.6, 0.02, 0.24, x, h + 0.045, z - 0.28);
      break;
    case "rack":
      kit.box("dark", w, h, d, x, h / 2, z);
      var alongX = w > d;
      var span = Math.max(w, d),
        thick = Math.min(w, d),
        bays = Math.max(1, Math.round(span / 0.75));
      for (var b = 0; b < bays; b++) {
        var o = (b + 0.5) * (span / bays) - span / 2;
        var fw = span / bays - 0.08;
        for (var side = -1; side <= 1; side += 2) {
          var off = side * (thick / 2 + 0.012);
          var px = alongX ? x + o : x + off,
            pz = alongX ? z + off : z + o,
            ry = alongX ? 0 : Math.PI / 2;
          kit.box("metal", fw, h - 0.14, 0.02, px, h / 2, pz, ry);
          var o2 = side * (thick / 2 + 0.028);
          var qx = alongX ? x + o : x + o2,
            qz = alongX ? z + o2 : z + o;
          for (var u = 0; u < Math.floor(h / 0.24) - 1; u++) {
            var uy = 0.24 + u * 0.24;
            kit.box("dark", fw - 0.08, 0.17, 0.02, qx, uy, qz, ry);
            var o3 = side * (thick / 2 + 0.045);
            for (var led = 0; led < 4; led++) {
              if ((u * 7 + led * 3 + b * 5) % 4 === 0) continue;
              var lo = o - fw / 2 + 0.1 + led * 0.06;
              kit.box(
                (u + led * 2 + b) % 7 === 0 ? "glowR" : (u + led) % 3 === 0 ? "glowC" : "glowG",
                0.026,
                0.026,
                0.01,
                alongX ? x + lo : x + o3,
                uy,
                alongX ? z + o3 : z + lo,
                ry
              );
            }
          }
        }
      }
      break;
    case "desk":
      kit.box("wood", w, 0.06, d, x, h, z);
      kit.box("dark", 0.06, h, d - 0.1, x - w / 2 + 0.08, h / 2, z);
      kit.box("metal", 0.5, h - 0.08, d - 0.2, x + w / 2 - 0.32, h / 2, z);
      for (i = 0; i < 3; i++)
        kit.box("dark", 0.44, 0.015, 0.02, x + w / 2 - 0.32, 0.18 + i * 0.23, z - d / 2 + 0.09);
      kit.box("dark", w - 0.5, 0.45, 0.03, x - 0.15, h - 0.3, z + d / 2 - 0.12);
      kit.box("paper", 0.22, 0.02, 0.3, x + 0.75, h + 0.04, z - 0.2, 0.3);
      kit.box("paper", 0.22, 0.01, 0.3, x + 0.8, h + 0.055, z - 0.15, -0.1);
      kit.cyl("dark", 0.045, 0.04, 0.1, x - 0.7, h + 0.08, z - 0.25);
      kit.box("metal", 0.48, 0.02, 0.17, x, h + 0.04, z - 0.32);
      break;
    case "monitor":
      kit.box("dark", w + 0.06, h, 0.05, x, f.yo + h / 2 + 0.1, z);
      kit.box("screen", w - 0.02, h - 0.09, 0.012, x, f.yo + h / 2 + 0.1, z - 0.03);
      kit.box("screen", w - 0.02, h - 0.09, 0.012, x, f.yo + h / 2 + 0.1, z + 0.03);
      kit.box("metal", 0.06, 0.14, 0.06, x, f.yo + 0.09, z);
      kit.box("metal", 0.26, 0.02, 0.18, x, f.yo + 0.04, z);
      break;
    case "sideboard":
      kit.box("wood", w, h, d, x, h / 2, z);
      for (i = -1; i <= 1; i++) {
        kit.box("dark", 0.02, h - 0.2, 0.015, x - w / 2 - 0.006, h / 2, z + i);
        kit.box("metal", 0.03, 0.2, 0.03, x - w / 2 - 0.02, h * 0.55, z + i + 0.12);
      }
      break;
    case "cabinet":
      kit.box("cabinet", w, h, d, x, h / 2, z);
      for (var fs = -1; fs <= 1; fs += 2) {
        for (i = 0; i < 4; i++) {
          var dy = 0.12 + (i + 0.5) * ((h - 0.16) / 4);
          kit.box("metal", 0.02, (h - 0.2) / 4 - 0.04, d - 0.08, x + fs * (w / 2 + 0.006), dy, z);
          kit.box("dark", 0.03, 0.03, 0.16, x + fs * (w / 2 + 0.03), dy - 0.05, z);
          kit.box("paper", 0.012, 0.07, 0.13, x + fs * (w / 2 + 0.02), dy + 0.06, z);
        }
      }
      break;
    case "shelf":
      kit.box("wood", w, 0.05, d, x, h, z);
      kit.box("wood", w, h, 0.05, x, h / 2, z - d / 2);
      kit.box("wood", w, h, 0.05, x, h / 2, z + d / 2);
      kit.box("wood", 0.04, h, d, x, h / 2, z);
      for (var lv = 0; lv < 4; lv++) {
        var sy = 0.08 + lv * ((h - 0.1) / 4);
        kit.box("wood", w, 0.04, d, x, sy, z);
        for (var fs2 = -1; fs2 <= 1; fs2 += 2) {
          var bz = z - d / 2 + 0.08;
          while (bz < z + d / 2 - 0.12) {
            var bw = 0.05 + ((((bz * 37 + lv * 13) % 1) + 1) % 1) * 0.07;
            var bh = 0.3 + ((((bz * 91 + lv * 7) % 1) + 1) % 1) * 0.12;
            var kinds = ["bookA", "bookB", "bookC", "paper"];
            kit.box(
              kinds[Math.abs(Math.floor(bz * 53 + lv * 3)) % 4],
              0.18,
              bh,
              bw * 0.9,
              x + fs2 * 0.13,
              sy + 0.02 + bh / 2,
              bz + bw / 2
            );
            bz += bw + (Math.abs(Math.floor(bz * 29)) % 9 === 0 ? 0.18 : 0.004);
          }
        }
      }
      break;
    case "cover":
      kit.box("stone", w, h - 0.12, d, x, (h - 0.12) / 2, z);
      kit.box("metal", w + 0.08, 0.1, d + 0.08, x, h - 0.07, z);
      kit.box("glowG", w - 0.2, 0.025, 0.02, x, 0.14, z - d / 2 - 0.01);
      kit.box("glowG", w - 0.2, 0.025, 0.02, x, 0.14, z + d / 2 + 0.01);
      break;
    case "none":
      break;
    default:
      kit.box("dark", w, h, d, x, h / 2 + (f.yo || 0), z);
  }
}

function buildWorld(scene, shared, pool, opts) {
  var kit = createKit(scene);

  SPACES.forEach(function (sp) {
    var wallMat = codeMaterial(shared, sp.wall);
    var floorMat = codeMaterial(shared, Object.assign({ floor: true }, sp.floor));
    var ceilMat = codeMaterial(
      shared,
      Object.assign({}, sp.wall, { rain: sp.wall.rain * 0.35, panel: [1.4, 1.4], rough: 0.95 })
    );
    var w = sp.x1 - sp.x0,
      d = sp.z1 - sp.z0,
      cx = (sp.x0 + sp.x1) / 2,
      cz = (sp.z0 + sp.z1) / 2;
    var fl = new THREE.Mesh(new THREE.PlaneGeometry(w, d), floorMat);
    fl.rotation.x = -Math.PI / 2;
    fl.position.set(cx, 0, cz);
    fl.userData.isFloor = true;
    scene.add(fl);
    var ce = new THREE.Mesh(new THREE.PlaneGeometry(w, d), ceilMat);
    ce.rotation.x = Math.PI / 2;
    ce.position.set(cx, ROOM_H, cz);
    scene.add(ce);

    // Walls face into their own room, so both sides of a shared wall match their space.
    var geos = [];
    function wallPiece(a, p, mn, mx, y0, y1, inward) {
      if (mx - mn < 0.01) return;
      var g = new THREE.PlaneGeometry(mx - mn, y1 - y0);
      if (a === "x") {
        g.rotateY(inward > 0 ? Math.PI / 2 : -Math.PI / 2);
        g.translate(p, (y0 + y1) / 2, (mn + mx) / 2);
      } else {
        if (inward < 0) g.rotateY(Math.PI);
        g.translate((mn + mx) / 2, (y0 + y1) / 2, p);
      }
      geos.push(g);
    }
    [
      ["x", sp.x0, sp.z0, sp.z1, 1],
      ["x", sp.x1, sp.z0, sp.z1, -1],
      ["z", sp.z0, sp.x0, sp.x1, 1],
      ["z", sp.z1, sp.x0, sp.x1, -1]
    ].forEach(function (s) {
      DRAWN_WALLS.forEach(function (seg) {
        if (seg.a !== s[0] || seg.p !== s[1]) return;
        wallPiece(s[0], s[1], Math.max(seg.mn, s[2]), Math.min(seg.mx, s[3]), 0, ROOM_H, s[4]);
      });
      OPENINGS.forEach(function (o) {
        if (o.a !== s[0] || o.p !== s[1]) return;
        wallPiece(
          s[0],
          s[1],
          Math.max(o.mn, s[2]),
          Math.min(o.mx, s[3]),
          o.tall || DOOR_H,
          ROOM_H,
          s[4]
        );
      });
      // Skirting and a high picture rail
      var len = s[3] - s[2],
        mid = (s[2] + s[3]) / 2,
        inset = s[1] + s[4] * 0.03;
      DRAWN_WALLS.forEach(function (seg) {
        if (seg.a !== s[0] || seg.p !== s[1]) return;
        var a0 = Math.max(seg.mn, s[2]),
          a1 = Math.min(seg.mx, s[3]);
        if (a1 - a0 < 0.05) return;
        if (s[0] === "x") kit.box("dark", 0.06, 0.22, a1 - a0, inset, 0.11, (a0 + a1) / 2);
        else kit.box("dark", a1 - a0, 0.22, 0.06, (a0 + a1) / 2, 0.11, inset);
      });
      if (s[0] === "x") kit.box("dark", 0.1, 0.12, len, s[1] + s[4] * 0.05, 4.6, mid);
      else kit.box("dark", len, 0.12, 0.1, mid, 4.6, s[1] + s[4] * 0.05);
    });
    var walls = new THREE.Mesh(mergeGeometries(geos), wallMat);
    scene.add(walls);
  });

  // Door frames
  OPENINGS.forEach(function (o) {
    var h = o.tall || DOOR_H,
      mid = (o.mn + o.mx) / 2,
      len = o.mx - o.mn;
    var key =
      o.color === 0xff4444
        ? "glowR"
        : o.color === 0xff66cc
          ? "glowP"
          : o.color === 0x66ffee
            ? "glowC"
            : null;
    if (o.a === "x") {
      kit.box("metal", 0.42, h, 0.14, o.p, h / 2, o.mn);
      kit.box("metal", 0.42, h, 0.14, o.p, h / 2, o.mx);
      kit.box("metal", 0.42, 0.18, len + 0.14, o.p, h + 0.05, mid);
    } else {
      kit.box("metal", 0.14, h, 0.42, o.mn, h / 2, o.p);
      kit.box("metal", 0.14, h, 0.42, o.mx, h / 2, o.p);
      kit.box("metal", len + 0.14, 0.18, 0.42, mid, h + 0.05, o.p);
      if (key)
        for (var s = -1; s <= 1; s += 2)
          kit.box(key, len - 0.3, 0.035, 0.02, mid, h + 0.05, o.p + s * 0.22);
    }
  });

  FURNITURE.forEach(function (f) {
    addFurniture(kit, f);
  });
  CHAIRS.forEach(function (c) {
    kit.box("fabric", 0.5, 0.09, 0.5, c.x, 0.5, c.z);
    kit.box("fabric", 0.48, 0.56, 0.07, c.x, 0.88, c.z - 0.24, 0, -0.08);
    kit.cyl("metal", 0.03, 0.03, 0.42, c.x, 0.26, c.z);
    kit.box("metal", 0.5, 0.04, 0.05, c.x, 0.06, c.z);
    kit.box("metal", 0.05, 0.04, 0.5, c.x, 0.06, c.z);
  });

  function lamp(room, x, y, z, color, power, range, shape, key) {
    if (shape === "tube") {
      kit.box("dark", 0.34, 0.08, 2.4, x, y + 0.07, z);
      kit.box(key || "glowW", 0.2, 0.04, 2.3, x, y + 0.01, z);
      kit.cyl("dark", 0.012, 0.012, ROOM_H - y, x, (ROOM_H + y) / 2, z - 0.9, 0, 0, 5);
      kit.cyl("dark", 0.012, 0.012, ROOM_H - y, x, (ROOM_H + y) / 2, z + 0.9, 0, 0, 5);
    } else if (shape === "pendant") {
      kit.cyl("dark", 0.08, 0.36, 0.26, x, y + 0.14, z, 0, 0, 18);
      kit.cyl(key || "glowA", 0.26, 0.26, 0.03, x, y, z, 0, 0, 18);
      kit.cyl("dark", 0.012, 0.012, ROOM_H - y - 0.25, x, (ROOM_H + y + 0.25) / 2, z, 0, 0, 5);
    } else if (shape === "ring") {
      var g = new THREE.TorusGeometry(1.5, 0.05, 8, 48);
      var m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xd8ffe4 }));
      m.rotation.x = Math.PI / 2;
      m.position.set(x, y, z);
      scene.add(m);
      for (var i = 0; i < 3; i++) {
        var an = (i / 3) * Math.PI * 2;
        kit.cyl(
          "dark",
          0.01,
          0.01,
          ROOM_H - y,
          x + Math.cos(an) * 1.5,
          (ROOM_H + y) / 2,
          z + Math.sin(an) * 1.5,
          0,
          0,
          5
        );
      }
    }
    return pool.add({
      x: x,
      y: y - 0.35,
      z: z,
      color: color,
      power: power,
      range: range,
      room: room
    });
  }

  // Hub: halo light over the console, corner columns, cable runs into the booth
  lamp(0, 7, 4.7, 7, SPACES[0].lamp, 46, 16, "ring");
  lamp(0, 2.2, 4.2, 3, SPACES[0].lamp, 16, 10, "pendant", "glowW");
  lamp(0, 11.8, 4.2, 3, SPACES[0].lamp, 16, 10, "pendant", "glowW");
  lamp(0, 11.8, 4.2, 11.6, SPACES[0].lamp, 14, 10, "pendant", "glowW");
  // Office: two rows of tubes, windows on the far wall
  lamp(1, 18, 4.1, 3.2, SPACES[1].lamp, 22, 12, "tube");
  lamp(1, 24, 4.1, 3.2, SPACES[1].lamp, 22, 12, "tube");
  var flicker = lamp(1, 18, 4.1, 10.8, SPACES[1].lamp, 22, 12, "tube");
  lamp(1, 24, 4.1, 10.8, SPACES[1].lamp, 22, 12, "tube");
  // Server room: low, cold light between the racks
  lamp(2, 5, 4.1, -4, SPACES[2].lamp, 17, 10, "tube", "glowC");
  lamp(2, 9, 4.1, -4, SPACES[2].lamp, 17, 10, "tube", "glowC");
  lamp(2, 4, 4.1, -10.8, SPACES[2].lamp, 17, 10, "tube", "glowC");
  lamp(2, 10.5, 4.1, -10.8, SPACES[2].lamp, 17, 10, "tube", "glowC");
  // Archive: warm pendants
  lamp(3, -3.2, 3.5, 6, SPACES[3].lamp, 24, 10, "pendant");
  lamp(3, -7, 3.5, 10.2, SPACES[3].lamp, 24, 10, "pendant");
  lamp(3, -7, 3.5, 3.4, SPACES[3].lamp, 24, 10, "pendant");
  lamp(3, -12, 3.5, 7, SPACES[3].lamp, 20, 10, "pendant");
  // Exit hall
  lamp(4, 3.2, 4.4, 18, SPACES[4].lamp, 26, 13, "tube");
  lamp(4, 10.8, 4.4, 18, SPACES[4].lamp, 26, 13, "tube");
  lamp(4, 3.2, 4.4, 24.4, SPACES[4].lamp, 26, 13, "tube");
  lamp(4, 10.8, 4.4, 24.4, SPACES[4].lamp, 26, 13, "tube");

  // Corridor ribs lead the eye to the chamber
  for (var rz = 29.4; rz < 42; rz += 2.1) {
    kit.box("dark", 0.16, ROOM_H, 0.3, 5.08, ROOM_H / 2, rz);
    kit.box("dark", 0.16, ROOM_H, 0.3, 8.92, ROOM_H / 2, rz);
    kit.box("dark", 4, 0.22, 0.3, 7, 3.9, rz);
    kit.box("glowG", 0.02, 3.6, 0.05, 5.17, 1.9, rz);
    kit.box("glowG", 0.02, 3.6, 0.05, 8.83, 1.9, rz);
  }
  pool.add({ x: 7, y: 3, z: 31, color: SPACES[5].lamp, power: 15, range: 10, room: 99 });
  pool.add({ x: 7, y: 3, z: 35, color: SPACES[5].lamp, power: 15, range: 10, room: 99 });
  pool.add({ x: 7, y: 3, z: 39, color: 0xff7ac8, power: 15, range: 10, room: 99 });

  // Chamber: magenta over the cage, teal toward the exit
  lamp(5, 7, 4.8, 54, SPACES[6].lamp, 46, 15, "ring");
  lamp(5, 3.2, 4.3, 46, 0x8affd6, 20, 12, "tube", "glowC");
  lamp(5, 10.8, 4.3, 46, 0x8affd6, 20, 12, "tube", "glowC");
  lamp(5, 3.2, 4.3, 63, 0x8affd6, 20, 12, "tube", "glowC");
  lamp(5, 10.8, 4.3, 63, 0x8affd6, 20, 12, "tube", "glowC");

  // Uplights on the end wall, so the exit never stands in the dark
  [3.1, 10.9].forEach(function (x) {
    kit.box("dark", 0.9, 0.18, 0.3, x, 0.09, TRINITY_Z1 - 0.35);
    kit.box("glowC", 0.74, 0.03, 0.12, x, 0.19, TRINITY_Z1 - 0.35);
    pool.add({ x: x, y: 2.2, z: 68.9, color: 0x8affd6, power: 8, range: 9, room: 5 });
  });

  // Pilasters, pipes, vents and trays: detail that never blocks movement
  [
    [0, 0],
    [14, 0],
    [0, 14],
    [14, 14]
  ].forEach(function (c) {
    var sx = c[0] === 0 ? 1 : -1,
      sz = c[1] === 0 ? 1 : -1;
    kit.box("dark", 0.5, ROOM_H, 0.5, c[0] + sx * 0.12, ROOM_H / 2, c[1] + sz * 0.12);
    kit.box("glowG", 0.03, 3.6, 0.03, c[0] + sx * 0.38, 2.1, c[1] + sz * 0.38);
  });
  for (var pz2 = 16.3; pz2 < 28; pz2 += 2.95) {
    kit.box("stone", 0.26, ROOM_H, 0.55, 0.13, ROOM_H / 2, pz2 + 0.8);
    kit.box("stone", 0.26, ROOM_H, 0.55, 13.87, ROOM_H / 2, pz2 + 0.8);
  }
  for (var cz2 = 45; cz2 < 70; cz2 += 4) {
    kit.box("dark", 0.24, ROOM_H, 0.5, 0.12, ROOM_H / 2, cz2);
    kit.box("dark", 0.24, ROOM_H, 0.5, 13.88, ROOM_H / 2, cz2);
    kit.box("glowP", 0.02, 3.4, 0.04, 0.25, 2.2, cz2);
    kit.box("glowP", 0.02, 3.4, 0.04, 13.75, 2.2, cz2);
    kit.box("dark", 14, 0.34, 0.3, 7, 6.7, cz2);
  }
  // Server room cable trays and pipes
  [3, 7, 11].forEach(function (tx) {
    kit.box("metal", 0.6, 0.06, 13.6, tx, 5.1, -7);
    for (var cb = -2; cb <= 2; cb++)
      kit.cyl(
        cb % 2 ? "cableC" : "cableG",
        0.045,
        0.045,
        13.6,
        tx + cb * 0.1,
        5.18,
        -7,
        Math.PI / 2,
        0,
        6
      );
    for (var dz = -5.2; dz <= -2.8; dz += 1.2)
      kit.cyl("cableC", 0.04, 0.04, 2.1, tx + 0.15, 4.05, dz, 0, 0, 6);
  });
  // Pipes across hub and archive ceilings
  for (var pi = 0; pi < 3; pi++) {
    kit.cyl("metal", 0.09, 0.09, 14, 1 + pi * 0.35, 6.4 - pi * 0.12, 7, Math.PI / 2, 0, 8);
    kit.cyl("copper", 0.07, 0.07, 14, -7, 6.3 - pi * 0.2, 12.6 + pi * 0.3, 0, Math.PI / 2, 8);
  }
  // Office windows (x = 28)
  var sky = new THREE.Mesh(
    new THREE.PlaneGeometry(12.6, 3.1),
    new THREE.MeshBasicMaterial({ map: makeSkyline() })
  );
  sky.rotation.y = -Math.PI / 2;
  sky.position.set(27.97, 4.35, 7);
  scene.add(sky);
  for (var mu = 0; mu <= 6; mu++) kit.box("dark", 0.14, 3.2, 0.09, 27.93, 4.35, 0.7 + mu * 2.1);
  [2.76, 4.6, 5.94].forEach(function (my) {
    kit.box("dark", 0.16, 0.1, 12.7, 27.92, my, 7);
  });
  pool.add({ x: 26.4, y: 4, z: 7, color: 0x5cffb0, power: 14, range: 10, room: 1 });
  // Office partitions behind each desk, clear of the walking lanes
  kit.box("fabric", 3.2, 1.3, 0.06, 19, 0.65, 2.16);
  kit.box("fabric", 3.2, 1.3, 0.06, 19, 0.65, 11.84);

  // Chamber pillars
  opts.pillars.forEach(function (p) {
    kit.cyl("stone", 0.38, 0.38, ROOM_H, p.x, ROOM_H / 2, p.z, 0, 0, 20);
    kit.cyl("metal", 0.5, 0.54, 0.3, p.x, 0.15, p.z, 0, 0, 20);
    kit.cyl("glowC", 0.395, 0.395, 0.03, p.x, 0.5, p.z, 0, 0, 20);
    kit.cyl("glowC", 0.395, 0.395, 0.03, p.x, 3.4, p.z, 0, 0, 20);
  });
  // Cage dais
  kit.cyl("metal", 1.7, 1.85, 0.05, 7, 0.025, 54, 0, 0, 40);

  function glow(hex) {
    return new THREE.MeshBasicMaterial({ color: hex });
  }
  function solid(hex, rough, metal) {
    return litMat({ color: hex, roughness: rough, metalness: metal || 0 }, { rimAmt: 0.12 });
  }
  kit.build({
    dark: solid(0x161b1a, 0.45, 0.3),
    metal: solid(0x59645f, 0.34, 0.6),
    stone: solid(0x4d5651, 0.5),
    wood: solid(0x5a3d22, 0.55),
    cabinet: solid(0x4c5746, 0.5, 0.3),
    paper: solid(0xcfd3bd, 0.9),
    fabric: solid(0x2a3a33, 0.95),
    bookA: solid(0x6b2a22, 0.8),
    bookB: solid(0x24402f, 0.8),
    bookC: solid(0x7d6a3d, 0.8),
    copper: solid(0x8a5a36, 0.35, 0.7),
    cableG: solid(0x1c5a35, 0.7),
    cableC: solid(0x174a52, 0.7),
    screen: codeMaterial(shared, {
      base: 0x02100a,
      tint: 0x4dff94,
      panel: [50, 50],
      rain: 2.2,
      glyph: 0.03,
      rough: 0.2,
      seam: 0
    }),
    glowG: glow(0x33ff7a),
    glowC: glow(0x4de8ff),
    glowR: glow(0xff4a3d),
    glowP: glow(0xff5fc4),
    glowW: glow(0xeafff0),
    glowA: glow(0xffd9a0)
  });

  return {
    /** One failing tube in the office. */
    update: function (t, calm) {
      var n = Math.sin(t * 31) * Math.sin(t * 7.3) * Math.sin(t * 1.7);
      flicker.power = calm ? 22 : n > 0.35 ? 3 : 22;
    }
  };
}

export { buildWorld, SPACES, OPENINGS };
