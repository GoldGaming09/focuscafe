import * as THREE from "../../vendor/three.module.js";
import { timerPanelTexture } from "../lib/textures.js";

export function createFocusPanel({ camera, onActivate }) {
  const material = new THREE.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.129), material);
  mesh.position.set(0, 0.3, -0.9);
  mesh.renderOrder = 8;
  mesh.visible = false;
  camera.add(mesh);

  mesh.userData.pick = {
    kind: "ui",
    anchor: mesh,
    onActivate: () => onActivate(),
    onHover: (v) => mesh.scale.setScalar(v ? 1.05 : 1),
  };

  let lastKey = "";
  function set(t) {
    if (!t || t.mode === "idle") {
      mesh.visible = false;
      return;
    }
    mesh.visible = true;
    const key = `${t.mode}:${Math.ceil(t.remaining)}:${t.duration}`;
    if (key !== lastKey) {
      lastKey = key;
      const previous = material.map;
      material.map = timerPanelTexture({
        mode: t.mode,
        remaining: t.remaining,
        total: t.duration,
      });
      material.needsUpdate = true;
      // one canvas per second would otherwise pile up GPU memory
      if (previous) previous.dispose();
    }
  }

  function update(dt, time) {
    if (!mesh.visible) return;
    mesh.position.y = 0.3 + Math.sin(time * 1.1) * 0.0035;
  }

  return { mesh, set, update };
}
