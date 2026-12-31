import {
  ROOMS,
  ROOM_SIZE,
  JOY_RADIUS,
  TRINITY_X0,
  TRINITY_X1,
  TRINITY_Z0,
  TRINITY_Z1,
  TRINITY_HALL_Z0,
  WALL_SEGS,
  DOOR_DEFS,
  FURNITURE,
  ROOM_H,
  DOOR_H
} from "./constants.js";

function whichRoom(x, z) {
  if (x >= TRINITY_X0 && x <= TRINITY_X1 && z >= TRINITY_Z0 && z <= TRINITY_Z1) return 5;
  for (var i = 0; i < ROOMS.length; i++) {
    var r = ROOMS[i];
    if (x >= r.x && x <= r.x + ROOM_SIZE && z >= r.z && z <= r.z + ROOM_SIZE) return r.id;
  }
  return -1;
}

function clampJoy(dx, dy) {
  var d = Math.sqrt(dx * dx + dy * dy);
  if (d > JOY_RADIUS) {
    var s = JOY_RADIUS / d;
    return { x: dx * s, y: dy * s };
  }
  return { x: dx, y: dy };
}

/**
 * Player collision test against walls, closed doors, furniture, and story gates.
 * state: {
 *   opened: Set of opened door ids,
 *   furnHits: [{ x, z, hw, hd }] collision boxes,
 *   trinityRoomSealed: boolean (Smith has sealed the Trinity room),
 *   finalDoorOpen: boolean (north exit of the Trinity room is open),
 *   hallDoorOpen: boolean (door from the Exit Hall to the corridor is open)
 * }
 */
function hitWall(nx, nz, state) {
  for (var i = 0; i < WALL_SEGS.length; i++) {
    var w = WALL_SEGS[i];
    if (w.a === "x") {
      if (Math.abs(nx - w.p) < 0.4 && nz >= w.mn && nz <= w.mx) return true;
    } else {
      if (Math.abs(nz - w.p) < 0.4 && nx >= w.mn && nx <= w.mx) return true;
    }
  }
  for (i = 0; i < DOOR_DEFS.length; i++) {
    var d = DOOR_DEFS[i];
    if (state.opened.has(d.id)) continue;
    if (d.a === "x") {
      if (Math.abs(nx - d.p) < 0.4 && nz >= d.mn && nz <= d.mx) return true;
    } else {
      if (Math.abs(nz - d.p) < 0.4 && nx >= d.mn && nx <= d.mx) return true;
    }
  }
  for (i = 0; i < state.furnHits.length; i++) {
    var fh = state.furnHits[i];
    if (Math.abs(nx - fh.x) < fh.hw && Math.abs(nz - fh.z) < fh.hd) return true;
  }
  if (
    state.trinityRoomSealed &&
    nx >= TRINITY_X0 &&
    nx <= TRINITY_X1 &&
    nz >= TRINITY_Z0 &&
    nz <= TRINITY_Z1
  ) {
    if (Math.abs(nz - TRINITY_Z0) < 0.5) return true;
    if (Math.abs(nz - TRINITY_Z1) < 0.5) return true;
  }
  // North wall of the chamber: always solid beside the doorway, and the
  // doorway itself stays shut until the final exit opens.
  if (Math.abs(nz - TRINITY_Z1) < 0.45 && nx >= TRINITY_X0 && nx <= TRINITY_X1) {
    if (nx <= 5.25 || nx >= 8.75 || !state.finalDoorOpen) return true;
  }
  if (!state.hallDoorOpen && Math.abs(nz - TRINITY_HALL_Z0) < 0.5 && nx >= 5 && nx <= 9)
    return true;
  return false;
}

export { whichRoom, clampJoy, hitWall };

/** Fraction of the viewport width (from the left) where a touch becomes the movement joystick. */
var MOVE_ZONE_FRAC = 0.42;

function inMoveZone(x, viewportWidth) {
  return x < viewportWidth * MOVE_ZONE_FRAC;
}

