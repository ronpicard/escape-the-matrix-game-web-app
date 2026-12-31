/** Surface materials: code-lined architecture, and lit props and characters. */
import * as THREE from "three";
import { RAIN_GLSL } from "./rain.js";

/**
 * Lit panelled surface with falling code showing through it.
 * opts: { base, base2, tint, panel: [w, h], stagger, rain, glyph, rough, floor, vein, seam }
 */
function codeMaterial(shared, opts) {
  var mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, metalness: 0.05 });
  var u = {
    uBaseA: { value: new THREE.Color(opts.base) },
    uBaseB: { value: new THREE.Color(opts.base2 != null ? opts.base2 : opts.base) },
    uTint: { value: new THREE.Color(opts.tint) },
    uPanel: { value: new THREE.Vector2(opts.panel[0], opts.panel[1]) },
    uStagger: { value: opts.stagger || 0 },
    uRain: { value: opts.rain },
    uGlyph: { value: opts.glyph || 0.15 },
    uRough: { value: opts.rough != null ? opts.rough : 0.6 },
    uVein: { value: opts.vein || 0 },
    uSeam: { value: opts.seam != null ? opts.seam : 0.12 }
  };
  mat.userData.uniforms = u;
  mat.defines = Object.assign({}, mat.defines);
  if (opts.floor) mat.defines.CODE_FLOOR = 1;
  mat.onBeforeCompile = function (sh) {
    Object.assign(sh.uniforms, shared, u);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWP; varying vec3 vWN;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvWP = (modelMatrix * vec4(position, 1.0)).xyz; vWN = mat3(modelMatrix) * normal;"
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec3 vWP; varying vec3 vWN;
uniform sampler2D uGlyphs; uniform float uTime; uniform vec4 uPulse[6];
uniform sampler2D uRefl; uniform vec2 uRes; uniform float uReflAmt;
uniform vec3 uBaseA, uBaseB, uTint; uniform vec2 uPanel;
uniform float uStagger, uRain, uGlyph, uRough, uVein, uSeam;
${RAIN_GLSL}`
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
vec3 an = abs(vWN);
vec2 sp = an.y > 0.5 ? vWP.xz : (an.x > 0.5 ? vec2(vWP.z, vWP.y) : vec2(vWP.x, vWP.y));
vec2 pp = sp / uPanel;
pp.x += mod(floor(pp.y), 2.0) * uStagger;
vec2 pid = floor(pp), pf = (fract(pp) - 0.5) * uPanel;
vec2 ed = uPanel * 0.5 - abs(pf);
float edge = min(ed.x, ed.y);
float aa = fwidth(edge) + 0.003;
float groove = 1.0 - smoothstep(0.008, 0.012 + aa, edge);
float bevel = smoothstep(0.012, 0.045, edge);
float grime = vnoise(sp * 1.3) * 0.6 + vnoise(sp * 5.7) * 0.3 + vnoise(sp * 21.0) * 0.1;
float pv = h21(pid + 3.1);
vec3 surf = mix(uBaseA, uBaseB, clamp(pv * 0.6 + grime * 0.5, 0.0, 1.0));
if (uVein > 0.0) {
  float v = abs(vnoise(sp * 0.9 + vnoise(sp * 2.2) * 2.4 + pv * 9.0) - 0.5);
  surf = mix(surf, surf * 2.1, uVein * (1.0 - smoothstep(0.0, 0.05, v)));
}
surf *= mix(0.72, 1.0, bevel);
surf *= mix(1.0, 0.12, groove);
diffuseColor.rgb = surf;
float cRough = clamp(uRough + (grime - 0.5) * 0.4 + (pv - 0.5) * 0.15, 0.06, 1.0);
vec3 cEmis = vec3(0.0);
vec2 rn = rain(sp / vec2(uGlyph, uGlyph * 1.2), uTime);
float mask = smoothstep(0.3, 0.72, vnoise(sp * vec2(0.55, 0.22) + vec2(0.0, uTime * 0.05)));
#ifdef CODE_FLOOR
mask *= 0.5;
#endif
float vis = uRain * mix(0.10, 1.0, mask) * (1.0 - groove);
cEmis += uTint * rn.x * vis + mix(uTint, vec3(1.0), 0.65) * rn.y * vis * 1.3;
cEmis += uTint * groove * uSeam * (0.6 + 0.4 * sin(uTime * 0.8 + pid.x * 1.7 + pid.y));
for (int i = 0; i < 6; i++) {
  float d = distance(vWP, uPulse[i].xyz), age = uPulse[i].w;
  if (age < 1.2 && d < 5.0) {
    float ring = exp(-pow((d - age * 4.2) * 3.2, 2.0)) * (1.0 - age / 1.2);
    cEmis += uTint * ring * (0.18 + rn.x * 2.6 + rn.y * 2.0);
  }
}`
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `float roughnessFactor = cRough;
#ifdef CODE_FLOOR
float wet = smoothstep(0.42, 0.62, vnoise(vWP.xz * 0.45 + 9.0));
roughnessFactor = mix(roughnessFactor, 0.09, wet * 0.8);
#endif`
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
#ifdef CODE_FLOOR
if (uReflAmt > 0.0) {
  vec2 suv = gl_FragCoord.xy / uRes; suv.y = 1.0 - suv.y;
  suv += (vec2(vnoise(vWP.xz * 9.0), vnoise(vWP.xz * 9.0 + 31.0)) - 0.5) * mix(0.014, 0.003, wet);
  float fr = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 3.0);
  vec3 rf = textureLod(uRefl, suv, mix(2.6, 0.4, wet)).rgb;
  cEmis += rf * uReflAmt * mix(0.16, 0.85, fr) * mix(0.45, 1.0, wet) * (1.0 - groove * 0.8);
}
#endif
totalEmissiveRadiance += cEmis;`
      );
  };
  mat.customProgramCacheKey = function () {
    return "code" + (opts.floor ? "F" : "W");
  };
  return mat;
}

/**
 * Lit material for props and characters with a thin rim light, so dark suits
 * read against dark rooms. Pass `fx.dissolve` ({ value: 0..1 }) to let the
 * surface break up into code.
 */
function litMat(params, fx) {
  var p = Object.assign({ roughness: 0.55, metalness: 0.05 }, params);
  if (p.opacity != null && p.opacity >= 0.9) {
    p.opacity = 1;
    p.transparent = false;
  }
  var mat = new THREE.MeshStandardMaterial(p);
  var f = fx || {};
  var u = {
    uRim: { value: new THREE.Color(f.rim != null ? f.rim : 0x2f9c5c) },
    uRimAmt: { value: f.rimAmt != null ? f.rimAmt : 0.55 },
    uDissolve: f.dissolve || { value: 0 }
  };
  mat.userData.uniforms = u;
  mat.onBeforeCompile = function (sh) {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vLP;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvLP = position;");
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec3 vLP; uniform vec3 uRim; uniform float uRimAmt, uDissolve;
float dh(vec3 p){ p = fract(p * vec3(127.1, 311.7, 74.7)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }`
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
float rimF = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 2.6);
totalEmissiveRadiance += uRim * rimF * uRimAmt;
if (uDissolve > 0.0) {
  float dn = dh(floor(vLP * 26.0));
  if (dn < uDissolve) discard;
  totalEmissiveRadiance += vec3(0.15, 1.6, 0.5) * smoothstep(0.22, 0.0, dn - uDissolve);
}`
      );
  };
  mat.customProgramCacheKey = function () {
    return "lit";
  };
  return mat;
}

export { codeMaterial, litMat };
