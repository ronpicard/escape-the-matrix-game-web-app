/**
 * GPU code rain. One glyph atlas plus a GLSL function draws falling code on
 * any surface in world space, so glyphs keep the same size on every wall and
 * stay sharp up close without uploading a canvas each frame.
 */
import * as THREE from "three";
import { CHARS } from "./constants.js";

var ATLAS_CELLS = 8;

/** Glyph atlas: an 8×8 grid of mirrored characters, white on black. */
function makeGlyphAtlas(size) {
  var cv = document.createElement("canvas");
  cv.width = size;
  cv.height = size;
  var ctx = cv.getContext("2d");
  var cell = size / ATLAS_CELLS;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "600 " + Math.round(cell * 0.74) + "px ui-monospace, Menlo, Consolas, monospace";
  for (var i = 0; i < ATLAS_CELLS * ATLAS_CELLS; i++) {
    var cx = ((i % ATLAS_CELLS) + 0.5) * cell;
    var cy = (Math.floor(i / ATLAS_CELLS) + 0.53) * cell;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(-1, 1);
    ctx.fillText(CHARS[i % CHARS.length], 0, 0);
    ctx.restore();
  }
  var tex = new THREE.CanvasTexture(cv);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  return tex;
}

/** `rain(uv, t)` takes a position measured in glyph cells; x = trail, y = leading glyph. */
var RAIN_GLSL = `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0)), f.x), f.y);
}
vec2 rain(vec2 uv, float t){
  vec2 cell = floor(uv), f = fract(uv);
  float r = h21(vec2(cell.x, 7.0));
  float len = mix(16.0, 44.0, h21(vec2(cell.x, 3.0)));
  float pos = mod(cell.y + floor(t * mix(3.0, 9.0, r)) + r * 100.0, len);
  float trail = pow(1.0 - pos / len, 2.6);
  float gid = floor(h21(cell + floor(t * mix(0.3, 2.5, h21(cell * 1.7)))) * 64.0);
  vec2 a = (vec2(mod(gid, 8.0), floor(gid / 8.0)) + f) / 8.0;
  float g = textureGrad(uGlyphs, a, dFdx(uv) / 8.0, dFdy(uv) / 8.0).r;
  return vec2(g * trail, g * step(pos, 1.0));
}`;

/** Uniforms shared by every surface; the game loop writes them once per frame. */
function createRainUniforms(atlasSize) {
  var pulses = [];
  for (var i = 0; i < 6; i++) pulses.push(new THREE.Vector4(0, -100, 0, 99));
  return {
    uGlyphs: { value: makeGlyphAtlas(atlasSize) },
    uTime: { value: 0 },
    uPulse: { value: pulses },
    uRefl: { value: null },
    uRes: { value: new THREE.Vector2(1, 1) },
    uReflAmt: { value: 0 }
  };
}

/** Full-screen corridor of code with a lit doorway at the far end. */
var CORRIDOR_FRAG = `
precision highp float;
uniform sampler2D uGlyphs; uniform float uTime; uniform vec2 uRes; uniform vec3 uTint; uniform float uDoor; uniform vec2 uLook;
${RAIN_GLSL}
void main(){
  vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  p *= 1.0 + 0.35 * smoothstep(1.2, 0.5, uRes.x / uRes.y);
  vec3 rd = normalize(vec3(p.x + uLook.x, p.y + uLook.y, 0.95));
  vec3 ro = vec3(0.0, -0.18, uTime * 0.35);
  vec2 half_ = vec2(1.25, 1.0);
  vec3 col = vec3(0.0);
  float fade = 1.0;
  float END = 15.0;
  for (int bounce = 0; bounce < 2; bounce++) {
    float tx = (rd.x > 0.0 ? half_.x - ro.x : -half_.x - ro.x) / (rd.x > 0.0 ? max(rd.x, 1e-4) : min(rd.x, -1e-4));
    float ty = (rd.y > 0.0 ? half_.y - ro.y : -half_.y - ro.y) / (rd.y > 0.0 ? max(rd.y, 1e-4) : min(rd.y, -1e-4));
    float tEnd = (END - (ro.z - uTime * 0.35)) / rd.z;
    float t = min(min(tx, ty), tEnd);
    vec3 h = ro + rd * t;
    float dist = h.z - uTime * 0.35;
    if (t == tEnd) {
      vec2 d = abs(h.xy - vec2(0.0, -0.25)) - vec2(0.42, 0.75);
      float door = smoothstep(0.03, -0.03, max(d.x, d.y));
      col += fade * uDoor * (door * mix(vec3(0.75, 1.0, 0.86), uTint, 0.25) * 1.3);
      break;
    }
    bool wall = tx < ty;
    vec2 uv = wall ? vec2(h.z, h.y) : vec2(h.z, h.x * 0.8 + 7.0);
    float seam = min(abs(fract(h.z / 1.6) - 0.5) * 2.0, 1.0);
    vec2 r = rain(wall ? uv / vec2(0.075, 0.09) : vec2(h.x / 0.075, h.z / 0.09), uTime * 1.3);
    float depth = exp(-dist * 0.13);
    float glow = uDoor * 0.55 * exp(-(END - dist) * 0.26);
    float rainAmt = wall ? 1.0 : (rd.y < 0.0 ? 0.10 : 0.35);
    vec3 c = uTint * r.x * 0.62 * rainAmt + vec3(0.8, 1.0, 0.88) * r.y * 0.75 * rainAmt;
    c += uTint * 0.018 * (0.4 + vnoise(uv * 3.0));
    c += uTint * smoothstep(0.965, 1.0, seam) * 0.10;
    c = c * depth + mix(uTint, vec3(0.8, 1.0, 0.9), 0.35) * glow;
    col += fade * c;
    if (!wall && rd.y < 0.0) {
      float fres = 0.22 + 0.6 * pow(1.0 - abs(rd.y), 4.0);
      fade *= fres * (0.65 + 0.35 * vnoise(h.xz * 3.0));
      ro = h + vec3(0.0, 0.001, 0.0); rd.y = -rd.y;
      rd.x += (vnoise(h.xz * 22.0) - 0.5) * 0.02;
    } else break;
  }
  col += uTint * uDoor * 0.10 * exp(-dot(p - vec2(-uLook.x, 0.01 - uLook.y), p - vec2(-uLook.x, 0.01 - uLook.y)) * 14.0);
  col *= 1.0 - 0.35 * dot(p, p);
  gl_FragColor = vec4(pow(max(col, 0.0), vec3(0.85)), 1.0);
}`;

export { makeGlyphAtlas, RAIN_GLSL, createRainUniforms, CORRIDOR_FRAG };