/** Frame-rate-independent lerp toward a target; never overshoots. */
function approach(current, target, rate, dt) {
  var f = rate * dt;
  if (f > 1) f = 1;
  return current + (target - current) * f;
}

/**
 * Dynamic resolution scaling: render-scale multipliers stepped through when
 * frame times stay slow (>24ms for 2s -> step down) or fast (<14ms for 10s
 * -> step back up). Mid-range frame times reset both counters, so brief
 * hitches never change the level.
 */
var RES_SCALES = [1, 0.75, 0.6];
var RES_SLOW_FRAME = 0.024;
var RES_FAST_FRAME = 0.014;
var RES_DOWN_AFTER = 2;
var RES_UP_AFTER = 10;

function createResState() {
  return { level: 0, hot: 0, cool: 0 };
}

/** Feed one frame's real dt; returns true when the level changed. */
function updateResState(state, frameDt) {
  if (frameDt > RES_SLOW_FRAME) {
    state.hot += frameDt;
    state.cool = 0;
  } else if (frameDt < RES_FAST_FRAME) {
    state.cool += frameDt;
    state.hot = 0;
  } else {
    state.hot = 0;
    state.cool = 0;
  }
  if (state.hot > RES_DOWN_AFTER && state.level < RES_SCALES.length - 1) {
    state.level++;
    state.hot = 0;
    state.cool = 0;
    return true;
  }
  if (state.cool > RES_UP_AFTER && state.level > 0) {
    state.level--;
    state.hot = 0;
    state.cool = 0;
    return true;
  }
  return false;
}

/** Joystick travel to a movement vector: small dead zone, then analog speed. */
var STICK_DEAD = 0.14;
function stickVector(dx, dy, radius) {
  var d = Math.hypot(dx, dy) / radius;
  if (d < STICK_DEAD) return { x: 0, z: 0, push: 0 };
  var mag = Math.min(1, (d - STICK_DEAD) / (0.85 - STICK_DEAD));
  var len = Math.hypot(dx, dy);
  return { x: (dx / len) * mag, z: (dy / len) * mag, push: d };
}

/**
 * Everything that stops a bullet, as boxes { x0, x1, z0, z1, y0, y1 }.
 * Doors count while shut; the wall above each doorway always counts.
 */
function buildSolids(state, pillars) {
  var out = [];
  var t = 0.08;
  function slab(a, p, mn, mx, y0, y1) {
    if (a === "x") out.push({ x0: p - t, x1: p + t, z0: mn, z1: mx, y0: y0, y1: y1 });
    else out.push({ x0: mn, x1: mx, z0: p - t, z1: p + t, y0: y0, y1: y1 });
  }
  WALL_SEGS.forEach(function (w) {
    slab(w.a, w.p, w.mn, w.mx, 0, ROOM_H);
  });
  DOOR_DEFS.forEach(function (d) {
    slab(d.a, d.p, d.mn, d.mx, state.opened.has(d.id) ? DOOR_H : 0, ROOM_H);
  });
  slab("x", 14, 5.25, 8.75, DOOR_H, ROOM_H);
  slab("z", TRINITY_HALL_Z0, 5, 9, state.hallDoorOpen ? DOOR_H : 0, ROOM_H);
  slab("z", TRINITY_Z0, 5, 9, DOOR_H, ROOM_H);
  slab("z", TRINITY_Z1, TRINITY_X0, TRINITY_X1, 0, ROOM_H);
  FURNITURE.forEach(function (f) {
    var y = f.yo || 0;
    out.push({
      x0: f.x - f.w / 2,
      x1: f.x + f.w / 2,
      z0: f.z - f.d / 2,
      z1: f.z + f.d / 2,
      y0: y,
      y1: y + f.h
    });
  });
  (pillars || []).forEach(function (p) {
    out.push({ x0: p.x - 0.36, x1: p.x + 0.36, z0: p.z - 0.36, z1: p.z + 0.36, y0: 0, y1: ROOM_H });
  });
  return out;
}

