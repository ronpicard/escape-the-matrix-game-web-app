/** One run of the game: builds the scene, moves the player, and ties the systems together. */
import * as THREE from "three";
import * as sfx from "./audio.js";
import { createRainUniforms } from "./rain.js";
import { createLightPool } from "./lights.js";
import { buildWorld } from "./world.js";
import {
  buildTrinity,
  buildAgents,
  buildCats,
  buildRabbit,
  buildMorpheus,
  buildPunchArm
} from "./characters.js";
import {
  buildFinalExit,
  buildDoors,
  buildSigns,
  buildPistolCase,
  buildArmoryCase,
  buildKeys,
  buildEggs,
  buildBooth,
  buildWallArt
} from "./setPieces.js";
import { AgentSmith } from "./AgentSmith.js";
import { createViewModel } from "./weapons.js";
import { createFx } from "./fx.js";
import { createView } from "./view.js";
import { createInput } from "./input.js";
import { createCombat } from "./combat.js";
import { createStory } from "./story.js";
import { updateCritters } from "./critters.js";
import {
  whichRoom,
  hitWall,
  approach,
  RES_SCALES,
  createResState,
  updateResState,
  buildSolids,
  nextWaypoint,
  currentObjective,
  checkpointFor,
  checkpointState,
  formatTime
} from "./logic.js";
import {
  ROOMS,
  MOVE_SPEED,
  SPRINT_MULT,
  FURNITURE,
  CHAIRS,
  KEY_DEFS,
  EXIT_HALL_CASE_X,
  EXIT_HALL_CASE_Z,
  PLAYER_HP_MAX,
  PLAYER_HP_REGEN_PER_SEC,
  PLAYER_HP_REGEN_DELAY,
  TRINITY_X0,
  TRINITY_X1,
  TRINITY_Z0,
  TRINITY_Z1
} from "./constants.js";

var EYE = 1.7;
var SLOW_TIME = 7;
var SLOW_COOLDOWN = 10;

function pillarSpots() {
  var out = [];
  [TRINITY_X0 + 3.5, TRINITY_X1 - 3.5].forEach(function (x) {
    [TRINITY_Z0 + 6.5, (TRINITY_Z0 + TRINITY_Z1) / 2, TRINITY_Z1 - 6.5].forEach(function (z) {
      out.push({ x: x, z: z });
    });
  });
  return out;
}

/** Portrait screens get a taller view, so the sides stay visible. */
function verticalFov(base, aspect) {
  if (aspect >= 1.2) return base;
  var want = (2 * Math.atan(Math.tan((58 * Math.PI) / 360) / aspect) * 180) / Math.PI;
  return Math.max(base, Math.min(92, want));
}

function isCoarse() {
  return window.matchMedia("(pointer: coarse)").matches;
}

/**
 * o: { container, ui: { set, toast, end, refs }, settings: () => settings,
 *      save: (checkpoint, time) => void, from: { checkpoint, time } | null }
 */
