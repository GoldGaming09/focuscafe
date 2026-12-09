import * as THREE from "../vendor/three.module.js";
import { buildRoom } from "./world/room.js";
import { buildLibrary } from "./world/library.js";
import { createReader } from "./world/reader.js";
import { createFocusPanel } from "./world/focusPanel.js";
import { createTimer } from "./timer.js";
import { createInteraction } from "./interact.js";
import { initHUD } from "./ui/hud.js";
import { setAnisotropy } from "./lib/textures.js";
import {
  initAudio,
  setMuted,
  playClick,
  playChime,
  playPageTurn,
} from "./lib/audio.js";
import { state, addSession, setState } from "./state.js";

const params = new URLSearchParams(window.location.search);

/* ---------------------------------------------------------------- renderer */
const canvas = document.getElementById("scene");
let renderer;
try {
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
} catch (err) {
  showError("WebGL could not start on this device. " + err.message);
  throw err;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType("local-floor");
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;
setAnisotropy(renderer.capabilities.getMaxAnisotropy());

const scene = new THREE.Scene();
scene.background = new THREE.Color("#1b1310");
scene.fog = new THREE.FogExp2("#1b1310", 0.052);

const camera = new THREE.PerspectiveCamera(
  62,
  window.innerWidth / window.innerHeight,
  0.03,
  40
);
camera.position.set(0, 1.32, 2.35);

const rig = new THREE.Group();
rig.position.set(0, 0, 0.35);
rig.add(camera);
scene.add(rig);

/* ------------------------------------------------------------------ world */
const room = buildRoom(scene);

const reader = createReader({
  camera,
  onClose: () => {
    hud.setReading(false);
    library.refresh();
    hud.toast("Your place is saved.", 2200);
  },
  onFocusAction: () => toggleFocus(),
  onTurn: () => {
    playPageTurn();
    library.refresh();
  },
});

const library = buildLibrary({
  scene,
  onOpen: (bookId, page) => openBook(bookId, page),
});

const panel = createFocusPanel({
  camera,
  onActivate: () => toggleFocus(),
});

const timer = createTimer({
  onTick: (t) => {
    hud.setTimer(t);
    panel.set(t);
    reader.setFocusState(t.mode === "idle" ? "idle" : t.mode);
  },
  onComplete: (mins) => {
    addSession(mins);
    playChime();
    hud.toast(`${mins} minutes of quiet. That one counts.`, 6000);
    panel.set(timer.state);
    reader.setFocusState("done");
    const stamp = timer.state.completedAt;
    setTimeout(() => {
      if (timer.state.mode === "done" && timer.state.completedAt === stamp) {
        panel.set({ mode: "idle" });
        hud.clearTimer();
        reader.setFocusState("idle");
      }
    }, 8000);
  },
});

/* -------------------------------------------------------------------- HUD */
const hud = initHUD({
  onOpen: (bookId, page) => openBook(bookId, page),
  onEnter: () => enter(),
  onEnterVR: () => enterVR(),
  onSound: (enabled) => {
    setState({ sound: enabled });
    setMuted(!enabled);
    hud.setSound(enabled);
    if (enabled) hud.toast("Café ambience on.", 1800);
  },
  onDuration: (mins) => {
    setState({ duration: mins });
    hud.setDuration(mins);
    hud.toast(`Sessions set to ${mins} minutes.`, 1800);
  },
  onPauseResume: () => toggleFocus(),
  onStop: () => stopFocus(),
});

/* --------------------------------------------------------------- functions */
let entered = false;
let dollyStart = 0;
let errorShown = false;

function showError(message) {
  if (errorShown) return;
  errorShown = true;
  const box = document.getElementById("errors");
  if (!box) return;
  box.hidden = false;
  box.textContent = "Something went wrong: " + message;
}

function openBook(bookId, page) {
  hud.closePanel();
  reader.open(bookId, page);
  hud.setReading(true);
  reader.setFocusState(timer.state.mode === "idle" ? "idle" : timer.state.mode);
}

function toggleFocus() {
  initAudio();
  const mode = timer.state.mode;
  if (mode === "running") {
    timer.pause();
    hud.toast("Paused. The café will wait.", 1800);
  } else if (mode === "paused") {
    timer.resume();
    hud.toast("Back to it.", 1400);
  } else {
    timer.start(state.duration);
    hud.toast(`${state.duration} minutes. One book, one timer, one window.`, 3200);
  }
  panel.set(timer.state);
}

function stopFocus() {
  timer.stop();
  panel.set({ mode: "idle" });
  hud.clearTimer();
  reader.setFocusState("idle");
  hud.toast("Session ended. Nothing lost.", 2200);
}

function enter() {
  if (entered) return;
  entered = true;
  hud.hideIntro();
  document.body.classList.add("is-live");
  initAudio();
  setMuted(!state.sound);
  hud.setSound(state.sound);
  if (!renderer.xr.isPresenting) {
    camera.position.z = 2.35;
    dollyStart = performance.now();
  }
  if (params.has("auto")) {
    camera.position.z = 0;
    dollyStart = 0;
  }
}

async function enterVR() {
  if (!navigator.xr) {
    const message =
      "No WebXR here. The room still works on desktop — drag to look around, click a book to read.";
    hud.note(message);
    hud.toast(message, 4600);
    return;
  }
  let supported = false;
  try {
    supported = await navigator.xr.isSessionSupported("immersive-vr");
  } catch {
    supported = false;
  }
  if (!supported) {
    const message =
      "This browser has no VR headset attached. Try the Quest browser or a PC headset — or enter the flat café instead.";
    hud.note(message);
    hud.toast(message, 4600);
    return;
  }
  try {
    const session = await navigator.xr.requestSession("immersive-vr", {
      optionalFeatures: ["local-floor", "bounded-floor", "hand-tracking"],
    });
    await renderer.xr.setSession(session);
    enter();
    initAudio();
    setMuted(!state.sound);
  } catch (err) {
    console.warn(err);
    const message = "Could not start the VR session. Check the headset and try again.";
    hud.note(message);
    hud.toast(message, 3600);
  }
}

function handleHover(pick) {
  if (hovered === pick) return;
  if (hovered && hovered.onHover) hovered.onHover(false);
  hovered = pick;
  if (!pick) {
    library.hideCard();
    canvas.style.cursor = "grab";
    return;
  }
  if (pick.onHover) pick.onHover(true);
  if (pick.bookId) library.setHovered(pick);
  else library.hideCard();
  canvas.style.cursor = "pointer";
}
let hovered = null;

function handleActivate(pick) {
  if (!pick) return;
  playClick();
  if (pick.onActivate) pick.onActivate();
  else if (pick.bookId) openBook(pick.bookId, pick.page);
}

/* ------------------------------------------------------------- interaction */
function getTargets() {
  const targets = library.targets.slice();
  if (reader.isOpen()) targets.push(...reader.targets);
  if (panel.mesh.visible) targets.push(panel.mesh);
  return targets;
}

const interaction = createInteraction({
  renderer,
  camera,
  rig,
  getTargets,
  onHover: handleHover,
  onActivate: handleActivate,
});

/* ------------------------------------------------------------------ input */
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (hud.isPanelOpen()) hud.closePanel();
    else if (reader.isOpen()) reader.close();
    return;
  }
  if (!reader.isOpen()) {
    if (e.key === "l" || e.key === "L") hud.togglePanel();
    return;
  }
  if (e.key === "ArrowRight" || e.key === " ") {
    e.preventDefault();
    reader.turnPage(1);
  } else if (e.key === "ArrowLeft") {
    reader.turnPage(-1);
  }
});

