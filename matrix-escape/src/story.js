/** The plot: Morpheus, the keys and cases, Trinity, Smith, the exit, and the secret endings. */
import * as sfx from "./audio.js";
import { findPath, checkpointState } from "./logic.js";
import { turnTo } from "./combat.js";
import {
  KEY_DEFS,
  EXIT_HALL_CASE_X,
  EXIT_HALL_CASE_Z,
  TRINITY_X0,
  TRINITY_X1,
  TRINITY_Z0,
  TRINITY_Z1,
  TRINITY_EXIT_DOOR_X,
  TRINITY_EXIT_DOOR_Z,
  TRINITY_BETRAYAL_MORPHEUS_Z_FAR,
  MORPHEUS_BETRAYAL_SPAWN_Z,
  MORPHEUS_BETRAYAL_STOP_DIST,
  SMITH_EXIT_ENTER_Z,
  SMITH_EXIT_STOP_Z,
  SMITH_EXIT_WALK_SPEED,
  SMITH_SPEECH_LINES,
  SMITH_DEFEAT_QUIP,
  PLAYER_SMITH_PUNCH_DAMAGE
} from "./constants.js";

var BOOTH = { x: 1.5, z: 12.5 };
var PUNCH_TIME = 0.34;
var SMITH_WINDUP = 0.4;

