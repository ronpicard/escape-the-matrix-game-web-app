/** Hub cats and the white rabbit: harmless wanderers with opinions. */
import { CAT_QUOTES } from "./constants.js";
import { updateBubbleText, sizeBubble } from "./canvasFx.js";

function updateCritters(ctx, dt) {
  var game = ctx.game;
  function blocked(x, z) {
    return ctx.furn.some(function (f) {
      return Math.abs(x - f.x) < f.hw && Math.abs(z - f.z) < f.hd;
    });
  }
  function wander(c) {
    c.targetX = c.minX + Math.random() * (c.maxX - c.minX);
    c.targetZ = c.minZ + Math.random() * (c.maxZ - c.minZ);
    c.timer = 0;
  }
  function step(c, speed) {
    var dx = c.targetX - c.x;
    var dz = c.targetZ - c.z;
    var d = Math.hypot(dx, dz);
    c.timer = (c.timer || 0) + dt;
    if (d < 0.5 || c.timer > 8) return wander(c);
    var nx = c.x + (dx / d) * speed * dt;
    var nz = c.z + (dz / d) * speed * dt;
    if (!blocked(nx, nz)) {
      c.x = nx;
      c.z = nz;
    } else if (!blocked(nx, c.z)) c.x = nx;
    else if (!blocked(c.x, nz)) c.z = nz;
    else wander(c);
    var want = Math.atan2(dx, dz) - c.group.rotation.y;
    want = Math.atan2(Math.sin(want), Math.cos(want));
    c.group.rotation.y += want * Math.min(1, dt * 6);
  }

  game.cats.forEach(function (c) {
    step(c, c.speed);
    c.phase = (c.phase || 0) + dt * 9;
    c.group.position.set(c.x, Math.abs(Math.sin(c.phase)) * 0.018, c.z);
    sizeBubble(c.bubble, Math.hypot(c.x - ctx.camera.position.x, c.z - ctx.camera.position.z));
    c.sayTimer -= dt;
    if (c.sayTimer <= 0) {
      var showing = c.bubble.sprite.visible;
      if (showing || ctx.space !== 0) {
        c.bubble.sprite.visible = false;
        c.sayTimer = 2 + Math.random() * 4;
      } else {
        updateBubbleText(c.bubble, CAT_QUOTES[Math.floor(Math.random() * CAT_QUOTES.length)]);
        c.sayTimer = 2.6;
      }
    }
  });

  var r = game.rabbit;
  step(r, 1.7);
  r.hopPhase += dt * 8;
  r.group.position.set(r.x, Math.abs(Math.sin(r.hopPhase)) * 0.16, r.z);
}

export { updateCritters };
