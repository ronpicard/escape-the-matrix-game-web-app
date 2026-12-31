import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { createRainUniforms, CORRIDOR_FRAG } from "../rain.js";

/** Full-screen corridor of falling code behind the title and ending screens. */
export default function Corridor({ tint, still }) {
  var host = useRef(null);
  useEffect(
    function () {
      var el = host.current;
      var renderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: false });
      } catch {
        return undefined; // no WebGL: the plain dark background stays
      }
      el.appendChild(renderer.domElement);
      var shared = createRainUniforms(1024);
      var u = {
        uGlyphs: shared.uGlyphs,
        uTime: { value: 20 },
        uRes: { value: new THREE.Vector2(1, 1) },
        uTint: { value: new THREE.Color(tint) },
        uDoor: { value: 1 },
        uLook: { value: new THREE.Vector2(0, 0) }
      };
      var scene = new THREE.Scene();
      var geo = new THREE.BufferGeometry();
      geo.setAttribute(
        "position",
        new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)
      );
      var mat = new THREE.ShaderMaterial({
        uniforms: u,
        vertexShader: "void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }",
        fragmentShader: CORRIDOR_FRAG,
        depthTest: false
      });
      var mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      scene.add(mesh);
      var cam = new THREE.Camera();
      var base = { x: 0, y: 0 };
      var aim = { x: 0, y: 0 };
      function draw() {
        renderer.render(scene, cam);
      }
      function resize() {
        var w = Math.max(1, el.clientWidth);
        var h = Math.max(1, el.clientHeight);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, w > 1500 ? 1 : 1.5));
        renderer.setSize(w, h);
        renderer.getDrawingBufferSize(u.uRes.value);
        // Wide screens keep the doorway right of the text; tall ones keep it above.
        base = w > h ? { x: -0.36, y: 0 } : { x: 0, y: -0.2 };
        draw();
      }
      var ro = new ResizeObserver(resize);
      ro.observe(el);
      function onMove(e) {
        aim.x = (e.clientX / window.innerWidth - 0.5) * 0.07;
        aim.y = -(e.clientY / window.innerHeight - 0.5) * 0.05;
      }
      window.addEventListener("pointermove", onMove);
      var raf = 0;
      var last = 0;
      function loop(t) {
        raf = requestAnimationFrame(loop);
        var dt = Math.min(0.05, (t - last) / 1000);
        last = t;
        if (document.hidden) return;
        u.uTime.value += dt;
        u.uLook.value.x += (base.x + aim.x - u.uLook.value.x) * dt * 3;
        u.uLook.value.y += (base.y + aim.y - u.uLook.value.y) * dt * 3;
        draw();
      }
      resize();
      u.uLook.value.set(base.x, base.y);
      draw();
      if (!still) raf = requestAnimationFrame(loop);
      return function () {
        cancelAnimationFrame(raf);
        ro.disconnect();
        window.removeEventListener("pointermove", onMove);
        geo.dispose();
        mat.dispose();
        shared.uGlyphs.value.dispose();
        renderer.dispose();
        renderer.forceContextLoss();
        renderer.domElement.remove();
      };
    },
    [tint, still]
  );
  return <div ref={host} className="corridor" aria-hidden="true" />;
}