function createStory(ctx) {
  var game = ctx.game;
  var hud = game.hud;
  var line = null;
  var jail = { phase: 0, t: 0 };
  var betrayal = null;
  var ambush = { phase: 0 };
  var smithT = 0;
  var speech = 0;
  var smithKey = ctx.pool.add({
    x: 7,
    y: 2.9,
    z: SMITH_EXIT_STOP_Z,
    color: 0xe6fff0,
    power: 0,
    range: 7,
    room: 5
  });

  /** Show a subtitle, then run `then`. The player can skip it. */
  function say(who, text, dur, then) {
    line = { t: 0, dur: dur, then: then };
    ctx.setHud({ line: { who: who, text: text.replace(/\n/g, " ") } });
  }

  function dropFurn(x, z) {
    for (var i = ctx.furn.length - 1; i >= 0; i--) {
      if (ctx.furn[i].x === x && ctx.furn[i].z === z) ctx.furn.splice(i, 1);
    }
    ctx.rebuild();
  }

  function openDoor(id, now) {
    if (id === "hall") game.hallDoorOpen = true;
    else game.opened.add(id);
    game.doors[id].target = 1;
    if (now) game.doors[id].open = 1;
    ctx.rebuild();
  }

  function hideKey(id) {
    var k = game.keyMeshes[id];
    k.mesh.visible = k.ring.visible = false;
    k.light.on = false;
  }

  function breakCase(now) {
    if (!game.glassCase.visible) return;
    game.glassCase.visible = false;
    dropFurn(7, 10.5);
    if (!now) {
      ctx.fx.burst(7, 1.2, 10.5, 0x88ddff, 70, 4);
      sfx.glass();
    }
  }

  function openArmory(now) {
    game.armoryOpen = true;
    game.exitHallGlassMeshes.forEach(function (m) {
      m.visible = false;
    });
    dropFurn(EXIT_HALL_CASE_X, EXIT_HALL_CASE_Z);
    if (!now) {
      ctx.fx.burst(EXIT_HALL_CASE_X, 1.2, EXIT_HALL_CASE_Z, 0xffc0a0, 70, 4);
      sfx.glass();
    }
  }

  function openExit() {
    game.sealed = false;
    game.doors.chamber.target = 1;
    game.finalDoorOpen = true;
    ctx.setHud({ exitOpen: true, brawlActive: false });
    sfx.doorOpen();
  }

  function startSmith() {
    var s = game.smith;
    s.x = 7;
    s.z = SMITH_EXIT_ENTER_Z;
    s.group.visible = true;
    s.group.rotation.set(0, Math.PI, 0);
    game.smithPhase = 0;
    game.gunLock = true;
    ctx.toast("Agent Smith");
    ctx.fx.burst(7, 1.2, SMITH_EXIT_ENTER_Z, 0x35ff80, 60, 3);
    sfx.alertSting();
  }

  /** Put the world in the state a checkpoint stands for. */
  function restore(id) {
    var c = checkpointState(id);
    if (c.id === "start") return;
    game.introDone = true;
    game.morpheusRoot.visible = false;
    ["green", "red", "blue"].forEach(function (k) {
      if (!c.keys[k]) return;
      game.collected.add(k);
      hideKey(k);
      if (k !== "blue") openDoor(k, true);
    });
    if (c.keys.blue) breakCase(true);
    if (c.hasGun) {
      game.gunMesh.visible = false;
      openDoor("blue", true);
    }
    if (c.hasMachineGun) {
      openArmory(true);
      game.exitHallMGMesh.visible = false;
      openDoor("hall", true);
    }
    game.agents = game.agents.filter(function (a) {
      var gone = (c.hasMachineGun && a.roomId === 4) || (c.trinityLiberated && a.roomId === 5);
      if (gone) ctx.scene.remove(a.group);
      return !gone;
    });
    if (c.trinityLiberated) {
      jail.phase = 4;
      game.trinityPhase = 4;
      game.trinityRoot.visible = false;
      game.trinityJailGroup.visible = false;
      startSmith();
    }
    ctx.setHud({
      keys: c.keys,
      hasGun: c.hasGun,
      hasMachineGun: c.hasMachineGun,
      exitHallArmoryOpen: c.hasMachineGun,
      foundTrinity: c.trinityLiberated,
      trinityLiberated: c.trinityLiberated
    });
  }

  function intro(dt, px, pz) {
    var m = game.morpheusRoot;
    if (game.introPhase === 0) {
      game.introPhase = 1;
      say("Morpheus", "Neo. You must save Trinity. Escape the Matrix.", 4.2, function () {
        game.introPhase = 2;
        game.introPath = findPath(
          m.position.x,
          m.position.z,
          BOOTH.x + 0.5,
          BOOTH.z - 1.35,
          { minX: 0.6, maxX: 13.4, minZ: 0.6, maxZ: 13.4 },
          ctx.boxes,
          0.3
        );
      });
    } else if (game.introPhase === 1) {
      turnTo(m, Math.atan2(px - m.position.x, pz - m.position.z), dt * 5);
    } else if (game.introPhase === 2) {
      var t = game.introPath[0];
      if (!t) {
        game.introPhase = 3;
        game.introTimer = 0;
        return;
      }
      var dx = t.x - m.position.x;
      var dz = t.z - m.position.z;
      var d = Math.hypot(dx, dz);
      if (d < 0.15) game.introPath.shift();
      else {
        var st = Math.min(d, 5.4 * dt);
        m.position.x += (dx / d) * st;
        m.position.z += (dz / d) * st;
        m.position.y = Math.abs(Math.sin(ctx.time * 11)) * 0.06;
        turnTo(m, Math.atan2(dx, dz), dt * 10);
      }
    } else {
      m.position.y = 0;
      turnTo(m, Math.atan2(BOOTH.x - m.position.x, BOOTH.z - m.position.z), dt * 9);
      game.introTimer += dt;
      if (game.introTimer > 0.35) {
        if (game.boothHandsetParts[0].visible) {
          game.boothHandsetParts.forEach(function (h) {
            h.visible = false;
          });
          ctx.fx.burst(m.position.x, 1.2, m.position.z, 0x35ff80, 50, 2.6);
          ctx.fx.flash(m.position.x, 1.5, m.position.z, 0x4dff94, 20, 0.5);
          sfx.slowMoEnter();
        }
        game.morpheusFade.value = Math.min(1.05, (game.introTimer - 0.35) / 0.7);
      }
      if (game.introTimer > 1.1) {
        m.visible = false;
        game.introDone = true;
        game.boothWindow = 10;
        ctx.toast("Morpheus is out. Find Trinity.");
      }
    }
  }

  function pickups(px, pz) {
    KEY_DEFS.forEach(function (k) {
      if (game.collected.has(k.id) || Math.hypot(px - k.x, pz - k.z) > 1.5) return;
      game.collected.add(k.id);
      hideKey(k.id);
      sfx.pickup();
      ctx.buzz(20);
      ctx.fx.burst(
        k.x,
        1.3,
        k.z,
        k.id === "green" ? 0x00ff41 : k.id === "red" ? 0xff4444 : 0x55aaff,
        40,
        3
      );
      var keys = {};
      ["green", "red", "blue"].forEach(function (id) {
        keys[id] = game.collected.has(id);
      });
      if (k.id !== "blue") {
        openDoor(k.id);
        sfx.doorOpen();
      }
      ctx.setHud({ keys: keys });
      ctx.toast(
        k.id === "green"
          ? "Green key: Server Room open"
          : k.id === "red"
            ? "Red key: Archive open"
            : "Blue key: the pistol case in the Hub is open"
      );
      if (keys.green && keys.red && keys.blue) breakCase();
      ctx.save();
    });

    if (!hud.hasGun && !game.glassCase.visible && Math.hypot(px - 7, pz - 10.5) < 1.35) {
      game.gunMesh.visible = false;
      sfx.pickup();
      sfx.doorOpen();
      ctx.buzz(20);
      openDoor("blue");
      ctx.setHud({ hasGun: true });
      ctx.toast("Pistol. The Exit Hall is open.");
      ctx.save();
    }
    if (
      game.armoryOpen &&
      !hud.hasMachineGun &&
      Math.hypot(px - EXIT_HALL_CASE_X, pz - EXIT_HALL_CASE_Z) < 1.45
    ) {
      game.exitHallMGMesh.visible = false;
      sfx.pickup();
      sfx.doorOpen();
      ctx.buzz(20);
      openDoor("hall");
      ctx.setHud({ hasMachineGun: true });
      ctx.toast("Machine gun. The corridor is open.");
      ctx.save();
    }
  }

  function freeTrinity(dt, px, pz) {
    var parts = game.trinityJailFallParts;
    if (jail.phase === 0) {
      if (hud.hasMachineGun && ctx.living(5) === 0) {
        jail.phase = 1;
        jail.t = 0;
        sfx.doorOpen();
      }
    } else if (jail.phase === 1) {
      jail.t += dt;
      var p = Math.min(1, jail.t / 1.1);
      game.trinityJailGateL.position.set(
        -0.86 - p * 0.38,
        game.trinityJailGateL.position.y,
        -0.9 - p * 0.72
      );
      game.trinityJailGateR.position.set(
        0.86 + p * 0.38,
        game.trinityJailGateR.position.y,
        -0.9 - p * 0.72
      );
      if (p >= 1) {
        jail.phase = 2;
        jail.t = 0;
        parts.forEach(function (m) {
          m.userData.r0 = m.rotation.x;
          m.userData.y0 = m.position.y;
        });
      }
    } else if (jail.phase === 2) {
      jail.t += dt;
      parts.forEach(function (m, i) {
        var u = Math.max(0, Math.min(1, (jail.t - i * 0.03) / 0.5));
        u *= u;
        m.rotation.x = m.userData.r0 + u * (Math.PI / 2 + 0.1);
        m.position.y = m.userData.y0 * (1 - u) + 0.05 * u;
      });
      if (jail.t > parts.length * 0.03 + 0.7) {
        jail.phase = 3;
        jail.t = 0;
        game.trinityPhase = 0;
        game.gunLock = true;
        sfx.clang();
        ctx.setHud({ trinityLiberated: true });
        ctx.toast("Trinity is free");
        ctx.save();
        say("Trinity", "Thank you, Neo.", 2.2, function () {
          say(
            "Trinity",
            "You're free. I'm heading out — see you in the real world!",
            3,
            function () {
              game.trinityPhase = 3;
              game.gunLock = false;
            }
          );
        });
      }
    } else if (jail.phase === 3 && !betrayal) {
      var t = game.trinityRoot;
      if (game.trinityPhase === 0) {
        turnTo(t, Math.atan2(px - t.position.x, pz - t.position.z), dt * 4);
      } else if (game.trinityPhase === 3) {
        var dx = TRINITY_EXIT_DOOR_X - t.position.x;
        var dz = TRINITY_EXIT_DOOR_Z - t.position.z;
        var d = Math.hypot(dx, dz);
        if (d < 0.6) {
          game.trinityFade.value += dt * 1.6;
          if (game.trinityFade.value > 1) {
            game.trinityPhase = 4;
            t.visible = false;
            jail.phase = 4;
          }
        } else {
          var st = Math.min(d, 2.4 * dt);
          t.position.x += (dx / d) * st;
          t.position.z += (dz / d) * st;
          t.position.y = Math.abs(Math.sin(ctx.time * 8)) * 0.07;
          turnTo(t, Math.atan2(dx, dz), dt * 8);
        }
      }
    } else if (jail.phase === 4 && game.smithPhase < 0 && !hud.betrayed) startSmith();
  }

  function betray() {
    if (betrayal || hud.betrayed) return;
    var t = game.trinityRoot;
    betrayal = { t: 0, part: 0 };
    ctx.setHud({ betrayed: true });
    ctx.fx.burst(t.position.x, 1.4, t.position.z, 0xff3366, 60, 3);
    say(
      "Trinity",
      "You shot ME?! I had a whole sequel arc drafted! The paperwork alone—",
      5.5,
      null
    );
  }

  function updateBetrayal(dt, px, pz) {
    if (betrayal) {
      var t = game.trinityRoot;
      betrayal.t += dt;
      betrayal.part += dt;
      var u = Math.min(1, betrayal.t / 3.6);
      t.rotation.x = u * u * Math.PI * 0.45;
      t.position.y = 0;
      if (betrayal.part > 0.4) {
        betrayal.part = 0;
        ctx.fx.burst(t.position.x, 0.5 + Math.random() * 0.9, t.position.z, 0xff4488, 10);
      }
      game.trinityFade.value = Math.max(0, Math.min(1.05, (betrayal.t - 2.8) / 3));
      if (betrayal.t > 6) {
        betrayal = null;
        t.visible = false;
        game.trinityPhase = 4;
        jail.phase = 5;
        openExit();
        ctx.toast("The exit is open. No Smith.");
      }
    }
    var m = game.morpheusRoot;
    if (
      hud.betrayed &&
      game.finalDoorOpen &&
      ambush.phase === 0 &&
      pz > TRINITY_BETRAYAL_MORPHEUS_Z_FAR
    ) {
      ambush.phase = 1;
      game.frozen = true;
      m.position.set(7, 0, MORPHEUS_BETRAYAL_SPAWN_Z);
      m.visible = true;
      game.morpheusFade.value = 1;
      sfx.alertSting();
    } else if (ambush.phase === 1) {
      game.morpheusFade.value = Math.max(0, game.morpheusFade.value - dt * 1.6);
      var dx = px - m.position.x;
      var dz = pz - m.position.z;
      var d = Math.hypot(dx, dz);
      m.rotation.y = Math.atan2(dx, dz);
      ctx.lookToward(m.position.x, 1.6, m.position.z, dt);
      if (d > MORPHEUS_BETRAYAL_STOP_DIST) {
        var st = Math.min(4 * dt, d - MORPHEUS_BETRAYAL_STOP_DIST + 0.01);
        m.position.x += (dx / d) * st;
        m.position.z += (dz / d) * st;
      } else if (game.morpheusFade.value === 0) {
        ambush.phase = 2;
        say(
          "Morpheus",
          'You killed Trinity. You monster… You were "The One"? I\'m the one holding the machine gun.',
          5.2,
          function () {
            ambush.phase = 3;
            ambush.cd = 0;
            game.morpheusGunProp.visible = true;
          }
        );
      }
    } else if (ambush.phase === 2) {
      ctx.lookToward(m.position.x, 1.6, m.position.z, dt);
    } else if (ambush.phase === 3) {
      ambush.cd -= dt;
      if (ambush.cd <= 0) {
        ambush.cd = 0.1;
        sfx.machineGunShot();
        ctx.fx.flash(m.position.x, 1.2, m.position.z, 0xffb060, 14, 0.08);
        ctx.hurt(24, m.position.x, m.position.z, "morpheus_secret");
      }
    }
  }

  function punch() {
    if (game.smithPhase !== 3 || game.punchCd > 0 || game.over) return;
    game.punchCd = 0.42;
    game.punchAnim = PUNCH_TIME;
    sfx.swing();
    var s = game.smith;
    var cam = ctx.camera.position;
    var dx = s.x - cam.x;
    var dz = s.z - cam.z;
    var d = Math.hypot(dx, dz) || 1;
    var facing = (-Math.sin(game.yaw) * dx - Math.cos(game.yaw) * dz) / d;
    if (d > 1.75 || facing < 0.5) return;
    var hp = hud.brawlSmithHp - 1;
    game.smithReact = 0.42;
    game.smithWind = 0;
    game.smithCd = 0.75;
    s.kx = (dx / d) * 4.6;
    s.kz = (dz / d) * 4.6;
    sfx.punch();
    ctx.buzz(25);
    ctx.shake(0.5);
    ctx.hitMark(hp <= 0);
    ctx.fx.burst(s.x, 1.45, s.z, 0xffffff, 26, 3);
    ctx.fx.pulse(s.x, 0.1, s.z);
    ctx.setHud({ brawlSmithHp: hp });
    if (hp > 0) return;
    game.smithPhase = 4;
    smithT = 0;
    s.group.rotation.z = 0;
    ctx.setHud({ brawlActive: false });
    say("Agent Smith", SMITH_DEFEAT_QUIP, 5, function () {
      game.smithPhase = 5;
      smithT = 0;
    });
  }

  function nextSpeech() {
    var last = speech === SMITH_SPEECH_LINES.length - 1;
    say("Agent Smith", SMITH_SPEECH_LINES[speech], last ? 5.5 : 4, function () {
      speech++;
      if (speech < SMITH_SPEECH_LINES.length) nextSpeech();
      else {
        game.smithPhase = 2;
        smithT = 0;
        game.smith.gunGroup.visible = false;
        sfx.clang();
        ctx.toast("Weapons down");
      }
    });
  }

  function smith(dt, px, pz) {
    var s = game.smith;
    if (game.smithPhase < 0 || game.smithPhase > 5) return;
    var dx = px - s.x;
    var dz = pz - s.z;
    var d = Math.hypot(dx, dz) || 1;
    var legs = 0;
    s.syncGroup();
    // A key light follows Smith, on the player's side
    smithKey.power = game.smithPhase === 5 ? 0 : 7;
    smithKey.x = s.x + (dx / d) * 0.9;
    smithKey.z = s.z + (dz / d) * 0.9;
    if (game.smithPhase === 0) {
      if (s.z > SMITH_EXIT_STOP_Z) {
        s.z -= SMITH_EXIT_WALK_SPEED * 0.6 * dt;
        s.walkPhase += dt * 8;
        legs = Math.sin(s.walkPhase) * 0.45;
      } else if (ctx.space === 5 && pz > TRINITY_Z0 + 1) {
        game.smithPhase = 1;
        game.sealed = true;
        game.doors.chamber.target = 0;
        sfx.doorOpen();
        nextSpeech();
      }
      s.group.rotation.y = Math.PI;
    } else if (game.smithPhase === 1) {
      turnTo(s.group, Math.atan2(dx, dz), dt * 6);
    } else if (game.smithPhase === 2) {
      smithT += dt;
      turnTo(s.group, Math.atan2(dx, dz), dt * 6);
      if (smithT > 0.9) {
        game.smithPhase = 3;
        game.smithCd = 1.1;
        game.punchCd = 0;
        s.kx = s.kz = 0;
        ctx.setHud({ brawlActive: true, brawlSmithHp: 5 });
        ctx.toast("Fists only. Five hits.");
      }
    } else if (game.smithPhase === 3) {
      var pace = ctx.settings().enemySpeed;
      game.smithCd = Math.max(0, game.smithCd - dt);
      game.smithReact = Math.max(0, game.smithReact - dt);
      var mx = s.kx * dt;
      var mz = s.kz * dt;
      s.kx *= Math.exp(-dt * 5);
      s.kz *= Math.exp(-dt * 5);
      var arm = 0;
      if (game.smithWind > 0) {
        game.smithWind -= dt;
        arm = 1 - game.smithWind / SMITH_WINDUP < 0.7 ? 0.9 : -1.6;
        if (game.smithWind <= 0) {
          game.smithCd = 0.9;
          game.smithSwing = 0.22;
          if (d < 1.7) ctx.hurt(PLAYER_SMITH_PUNCH_DAMAGE, s.x, s.z, "brawl");
        }
      } else if (game.smithReact <= 0) {
        if (d > 1.15) {
          var v = (d > 2.2 ? 3 : 2) * pace * dt;
          mx += (dx / d) * v;
          mz += (dz / d) * v;
          s.walkPhase += dt * 10;
          legs = Math.sin(s.walkPhase) * 0.5;
        }
        if (d < 1.5 && game.smithCd <= 0) {
          game.smithWind = SMITH_WINDUP;
          sfx.swing();
        }
      }
      game.smithSwing = Math.max(0, (game.smithSwing || 0) - dt);
      if (game.smithSwing > 0) arm = -1.7;
      if (!ctx.blocked(s.x + mx, s.z)) s.x += mx;
      if (!ctx.blocked(s.x, s.z + mz)) s.z += mz;
      s.x = Math.max(TRINITY_X0 + 0.55, Math.min(TRINITY_X1 - 0.55, s.x));
      s.z = Math.max(TRINITY_Z0 + 0.6, Math.min(TRINITY_Z1 - 0.7, s.z));
      s.syncGroup();
      turnTo(s.group, Math.atan2(dx, dz), dt * 9);
      s.rightArmPivot.rotation.x += (arm - s.rightArmPivot.rotation.x) * Math.min(1, dt * 18);
      s.leftArmPivot.rotation.x += (-0.9 - s.leftArmPivot.rotation.x) * Math.min(1, dt * 8);
      var h = Math.sin((game.smithReact / 0.42) * Math.PI);
      s.group.rotation.x = -h * 0.3;
      s.group.rotation.z = h * 0.12;
    } else {
      smithT += dt;
      var k = game.smithPhase === 5 ? 1 : Math.min(1, smithT / 0.8);
      turnTo(s.group, Math.atan2(dx, dz), dt * 5);
      s.group.rotation.x = k * 0.35;
      s.group.position.y = -k * 0.42;
      s.leftArmPivot.rotation.x = s.rightArmPivot.rotation.x = -k * 0.4;
      s.leftLegPivot.rotation.x = s.rightLegPivot.rotation.x = k * 1.3;
      if (game.smithPhase === 5) {
        s.dissolve.value = Math.min(1.05, smithT / 1.6);
        if (Math.random() < 0.4) ctx.fx.burst(s.x, 0.6 + Math.random(), s.z, 0x35ff80, 5, 2.4);
        if (smithT > 1.7) {
          s.group.visible = false;
          game.smithPhase = 6;
          openExit();
          ctx.toast("The exit is open. Go!");
        }
      }
      return;
    }
    var q = Math.min(1, dt * 14);
    s.leftLegPivot.rotation.x += (legs - s.leftLegPivot.rotation.x) * q;
    s.rightLegPivot.rotation.x += (-legs - s.rightLegPivot.rotation.x) * q;
  }

  function scenery(dt, px, pz) {
    var t = ctx.time;
    for (var id in game.doors) {
      var d = game.doors[id];
      d.open += (d.target - d.open) * Math.min(1, dt * 4);
      d.group.position.y = d.open * 3.45;
      d.group.visible = d.open < 0.985;
    }
    KEY_DEFS.forEach(function (k) {
      var m = game.keyMeshes[k.id];
      if (!m.mesh.visible) return;
      m.mesh.rotation.y = t * 1.8;
      m.mesh.position.y = 1.3 + Math.sin(t * 2.4) * 0.1;
    });
    game.gunMesh.rotation.y = t * 1.6;
    game.gunMesh.position.y = 1.3 + Math.sin(t * 2.4) * 0.08;
    game.exitHallMGMesh.rotation.y = t * 1.6;
    game.exitHallMGMesh.position.y = 1.38 + Math.sin(t * 2.4) * 0.06;
    game.spoon.rotation.y = t * 1.5;
    game.spoon.rotation.z = Math.sin(t * 2) * 0.3;
    game.spoon.position.y = 1.5 + Math.sin(t * 1.5) * 0.15;
    game.phone.handset.position.y = 0.04 + Math.max(0, Math.sin(t * 2)) * Math.sin(t * 40) * 0.006;
    game.phone.light.power = 3 + Math.max(0, Math.sin(t * 2)) * 6;
    var f = game.finalExit;
    f.uniforms.uTime.value = t;
    f.uniforms.uOpen.value +=
      ((game.finalDoorOpen ? 1 : 0) - f.uniforms.uOpen.value) * Math.min(1, dt * 2.2);
    f.light.power = 7 + f.uniforms.uOpen.value * 53;
    game.proxLabels.forEach(function (l, i) {
      if (i === 2) {
        l.x = game.rabbit.x;
        l.z = game.rabbit.z;
        l.sprite.position.set(l.x, 0.85, l.z);
      }
      var o = Math.max(0, Math.min(1, (1 - Math.hypot(px - l.x, pz - l.z) / l.range) * 2));
      if (i === 5 && !game.glassCase.visible) o = 0;
      if (i === 6 && game.armoryOpen) o = 0;
      l.sprite.material.opacity = o;
      l.sprite.visible = o > 0.01;
    });
    // First-person fist
    game.punchCd = Math.max(0, game.punchCd - dt);
    game.punchAnim = Math.max(0, game.punchAnim - dt);
    var g = game.punchVisualGroup;
    var on = game.smithPhase === 3;
    g.visible = game.guardGroup.visible = on;
    if (on) {
      var u = Math.sin((1 - game.punchAnim / PUNCH_TIME) * Math.PI) * (game.punchAnim > 0 ? 1 : 0);
      var sway = Math.sin(t * 5) * 0.006;
      g.position.set(0.23 - u * 0.17, -0.2 + sway + u * 0.1, -0.5 - u * 0.42);
      g.rotation.set(0.25 - u * 0.2, 0.25 + u * 0.15, u * 0.5);
      game.guardGroup.position.set(-0.2 - u * 0.03, -0.17 - sway - u * 0.03, -0.46 + u * 0.05);
      game.guardGroup.rotation.set(0.35, -0.35, 0);
    }
  }

  return {
    say: say,
    skip: function () {
      if (line && line.t > 0.25) line.t = line.dur;
    },
    betray: betray,
    punch: punch,
    restore: restore,
    update: function (dt, px, pz) {
      if (line) {
        line.t += dt;
        if (line.t >= line.dur) {
          var then = line.then;
          line = null;
          ctx.setHud({ line: null });
          if (then) then();
        }
      }
      if (!game.introDone) intro(dt, px, pz);
      else if (game.boothWindow > 0) {
        game.boothWindow -= dt;
        if (Math.hypot(px - BOOTH.x, pz - BOOTH.z) < 1.5) return ctx.end("booth_abandon");
      }
      pickups(px, pz);
      if (hud.hasGun && !game.armoryOpen && ctx.living(4) === 0) {
        openArmory();
        ctx.setHud({ exitHallArmoryOpen: true });
        ctx.toast("The armory is open");
      }
      if (ctx.space === 5 && !hud.foundTrinity) ctx.setHud({ foundTrinity: true });
      freeTrinity(dt, px, pz);
      updateBetrayal(dt, px, pz);
      smith(dt, px, pz);
      scenery(dt, px, pz);
      if (game.finalDoorOpen && !hud.betrayed && pz > TRINITY_Z1 - 1 && Math.abs(px - 7) < 1.8) {
        ctx.end("won");
      }
    }
  };
}

export { createStory };
