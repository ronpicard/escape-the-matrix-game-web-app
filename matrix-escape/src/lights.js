/**
 * A small fixed pool of real point lights shared by many emitters. The light
 * count never changes, so shaders never recompile, and only the emitters that
 * matter most near the camera are lit at any moment.
 */
import * as THREE from "three";

function createLightPool(scene, count) {
  var slots = [];
  for (var i = 0; i < count; i++) {
    var l = new THREE.PointLight(0xffffff, 0, 12, 1.7);
    scene.add(l);
    slots.push({ light: l, em: null, level: 0 });
  }
  var emitters = [];
  var tick = 0;
  return {
    /** Register { x, y, z, color, power, range, room } and return it. */
    add: function (em) {
      em.color3 = new THREE.Color(em.color);
      em.on = true;
      emitters.push(em);
      return em;
    },
    remove: function (em) {
      var ix = emitters.indexOf(em);
      if (ix >= 0) emitters.splice(ix, 1);
    },
    update: function (cam, room, dt) {
      if (tick++ % 6 === 0) {
        for (var i = 0; i < emitters.length; i++) {
          var e = emitters[i];
          var d = Math.hypot(e.x - cam.x, e.z - cam.z);
          var here = e.room == null || e.room === room;
          e.score =
            !e.on || e.power <= 0.01 ? 0 : ((here ? 3 : 1) * Math.min(e.power, 60)) / (d * d + 14);
          if (e.urgent) e.score *= 3;
        }
        var want = emitters
          .filter(function (e2) {
            return e2.score > 0;
          })
          .sort(function (a, b) {
            return b.score - a.score;
          })
          .slice(0, slots.length);
        for (var s = 0; s < slots.length; s++) slots[s].keep = want.indexOf(slots[s].em) >= 0;
        for (var w = 0; w < want.length; w++) {
          var taken = false;
          for (s = 0; s < slots.length; s++) if (slots[s].em === want[w]) taken = true;
          if (taken) continue;
          for (s = 0; s < slots.length; s++) {
            if (!slots[s].keep && (slots[s].level < 0.03 || !slots[s].em || want[w].urgent)) {
              slots[s].em = want[w];
              slots[s].level = want[w].urgent ? 1 : 0;
              slots[s].keep = true;
              break;
            }
          }
        }
      }
      for (var k = 0; k < slots.length; k++) {
        var sl = slots[k];
        var target = sl.em && sl.keep && sl.em.on ? 1 : 0;
        sl.level += (target - sl.level) * Math.min(1, dt * 9);
        if (!sl.em) {
          sl.light.intensity = 0;
          continue;
        }
        sl.light.position.set(sl.em.x, sl.em.y, sl.em.z);
        sl.light.color.copy(sl.em.color3);
        sl.light.distance = sl.em.range;
        sl.light.intensity = sl.em.power * sl.level;
      }
    }
  };
}

export { createLightPool };
