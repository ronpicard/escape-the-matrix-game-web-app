import { describe, it, expect } from "vitest";
import {
  KEY_MARGIN,
  keySpotFree,
  stickVector,
  buildSolids,
  segmentHit,
  segmentHitsCylinder,
  segmentDistXZ,
  findPath,
  nextWaypoint,
  currentObjective,
  CHECKPOINTS,
  checkpointFor,
  checkpointState,
  parseSave,
  formatTime,
  assistAim,
  hitWall
} from "./logic.js";
import {
  CHAIRS,
  EXIT_HALL_CASE_X,
  EXIT_HALL_CASE_Z,
  FURNITURE,
  JOY_RADIUS,
  KEY_DEFS,
  ROOM_SIZE
} from "./constants.js";

function hud(over) {
  return Object.assign(
    {
      keys: { green: false, red: false, blue: false },
      hasGun: false,
      exitHallArmoryOpen: false,
      hasMachineGun: false,
      foundTrinity: false,
      trinityLiberated: false,
      brawlActive: false,
      exitOpen: false,
      betrayed: false,
      hostiles: 0
    },
    over
  );
}

describe("stickVector", function () {
  it("ignores a resting thumb", function () {
    expect(stickVector(3, 3, JOY_RADIUS)).toEqual({ x: 0, z: 0, push: 0 });
  });

  it("walks slowly on a small push and at full speed near the rim", function () {
    var small = stickVector(0, -JOY_RADIUS * 0.4, JOY_RADIUS);
    var full = stickVector(0, -JOY_RADIUS * 2, JOY_RADIUS);
    expect(small.z).toBeLessThan(0);
    expect(small.z).toBeGreaterThan(-0.6);
    expect(full.z).toBeCloseTo(-1, 6);
  });
});

describe("bullets", function () {
  var shut = buildSolids({ opened: new Set(), hallDoorOpen: false }, [{ x: 3, z: 3 }]);
  var open = buildSolids({ opened: new Set(["green"]), hallDoorOpen: true }, []);

  it("stop at walls", function () {
    var t = segmentHit({ x: 2, y: 1.7, z: 2 }, { x: 2, y: 1.7, z: -2 }, shut);
    expect(t).toBeGreaterThan(0.4);
    expect(t).toBeLessThan(0.5);
  });

  it("stop at a shut door and pass through an open one, but not the wall above it", function () {
    var low = [
      { x: 7, y: 1.7, z: 1 },
      { x: 7, y: 1.7, z: -1 }
    ];
    expect(segmentHit(low[0], low[1], shut)).not.toBeNull();
    expect(segmentHit(low[0], low[1], open)).toBeNull();
    expect(segmentHit({ x: 7, y: 5, z: 1 }, { x: 7, y: 5, z: -1 }, open)).not.toBeNull();
  });

  it("stop at pillars and furniture but fly over low furniture", function () {
    expect(segmentHit({ x: 2, y: 1.5, z: 3 }, { x: 4, y: 1.5, z: 3 }, shut)).not.toBeNull();
    var f = FURNITURE.filter(function (g) {
      return !g.yo && g.h < 1.2;
    })[0];
    var a = { x: f.x, y: 0.4, z: f.z + f.d / 2 + 0.2 };
    var b = { x: f.x, y: 0.4, z: f.z };
    expect(segmentHit(a, b, open)).not.toBeNull();
    expect(
      segmentHit(
        Object.assign({}, a, { y: f.h + 0.05 }),
        Object.assign({}, b, { y: f.h + 0.05 }),
        open
      )
    ).toBeNull();
  });

  it("hit a body between two frames, and miss over its head or beside it", function () {
    var a = { x: 0, y: 1, z: 0 };
    expect(segmentHitsCylinder(a, { x: 0, y: 1, z: 10 }, 0, 5, 0.4, 0, 1.9)).toBeCloseTo(0.46, 5);
    expect(segmentHitsCylinder(a, { x: 0, y: 6, z: 10 }, 0, 5, 0.4, 0, 1.9)).toBeNull();
    expect(segmentHitsCylinder(a, { x: 0, y: 1, z: 10 }, 1, 5, 0.4, 0, 1.9)).toBeNull();
  });

  it("measure how close a passing shot came", function () {
    expect(segmentDistXZ(0, 0, 10, 0, 5, 2)).toBeCloseTo(2, 6);
    expect(segmentDistXZ(0, 0, 10, 0, 13, 4)).toBeCloseTo(5, 6);
    expect(segmentDistXZ(1, 1, 1, 1, 1, 3)).toBeCloseTo(2, 6);
  });
});

