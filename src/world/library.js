import * as THREE from "../../vendor/three.module.js";
import {
  spineTexture,
  coverTexture,
  pageTexture,
  hoverCardTexture,
} from "../lib/textures.js";
import {
  DECO_BOOKS,
  BOOKS,
  PLAN_BOOK,
  ALL_BOOKS,
  getBook,
} from "../data/content.js";
import { getProgress } from "../state.js";

const SHELF = {
  x: 0,
  z: -2.95,
  width: 2.7,
  height: 2.3,
  depth: 0.34,
  boardY: [0.2, 0.72, 1.24, 1.76],
  topY: 2.28,
};

function seeded(seed) {
  let s = seed % 233280;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

export function buildLibrary({ scene, onOpen }) {
  const group = new THREE.Group();
  group.name = "library";
  scene.add(group);

  const rand = seeded(2024);
  const targets = [];
  const progressBars = new Map();
  const pickTargets = new Map();
  const cardCache = new Map();

  const wood = new THREE.MeshStandardMaterial({ color: 0x4a2f20, roughness: 0.6 });
  const woodDark = new THREE.MeshStandardMaterial({ color: 0x352016, roughness: 0.7 });

  const add = (mesh, cast = false, receive = false) => {
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    group.add(mesh);
    return mesh;
  };

  /* -------------------------------------------------------------- carcass */
  const halfW = SHELF.width / 2;
  const sideGeo = new THREE.BoxGeometry(0.055, SHELF.height, SHELF.depth);
  for (const sx of [-halfW, halfW]) {
    const side = new THREE.Mesh(sideGeo, wood);
    side.position.set(SHELF.x + sx, SHELF.height / 2, SHELF.z);
    add(side, true);
  }
  const backPanel = new THREE.Mesh(
    new THREE.BoxGeometry(SHELF.width, SHELF.height, 0.02),
    new THREE.MeshStandardMaterial({ color: 0x3a2619, roughness: 0.85 })
  );
  backPanel.position.set(SHELF.x, SHELF.height / 2, SHELF.z - SHELF.depth / 2 + 0.01);
  add(backPanel);

  for (const y of SHELF.boardY) {
    const board = new THREE.Mesh(new THREE.BoxGeometry(SHELF.width, 0.03, SHELF.depth - 0.03), wood);
    board.position.set(SHELF.x, y, SHELF.z);
    add(board, true, true);
  }
  const top = new THREE.Mesh(new THREE.BoxGeometry(SHELF.width + 0.09, 0.05, SHELF.depth + 0.05), wood);
  top.position.set(SHELF.x, SHELF.topY, SHELF.z);
  add(top, true);
  const crown = new THREE.Mesh(new THREE.BoxGeometry(SHELF.width + 0.16, 0.07, SHELF.depth + 0.1), woodDark);
  crown.position.set(SHELF.x, SHELF.topY + 0.06, SHELF.z);
  add(crown);
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(SHELF.width + 0.06, 0.18, SHELF.depth + 0.03), woodDark);
  plinth.position.set(SHELF.x, 0.09, SHELF.z);
  add(plinth, true);

  // a soft reading glow so the spines read against the dark case
  const shelfLight = new THREE.PointLight(0xffc98f, 4.2, 4.4, 2);
  shelfLight.position.set(0, 1.65, SHELF.z + 0.95);
  group.add(shelfLight);

  /* ----------------------------------------------------------- hover card */
  const card = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: null,
      transparent: true,
      opacity: 0,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    })
  );
  card.scale.set(0.62, 0.172, 1);
  card.renderOrder = 20;
  card.visible = false;
  group.add(card);

  let hovered = null;
  let cardTarget = new THREE.Vector3();

  function showCard(pick) {
    if (!pick) {
      hideCard();
      return;
    }
    let tex = cardCache.get(pick.title);
    if (!tex) {
      tex = hoverCardTexture(pick.title, pick.subtitle || "");
      cardCache.set(pick.title, tex);
    }
    if (card.material.map !== tex) {
      card.material.map = tex;
      card.material.needsUpdate = true;
    }
    card.visible = true;
    cardTarget.copy(pick.anchor.getWorldPosition(new THREE.Vector3()));
    cardTarget.y += (pick.cardOffset ?? 0.22);
    cardTarget.z += 0.06;
  }

  function hideCard() {
    hovered = null;
    card.visible = false;
    card.material.opacity = 0;
  }

  /* ------------------------------------------------------------ deco pool */
  let decoIndex = 0;
  const decoTextureCache = new Map();
  function makeDeco() {
    const d = DECO_BOOKS[decoIndex % DECO_BOOKS.length];
    decoIndex += 1;
    const w = 0.055 + rand() * 0.055;
    const h = 0.21 + rand() * 0.065;
    let tex = decoTextureCache.get(d.title);
    if (!tex) {
      tex = spineTexture(
        { title: d.title, author: "", color: d.color, accent: "#e9c68a" },
        96,
        360
      );
      decoTextureCache.set(d.title, tex);
    }
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, 0.19),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 })
    );
    return { kind: "deco", w, h, mesh, angle: 0 };
  }

  /* ------------------------------------------------------------- books */
  const interactiveAll = BOOKS.map((b) => ({
    kind: "book",
    book: b,
    w: 0.092,
    h: 0.29,
  }));

  function makeInteractiveBook(item, x, bottomY) {
    const { book, w, h } = item;
    const depth = 0.215;
    const g = new THREE.Group();
    g.position.set(x, bottomY + h / 2, SHELF.z - 0.01);
    group.add(g);

    const tex = spineTexture(book, 160, 640);
    const sideMat = new THREE.MeshStandardMaterial({ color: book.color, roughness: 0.72, metalness: 0.03 });
    const spineMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.7,
      metalness: 0.02,
      emissive: new THREE.Color(book.accent || "#e9c68a"),
      emissiveIntensity: 0.07,
    });
    const paperMat = new THREE.MeshStandardMaterial({ color: 0xe8dcc4, roughness: 0.95 });
    const mats = [sideMat, sideMat, paperMat, paperMat, spineMat, sideMat];

    const bookMesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, depth), mats);
    bookMesh.castShadow = true;
    g.add(bookMesh);

    // progress strip on the spine
    const bar = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ color: 0xf0cd92, toneMapped: false, transparent: true, opacity: 0.9 })
    );
    bar.position.set(0, -h / 2 + 0.022, depth / 2 + 0.002);
    bar.scale.set(w * 0.66, 0.0075, 1);
    bar.userData.baseW = w * 0.66;
    g.add(bar);
    progressBars.set(book.id, bar);

    // invisible, generous hit target
    const hit = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 1.9, h * 1.12),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    hit.position.set(0, 0, depth / 2 + 0.012);
    hit.userData.pick = {
      bookId: book.id,
      page: getProgress(book.id),
      title: book.title,
      subtitle: `${book.author} · ${book.pages.length} pages`,
      anchor: g,
      cardOffset: h / 2 + 0.16,
    };
    g.add(hit);
    targets.push(hit);
    pickTargets.set(book.id, hit.userData.pick);

    g.userData.home = g.position.clone();
    g.userData.bookMesh = bookMesh;
    g.userData.spineMat = spineMat;
    g.userData.hovered = false;
    return g;
  }

  /* ---------------------------------------------------------- shelf rows */
  const interactiveGroups = new Map();

  function buildRow(shelfIndex, bookItems) {
    const bottomY = SHELF.boardY[shelfIndex] + 0.018;
    const items = [];
    const budget = 1.82;
    let used = bookItems.reduce((s, b) => s + b.w + 0.05, 0);

    while (used < budget && decoIndex < 120) {
      const d = makeDeco();
      if (used + d.w > budget) break;
      items.push(d);
      used += d.w + 0.006;
    }

    // splice interactive books into the row
    let k = 0;
    for (const b of bookItems) {
      const at = Math.min(
        items.length,
        Math.max(1, Math.round(items.length * (0.28 + k * 0.4)))
      );
      items.splice(at, 0, { ...b, gap: 0.03 });
      k += 1;
    }

    const gap = 0.006;
    const total = items.reduce((s, it) => s + it.w + gap + (it.gap || 0), -gap);
    let x = SHELF.x - total / 2;
    for (const it of items) {
      const center = x + it.w / 2;
      if (it.kind === "deco") {
        it.mesh.position.set(center, bottomY + it.h / 2, SHELF.z);
        add(it.mesh);
      } else {
        const g = makeInteractiveBook(it, center, bottomY);
        interactiveGroups.set(it.book.id, g);
      }
      x += it.w + gap + (it.gap || 0);
    }
  }

  // Two eye-level shelves carry the four readable books.
  buildRow(1, [interactiveAll[0], interactiveAll[2]]);
  buildRow(2, [interactiveAll[1], interactiveAll[3]]);
  buildRow(0, []);
  buildRow(3, []);

  // a couple of horizontal stacks to break the rhythm
  const stack = (x, y, count) => {
    let yy = y;
    for (let i = 0; i < count; i++) {
      const idx = (i * 7 + Math.round(x * 10)) % DECO_BOOKS.length;
      const d = DECO_BOOKS[idx < 0 ? idx + DECO_BOOKS.length : idx];
      const w = 0.21 + rand() * 0.05;
      const h = 0.035 + rand() * 0.012;
      const depth = 0.15 + rand() * 0.03;
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, depth),
        new THREE.MeshStandardMaterial({ color: d.color, roughness: 0.85 })
      );
      m.position.set(x + (rand() - 0.5) * 0.02, yy + h / 2, SHELF.z + 0.02);
      m.rotation.y = (rand() - 0.5) * 0.14;
      add(m, false, true);
      yy += h;
    }
  };
  stack(-0.86, 0.218, 4);
  stack(0.62, 1.798, 3);

  // small objects on the shelves: candle + tiny plant
  const candle = new THREE.Group();
  candle.position.set(1.02, 1.798, SHELF.z + 0.02);
  group.add(candle);
  const jar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.035, 0.09, 14),
    new THREE.MeshStandardMaterial({ color: 0xd9c39a, roughness: 0.4 })
  );
  jar.position.y = 0.045;
  candle.add(jar);
  const flame = new THREE.Mesh(
    new THREE.SphereGeometry(0.012, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xffd27a, toneMapped: false })
  );
  flame.position.y = 0.1;
  flame.scale.y = 1.6;
  candle.add(flame);
  const candleLight = new THREE.PointLight(0xffb86b, 0.7, 1.6, 2);
  candleLight.position.y = 0.12;
  candle.add(candleLight);

  // plant on top of the shelf
  const topPot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.07, 0.16, 14),
    new THREE.MeshStandardMaterial({ color: 0xa9633f, roughness: 0.85 })
  );
  topPot.position.set(-0.95, SHELF.topY + 0.13, SHELF.z);
  add(topPot, true);
  for (let i = 0; i < 8; i++) {
    const a = i * 0.9;
    const leaf = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 8, 6),
      new THREE.MeshStandardMaterial({ color: i % 2 ? 0x3c6746 : 0x4d7a4f, roughness: 0.8 })
    );
    leaf.scale.set(0.5, 1.4, 0.35);
    leaf.position.set(
      -0.95 + Math.cos(a) * 0.09,
      SHELF.topY + 0.24 + Math.sin(i * 1.7) * 0.05,
      SHELF.z + Math.sin(a) * 0.06
    );
    leaf.rotation.z = Math.cos(a) * 0.6;
    add(leaf, true);
  }

  /* ------------------------------------------------------------ welcome */
  const welcomeBook = getBook("welcome");
  const welcome = new THREE.Group();
  welcome.position.set(0.12, 0.85, -0.97);
  welcome.rotation.x = 0.88;
  welcome.rotation.y = -0.16;
  group.add(welcome);

  const wCover = new THREE.Mesh(
    new THREE.BoxGeometry(0.235, 0.032, 0.325),
    [
      new THREE.MeshStandardMaterial({ color: welcomeBook.color, roughness: 0.72 }),
      new THREE.MeshStandardMaterial({ color: welcomeBook.color, roughness: 0.72 }),
      new THREE.MeshStandardMaterial({ map: coverTexture(welcomeBook), roughness: 0.7 }),
      new THREE.MeshStandardMaterial({ color: 0x2c2018, roughness: 0.9 }),
      new THREE.MeshStandardMaterial({ color: 0xe8dcc4, roughness: 0.95 }),
      new THREE.MeshStandardMaterial({ color: welcomeBook.color, roughness: 0.72 }),
    ]
  );
  wCover.castShadow = true;
  welcome.add(wCover);

  const wHit = new THREE.Mesh(
    new THREE.PlaneGeometry(0.27, 0.36),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  wHit.position.z = 0.17;
  wHit.userData.pick = {
    bookId: welcomeBook.id,
    page: getProgress(welcomeBook.id),
    title: welcomeBook.title,
    subtitle: "Start here · 2 pages",
    anchor: welcome,
    cardOffset: 0.31,
  };
  welcome.add(wHit);
  targets.push(wHit);
  pickTargets.set(welcomeBook.id, wHit.userData.pick);

  // a little stand under the welcome book
  const stand = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.02, 0.06),
    new THREE.MeshStandardMaterial({ color: 0x2c2018, roughness: 0.8 })
  );
  stand.position.set(0.12, 0.767, -0.93);
  stand.rotation.x = 0.2;
  add(stand);

  /* ---------------------------------------------------------- syllabus */
  const plan = getBook("today-plan");
  const frame = new THREE.Group();
  frame.position.set(2.02, 1.62, -3.17);
  group.add(frame);

  const frameBack = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 1.06, 0.045),
    new THREE.MeshStandardMaterial({ color: 0x3a2619, roughness: 0.6 })
  );
  frameBack.castShadow = true;
  frame.add(frameBack);

  const planTex = pageTexture(PLAN_BOOK, 0, "right");
  const sheet = new THREE.Mesh(
    new THREE.PlaneGeometry(0.7, 0.94),
    new THREE.MeshBasicMaterial({ map: planTex, toneMapped: false })
  );
  sheet.position.z = 0.025;
  frame.add(sheet);

  const planHit = new THREE.Mesh(
    new THREE.PlaneGeometry(0.82, 1.1),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  planHit.position.z = 0.06;
  planHit.userData.pick = {
    bookId: plan.id,
    page: getProgress(plan.id),
    title: plan.title,
    subtitle: "The hour, gently structured",
    anchor: frame,
    cardOffset: 0.68,
  };
  frame.add(planHit);
  targets.push(planHit);
  pickTargets.set(plan.id, planHit.userData.pick);

  // small brass label under the frame
  /* ------------------------------------------------------------ progress */
  function refresh() {
    for (const [bookId, bar] of progressBars) {
      const book = ALL_BOOKS.find((b) => b.id === bookId);
      if (!book) continue;
      const page = getProgress(bookId);
      const pct = Math.min(1, page / book.pages.length);
      const baseW = bar.userData.baseW ?? 0.061;
      bar.scale.x = Math.max(0.001, baseW * pct);
    }
    // picks are long-lived; keep their resume page in step with the shelf
    for (const [bookId, pick] of pickTargets) {
      pick.page = getProgress(bookId);
    }
  }
  refresh();

  /* -------------------------------------------------------------- update */
  const tmp = new THREE.Vector3();
  function update(dt, t) {
    if (card.visible) {
      card.material.opacity = Math.min(1, card.material.opacity + dt * 8);
      card.position.lerp(tmp.copy(cardTarget).add(new THREE.Vector3(0, Math.sin(t * 1.6) * 0.005, 0)), Math.min(1, dt * 14));
    }
    for (const g of interactiveGroups.values()) {
      const home = g.userData.home;
      const hov = g.userData.hovered;
      g.position.z += ((hov ? home.z + 0.05 : home.z) - g.position.z) * Math.min(1, dt * 12);
      g.userData.spineMat.emissiveIntensity +=
        ((hov ? 0.3 : 0.07) - g.userData.spineMat.emissiveIntensity) * Math.min(1, dt * 10);
    }
    if (hovered) {
      const p = hovered.anchor.getWorldPosition(tmp);
      cardTarget.copy(p);
      cardTarget.y += hovered.cardOffset ?? 0.22;
      cardTarget.z += 0.06;
    }
    // candle flicker
    candleLight.intensity = 0.62 + Math.sin(t * 7.3) * 0.08 + Math.sin(t * 13.1) * 0.04;
  }

  return {
    group,
    targets,
    update,
    showCard,
    hideCard,
    setHovered(pick) {
      hovered = pick;
      for (const g of interactiveGroups.values()) g.userData.hovered = false;
      if (pick && pick.anchor && pick.anchor.userData && pick.anchor.userData.home) {
        pick.anchor.userData.hovered = true;
      }
      showCard(pick);
    },
    refresh,
  };
}