renderer.xr.addEventListener("sessionstart", () => {
  hud.setVR(true);
  enter();
  initAudio();
  setMuted(!state.sound);
});
renderer.xr.addEventListener("sessionend", () => {
  hud.setVR(false);
  hud.toast("Back to the flat room.", 2400);
});

/* --------------------------------------------------------------- animation */
let lastTime = 0;

renderer.setAnimationLoop((time) => {
  if (!lastTime) lastTime = time;
  const dt = Math.min(0.05, Math.max(0, (time - lastTime) / 1000));
  lastTime = time;
  const t = time / 1000;

  timer.update();

  if (dollyStart) {
    const p = Math.min(1, (time - dollyStart) / 1800);
    if (!renderer.xr.isPresenting) {
      const e = 1 - Math.pow(1 - p, 3);
      camera.position.z = 2.35 - e * 2.35;
    }
    if (p >= 1) dollyStart = 0;
  }

  room.update(dt, t);
  library.update(dt, t);
  reader.update(dt, t);
  panel.update(dt, t);
  interaction.updateXR();

  renderer.render(scene, camera);
});

/* ------------------------------------------------------------------- boot */
hud.setSound(state.sound);
window.__focusCafeBooted = true;
window.__cafe = {
  renderer,
  scene,
  camera,
  reader,
  library,
  timer,
  hud,
  room,
  panel,
  state,
  openBook,
  toggleFocus,
  enter,
};

if (params.has("auto")) {
  enter();
  setTimeout(() => {
    if (params.has("book")) {
      const page = params.has("page") ? Number(params.get("page")) : undefined;
      openBook(params.get("book"), page);
    }
    if (params.has("library")) hud.openPanel();
  }, 650);
}

window.addEventListener("error", (e) => {
  showError(e.message || "Unknown error");
});
window.addEventListener("unhandledrejection", (e) => {
  showError((e.reason && e.reason.message) || String(e.reason));
});
