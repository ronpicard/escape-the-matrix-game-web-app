import * as THREE from "three";

function makeSpeechBubble() {
  var cv = document.createElement("canvas");
  cv.width = 512;
  cv.height = 168;
  var ctx = cv.getContext("2d");
  var tex = new THREE.CanvasTexture(cv);
  tex.minFilter = THREE.LinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  var spMat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: true,
    depthWrite: false
  });
  var sprite = new THREE.Sprite(spMat);
  sprite.scale.set(2.2, 0.72, 1);
  sprite.position.y = 2.4;
  sprite.visible = false;
  return { canvas: cv, ctx: ctx, tex: tex, sprite: sprite, text: "", timer: 0 };
}

function updateBubbleText(bubble, text) {
  if (bubble.text === text) {
    bubble.sprite.visible = true;
    return;
  }
  bubble.text = text;
  var ctx = bubble.ctx;
  var cv = bubble.canvas;
  ctx.clearRect(0, 0, cv.width, cv.height);
  // Background
  ctx.fillStyle = "rgba(2, 10, 6, 0.86)";
  ctx.beginPath();
  if (ctx.roundRect) {
    ctx.roundRect(6, 6, cv.width - 12, cv.height - 12, 12);
  } else {
    ctx.rect(6, 6, cv.width - 12, cv.height - 12);
  }
  ctx.fill();
  ctx.strokeStyle = "rgba(0, 255, 65, 0.6)";
  ctx.lineWidth = 2;
  ctx.stroke();
  // Text
  ctx.font = "600 28px ui-monospace, Menlo, Consolas, monospace";
  ctx.fillStyle = "#c9ffd8";
  ctx.textAlign = "center";
  var lines = text.split("\n");
  var lh = 32;
  var startY = Math.max(28, (cv.height - lines.length * lh) / 2 + lh * 0.65);
  for (var i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], cv.width / 2, startY + i * lh);
  }
  bubble.tex.needsUpdate = true;
  bubble.sprite.visible = true;
}

/** Shrink a bubble as the player gets close, so it never fills the screen. */
function sizeBubble(bubble, dist) {
  var k = Math.max(0.3, Math.min(1, dist / 5));
  bubble.sprite.scale.set(2.2 * k, 0.72 * k, 1);
}

export { sizeBubble, makeSpeechBubble, updateBubbleText };