/** First hit of a segment against solid boxes: fraction 0..1, or null when clear. */
function segmentHit(a, b, solids) {
  var best = null;
  var dx = b.x - a.x,
    dy = b.y - a.y,
    dz = b.z - a.z;
  for (var i = 0; i < solids.length; i++) {
    var s = solids[i];
    var t0 = 0,
      t1 = 1,
      miss = false;
    var ax = [
      [a.x, dx, s.x0, s.x1],
      [a.y, dy, s.y0, s.y1],
      [a.z, dz, s.z0, s.z1]
    ];
    for (var k = 0; k < 3; k++) {
      var o = ax[k][0],
        d = ax[k][1],
        lo = ax[k][2],
        hi = ax[k][3];
      if (Math.abs(d) < 1e-9) {
        if (o < lo || o > hi) miss = true;
        continue;
      }
      var u0 = (lo - o) / d,
        u1 = (hi - o) / d;
      if (u0 > u1) {
        var tmp = u0;
        u0 = u1;
        u1 = tmp;
      }
      if (u0 > t0) t0 = u0;
      if (u1 < t1) t1 = u1;
    }
    if (miss || t0 > t1) continue;
    if (best === null || t0 < best) best = t0;
  }
  return best;
}

/** Where a segment enters an upright cylinder: fraction 0..1, or null on a miss. */
function segmentHitsCylinder(a, b, cx, cz, r, y0, y1) {
  var dx = b.x - a.x,
    dz = b.z - a.z;
  var fx = a.x - cx,
    fz = a.z - cz;
  var A = dx * dx + dz * dz;
  var C = fx * fx + fz * fz - r * r;
  var t = 0;
  if (C > 0) {
    if (A < 1e-9) return null;
    var B = fx * dx + fz * dz;
    var disc = B * B - A * C;
    if (disc < 0) return null;
    t = (-B - Math.sqrt(disc)) / A;
    if (t < 0 || t > 1) return null;
  }
  var y = a.y + (b.y - a.y) * t;
  return y >= y0 && y <= y1 ? t : null;
}

/** Closest distance on the ground from a moving point's segment to a target. */
function segmentDistXZ(x0, z0, x1, z1, px, pz) {
  var dx = x1 - x0,
    dz = z1 - z0;
  var len2 = dx * dx + dz * dz;
  var t = len2 < 1e-8 ? 0 : Math.max(0, Math.min(1, ((px - x0) * dx + (pz - z0) * dz) / len2));
  return Math.hypot(x0 + t * dx - px, z0 + t * dz - pz);
}

/**
 * Breadth-first path on a half-meter grid inside `bounds`, avoiding `boxes`
 * ({ x, z, hw, hd }) grown by `pad`. Returns waypoints ending at the target,
 * or an empty list when it cannot be reached.
 */