function startGame(o) {
  var container = o.container;
  var ui = o.ui;
  var refs = ui.refs;
  var phone = isCoarse() && Math.min(window.innerWidth, window.innerHeight) < 900;
  var q = o.settings().quality;
  var quality = {
    msaa: q === "high" || (q === "auto" && !phone),
    bloom: q !== "low",
    reflect: q === "high" || (q === "auto" && !phone)
  };

  var renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
  renderer.domElement.className = "game-canvas";
  renderer.domElement.setAttribute("aria-hidden", "true");
  container.appendChild(renderer.domElement);

  var scene = new THREE.Scene();
  scene.background = new THREE.Color(0x020604);
  scene.fog = new THREE.FogExp2(0x03100a, 0.022);
  scene.add(new THREE.HemisphereLight(0xbfe8d0, 0x1a2a20, 0.62));
  var camera = new THREE.PerspectiveCamera(75, 1, 0.02, 90);
  camera.rotation.order = "YXZ";
  scene.add(camera);

  var shared = createRainUniforms(phone ? 512 : 1024);
  var pool = createLightPool(scene, phone ? 5 : 8);
  var pillars = pillarSpots();
  var world = buildWorld(scene, shared, pool, { pillars: pillars });

  // Collision boxes, padded by the player's radius
  var furn = FURNITURE.map(function (f) {
    return { x: f.x, z: f.z, hw: f.w / 2 + 0.35, hd: f.d / 2 + 0.35 };
  });
  furn.push({ x: 1.5, z: 12.5, hw: 0.88, hd: 0.88 });
  CHAIRS.forEach(function (c) {
    furn.push({ x: c.x, z: c.z, hw: 0.6, hd: 0.6 });
  });
  pillars.forEach(function (p) {
    furn.push({ x: p.x, z: p.z, hw: 0.75, hd: 0.75 });
  });

  var from = checkpointState(o.from ? o.from.checkpoint : "start");
  var game = {
    yaw: Math.PI,
    pitch: 0,
    hud: {
      keys: { green: false, red: false, blue: false },
      hasGun: false,
      hasMachineGun: false,
      exitHallArmoryOpen: false,
      foundTrinity: false,
      trinityLiberated: false,
      brawlActive: false,
      brawlSmithHp: 5,
      exitOpen: false,
      betrayed: false,
      hostiles: 0,
      room: "Hub",
      line: null,
      slow: "ready"
    },
    collected: new Set(),
    opened: new Set(),
    keyMeshes: {},
    agents: [],
    cats: [],
    hp: PLAYER_HP_MAX,
    regenPause: 0,
    time: o.from ? o.from.time : 0,
    introPhase: 0,
    introDone: false,
    boothWindow: 0,
    trinityPhase: -1,
    smithPhase: -1,
    smithCd: 0,
    smithWind: 0,
    smithReact: 0,
    punchCd: 0,
    punchAnim: 0,
    gunLock: false,
    frozen: false,
    sealed: false,
    hallDoorOpen: false,
    finalDoorOpen: false,
    armoryOpen: false,
    over: false
  };

  buildFinalExit(scene, game, pool);
  buildDoors(scene, game, shared);
  buildSigns(scene);
  buildPistolCase(scene, game, furn, pool);
  buildArmoryCase(scene, game, furn, pool);
  buildKeys(scene, game, furn, pool);
  buildEggs(scene, game, pool);
  buildBooth(scene, game, pool);
  buildWallArt(scene, game);
  buildTrinity(scene, game);
  buildAgents(scene, game);
  buildCats(scene, game);
  buildRabbit(scene, game);
  buildMorpheus(scene, game, 10, 3, 2.38);
  buildPunchArm(camera, game);
  game.smith = new AgentSmith(scene);

  var fx = createFx(scene, shared, pool);
  game.agents.forEach(function (a) {
    fx.shadow(a.group, 1.3);
  });
  game.cats.forEach(function (c) {
    fx.shadow(c.group, 0.7);
  });
  fx.shadow(game.rabbit.group, 0.5);
  fx.shadow(game.morpheusRoot, 1.4);
  fx.shadow(game.trinityRoot, 1.2);
  fx.shadow(game.smith.group, 1.4);

  var view = createView(renderer, scene, camera, shared, quality);
  var weapon = createViewModel(camera);
  var res = createResState();
  var paused = false;
  var disposed = false;
  var raf = 0;
  var slow = { on: false, t: 0, cd: 0, scale: 1 };
  var vel = { x: 0, z: 0 };
  var bob = { phase: 0, amt: 0, step: 0 };
  var shakeAmt = 0;
  var kickPitch = 0;
  var hurtT = 0;
  var hurtFrom = null;
  var markT = 0;
  var heartT = 0;
  var alertCd = 0;
  var tension = 0;
  var endT = 0;
  var endKind = null;
  var sprintToggle = false;
  var target = null;
  var tmp = new THREE.Vector3();
  var wallState = { opened: game.opened, furnHits: furn };

  var ctx = {
    game: game,
    scene: scene,
    camera: camera,
    pool: pool,
    fx: fx,
    weapon: weapon,
    furn: furn,
    boxes: [],
    solids: [],
    space: 0,
    time: 0,
    stats: { shots: 0 },
    settings: o.settings,
    toast: ui.toast,
    setHud: function (patch) {
      Object.assign(game.hud, patch);
      ui.set(patch);
    },
    rebuild: function () {
      ctx.solids = buildSolids(game, pillars);
      ctx.boxes = furn.map(function (f) {
        return { x: f.x, z: f.z, hw: f.hw - 0.35, hd: f.hd - 0.35 };
      });
    },
    blocked: function (x, z) {
      wallState.trinityRoomSealed = game.sealed;
      wallState.finalDoorOpen = game.finalDoorOpen;
      wallState.hallDoorOpen = game.hallDoorOpen;
      return hitWall(x, z, wallState);
    },
    living: function (room) {
      return game.agents.filter(function (a) {
        return a.roomId === room && !a.dead;
      }).length;
    },
    save: function () {
      var id = checkpointFor(game.hud);
      o.save(id, game.time);
      ui.set({ saved: id });
    },
    buzz: function (ms) {
      if (navigator.vibrate) navigator.vibrate(ms);
    },
    shake: function (a) {
      if (!o.settings().reduceMotion) shakeAmt = Math.min(1, shakeAmt + a);
    },
    kick: function (a) {
      if (!o.settings().reduceMotion) kickPitch = Math.min(0.06, kickPitch + a);
    },
    hitMark: function (kill) {
      markT = 0.16;
      if (refs.cross.current) refs.cross.current.dataset.hit = kill ? "kill" : "hit";
    },
    alerted: function () {
      if (alertCd > 0) return;
      alertCd = 2.5;
      sfx.alertSting();
    },
    lookToward: function (x, y, z, dt) {
      var c = camera.position;
      var yaw = Math.atan2(c.x - x, c.z - z) - game.yaw;
      game.yaw += Math.atan2(Math.sin(yaw), Math.cos(yaw)) * Math.min(1, dt * 5);
      var pitch = Math.atan2(y - c.y, Math.hypot(x - c.x, z - c.z));
      game.pitch += (pitch - game.pitch) * Math.min(1, dt * 5);
    },
    hurt: function (amount, x, z, kind) {
      if (game.over) return;
      game.hp = Math.max(0, game.hp - amount);
      game.regenPause = PLAYER_HP_REGEN_DELAY;
      hurtT = 1;
      hurtFrom = { x: x, z: z };
      ctx.shake(0.6);
      ctx.buzz(30);
      sfx.playerHit();
      if (game.hp <= 0) ctx.end(kind);
    },
    end: function (kind) {
      if (game.over) return;
      game.over = true;
      endKind = kind;
      endT = 0;
      if (slow.on) toggleSlow(false);
      ctx.buzz(60);
      if (kind === "won") sfx.winSting();
      else sfx.caughtSting();
    }
  };
  ctx.rebuild();
  ctx.story = createStory(ctx);
  ctx.combat = createCombat(ctx);

  function toggleSlow(on) {
    slow.on = on;
    if (on) {
      slow.t = SLOW_TIME;
      sfx.slowMoEnter();
      sfx.startSlowMoMusic();
    } else {
      slow.cd = SLOW_COOLDOWN;
      sfx.stopSlowMoMusic();
    }
    ctx.setHud({ slow: on ? "on" : "wait" });
  }

  function useSlow() {
    if (paused || game.over || !game.introDone || slow.on || slow.cd > 0) return;
    toggleSlow(true);
  }

  function fire(down) {
    if (paused || game.over) down = false;
    if (game.smithPhase === 3) {
      if (down) ctx.story.punch();
      return;
    }
    if (down && game.hud.hasGun && game.gunLock && game.introDone) sfx.dryClick();
    ctx.combat.setTrigger(down);
  }

  function setPaused(v) {
    if (paused === v || game.over || disposed) return;
    paused = v;
    ctx.input.clear();
    sfx.setAudioPaused(v);
    ui.set({ paused: v });
    if (v) ctx.input.release();
    else ctx.input.lock();
  }

  ctx.input = createInput(container, {
    isPlaying: function () {
      return !paused && !game.over;
    },
    settings: o.settings,
    onFire: fire,
    onSlow: useSlow,
    onPause: function () {
      setPaused(true);
    },
    onSkip: ctx.story.skip,
    onTouchMode: function (v) {
      ui.set({ touch: v });
    },
    onLock: function (state) {
      ui.set({ lock: state });
    },
    refs: refs
  });
  ctx.input.setTouchMode(isCoarse());

  // Start position
  ctx.story.restore(from.id);
  camera.position.set(from.spawn.x, EYE, from.spawn.z);
  if (from.id !== "start" && !from.hasMachineGun) game.yaw = Math.PI * 0.75;
  ctx.setHud({});
  ui.set(Object.assign({}, game.hud));

  function resize() {
    var w = Math.max(1, container.clientWidth);
    var h = Math.max(1, container.clientHeight);
    camera.aspect = w / h;
    camera.fov = verticalFov(o.settings().fov, camera.aspect);
    camera.updateProjectionMatrix();
    var cap = q === "low" ? 1 : phone ? 1.6 : 2;
    var pr = Math.min(window.devicePixelRatio || 1, cap) * RES_SCALES[res.level];
    view.resize(w, h, pr);
    fx.setScale(h * pr);
  }
  var ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();

  function currentTarget() {
    var h = game.hud;
    var ob = currentObjective(h);
    var c = camera.position;
    function nearest(room) {
      var best = null;
      game.agents.forEach(function (a) {
        if (a.dead || a.roomId !== room) return;
        var d = Math.hypot(a.x - c.x, a.z - c.z);
        if (!best || d < best.d) best = { x: a.x, z: a.z, d: d };
      });
      return best;
    }
    var p = null;
    var key = KEY_DEFS.filter(function (k) {
      return k.id === ob.id;
    })[0];
    if (key) p = { x: key.x, z: key.z };
    else if (ob.id === "pistol") p = { x: 7, z: 10.5 };
    else if (ob.id === "clear") p = nearest(4);
    else if (ob.id === "mg") p = { x: EXIT_HALL_CASE_X, z: EXIT_HALL_CASE_Z };
    else if (ob.id === "find") p = { x: 7, z: 45 };
    else if (ob.id === "free") p = nearest(5);
    else if (ob.id === "exit") p = { x: 7, z: TRINITY_Z1 - 0.8 };
    if (!p || !game.introDone) return null;
    return nextWaypoint(ctx.space, { room: ob.room, x: p.x, z: p.z });
  }

  function drawMarker() {
    var el = refs.marker.current;
    if (!el) return;
    if (!target || game.over) {
      el.style.opacity = "0";
      return;
    }
    var c = camera.position;
    var d = Math.hypot(target.x - c.x, target.z - c.z);
    tmp.set(target.x, target.door ? 2.5 : 2.2, target.z).applyMatrix4(camera.matrixWorldInverse);
    var behind = tmp.z > -0.1;
    var w = container.clientWidth;
    var h = container.clientHeight;
    tmp.applyMatrix4(camera.projectionMatrix);
    var x = behind ? -tmp.x : tmp.x;
    var y = behind ? -1 : tmp.y;
    var mx = 1 - 72 / w;
    var edge = behind || Math.abs(x) > mx || Math.abs(y) > 0.62;
    if (behind) x = (x >= 0 ? 1 : -1) * mx;
    x = Math.max(-mx, Math.min(mx, x));
    // The touch buttons own the lower right corner
    y = Math.max(ctx.input.isTouch() ? (h < 500 ? 0.35 : -0.1) : -0.35, Math.min(0.5, y));
    el.style.transform =
      "translate(" +
      ((x * 0.5 + 0.5) * w).toFixed(1) +
      "px," +
      ((0.5 - y * 0.5) * h).toFixed(1) +
      "px)";
    el.dataset.edge = edge ? (x < 0 ? "left" : "right") : "";
    el.style.opacity = d < 1.8 && !edge ? "0" : "1";
    if (refs.markerText.current) refs.markerText.current.textContent = Math.round(d) + " m";
  }

  function movePlayer(dt, realDt, s) {
    var inp = ctx.input.read(realDt);
    if (!game.frozen) {
      game.yaw += inp.yaw;
      game.pitch = Math.max(-1.45, Math.min(1.45, game.pitch + inp.pitch));
    }
    // The player keeps some of their own speed while time is slowed.
    var pdt = dt + (realDt - dt) * 0.38;
    var sprint = (inp.sprint || sprintToggle) && inp.z < 0.3;
    var sp = MOVE_SPEED * (sprint ? SPRINT_MULT : 1);
    var ix = game.frozen ? 0 : inp.x;
    var iz = game.frozen ? 0 : inp.z;
    var sy = Math.sin(game.yaw);
    var cy = Math.cos(game.yaw);
    var tx = (ix * cy + iz * sy) * sp;
    var tz = (-ix * sy + iz * cy) * sp;
    var rate = Math.hypot(ix, iz) > 0.05 ? 13 : 10;
    vel.x = approach(vel.x, tx, rate, pdt);
    vel.z = approach(vel.z, tz, rate, pdt);
    var p = camera.position;
    var nx = p.x + vel.x * pdt;
    var nz = p.z + vel.z * pdt;
    if (!ctx.blocked(nx, p.z)) p.x = nx;
    else vel.x = 0;
    if (!ctx.blocked(p.x, nz)) p.z = nz;
    else vel.z = 0;

    var speed = Math.hypot(vel.x, vel.z);
    bob.amt = approach(bob.amt, Math.min(1.5, speed / MOVE_SPEED), 9, realDt);
    bob.phase += speed * pdt * 2.05;
    if (Math.floor(bob.phase / Math.PI) !== bob.step) {
      bob.step = Math.floor(bob.phase / Math.PI);
      if (speed > 0.8) sfx.footstep(sprint);
    }
    var calm = s.reduceMotion;
    p.y = EYE + (calm ? 0 : Math.cos(bob.phase * 2) * 0.022 * bob.amt);
    kickPitch *= Math.exp(-realDt * 14);
    shakeAmt = Math.max(0, shakeAmt - realDt * 2.4);
    var sh = shakeAmt * shakeAmt * 0.03;
    var roll = calm ? 0 : -(vel.x * cy - vel.z * sy) * 0.0032;
    camera.rotation.set(
      game.pitch + kickPitch + Math.sin(ctx.realTime * 61) * sh,
      game.yaw + Math.sin(ctx.realTime * 47) * sh,
      roll + Math.sin(ctx.realTime * 53) * sh * 0.7
    );
    var fov =
      verticalFov(s.fov, camera.aspect) +
      (calm ? 0 : (sprint && speed > 3 ? 6 : 0) + (slow.on ? -5 : 0));
    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov = approach(camera.fov, fov, 8, realDt);
      camera.updateProjectionMatrix();
    }
    var h = game.hud;
    weapon.update(realDt, {
      weapon:
        h.hasGun && !game.gunLock && !game.frozen ? (h.hasMachineGun ? "smg" : "pistol") : null,
      yawRate: inp.yaw / Math.max(realDt, 0.001),
      pitchRate: -inp.pitch / Math.max(realDt, 0.001),
      bob: bob.phase * 2,
      bobAmt: bob.amt,
      calm: calm,
      narrow: camera.aspect < 0.8
    });
    ui.sprinting(sprint);
  }

  var tick = 0;
  ctx.realTime = 0;
  function step(realDt) {
    var s = o.settings();
    ctx.realTime += realDt;
    if (slow.on) {
      slow.t -= realDt;
      if (slow.t <= 0) toggleSlow(false);
    } else if (slow.cd > 0) {
      slow.cd -= realDt;
      if (slow.cd <= 0) ctx.setHud({ slow: "ready" });
    }
    slow.scale = approach(slow.scale, game.over ? 0.15 : slow.on ? 0.2 : 1, 10, realDt);
    var dt = realDt * slow.scale;
    ctx.time += dt;
    var c = camera.position;

    if (!game.over) {
      game.time += realDt;
      movePlayer(dt, realDt, s);
      var room = whichRoom(c.x, c.z);
      ctx.space = room < 0 ? 99 : room;
      var name = room === 5 ? "Trinity Chamber" : room < 0 ? "Escape Corridor" : ROOMS[room].name;
      if (name !== game.hud.room) ctx.setHud({ room: name });
      if (game.regenPause > 0) game.regenPause -= dt;
      else game.hp = Math.min(PLAYER_HP_MAX, game.hp + PLAYER_HP_REGEN_PER_SEC * dt);
      camera.updateMatrixWorld();
      ctx.story.update(dt, c.x, c.z);
      if (!game.over) ctx.combat.update(dt, dt + (realDt - dt) * 0.38);
      if (!game.over) updateCritters(ctx, dt);
    } else {
      endT += realDt;
      if (endT > (endKind === "won" ? 0.5 : 0.9)) {
        disposed = true;
        ui.end({ kind: endKind, time: Math.floor(game.time) });
        return;
      }
    }

    fx.update(c, dt);
    world.update(ctx.time, s.reduceMotion);
    pool.update(c, ctx.space, realDt);
    shared.uTime.value += dt * (s.reduceMotion ? 0.25 : 1);

    // Sound mood
    alertCd = Math.max(0, alertCd - realDt);
    var fighting =
      game.smithPhase === 3 ||
      game.agents.some(function (a) {
        return a.alert > 0 && !a.dead;
      });
    tension = approach(tension, fighting && !game.over ? 1 : 0, 1.6, realDt);
    sfx.updateAmbience(tension);
    var low = game.hp < 40;
    heartT -= realDt;
    if (low && !game.over && heartT <= 0) {
      heartT = 0.55 + game.hp * 0.012;
      sfx.heartbeat();
    }

    // Screen feedback
    hurtT = Math.max(0, hurtT - realDt * 1.5);
    markT = Math.max(0, markT - realDt);
    if (markT === 0 && refs.cross.current && refs.cross.current.dataset.hit)
      refs.cross.current.dataset.hit = "";
    var g = view.grade;
    g.uTime.value = ctx.realTime;
    g.uSlow.value = approach(g.uSlow.value, slow.on ? 1 : 0, 6, realDt);
    g.uHurt.value = Math.min(
      1,
      hurtT + (low ? 0.4 : 0) + (game.over && endKind !== "won" ? endT : 0)
    );
    g.uSplit.value = s.reduceMotion ? 0 : hurtT * 0.05 + g.uSlow.value * 0.03 + 0.004;
    g.uGain.value = s.brightness * (endKind === "won" ? 1 + endT * 5 : 1);
    if (refs.hurt.current) {
      refs.hurt.current.style.opacity = String(hurtT);
      if (hurtFrom && hurtT > 0) {
        var ang = Math.atan2(hurtFrom.x - c.x, hurtFrom.z - c.z) - game.yaw - Math.PI;
        refs.hurt.current.style.transform = "rotate(" + (-ang).toFixed(3) + "rad)";
      }
    }
    if (tick++ % 8 === 0) {
      target = currentTarget();
      var ob = currentObjective(game.hud);
      var left = ob.count != null ? ctx.living(ob.room) : 0;
      if (left !== game.hud.hostiles) ctx.setHud({ hostiles: left });
      if (refs.timer.current) refs.timer.current.textContent = formatTime(game.time);
      if (refs.slow.current) {
        var f = slow.on ? slow.t / SLOW_TIME : slow.cd > 0 ? 1 - slow.cd / SLOW_COOLDOWN : 1;
        refs.slow.current.style.setProperty("--fill", f.toFixed(3));
      }
    }
    if (refs.hp.current) {
      refs.hp.current.style.transform = "scaleX(" + (game.hp / PLAYER_HP_MAX).toFixed(3) + ")";
      refs.hp.current.dataset.low = low ? "1" : "";
    }
    camera.updateMatrixWorld();
    drawMarker();
  }

  var last = 0;
  function frame(now) {
    if (disposed) return;
    raf = requestAnimationFrame(frame);
    var real = Math.min(0.05, Math.max(0, (now - last) / 1000));
    var wall = (now - last) / 1000;
    last = now;
    if (document.hidden) return;
    if (!paused) {
      if (q === "auto" && wall < 0.5 && updateResState(res, wall)) {
        view.level = res.level;
        resize();
      }
      step(real);
      if (disposed) return;
    }
    view.render();
  }

  // Compile every shader up front, so the first fight does not stutter.
  game.smith.group.visible = true;
  renderer.compile(scene, camera);
  game.smith.group.visible = game.smithPhase >= 0;
  pool.update(camera.position, 0, 1);
  view.render();
  sfx.startAmbience();
  if (from.id !== "start") ui.toast("Back at your checkpoint");
  raf = requestAnimationFrame(function (t) {
    last = t;
    frame(t);
  });
  ctx.input.lock();

  if (import.meta.env && import.meta.env.DEV) {
    window.__game = { ctx: ctx, game: game, camera: camera, step: step, view: view, res: res };
  }

  return {
    resume: function () {
      setPaused(false);
    },
    pause: function () {
      setPaused(true);
    },
    fire: fire,
    slow: useSlow,
    skip: ctx.story.skip,
    lookBy: ctx.input.lookBy,
    toggleSprint: function () {
      sprintToggle = !sprintToggle;
      return sprintToggle;
    },
    applySettings: resize,
    dispose: function () {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      ctx.input.dispose();
      sfx.stopAmbience();
      sfx.stopSlowMoMusic();
      sfx.setAudioPaused(false);
      scene.traverse(function (obj) {
        if (obj.geometry) obj.geometry.dispose();
        [].concat(obj.material || []).forEach(function (m) {
          if (m.map) m.map.dispose();
          m.dispose();
        });
      });
      shared.uGlyphs.value.dispose();
      view.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
      if (window.__game) delete window.__game;
    }
  };
}

export { startGame };
