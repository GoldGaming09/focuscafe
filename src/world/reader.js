import * as THREE from "../../vendor/three.module.js";
import {
  pageTexture,
  buttonTexture,
  iconButtonTexture,
  radialGlowTexture,
} from "../lib/textures.js";
import { getBook } from "../data/content.js";
import { getProgress, setProgress } from "../state.js";

const PAGE_W = 0.34;
const PAGE_H = 0.46;

export function createReader({ camera, onClose, onFocusAction, onTurn }) {
  const root = new THREE.Group();
  root.position.set(0, -0.055, -0.8);
  root.visible = false;
  camera.add(root);

  const targets = [];

  /* ---------------------------------------------------------------- book */
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.92, 0.64),
    new THREE.MeshBasicMaterial({
      map: radialGlowTexture(256, "0, 0, 0"),
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      toneMapped: false,
    })
  );
  shadow.position.z = -0.055;
  root.add(shadow);

  const board = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 0.6, 0.028),
    new THREE.MeshStandardMaterial({ color: 0x3a2117, roughness: 0.66, metalness: 0.04 })
  );
  board.position.z = -0.03;
  root.add(board);

  const spine = new THREE.Mesh(
    new THREE.BoxGeometry(0.03, 0.5, 0.03),
    new THREE.MeshStandardMaterial({ color: 0x2a170f, roughness: 0.8 })
  );
  spine.position.z = -0.012;
  root.add(spine);

  const pageGeo = new THREE.PlaneGeometry(PAGE_W, PAGE_H);
  const leftMat = new THREE.MeshBasicMaterial({ toneMapped: false });
  const rightMat = new THREE.MeshBasicMaterial({ toneMapped: false });

  const leftPage = new THREE.Mesh(pageGeo, leftMat);
  leftPage.position.set(-PAGE_W / 2 - 0.007, 0, 0);
  leftPage.rotation.y = 0.055;
  root.add(leftPage);

  const rightPage = new THREE.Mesh(pageGeo, rightMat);
  rightPage.position.set(PAGE_W / 2 + 0.007, 0, 0);
  rightPage.rotation.y = -0.055;
  root.add(rightPage);

  // gutter shading
  const gutter = new THREE.Mesh(
    new THREE.PlaneGeometry(0.05, PAGE_H),
    new THREE.MeshBasicMaterial({
      map: radialGlowTexture(128, "0, 0, 0"),
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
      toneMapped: false,
    })
  );
  gutter.position.z = 0.002;
  root.add(gutter);

  /* -------------------------------------------------------------- buttons */
  const uiMaterial = (tex) =>
    new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    });

  function makeButton(tex, w, h, x, y, pick) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), uiMaterial(tex));
    mesh.position.set(x, y, 0.015);
    mesh.userData.pick = pick;
    pick.anchor = mesh;
    pick.hovered = false;
    pick.onHover = (v) => {
      pick.hovered = v;
      mesh.scale.setScalar(v ? 1.09 : 1);
    };
    root.add(mesh);
    targets.push(mesh);
    return mesh;
  }

  const prevTex = iconButtonTexture("‹", { fontSize: 78 });
  const nextTex = iconButtonTexture("›", { fontSize: 78 });
  const closeTex = iconButtonTexture("×", { fontSize: 70 });

  const prev = makeButton(prevTex, 0.078, 0.078, -0.25, -0.262, {
    kind: "ui",
    action: "prev",
    onActivate: () => turn(-1),
  });
  const next = makeButton(nextTex, 0.078, 0.078, 0.25, -0.262, {
    kind: "ui",
    action: "next",
    onActivate: () => turn(1),
  });
  const close = makeButton(closeTex, 0.07, 0.07, 0.315, 0.255, {
    kind: "ui",
    action: "close",
    onActivate: () => closeBook(),
  });

  const focusTextures = {
    idle: buttonTexture("START FOCUS", {
      w: 400, h: 116, bg: "rgba(233, 198, 138, 0.94)", fg: "#241708",
      border: "rgba(255, 236, 200, 0.6)", accent: null, size: 32,
    }),
    running: buttonTexture("PAUSE", {
      w: 400, h: 116, bg: "rgba(36, 27, 20, 0.9)", fg: "#f2e4cd",
      border: "rgba(233, 198, 138, 0.6)", size: 32,
    }),
    paused: buttonTexture("RESUME", {
      w: 400, h: 116, bg: "rgba(64, 46, 28, 0.92)", fg: "#f6e8cf",
      border: "rgba(233, 198, 138, 0.75)", size: 32,
    }),
    done: buttonTexture("START AGAIN", {
      w: 400, h: 116, bg: "rgba(48, 74, 52, 0.92)", fg: "#eaf6e4",
      border: "rgba(168, 213, 162, 0.8)", size: 30,
    }),
  };

  const focus = makeButton(focusTextures.idle, 0.235, 0.068, 0, -0.262, {
    kind: "ui",
    action: "focus",
    onActivate: () => onFocusAction(),
  });

  /* ----------------------------------------------------------------- state */
  let book = null;
  let spread = 0;
  let maxSpread = 0;
  let visible = false;
  let turnAnim = 1;
  let turnDir = 1;
  let openedAt = 0;

  const pageCache = new Map();

  function textureFor(bookObj, index, side) {
    const key = `${bookObj.id}:${index}:${side}`;
    let tex = pageCache.get(key);
    if (!tex) {
      tex = pageTexture(bookObj, index, side);
      pageCache.set(key, tex);
    }
    return tex;
  }

  function applySpread() {
    if (!book) return;
    const leftIndex = spread * 2;
    const rightIndex = spread * 2 + 1;
    leftMat.map = textureFor(book, leftIndex, "left");
    rightMat.map = textureFor(book, rightIndex, "right");
    leftMat.needsUpdate = true;
    rightMat.needsUpdate = true;

    prev.material.opacity = spread > 0 ? 1 : 0.3;
    next.material.opacity = spread < maxSpread ? 1 : 0.3;
    close.material.opacity = 1;
  }

  function save() {
    if (book) setProgress(book.id, Math.min(book.pages.length, spread * 2 + 2));
  }

  function turn(dir) {
    if (!book || !visible) return;
    const target = spread + dir;
    if (target < 0 || target > maxSpread) return;
    spread = target;
    applySpread();
    turnAnim = 0;
    turnDir = dir;
    save();
    onTurn?.();
  }

  function open(bookId, startPage) {
    const found = getBook(bookId);
    if (!found) return;
    book = found;
    maxSpread = Math.max(0, Math.ceil(book.pages.length / 2) - 1);
    // progress is stored as "pages read"; -1 gives the page index to resume on
    const read = Math.max(0, Math.min(book.pages.length, startPage ?? getProgress(bookId)));
    const pageIndex = Math.max(0, Math.min(book.pages.length - 1, Math.floor(read) - 1));
    spread = Math.min(maxSpread, Math.floor(pageIndex / 2));
    applySpread();
    root.visible = true;
    visible = true;
    openedAt = performance.now();
    root.position.set(0, -0.055, -1.1);
    root.scale.setScalar(0.82);
    setFocusState("idle");
  }

  function closeBook() {
    if (!book) return;
    save();
    visible = false;
    root.visible = false;
    const finished = book;
    book = null;
    onClose?.(finished);
  }

  function setFocusState(mode) {
    const tex = focusTextures[mode] || focusTextures.idle;
    focus.material.map = tex;
    focus.material.needsUpdate = true;
    focus.position.y = -0.262;
    focus.scale.setScalar(focus.userData.pick.hovered ? 1.09 : 1);
  }

  function update(dt, t) {
    if (!visible) return;
    const opening = Math.min(1, (performance.now() - openedAt) / 320);
    if (opening < 1) {
      const e = 1 - Math.pow(1 - opening, 3);
      root.position.z = -1.1 + e * 0.3;
      root.scale.setScalar(0.82 + e * 0.18);
    } else {
      root.position.z = -0.8;
      root.scale.setScalar(1);
    }
    if (turnAnim < 1) {
      turnAnim = Math.min(1, turnAnim + dt * 4.2);
      const p = Math.sin(turnAnim * Math.PI);
      leftPage.rotation.y = 0.055 + turnDir * p * 0.05;
      rightPage.rotation.y = -0.055 + turnDir * p * 0.05;
      if (turnAnim >= 1) {
        leftPage.rotation.y = 0.055;
        rightPage.rotation.y = -0.055;
      }
    }
    const bob = Math.sin(t * 1.3) * 0.004 + Math.sin(t * 2.7) * 0.0015;
    root.position.y = -0.055 + bob;
    root.rotation.z = Math.sin(t * 0.7) * 0.004;
  }

  function isOpen() {
    return visible;
  }

  return {
    root,
    targets,
    open,
    close: closeBook,
    update,
    setFocusState,
    isOpen,
    get bookId() {
      return book?.id ?? null;
    },
    get spread() {
      return spread;
    },
    turnPage: (dir) => turn(dir),
  };
}
