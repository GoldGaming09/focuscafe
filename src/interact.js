import * as THREE from "../../vendor/three.module.js";

export function createInteraction({ renderer, camera, rig, getTargets, onHover, onActivate }) {
  const canvas = renderer.domElement;
  const raycaster = new THREE.Raycaster();
  raycaster.near = 0.02;
  raycaster.far = 7;

  const ndc = new THREE.Vector2();
  let lastPick = null;
  let drag = null;
  let yaw = 0;
  let pitch = -0.085;

  camera.rotation.order = "YXZ";
  camera.rotation.set(pitch, yaw, 0);

  function setPick(pick) {
    if (pick === lastPick) return;
    lastPick = pick;
    onHover(pick);
  }

  function intersect(x, y) {
    ndc.set(x, y);
    raycaster.setFromCamera(ndc, camera);
    const targets = getTargets();
    if (!targets.length) return null;
    const hits = raycaster.intersectObjects(targets, false);
    for (const hit of hits) {
      const pick = hit.object.userData.pick;
      if (pick) return { pick, distance: hit.distance };
    }
    return null;
  }

  function localPoint(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * 2 - 1,
      y: -((e.clientY - rect.top) / rect.height) * 2 + 1,
    };
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      moved: 0,
    };
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  });

  canvas.addEventListener("pointermove", (e) => {
    if (drag && e.pointerId === drag.id) {
      const dx = e.clientX - drag.lastX;
      const dy = e.clientY - drag.lastY;
      drag.lastX = e.clientX;
      drag.lastY = e.clientY;
      drag.moved += Math.abs(dx) + Math.abs(dy);

      if (!renderer.xr.isPresenting) {
        yaw -= dx * 0.0028;
        pitch -= dy * 0.0022;
        yaw = Math.max(-1.1, Math.min(1.1, yaw));
        pitch = Math.max(-0.62, Math.min(0.42, pitch));
        camera.rotation.set(pitch, yaw, 0);
      }
      return;
    }

    const p = localPoint(e);
    const hit = intersect(p.x, p.y);
    setPick(hit ? hit.pick : null);
    canvas.style.cursor = hit ? "pointer" : "grab";
  });

  function endDrag(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const moved = drag.moved;
    drag = null;
    try {
      canvas.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    if (moved < 9) {
      const p = localPoint(e);
      const hit = intersect(p.x, p.y);
      if (hit) onActivate(hit.pick);
      else setPick(null);
    }
  }
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", () => {
    drag = null;
  });
  canvas.addEventListener("pointerleave", () => {
    if (!drag) setPick(null);
  });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  /* ----------------------------------------------------------------- XR */
  const controllers = [];
  const xrRaycaster = new THREE.Raycaster();
  xrRaycaster.near = 0.02;
  xrRaycaster.far = 7;

  for (let i = 0; i < 2; i++) {
    const controller = renderer.xr.getController(i);
    const geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, -1.6),
    ]);
    const line = new THREE.Line(
      geo,
      new THREE.LineBasicMaterial({ color: 0xe9c68a, transparent: true, opacity: 0.5 })
    );
    controller.add(line);
    const dot = new THREE.Mesh(
      new THREE.SphereGeometry(0.007, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffe8bd, toneMapped: false })
    );
    controller.add(dot);
    controller.visible = false;

    controller.addEventListener("selectstart", () => {
      if (!renderer.xr.isPresenting) return;
      const hit = pickFromController(controller);
      if (hit) onActivate(hit.pick);
    });

    rig.add(controller);
    controllers.push(controller);
  }

  const origin = new THREE.Vector3();
  const direction = new THREE.Vector3();

  function pickFromController(controller) {
    controller.updateWorldMatrix(true, false);
    origin.setFromMatrixPosition(controller.matrixWorld);
    direction.set(0, 0, -1).transformDirection(controller.matrixWorld);
    xrRaycaster.set(origin, direction);
    const targets = getTargets();
    if (!targets.length) return null;
    const hits = xrRaycaster.intersectObjects(targets, false);
    for (const hit of hits) {
      const pick = hit.object.userData.pick;
      if (pick) return { pick, distance: hit.distance };
    }
    return null;
  }

  renderer.xr.addEventListener("sessionstart", () => {
    for (const c of controllers) c.visible = true;
  });
  renderer.xr.addEventListener("sessionend", () => {
    for (const c of controllers) c.visible = false;
    setPick(null);
  });

  function updateXR() {
    if (!renderer.xr.isPresenting) return;
    let best = null;
    for (const c of controllers) {
      const hit = pickFromController(c);
      if (hit && (!best || hit.distance < best.distance)) best = hit;
    }
    setPick(best ? best.pick : null);
  }

  return { updateXR };
}