describe("assistAim", function () {
  it("bends a near miss onto the target and leaves a wide one alone", function () {
    var target = [{ x: 0, y: 0, z: -10 }];
    var near = assistAim({ x: 0, y: 0, z: 0 }, { x: 0.05, y: 0, z: -0.99875 }, target, 0.085);
    expect(near.x).toBeCloseTo(0, 6);
    var wide = { x: 0.5, y: 0, z: -0.8660254 };
    expect(assistAim({ x: 0, y: 0, z: 0 }, wide, target, 0.085)).toEqual(wide);
  });
});

describe("findPath", function () {
  var room = { minX: 0, maxX: 10, minZ: 0, maxZ: 10 };

  it("goes straight when nothing is in the way", function () {
    expect(findPath(1, 1, 9, 9, room, [], 0.3)).toEqual([{ x: 9, z: 9 }]);
  });

  it("walks around a table without cutting through it", function () {
    var table = { x: 5, z: 5, hw: 2, hd: 1 };
    var path = [{ x: 5, z: 1 }].concat(findPath(5, 1, 5, 9, room, [table], 0.3));
    expect(path.length).toBeGreaterThan(2);
    for (var i = 1; i < path.length; i++) {
      for (var u = 0; u <= 1; u += 0.02) {
        var x = path[i - 1].x + (path[i].x - path[i - 1].x) * u;
        var z = path[i - 1].z + (path[i].z - path[i - 1].z) * u;
        expect(Math.abs(x - 5) < 2 && Math.abs(z - 5) < 1).toBe(false);
      }
    }
  });

  it("returns nothing when the way is walled off", function () {
    expect(findPath(1, 5, 9, 5, room, [{ x: 5, z: 5, hw: 0.5, hd: 20 }], 0.3)).toEqual([]);
  });
});

