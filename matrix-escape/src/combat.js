/** Shooting, and how agents notice, chase, take cover from sight, and fire back. */
import * as THREE from "three";
import * as sfx from "./audio.js";
import { updateBubbleText, sizeBubble } from "./canvasFx.js";
import { segmentHit, segmentHitsCylinder, segmentDistXZ, findPath, assistAim } from "./logic.js";
import {
  CHASE_QUOTES,
  IDLE_QUOTES,
  AGENT_STRIKE_DAMAGE,
  AGENT_STRIKE_WINDUP,
  AGENT_ALERT_TIME,
  AGENT_BULLET_SPEED,
  AGENT_CATCH_DIST,
  PLAYER_BULLET_DAMAGE,
  MG_FIRE_INTERVAL
} from "./constants.js";

var PISTOL_INTERVAL = 0.24;
var DEATH_TIME = 1.15;

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function turnTo(group, yaw, k) {
  var d = yaw - group.rotation.y;
  group.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, k);
}

function createCombat(ctx) {
  var game = ctx.game;
  var scene = ctx.scene;
  var shots = [];
  var enemyShots = [];
  var fireCd = 0;
  var enemyGap = 0;
  var triggerDown = false;
  var dir = new THREE.Vector3();
  var tracerGeo = new THREE.BoxGeometry(0.022, 0.022, 1.1);
  var tracerMat = {
    pistol: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 2.2, 0.9) }),
    smg: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.3, 0.4) })
  };
  var orbGeo = new THREE.SphereGeometry(0.075, 12, 10);
  var orbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.1, 0.35) });
  var tailGeo = new THREE.ConeGeometry(0.06, 0.75, 10, 1, true);
  tailGeo.rotateX(-Math.PI / 2);
  tailGeo.translate(0, 0, -0.4);
  var tailMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(1.5, 0.35, 0.08),
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  function armed() {
    return game.hud.hasGun && game.introDone && !game.frozen && !game.over && !game.gunLock;
  }

  function shoot() {
    var auto = game.hud.hasMachineGun;
    var cam = ctx.camera;
    dir.set(0, 0, -1).applyQuaternion(cam.quaternion);
    if (ctx.input.isTouch()) {
      var marks = game.agents
        .filter(function (a) {
          return !a.dead && ctx.space === a.roomId;
        })
        .map(function (a) {
          return { x: a.x, y: 1.35, z: a.z };
        });
      var aimed = assistAim(cam.position, dir, marks, 0.085);
      dir.set(aimed.x, aimed.y, aimed.z);
    }
    if (auto) {
      dir.x += (Math.random() - 0.5) * 0.018;
      dir.y += (Math.random() - 0.5) * 0.018;
      dir.z += (Math.random() - 0.5) * 0.018;
      dir.normalize();
    }
    var mesh = new THREE.Mesh(tracerGeo, auto ? tracerMat.smg : tracerMat.pistol);
    mesh.userData.noReflect = true;
    var muzzle = ctx.weapon.muzzle();
    shots.push({
      x: cam.position.x,
      y: cam.position.y,
      z: cam.position.z,
      dx: dir.x,
      dy: dir.y,
      dz: dir.z,
      off: muzzle.clone().sub(cam.position),
      age: 0,
      mesh: mesh
    });
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
    mesh.position.copy(muzzle);
    scene.add(mesh);
    ctx.weapon.fire(auto);
    // Lit from well past the muzzle: the room flares, the hands do not white out
    ctx.fx.flash(
      muzzle.x + dir.x * 1.1,
      muzzle.y + dir.y * 1.1,
      muzzle.z + dir.z * 1.1,
      auto ? 0xffb060 : 0xa8ffc8,
      7,
      0.07
    );
    ctx.kick(auto ? 0.006 : 0.014);
    if (auto) sfx.machineGunShot();
    else sfx.shoot();
    ctx.stats.shots++;
  }

  function hurtAgent(a, y) {
    a.hp -= y > 1.56 ? 2 : 1;
    a.hitReactTimer = 0.22;
    a.hitReactDir = Math.random() > 0.5 ? 1 : -1;
    a.hurtTimer = 5;
    a.hpBar.draw(a.hp);
    a.hpBar.sprite.visible = true;
    ctx.hitMark(a.hp <= 0);
    ctx.fx.burst(a.x, y, a.z, 0x7dffb0, 12);
    sfx.hitConfirm();
    if (a.hp > 0) return;
    a.dead = true;
    a.aimTimer = 0;
    if (a.charge) a.charge.visible = false;
    a.bubble.sprite.visible = false;
    a.hpBar.sprite.visible = false;
    ctx.fx.burst(a.x, 1.2, a.z, 0x35ff80, 46, 3.4);
    ctx.fx.pulse(a.x, 0.1, a.z);
    ctx.fx.flash(a.x, 1.3, a.z, 0x4dff94, 16, 0.4);
    sfx.agentDown();
  }

  /** A crowd that talks all at once is noise: two at a time is plenty. */
  function mayTalk(a) {
    return (
      ctx.space === a.roomId &&
      game.agents.filter(function (o) {
        return o.roomId === a.roomId && o.bubble.sprite.visible;
      }).length < 2
    );
  }

  /** Move one shot through the world; returns true when it has hit something. */
  function flyShot(s, dist) {
    var a = { x: s.x, y: s.y, z: s.z };
    var b = { x: s.x + s.dx * dist, y: s.y + s.dy * dist, z: s.z + s.dz * dist };
    var best = segmentHit(a, b, ctx.solids);
    var hit = null;
    function test(t, fn) {
      if (t !== null && (best === null || t < best)) {
        best = t;
        hit = fn;
      }
    }
    game.agents.forEach(function (ag) {
      if (ag.dead) return;
      test(segmentHitsCylinder(a, b, ag.x, ag.z, 0.36, 0, 1.95), function (p) {
        hurtAgent(ag, p.y);
      });
    });
    game.cats.forEach(function (c) {
      test(segmentHitsCylinder(a, b, c.x, c.z, 0.28, 0, 0.5), function () {
        ctx.end("animal_secret_cat");
      });
    });
    test(segmentHitsCylinder(a, b, game.rabbit.x, game.rabbit.z, 0.24, 0, 0.6), function () {
      ctx.end("animal_secret_rabbit");
    });
    if (game.trinityPhase === 3 && !game.hud.betrayed) {
      var tp = game.trinityRoot.position;
      test(segmentHitsCylinder(a, b, tp.x, tp.z, 0.5, 0, 2), function () {
        ctx.story.betray();
      });
    }
    s.x = b.x;
    s.y = b.y;
    s.z = b.z;
    if (best === null) return false;
    var p = {
      x: a.x + (b.x - a.x) * best,
      y: a.y + (b.y - a.y) * best,
      z: a.z + (b.z - a.z) * best
    };
    if (hit) hit(p);
    else {
      ctx.fx.burst(p.x - s.dx * 0.06, p.y, p.z - s.dz * 0.06, 0xbfffd2, 7, 1.7);
      ctx.fx.pulse(p.x, p.y, p.z);
      sfx.impact();
    }
    return true;
  }

  function enemyFire(a, px, py, pz) {
    var from = new THREE.Vector3();
    a.charge.updateWorldMatrix(true, false);
    from.setFromMatrixPosition(a.charge.matrixWorld);
    var d = new THREE.Vector3(px - from.x, py - 0.25 - from.y, pz - from.z).normalize();
    var g = new THREE.Group();
    g.add(new THREE.Mesh(orbGeo, orbMat), new THREE.Mesh(tailGeo, tailMat));
    g.position.copy(from);
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d);
    scene.add(g);
    enemyShots.push({ mesh: g, d: d, life: 4, ox: a.x, oz: a.z });
    ctx.fx.flash(from.x, from.y, from.z, 0xff7030, 9, 0.12);
    sfx.enemyShot();
  }

  /** Walk toward a point around the furniture. */
  function walk(a, tx, tz, speed, dt) {
    a.pathTimer -= dt;
    if (a.pathTimer <= 0) {
      a.pathTimer = 0.4 + Math.random() * 0.25;
      a.path = findPath(a.x, a.z, tx, tz, a, ctx.boxes, 0.3);
    }
    var t = a.path[0];
    if (t && Math.hypot(t.x - a.x, t.z - a.z) < 0.2) {
      a.path.shift();
      t = a.path[0];
    }
    if (!t) return false;
    var dx = t.x - a.x;
    var dz = t.z - a.z;
    var d = Math.hypot(dx, dz) || 1;
    var step = Math.min(d, speed * dt);
    a.x = Math.max(a.minX, Math.min(a.maxX, a.x + (dx / d) * step));
    a.z = Math.max(a.minZ, Math.min(a.maxZ, a.z + (dz / d) * step));
    a.faceX = dx;
    a.faceZ = dz;
    return true;
  }

  function newSpot(a, px, pz) {
    for (var i = 0; i < 12; i++) {
      var x = a.minX + Math.random() * (a.maxX - a.minX);
      var z = a.minZ + Math.random() * (a.maxZ - a.minZ);
      var d = Math.hypot(x - px, z - pz);
      if (
        d > 4 &&
        d < 10 &&
        segmentDistXZ(a.x, a.z, x, z, px, pz) > 1.6 &&
        Math.hypot(x - a.x, z - a.z) < 7
      ) {
        a.targetX = x;
        a.targetZ = z;
        break;
      }
    }
    a.patrolTimer = 1.6 + Math.random() * 1.8;
  }

  function updateAgent(a, dt, px, py, pz) {
    if (a.dead) {
      a.deathTimer += dt;
      var u = Math.min(1, a.deathTimer / DEATH_TIME);
      a.dissolve.value = Math.max(0.001, u * 1.05);
      a.group.rotation.x = -u * u * 0.7;
      a.group.position.y = u * u * 0.25;
      a.eyes.color.setScalar(0);
      return;
    }
    var pace = ctx.settings().enemySpeed;
    var here = ctx.space === a.roomId && game.introDone;
    a.hurtTimer = Math.max(0, a.hurtTimer - dt);
    a.strikeCd = Math.max(0, a.strikeCd - dt);
    var aware = here || a.hurtTimer > 0;
    var dx = px - a.x;
    var dz = pz - a.z;
    var dist = Math.hypot(dx, dz);
    var moving = false;
    var speed = 0;

    if (aware && a.alert === 0) {
      ctx.alerted(a);
      if (mayTalk(a)) {
        updateBubbleText(a.bubble, pick(CHASE_QUOTES));
        a.sayTimer = 2.4;
      }
    }
    a.alert = aware ? a.alert + dt : 0;

    if (!aware) {
      a.aimTimer = a.strike = 0;
      a.patrolTimer -= dt;
      if (a.patrolTimer <= 0 || Math.hypot(a.targetX - a.x, a.targetZ - a.z) < 0.5) {
        a.targetX = a.minX + Math.random() * (a.maxX - a.minX);
        a.targetZ = a.minZ + Math.random() * (a.maxZ - a.minZ);
        a.patrolTimer = 6 + Math.random() * 6;
      }
      speed = a.speed * 0.75;
      moving = walk(a, a.targetX, a.targetZ, speed, dt);
      if (moving) turnTo(a.group, Math.atan2(a.faceX, a.faceZ), dt * 6);
    } else if (a.alert < AGENT_ALERT_TIME) {
      turnTo(a.group, Math.atan2(dx, dz), dt * 9);
    } else if (!a.hasGun) {
      if (a.strike > 0) {
        a.strike -= dt;
        turnTo(a.group, Math.atan2(dx, dz), dt * 5);
        if (a.strike <= 0) {
          a.strikeCd = 1.15;
          if (dist < AGENT_CATCH_DIST + 0.3) ctx.hurt(AGENT_STRIKE_DAMAGE, a.x, a.z, "caught");
        }
      } else if (dist < AGENT_CATCH_DIST && a.strikeCd <= 0) {
        a.strike = AGENT_STRIKE_WINDUP;
        sfx.swing();
      } else if (dist > 0.95) {
        speed = a.speed * (a.strikeCd > 0.6 ? 0.6 : 1.75) * pace;
        moving = walk(a, px, pz, speed, dt);
        turnTo(a.group, Math.atan2(moving ? a.faceX : dx, moving ? a.faceZ : dz), dt * 9);
      }
    } else {
      var clear =
        segmentHit({ x: a.x, y: 1.3, z: a.z }, { x: px, y: py - 0.25, z: pz }, ctx.solids) === null;
      turnTo(a.group, Math.atan2(dx, dz), dt * 7);
      if (a.aimTimer > 0) {
        a.aimTimer -= dt;
        var c = 1 - Math.max(0, a.aimTimer) / 0.42;
        a.charge.visible = true;
        a.charge.scale.setScalar(0.4 + c * 1.3);
        if (a.aimTimer <= 0) {
          a.charge.visible = false;
          if (clear) enemyFire(a, px, py, pz);
          a.shootTimer = (1.3 + Math.random() * 1.7) / pace;
        }
      } else {
        a.patrolTimer -= dt;
        if (a.patrolTimer <= 0) newSpot(a, px, pz);
        speed = a.speed * 1.25 * pace;
        moving = clear ? walk(a, a.targetX, a.targetZ, speed, dt) : walk(a, px, pz, speed, dt);
        if (clear) a.shootTimer -= dt;
        if (a.shootTimer <= 0 && enemyGap <= 0) {
          a.aimTimer = 0.42;
          enemyGap = 0.7 / pace;
        }
      }
    }

    // Keep a little space between agents
    game.agents.forEach(function (o) {
      if (o === a || o.dead || o.roomId !== a.roomId) return;
      var ox = a.x - o.x;
      var oz = a.z - o.z;
      var od = Math.hypot(ox, oz);
      if (od > 0.01 && od < 0.9) {
        a.x = Math.max(a.minX, Math.min(a.maxX, a.x + (ox / od) * dt * 0.8));
        a.z = Math.max(a.minZ, Math.min(a.maxZ, a.z + (oz / od) * dt * 0.8));
      }
    });

    // Nobody stands inside the player's face
    if (here && dist < 0.9 && dist > 0.01) {
      a.x = Math.max(a.minX, Math.min(a.maxX, a.x - (dx / dist) * (0.9 - dist)));
      a.z = Math.max(a.minZ, Math.min(a.maxZ, a.z - (dz / dist) * (0.9 - dist)));
    }

    // Pose
    a.moving += ((moving ? 1 : 0) - a.moving) * Math.min(1, dt * 9);
    a.walkPhase += dt * (3.2 + speed * 2.9) * (moving ? 1 : 0);
    var swing = Math.sin(a.walkPhase) * 0.55 * a.moving;
    a.leftLeg.rotation.x = swing;
    a.rightLeg.rotation.x = -swing;
    var k = Math.min(1, dt * 12);
    var L = -swing * 0.7;
    var R = swing * 0.7;
    if (aware && a.hasGun) {
      R = -1.45;
      L = -0.9;
    } else if (a.strike > 0) {
      var w = 1 - a.strike / AGENT_STRIKE_WINDUP;
      R = w < 0.7 ? 0.9 * (w / 0.7) : -1.9;
      L = -0.8;
    } else if (aware && a.strikeCd > 0.9) R = -1.7;
    a.leftArm.rotation.x += (L - a.leftArm.rotation.x) * k;
    a.rightArm.rotation.x += (R - a.rightArm.rotation.x) * k;
    a.leftArm.rotation.z = aware && a.hasGun ? 0.5 : -0.06;
    a.hitReactTimer = Math.max(0, a.hitReactTimer - dt);
    var h = Math.sin((a.hitReactTimer / 0.22) * Math.PI);
    a.group.position.set(a.x, Math.abs(Math.sin(a.walkPhase)) * 0.035 * a.moving, a.z);
    a.group.rotation.z = h * 0.26 * a.hitReactDir;
    a.group.rotation.x = -h * 0.12;
    var e = aware ? 1.6 + Math.max(0, 1 - a.alert) * 5 : 0.7;
    a.eyes.color.setRGB(1.6 * e, 0.22 * e, 0.12 * e);

    sizeBubble(a.bubble, dist);
    a.sayTimer -= dt;
    if (a.sayTimer <= 0) {
      if (a.bubble.sprite.visible || !mayTalk(a)) {
        a.bubble.sprite.visible = false;
        a.sayTimer = 3 + Math.random() * 5;
      } else {
        updateBubbleText(a.bubble, pick(aware ? CHASE_QUOTES : IDLE_QUOTES));
        a.sayTimer = 2.4;
      }
    }
  }

  return {
    setTrigger: function (down) {
      if (down && !triggerDown && armed() && !game.hud.hasMachineGun && fireCd <= 0.06) {
        shoot();
        fireCd = PISTOL_INTERVAL;
      }
      triggerDown = down;
    },
    armed: armed,
    enemyShots: enemyShots,
    update: function (dt, pdt) {
      var cam = ctx.camera.position;
      fireCd -= pdt;
      if (triggerDown && armed()) {
        var auto = game.hud.hasMachineGun;
        while (fireCd <= 0) {
          shoot();
          fireCd = Math.max(fireCd, -pdt) + (auto ? MG_FIRE_INTERVAL : PISTOL_INTERVAL * 1.25);
        }
      }
      if (fireCd < 0) fireCd = 0;

      for (var i = shots.length - 1; i >= 0; i--) {
        var s = shots[i];
        s.age += dt;
        var gone = flyShot(s, 58 * dt) || s.age > 1.6;
        var f = Math.exp(-s.age * 16);
        s.mesh.position.set(s.x + s.off.x * f, s.y + s.off.y * f, s.z + s.off.z * f);
        if (gone) {
          scene.remove(s.mesh);
          shots.splice(i, 1);
        }
        if (game.over) return;
      }

      enemyGap -= dt;
      for (i = game.agents.length - 1; i >= 0; i--) {
        var a = game.agents[i];
        updateAgent(a, dt, cam.x, cam.y, cam.z);
        if (a.dead && a.deathTimer > DEATH_TIME) {
          scene.remove(a.group);
          game.agents.splice(i, 1);
        }
        if (game.over) return;
      }

      for (i = enemyShots.length - 1; i >= 0; i--) {
        var b = enemyShots[i];
        var p = b.mesh.position;
        var from = { x: p.x, y: p.y, z: p.z };
        p.addScaledVector(b.d, AGENT_BULLET_SPEED * dt);
        b.life -= dt;
        var wall = segmentHit(from, p, ctx.solids);
        var near = segmentDistXZ(from.x, from.z, p.x, p.z, cam.x, cam.z);
        var done = b.life <= 0;
        if (near < 0.4 && Math.abs(p.y - cam.y + 0.4) < 1) {
          ctx.hurt(PLAYER_BULLET_DAMAGE, b.ox, b.oz, "caught");
          done = true;
        } else if (wall !== null) {
          ctx.fx.burst(p.x, p.y, p.z, 0xff8040, 8, 1.8);
          ctx.fx.pulse(p.x, p.y, p.z);
          done = true;
        }
        if (done) {
          scene.remove(b.mesh);
          enemyShots.splice(i, 1);
        }
        if (game.over) return;
      }
    }
  };
}

export { createCombat, turnTo };
