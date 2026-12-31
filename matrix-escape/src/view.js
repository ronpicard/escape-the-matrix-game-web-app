/** Everything between the scene and the screen: floor reflection, bloom, grading. */
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

var GRADE = {
  uniforms: {
    tDiffuse: { value: null },
    uSlow: { value: 0 },
    uHurt: { value: 0 },
    uSplit: { value: 0 },
    uTime: { value: 0 },
    uGain: { value: 1 }
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uSlow, uHurt, uSplit, uTime, uGain; varying vec2 vUv;
void main(){
  vec2 d = vUv - 0.5; float r2 = dot(d, d);
  float s = uSplit * r2;
  vec3 c = vec3(texture2D(tDiffuse, vUv - d * s).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv + d * s).b);
  float l = dot(c, vec3(0.25, 0.6, 0.15));
  vec3 cold = l * vec3(0.55, 1.05, 1.25) + c * 0.25;
  c = mix(c, cold, uSlow * 0.62);
  c *= uGain * (1.0 - r2 * mix(0.85, 1.35, uSlow));
  c = mix(c, vec3(l * 1.3 + 0.05, l * 0.15, l * 0.1), uHurt * smoothstep(0.08, 0.5, r2));
  c += (fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 61.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.012;
  gl_FragColor = vec4(max(c, 0.0), 1.0);
}`
};

function createView(renderer, scene, camera, shared, quality) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  var size = new THREE.Vector2(1, 1);
  var rt = new THREE.WebGLRenderTarget(4, 4, {
    type: THREE.HalfFloatType,
    samples: quality.msaa ? 4 : 0
  });
  var composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  var bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.42, 0.55, 0.72);
  composer.addPass(bloom);
  var grade = new ShaderPass(GRADE);
  composer.addPass(grade);
  composer.addPass(new OutputPass());

  var mirror = null;
  var mirrorCam = new THREE.PerspectiveCamera();
  if (quality.reflect) {
    mirror = new THREE.WebGLRenderTarget(4, 4, {
      type: THREE.HalfFloatType,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter
    });
    shared.uRefl.value = mirror.texture;
  }
  var euler = new THREE.Euler(0, 0, 0, "YXZ");
  var hidden = [];

  function renderMirror() {
    euler.setFromQuaternion(camera.quaternion, "YXZ");
    mirrorCam.fov = camera.fov;
    mirrorCam.aspect = camera.aspect;
    mirrorCam.near = camera.near;
    mirrorCam.far = 60;
    mirrorCam.updateProjectionMatrix();
    mirrorCam.position.set(camera.position.x, -camera.position.y, camera.position.z);
    mirrorCam.rotation.set(-euler.x, euler.y, -euler.z, "YXZ");
    mirrorCam.updateMatrixWorld();
    hidden.length = 0;
    scene.traverse(function (o) {
      if (o.visible && (o.userData.isFloor || o.userData.noReflect || o.isSprite)) {
        o.visible = false;
        hidden.push(o);
      }
    });
    var tm = renderer.toneMapping;
    renderer.toneMapping = THREE.NoToneMapping;
    shared.uReflAmt.value = 0;
    renderer.setRenderTarget(mirror);
    renderer.clear();
    renderer.render(scene, mirrorCam);
    renderer.setRenderTarget(null);
    renderer.toneMapping = tm;
    for (var i = 0; i < hidden.length; i++) hidden[i].visible = true;
    shared.uReflAmt.value = 1;
  }

  return {
    grade: grade.uniforms,
    /** 0 = everything, 1 = lower resolution only, 2+ = no bloom or reflections. */
    level: 0,
    resize: function (w, h, pr) {
      size.set(w, h);
      renderer.setPixelRatio(pr);
      renderer.setSize(w, h);
      composer.setPixelRatio(pr);
      composer.setSize(w, h);
      shared.uRes.value.set(w * pr, h * pr);
      if (mirror)
        mirror.setSize(
          Math.max(2, Math.round(w * pr * 0.5)),
          Math.max(2, Math.round(h * pr * 0.5))
        );
    },
    render: function () {
      var full = this.level < 2;
      bloom.enabled = quality.bloom && full;
      if (mirror && full) renderMirror();
      else shared.uReflAmt.value = 0;
      composer.render();
    },
    dispose: function () {
      composer.dispose();
      bloom.dispose();
      rt.dispose();
      if (mirror) mirror.dispose();
    }
  };
}

export { createView };