var GRID = 0.5;
function findPath(ax, az, tx, tz, bounds, boxes, pad) {
  var cols = Math.floor((bounds.maxX - bounds.minX) / GRID) + 1;
  var rows = Math.floor((bounds.maxZ - bounds.minZ) / GRID) + 1;
  function blockedAt(x, z) {
    for (var i = 0; i < boxes.length; i++) {
      var b = boxes[i];
      if (Math.abs(x - b.x) < b.hw + pad && Math.abs(z - b.z) < b.hd + pad) return true;
    }
    return false;
  }
  function nearestOpen(x, z) {
    var best = -1,
      bestD = Infinity;
    for (var j = 0; j < cols * rows; j++) {
      var cx = bounds.minX + (j % cols) * GRID,
        cz = bounds.minZ + Math.floor(j / cols) * GRID;
      var d = (cx - x) * (cx - x) + (cz - z) * (cz - z);
      if (d < bestD && !blockedAt(cx, cz)) {
        bestD = d;
        best = j;
      }
    }
    return best;
  }
  var start = nearestOpen(ax, az),
    goal = nearestOpen(tx, tz);
  if (start < 0 || goal < 0) return [];
  var prev = new Int32Array(cols * rows).fill(-2);
  var queue = [start];
  prev[start] = -1;
  for (var q = 0; q < queue.length && prev[goal] === -2; q++) {
    var cur = queue[q];
    var c = cur % cols,
      r = Math.floor(cur / cols);
    for (var dc = -1; dc <= 1; dc++) {
      for (var dr = -1; dr <= 1; dr++) {
        var nc = c + dc,
          nr = r + dr;
        if ((!dc && !dr) || nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
        var n = nr * cols + nc;
        if (prev[n] !== -2) continue;
        var x = bounds.minX + nc * GRID,
          z = bounds.minZ + nr * GRID;
        if (blockedAt(x, z)) continue;
        // No squeezing diagonally past a corner
        if (dc && dr && (blockedAt(x, z - dr * GRID) || blockedAt(x - dc * GRID, z))) continue;
        prev[n] = cur;
        queue.push(n);
      }
    }
  }
  if (prev[goal] === -2) return [];
  var pts = [];
  for (var at = goal; at !== -1; at = prev[at]) {
    pts.unshift({
      x: bounds.minX + (at % cols) * GRID,
      z: bounds.minZ + Math.floor(at / cols) * GRID
    });
  }
  // Drop points that a straight walk can skip
  function clear(p, s) {
    var steps = Math.ceil(Math.hypot(s.x - p.x, s.z - p.z) / 0.2);
    for (var i = 1; i < steps; i++) {
      if (blockedAt(p.x + ((s.x - p.x) * i) / steps, p.z + ((s.z - p.z) * i) / steps)) return false;
    }
    return true;
  }
  var out = [];
  var from = { x: ax, z: az };
  for (var i = 0; i < pts.length;) {
    var far = i;
    for (var j2 = pts.length - 1; j2 > i; j2--) {
      if (clear(from, pts[j2])) {
        far = j2;
        break;
      }
    }
    out.push(pts[far]);
    from = pts[far];
    i = far + 1;
  }
  return out;
}

/** Keys appear anywhere in their room this far from the walls, clear of furniture. */
var KEY_MARGIN = 2;
function keySpotFree(x, z, furnHits) {
  return !furnHits.some(function (f) {
    return Math.abs(x - f.x) < f.hw + 0.5 && Math.abs(z - f.z) < f.hd + 0.5;
  });
}

/** Room graph: each space's way back toward the Hub. 99 is the corridor. */
var TOWARD_HUB = {
  1: { to: 0, x: 14, z: 7 },
  2: { to: 0, x: 7, z: 0 },
  3: { to: 0, x: 0, z: 7 },
  4: { to: 0, x: 7, z: 14 },
  99: { to: 4, x: 7, z: 28 },
  5: { to: 99, x: 7, z: TRINITY_Z0 }
};

/** Next point to walk to: the target itself, or the doorway that leads there. */
function nextWaypoint(room, target) {
  if (room === target.room) return { x: target.x, z: target.z, door: false };
  var chain = [];
  for (var t = target.room; t !== 0; t = TOWARD_HUB[t].to) {
    chain.push(t);
    if (TOWARD_HUB[t].to === room) return { x: TOWARD_HUB[t].x, z: TOWARD_HUB[t].z, door: true };
  }
  var up = TOWARD_HUB[room];
  return up ? { x: up.x, z: up.z, door: true } : { x: target.x, z: target.z, door: false };
}

/** What the player should do now. `s` is the HUD state. */
function currentObjective(s) {
  if (!s.keys.green) return { id: "green", text: "Find the green key", place: "Office", room: 1 };
  if (!s.keys.red) return { id: "red", text: "Find the red key", place: "Server Room", room: 2 };
  if (!s.keys.blue) return { id: "blue", text: "Find the blue key", place: "Archive", room: 3 };
  if (!s.hasGun) return { id: "pistol", text: "Take the pistol", place: "Hub", room: 0 };
  if (!s.exitHallArmoryOpen)
    return {
      id: "clear",
      text: "Defeat every agent",
      place: "Exit Hall",
      room: 4,
      count: s.hostiles
    };
  if (!s.hasMachineGun)
    return { id: "mg", text: "Take the machine gun", place: "Exit Hall", room: 4 };
  if (!s.foundTrinity)
    return { id: "find", text: "Follow the corridor to Trinity", place: "Corridor", room: 5 };
  if (!s.trinityLiberated)
    return {
      id: "free",
      text: "Defeat every agent to free Trinity",
      place: "Chamber",
      room: 5,
      count: s.hostiles
    };
  if (s.brawlActive)
    return { id: "brawl", text: "Land five punches on Agent Smith", place: "Chamber", room: 5 };
  if (!s.exitOpen) return { id: "wait", text: "Hear them out", place: "Chamber", room: 5 };
  return { id: "exit", text: "Walk through the exit", place: "Chamber", room: 5 };
}

/** Checkpoints are ordered; each one implies everything before it. */
var CHECKPOINTS = ["start", "green", "red", "blue", "pistol", "armory", "smith"];

function checkpointFor(s) {
  if (s.trinityLiberated && !s.betrayed) return "smith";
  if (s.hasMachineGun) return "armory";
  if (s.hasGun) return "pistol";
  if (s.keys.green && s.keys.red && s.keys.blue) return "blue";
  if (s.keys.green && s.keys.red) return "red";
  if (s.keys.green) return "green";
  return "start";
}

/** Progress a checkpoint stands for, and where the player returns. */
function checkpointState(id) {
  var n = CHECKPOINTS.indexOf(id);
  if (n < 0) n = 0;
  return {
    id: CHECKPOINTS[n],
    keys: { green: n >= 1, red: n >= 2, blue: n >= 3 },
    hasGun: n >= 4,
    hasMachineGun: n >= 5,
    trinityLiberated: n >= 6,
    spawn: n >= 6 ? { x: 7, z: 58 } : n >= 5 ? { x: 7, z: 25.5 } : { x: 10, z: 3 }
  };
}

/** Read a saved run; anything malformed is ignored. */
function parseSave(raw) {
  try {
    var o = JSON.parse(raw);
    if (!o || CHECKPOINTS.indexOf(o.checkpoint) < 1) return null;
    var t = Number(o.time);
    return { checkpoint: o.checkpoint, time: Number.isFinite(t) && t > 0 ? Math.floor(t) : 0 };
  } catch {
    return null;
  }
}

function formatTime(sec) {
  var s = Math.max(0, Math.floor(sec));
  return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
}

/**
 * Gentle aim help for touch: when a shot already points close to a target,
 * bend it onto that target. Returns a unit direction.
 */
function assistAim(origin, dir, targets, maxAngle) {
  var best = null,
    bestDot = Math.cos(maxAngle);
  for (var i = 0; i < targets.length; i++) {
    var dx = targets[i].x - origin.x,
      dy = targets[i].y - origin.y,
      dz = targets[i].z - origin.z;
    var len = Math.hypot(dx, dy, dz) || 1;
    var dot = (dx * dir.x + dy * dir.y + dz * dir.z) / len;
    if (dot > bestDot) {
      bestDot = dot;
      best = { x: dx / len, y: dy / len, z: dz / len };
    }
  }
  return best || { x: dir.x, y: dir.y, z: dir.z };
}

export {
  KEY_MARGIN,
  keySpotFree,
  stickVector,
  buildSolids,
  segmentHit,
  segmentDistXZ,
  segmentHitsCylinder,
  findPath,
  nextWaypoint,
  currentObjective,
  CHECKPOINTS,
  checkpointFor,
  checkpointState,
  parseSave,
  formatTime,
  assistAim
};

export { MOVE_ZONE_FRAC, inMoveZone, approach, RES_SCALES, createResState, updateResState };
