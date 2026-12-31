/** Short-lived effects: glyph shards, bullet tracers, muzzle flashes, and soft shadows. */
import * as THREE from "three";

var MAX_SHARDS = 420;

function createFx(scene, shared, pool) {
  // Shards: tiny falling glyphs, drawn as one point cloud
  var pos = new Float32Array(MAX_SHARDS * 3);
  var col = new Float32Array(MAX_SHARDS * 3);
  var info = new Float32Array(MAX_SHARDS * 2);
  var geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.setAttribute("info", new THREE.BufferAttribute(info, 2));
  geo.setDrawRange(0, 0);
  var mat = new THREE.ShaderMaterial({
    uniforms: { uGlyphs: shared.uGlyphs, uScale: { value: 500 } },
    vertexShader: `attribute vec2 info; attribute vec3 color; varying vec3 vC; varying vec2 vI; uniform float uScale;
void main(){ vC = color; vI = info; vec4 mv = modelViewMatrix * vec4(position, 1.0);
gl_PointSize = clamp(uScale * 0.11 / -mv.z, 3.0, 46.0); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D uGlyphs; varying vec3 vC; varying vec2 vI;
void main(){ vec2 a = (vec2(mod(vI.x, 8.0), floor(vI.x / 8.0)) + gl_PointCoord) / 8.0;
float g = texture2D(uGlyphs, a).r; if (g < 0.06) discard;
gl_FragColor = vec4(vC * 1.8 * g * vI.y, g * vI.y); }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  var pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  scene.add(pts);
  var shards = [];
  var tmp = new THREE.Color();

  // Drifting motes give the air some depth
  var moteCount = 160;
  var mPos = new Float32Array(moteCount * 3);
  for (var i = 0; i < moteCount * 3; i++) mPos[i] = (Math.random() - 0.5) * 16;
  var mGeo = new THREE.BufferGeometry();
  mGeo.setAttribute("position", new THREE.BufferAttribute(mPos, 3));
  var motes = new THREE.Points(
    mGeo,
    new THREE.PointsMaterial({
      color: 0x7dffb0,
      size: 0.022,
      transparent: true,
      opacity: 0.5,
      depthWrite: false
    })
  );
  motes.frustumCulled = false;
  scene.add(motes);

  var pulseIx = 0;
  var flashes = [];
  var shadowTex = (function () {
    var c = document.createElement("canvas");
    c.width = c.height = 64;
    var x = c.getContext("2d");
    var g = x.createRadialGradient(32, 32, 2, 32, 32, 31);
    g.addColorStop(0, "rgba(0,0,0,0.75)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  var shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false
  });

  return {
    /** Burst of glyph shards. */
    burst: function (x, y, z, hex, count, spread) {
      tmp.setHex(hex);
      var sp = spread || 2.4;
      for (var i = 0; i < count && shards.length < MAX_SHARDS; i++) {
        shards.push({
          x: x,
          y: y,
          z: z,
          vx: (Math.random() - 0.5) * sp,
          vy: 0.4 + Math.random() * sp * 0.75,
          vz: (Math.random() - 0.5) * sp,
          life: 0,
          max: 0.35 + Math.random() * 0.5,
          r: tmp.r,
          g: tmp.g,
          b: tmp.b,
          id: Math.floor(Math.random() * 64)
        });
      }
    },
    /** Light the code around a point on a surface. */
    pulse: function (x, y, z) {
      shared.uPulse.value[pulseIx].set(x, y, z, 0);
      pulseIx = (pulseIx + 1) % shared.uPulse.value.length;
    },
    flash: function (x, y, z, hex, power, life) {
      flashes.push({
        em: pool.add({ x: x, y: y, z: z, color: hex, power: power, range: 9, urgent: true }),
        life: life,
        max: life,
        power: power
      });
    },
    shadow: function (parent, size) {
      var m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), shadowMat);
      m.rotation.x = -Math.PI / 2;
      m.position.y = 0.015;
      m.userData.noReflect = true;
      parent.add(m);
      return m;
    },
    setScale: function (h) {
      mat.uniforms.uScale.value = h;
    },
    update: function (cam, dt) {
      var n = 0;
      for (var i = shards.length - 1; i >= 0; i--) {
        var s = shards[i];
        s.life += dt;
        if (s.life >= s.max) {
          shards.splice(i, 1);
          continue;
        }
        s.vy -= 5.5 * dt;
        s.x += s.vx * dt;
        s.y = Math.max(0.03, s.y + s.vy * dt);
        s.z += s.vz * dt;
      }
      for (n = 0; n < shards.length; n++) {
        var q = shards[n];
        pos[n * 3] = q.x;
        pos[n * 3 + 1] = q.y;
        pos[n * 3 + 2] = q.z;
        col[n * 3] = q.r;
        col[n * 3 + 1] = q.g;
        col[n * 3 + 2] = q.b;
        info[n * 2] = q.id;
        info[n * 2 + 1] = 1 - q.life / q.max;
      }
      geo.setDrawRange(0, n);
      geo.attributes.position.needsUpdate =
        geo.attributes.color.needsUpdate =
        geo.attributes.info.needsUpdate =
          true;
      for (i = 0; i < moteCount; i++) {
        mPos[i * 3 + 1] -= dt * 0.22;
        for (var a = 0; a < 3; a++) {
          var c = a === 0 ? cam.x : a === 1 ? cam.y : cam.z;
          var v = mPos[i * 3 + a] - c;
          if (v > 8) mPos[i * 3 + a] -= 16;
          else if (v < -8) mPos[i * 3 + a] += 16;
        }
      }
      mGeo.attributes.position.needsUpdate = true;
      var pv = shared.uPulse.value;
      for (i = 0; i < pv.length; i++) pv[i].w += dt;
      for (i = flashes.length - 1; i >= 0; i--) {
        var f = flashes[i];
        f.life -= dt;
        f.em.power = f.power * Math.max(0, f.life / f.max);
        if (f.life <= 0) {
          pool.remove(f.em);
          flashes.splice(i, 1);
        }
      }
    }
  };
}

export { createFx };