describe("the route through the game", function () {
  // The same collision boxes the engine uses, with the player's own size
  var furnHits = FURNITURE.concat(
    CHAIRS.map(function (c) {
      return { x: c.x, z: c.z, w: 0.5, d: 0.5 };
    })
  ).map(function (f) {
    return { x: f.x, z: f.z, hw: f.w / 2 + 0.35, hd: f.d / 2 + 0.35 };
  });

  /** Every spot (on a quarter-meter grid) the player can walk to from the start. */
  function walkable(state) {
    var spawn = checkpointState("start").spawn;
    var s = Object.assign({ furnHits: furnHits, trinityRoomSealed: false }, state);
    var spots = [{ x: spawn.x, z: spawn.z }];
    var seen = new Set();
    for (var i = 0; i < spots.length; i++) {
      [
        [0.25, 0],
        [-0.25, 0],
        [0, 0.25],
        [0, -0.25]
      ].forEach(function (d) {
        var x = spots[i].x + d[0];
        var z = spots[i].z + d[1];
        var id = x + "," + z;
        if (seen.has(id) || Math.abs(x) > 30 || Math.abs(z) > 71) return;
        seen.add(id);
        if (!hitWall(x, z, s)) spots.push({ x: x, z: z });
      });
    }
    return spots;
  }
  function near(spots, x, z, reach) {
    return spots.some(function (p) {
      return Math.hypot(p.x - x, p.z - z) < reach;
    });
  }
  /** Of all the places this key can appear, how many can be reached? */
  function keySpots(id, spots) {
    var k = KEY_DEFS.filter(function (d) {
      return d.id === id;
    })[0];
    var all = 0;
    var ok = 0;
    for (var x = k.rx + KEY_MARGIN; x <= k.rx + ROOM_SIZE - KEY_MARGIN; x += 0.5) {
      for (var z = k.rz + KEY_MARGIN; z <= k.rz + ROOM_SIZE - KEY_MARGIN; z += 0.5) {
        if (!keySpotFree(x, z, furnHits)) continue;
        all++;
        if (near(spots, x, z, 1.4)) ok++;
      }
    }
    return ok / all;
  }

  it("opens one step at a time, and every step can be reached", function () {
    var doors = new Set();
    var spots = walkable({ opened: doors });
    expect(keySpots("green", spots)).toBe(1);
    expect(keySpots("red", spots)).toBe(0);
    doors.add("green");
    spots = walkable({ opened: doors });
    expect(keySpots("red", spots)).toBe(1);
    expect(keySpots("blue", spots)).toBe(0);
    doors.add("red");
    spots = walkable({ opened: doors });
    expect(keySpots("blue", spots)).toBe(1);
    expect(near(spots, EXIT_HALL_CASE_X, EXIT_HALL_CASE_Z, 1.4)).toBe(false);
    doors.add("blue");
    spots = walkable({ opened: doors });
    expect(near(spots, EXIT_HALL_CASE_X, EXIT_HALL_CASE_Z, 1.4)).toBe(true);
    expect(near(spots, 7, 50, 1)).toBe(false);
    spots = walkable({ opened: doors, hallDoorOpen: true });
    expect(near(spots, 7, 50, 1)).toBe(true);
    expect(near(spots, 7, 70, 0.5)).toBe(false);
    spots = walkable({ opened: doors, hallDoorOpen: true, finalDoorOpen: true });
    expect(near(spots, 7, 70, 0.5)).toBe(true);
  });

  it("points at the doorway that leads toward the goal", function () {
    expect(nextWaypoint(0, { room: 1, x: 24, z: 5 })).toEqual({ x: 14, z: 7, door: true });
    expect(nextWaypoint(3, { room: 5, x: 7, z: 60 })).toEqual({ x: 0, z: 7, door: true });
    expect(nextWaypoint(4, { room: 5, x: 7, z: 60 })).toEqual({ x: 7, z: 28, door: true });
    expect(nextWaypoint(5, { room: 5, x: 7, z: 60 })).toEqual({ x: 7, z: 60, door: false });
  });

  it("always names the next thing to do", function () {
    var all = { green: true, red: true, blue: true };
    var steps = [
      hud(),
      hud({ keys: { green: true } }),
      hud({ keys: { green: true, red: true } }),
      hud({ keys: all }),
      hud({ keys: all, hasGun: true }),
      hud({ keys: all, hasGun: true, exitHallArmoryOpen: true }),
      hud({ keys: all, hasGun: true, exitHallArmoryOpen: true, hasMachineGun: true })
    ];
    var ids = steps.map(function (s) {
      return currentObjective(s).id;
    });
    expect(ids).toEqual(["green", "red", "blue", "pistol", "clear", "mg", "find"]);
    var late = Object.assign({}, steps[6], { foundTrinity: true });
    expect(currentObjective(late).id).toBe("free");
    late.trinityLiberated = true;
    expect(currentObjective(late).id).toBe("wait");
    late.brawlActive = true;
    expect(currentObjective(late).id).toBe("brawl");
    late.brawlActive = false;
    late.exitOpen = true;
    expect(currentObjective(late).id).toBe("exit");
  });
});

describe("checkpoints", function () {
  it("restore exactly the progress they were saved for", function () {
    CHECKPOINTS.forEach(function (id) {
      expect(checkpointFor(hud(checkpointState(id)))).toBe(id);
    });
  });

  it("put the player somewhere they can stand", function () {
    CHECKPOINTS.forEach(function (id) {
      var c = checkpointState(id);
      var state = { opened: new Set(), furnHits: [], hallDoorOpen: c.hasMachineGun };
      expect(hitWall(c.spawn.x, c.spawn.z, state)).toBe(false);
    });
  });

  it("do not return to Trinity after she has been betrayed", function () {
    var s = hud(Object.assign(checkpointState("smith"), { betrayed: true }));
    expect(checkpointFor(s)).toBe("armory");
  });

  it("ignore damaged saves", function () {
    [null, "", "{", "[]", '{"checkpoint":"start"}', '{"checkpoint":"nope","time":4}'].forEach(
      function (raw) {
        expect(parseSave(raw)).toBeNull();
      }
    );
    expect(parseSave('{"checkpoint":"red","time":"x"}')).toEqual({ checkpoint: "red", time: 0 });
    expect(parseSave('{"checkpoint":"red","time":61.8}')).toEqual({ checkpoint: "red", time: 61 });
  });
});

describe("formatTime", function () {
  it("reads as minutes and seconds", function () {
    expect(formatTime(0)).toBe("00:00");
    expect(formatTime(75.9)).toBe("01:15");
    expect(formatTime(3600)).toBe("60:00");
  });
});
