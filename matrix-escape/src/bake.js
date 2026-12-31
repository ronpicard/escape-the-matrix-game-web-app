/** Merge a group's plain meshes into one vertex-colored mesh, so a figure costs few draw calls. */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { litMat } from "./materials.js";

/** Direct children that are opaque, childless meshes are merged; everything else is kept. */
function bake(group, fx) {
  var geos = [];
  var gone = [];
  group.children.forEach(function (m) {
    if (
      !m.isMesh ||
      m.children.length ||
      m.material.transparent ||
      !m.material.isMeshStandardMaterial
    )
      return;
    m.updateMatrix();
    var g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    g.applyMatrix4(m.matrix);
    var n = g.attributes.position.count;
    var col = new Float32Array(n * 3);
    for (var i = 0; i < n; i++) m.material.color.toArray(col, i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    geos.push(g);
    gone.push(m);
  });
  if (!geos.length) return null;
  gone.forEach(function (m) {
    group.remove(m);
  });
  var mesh = new THREE.Mesh(
    mergeGeometries(geos),
    litMat({ vertexColors: true, color: 0xffffff, roughness: 0.5 }, fx)
  );
  group.add(mesh);
  return mesh;
}

export { bake };
