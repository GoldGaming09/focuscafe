import * as THREE from "../../vendor/three.module.js";
import {
  woodTexture,
  plasterTexture,
  panelTexture,
  rugTexture,
  windowTexture,
  radialGlowTexture,
  steamTexture,
  chalkboardTexture,
  posterTexture,
  signTexture,
} from "../lib/textures.js";

const ROOM = {
  x: 3.8,
  front: -3.2,
  back: 4.2,
  height: 3.3,
};

export function buildRoom(scene) {
  const group = new THREE.Group();
  group.name = "room";
  scene.add(group);

  const updaters = [];
  const M = {
    floor: new THREE.MeshStandardMaterial({
      map: woodTexture(),
      roughness: 0.78,
      metalness: 0.03,
    }),
    wall: new THREE.MeshStandardMaterial({
      map: plasterTexture("#e3d3b8"),
      roughness: 0.95,
    }),
    wainscot: new THREE.MeshStandardMaterial({
      map: panelTexture("#33453c"),
      roughness: 0.8,
    }),
    darkWood: new THREE.MeshStandardMaterial({
      color: 0x4a2f20,
      roughness: 0.62,
      metalness: 0.05,
    }),
    wood: new THREE.MeshStandardMaterial({
      color: 0x8a5f3c,
      roughness: 0.66,
      metalness: 0.03,
    }),
    brass: new THREE.MeshStandardMaterial({
      color: 0xc39a5c,
      roughness: 0.32,
      metalness: 0.85,
    }),
    iron: new THREE.MeshStandardMaterial({
      color: 0x2b2a28,
      roughness: 0.45,
      metalness: 0.6,
    }),
    cream: new THREE.MeshStandardMaterial({ color: 0xf0e2c8, roughness: 0.9 }),
    cloth: new THREE.MeshStandardMaterial({ color: 0x6d3f35, roughness: 1 }),
    green: new THREE.MeshStandardMaterial({ color: 0x415c3f, roughness: 0.9 }),
    leaf: new THREE.MeshStandardMaterial({ color: 0x3c6746, roughness: 0.75 }),
    leaf2: new THREE.MeshStandardMaterial({ color: 0x4d7a4f, roughness: 0.75 }),
    terracotta: new THREE.MeshStandardMaterial({ color: 0xa9633f, roughness: 0.85 }),
  };
  M.floor.map.wrapS = M.floor.map.wrapT = THREE.RepeatWrapping;
  M.floor.map.repeat.set(2.6, 2.6);

  const add = (mesh, { cast = false, receive = false } = {}) => {
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    group.add(mesh);
    return mesh;
  };

  const box = (w, h, d, mat, x, y, z, opts) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    return add(m, opts);
  };

  /* ---------------------------------------------------------------- shell */
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 7.4), M.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 0.5);
  add(floor, { receive: true });

  const ceil = new THREE.Mesh(
    new THREE.PlaneGeometry(7.6, 7.4),
    new THREE.MeshStandardMaterial({ color: 0x2a1e17, roughness: 1 })
  );
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, ROOM.height, 0.5);
  add(ceil);

  // walls
  const wallGeo = new THREE.PlaneGeometry(7.6, ROOM.height);
  const front = new THREE.Mesh(wallGeo, M.wall);
  front.position.set(0, ROOM.height / 2, ROOM.front);
  add(front, { receive: true });

  const back = new THREE.Mesh(wallGeo, M.wall);
  back.position.set(0, ROOM.height / 2, ROOM.back);
  back.rotation.y = Math.PI;
  add(back, { receive: true });

  const sideGeo = new THREE.PlaneGeometry(7.4, ROOM.height);
  const left = new THREE.Mesh(sideGeo, M.wall);
  left.position.set(-ROOM.x, ROOM.height / 2, 0.5);
  left.rotation.y = Math.PI / 2;
  add(left, { receive: true });

  const right = new THREE.Mesh(sideGeo, M.wall);
  right.position.set(ROOM.x, ROOM.height / 2, 0.5);
  right.rotation.y = -Math.PI / 2;
  add(right, { receive: true });

  // wainscot + chair rail
  box(7.6, 0.92, 0.05, M.wainscot, 0, 0.46, ROOM.front + 0.04, { receive: true });
  box(7.6, 0.92, 0.05, M.wainscot, 0, 0.46, ROOM.back - 0.04, { receive: true });
  box(0.05, 0.92, 7.4, M.wainscot, -ROOM.x + 0.04, 0.46, 0.5, { receive: true });
  box(0.05, 0.92, 7.4, M.wainscot, ROOM.x - 0.04, 0.46, 0.5, { receive: true });

  box(7.6, 0.055, 0.07, M.darkWood, 0, 0.95, ROOM.front + 0.05);
  box(7.6, 0.055, 0.07, M.darkWood, 0, 0.95, ROOM.back - 0.05);
  box(0.07, 0.055, 7.4, M.darkWood, -ROOM.x + 0.05, 0.95, 0.5);
  box(0.07, 0.055, 7.4, M.darkWood, ROOM.x - 0.05, 0.95, 0.5);

  // ceiling beams
  for (const z of [-2.4, -0.5, 1.4, 3.3]) {
    box(7.6, 0.16, 0.18, M.darkWood, 0, ROOM.height - 0.08, z);
  }

  /* ---------------------------------------------------------------- lights */
  const hemi = new THREE.HemisphereLight(0xffe2bd, 0x2a1c14, 0.62);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffd6a0, 2.6);
  sun.position.set(6.4, 4.6, -0.4);
  sun.target.position.set(-0.6, 0.4, -1.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -6;
  sun.shadow.camera.right = 6;
  sun.shadow.camera.top = 6;
  sun.shadow.camera.bottom = -6;
  sun.shadow.camera.near = 0.5;
  sun.shadow.camera.far = 18;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);
  scene.add(sun.target);

  const fill = new THREE.PointLight(0xffc98f, 5, 9, 2);
  fill.position.set(0, 2.4, 0.4);
  scene.add(fill);

  /* ---------------------------------------------------------------- window */
  const win = new THREE.Mesh(
    new THREE.PlaneGeometry(2.15, 1.72),
    new THREE.MeshBasicMaterial({ map: windowTexture(), toneMapped: false })
  );
  win.position.set(ROOM.x - 0.015, 1.83, -0.6);
  win.rotation.y = -Math.PI / 2;
  add(win);

  const frame = M.darkWood;
  box(0.14, 0.09, 2.32, frame, ROOM.x - 0.075, 2.72, -0.6);
  box(0.14, 0.09, 2.32, frame, ROOM.x - 0.075, 0.94, -0.6);
  box(0.14, 1.87, 0.09, frame, ROOM.x - 0.075, 1.83, -1.74);
  box(0.14, 1.87, 0.09, frame, ROOM.x - 0.075, 1.83, 0.54);
  box(0.1, 1.72, 0.05, frame, ROOM.x - 0.06, 1.83, -1.2);
  box(0.1, 1.72, 0.05, frame, ROOM.x - 0.06, 1.83, -0.6);
  box(0.1, 1.72, 0.05, frame, ROOM.x - 0.06, 1.83, 0.0);
  box(0.1, 0.05, 2.15, frame, ROOM.x - 0.06, 1.83, -0.6);
  box(0.3, 0.07, 2.5, M.darkWood, ROOM.x - 0.16, 0.9, -0.6);

  // curtains
  const curtain = (z) => {
    const c = box(0.1, 2.0, 0.42, M.cloth, ROOM.x - 0.16, 1.85, z);
    c.geometry.translate(0, 0, 0);
    return c;
  };
  curtain(-1.95);
  curtain(0.78);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 2.9, 12), M.brass);
  rod.rotation.x = Math.PI / 2;
  rod.position.set(ROOM.x - 0.16, 2.94, -0.58);
  add(rod);

  // soft glow around the window
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: radialGlowTexture(128, "255, 224, 176"),
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })
  );
  glow.scale.set(4.2, 3.4, 1);
  glow.position.set(ROOM.x - 0.35, 1.9, -0.6);
  add(glow);

  /* ------------------------------------------------------------- bookshelf */

  /* --------------------------------------------------------------- counter */
  const counter = new THREE.Group();
  counter.position.set(-3.42, 0, -0.15);
  group.add(counter);

  const cBase = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.02, 2.9), M.darkWood);
  cBase.position.y = 0.51;
  cBase.castShadow = true;
  cBase.receiveShadow = true;
  counter.add(cBase);

  const cTop = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.07, 3.02), M.wood);
  cTop.position.y = 1.05;
  cTop.castShadow = true;
  counter.add(cTop);

  // vertical panelling on the counter front
  for (let i = 0; i < 7; i++) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.72, 0.34), M.wood);
    p.position.set(0.36, 0.52, -1.2 + i * 0.42);
    counter.add(p);
  }

  // espresso machine
  const machine = new THREE.Group();
  machine.position.set(0.02, 1.08, -0.95);
  counter.add(machine);
  const mBody = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.36, 0.5), M.iron);
  mBody.position.y = 0.18;
  mBody.castShadow = true;
  machine.add(mBody);
  const mTop = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.52), M.brass);
  mTop.position.y = 0.38;
  machine.add(mTop);
  for (const dz of [-0.14, 0.14]) {
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 12), M.brass);
    head.position.set(0.2, 0.12, dz);
    head.rotation.z = Math.PI / 2;
    machine.add(head);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.05, 12), M.cream);
    cup.position.set(0.25, 0.03, dz);
    machine.add(cup);
  }
  const gauge = new THREE.Mesh(new THREE.CircleGeometry(0.038, 16), M.cream);
  gauge.position.set(0.225, 0.24, 0.1);
  gauge.rotation.y = Math.PI / 2;
  machine.add(gauge);

  // cups, jars, kettle
  for (let i = 0; i < 5; i++) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.034, 0.07, 14), M.cream);
    cup.position.set(-0.1 + (i % 2) * 0.12, 1.12, 0.42 + Math.floor(i / 2) * 0.16);
    cup.castShadow = true;
    counter.add(cup);
  }
  for (let i = 0; i < 3; i++) {
    const jar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.07, 0.19, 14),
      new THREE.MeshStandardMaterial({
        color: 0x6e5136,
        roughness: 0.35,
        metalness: 0.15,
      })
    );
    jar.position.set(0.02, 1.18, 1.05 - i * 0.24);
    counter.add(jar);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.025, 14), M.brass);
    lid.position.set(0.02, 1.29, 1.05 - i * 0.24);
    counter.add(lid);
  }

  // menu board on the left wall
  const menu = new THREE.Mesh(
    new THREE.PlaneGeometry(1.42, 0.92),
    new THREE.MeshStandardMaterial({
      map: chalkboardTexture(760, 520, "THE MENU", [
        "filter ................ 3",
        "flat white ............ 4",
        "cardamom bun .......... 3",
        "quiet hour ............ free",
      ]),
      roughness: 0.92,
    })
  );
  menu.position.set(-ROOM.x + 0.04, 2.02, -0.2);
  menu.rotation.y = Math.PI / 2;
  add(menu);
  box(0.06, 1.02, 1.52, M.darkWood, -ROOM.x + 0.02, 2.02, -0.2);

  /* ---------------------------------------------------------------- tables */
  const table = (x, z, r = 0.46) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    group.add(g);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.055, 40), M.wood);
    top.position.y = 0.72;
    top.castShadow = true;
    top.receiveShadow = true;
    g.add(top);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.012, r + 0.012, 0.02, 40), M.darkWood);
    rim.position.y = 0.69;
    g.add(rim);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.065, 0.66, 16), M.iron);
    stem.position.y = 0.36;
    stem.castShadow = true;
    g.add(stem);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.045, 28), M.iron);
    base.position.y = 0.03;
    g.add(base);
    return g;
  };

  table(0, -0.95, 0.46);
  table(2.32, 1.05, 0.4);

  const chair = (x, z, rot) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rot;
    group.add(g);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.07, 0.44), M.wood);
    seat.position.y = 0.46;
    seat.castShadow = true;
    g.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.5, 0.06), M.wood);
    back.position.set(0, 0.74, 0.19);
    back.rotation.x = -0.08;
    back.castShadow = true;
    g.add(back);
    for (const [lx, lz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.46, 8), M.iron);
      leg.position.set(lx, 0.23, lz);
      g.add(leg);
    }
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.045, 0.38), M.cloth);
    pad.position.y = 0.51;
    g.add(pad);
    return g;
  };

  chair(0, 0.52, Math.PI);
  chair(2.32, 1.72, Math.PI);
  chair(1.62, 0.86, -Math.PI * 0.62);

  // rug
  const rug = new THREE.Mesh(
    new THREE.CircleGeometry(1.62, 56),
    new THREE.MeshStandardMaterial({ map: rugTexture(), roughness: 1 })
  );
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0, 0.012, -0.72);
  rug.receiveShadow = true;
  add(rug);

  /* ---------------------------------------------------------------- coffee */
  const cupGroup = new THREE.Group();
  cupGroup.position.set(-0.23, 0.748, -1.03);
  group.add(cupGroup);
  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.07, 0.012, 24), M.cream);
  cupGroup.add(saucer);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.038, 0.07, 24), M.cream);
  cup.position.y = 0.04;
  cup.castShadow = true;
  cupGroup.add(cup);
  const coffee = new THREE.Mesh(
    new THREE.CircleGeometry(0.042, 24),
    new THREE.MeshStandardMaterial({ color: 0x2b170d, roughness: 0.25 })
  );
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.y = 0.075;
  cupGroup.add(coffee);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.008, 8, 16, Math.PI * 1.4), M.cream);
  handle.position.set(0.055, 0.045, 0);
  handle.rotation.y = Math.PI / 2;
  cupGroup.add(handle);

  const steamTex = steamTexture();
  const steam = [];
  for (let i = 0; i < 9; i++) {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: steamTex,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
        toneMapped: false,
      })
    );
    s.userData.phase = Math.random();
    s.userData.offset = Math.random() * Math.PI * 2;
    s.scale.setScalar(0.06);
    s.position.set(-0.23, 0.8, -1.03);
    group.add(s);
    steam.push(s);
  }
  updaters.push((dt, t) => {
    for (const s of steam) {
      const p = (t * 0.16 + s.userData.phase) % 1;
      const ph = s.userData.offset;
      s.position.x = -0.23 + Math.sin(p * 5 + ph) * 0.018;
      s.position.z = -1.03 + Math.cos(p * 4 + ph) * 0.018;
      s.position.y = 0.82 + p * 0.34;
      s.material.opacity = Math.sin(p * Math.PI) * 0.28;
      s.scale.setScalar(0.045 + p * 0.075);
    }
  });

  /* ------------------------------------------------------------- pendants */
  const pendant = (x, z, castShadow) => {
    const shade = new THREE.Mesh(
      new THREE.ConeGeometry(0.2, 0.18, 28, 1, true),
      new THREE.MeshStandardMaterial({
        color: 0x2c332f,
        roughness: 0.42,
        metalness: 0.55,
        side: THREE.DoubleSide,
      })
    );
    shade.position.set(x, 2.52, z);
    add(shade, { cast: castShadow });

    const inner = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false })
    );
    inner.position.set(x, 2.46, z);
    add(inner);

    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.68, 6), M.iron);
    cord.position.set(x, 2.94, z);
    add(cord);

    const light = new THREE.PointLight(0xffc182, 9, 7, 2);
    light.position.set(x, 2.4, z);
    light.castShadow = castShadow;
    if (castShadow) {
      light.shadow.mapSize.set(1024, 1024);
      light.shadow.bias = -0.004;
    }
    scene.add(light);

    const phase = Math.random() * 10;
    updaters.push((dt, t) => {
      light.intensity = 9 * (0.96 + Math.sin(t * 2.1 + phase) * 0.025 + Math.sin(t * 9.7 + phase) * 0.01);
    });
  };
  pendant(0, -1.05, true);
  pendant(2.32, 1.05, false);

  /* --------------------------------------------------------------- plants */
  const plant = (x, z, scale = 1) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.scale.setScalar(scale);
    group.add(g);

    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.3, 18), M.terracotta);
    pot.position.y = 0.15;
    pot.castShadow = true;
    g.add(pot);
    const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.02, 18), M.darkWood);
    soil.position.y = 0.295;
    g.add(soil);

    const stems = 9;
    for (let i = 0; i < stems; i++) {
      const a = (i / stems) * Math.PI * 2 + i * 0.7;
      const lean = 0.12 + (i % 3) * 0.1;
      const h = 0.5 + (i % 4) * 0.16;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, h, 6), M.leaf);
      stem.position.set(Math.cos(a) * lean * 0.5, 0.28 + h / 2, Math.sin(a) * lean * 0.5);
      stem.rotation.z = Math.cos(a) * 0.22;
      stem.rotation.x = Math.sin(a) * 0.22;
      g.add(stem);

      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), i % 2 ? M.leaf : M.leaf2);
      leaf.scale.set(0.55, 1.25, 0.16);
      leaf.position.set(
        Math.cos(a) * (lean + 0.06),
        0.4 + h,
        Math.sin(a) * (lean + 0.06)
      );
      leaf.rotation.y = -a;
      leaf.rotation.x = 0.5;
      leaf.castShadow = true;
      g.add(leaf);
    }
    return g;
  };
  plant(3.05, -2.5, 1.05);
  plant(-3.15, 2.55, 0.85);
  plant(3.1, 2.9, 0.7);

  // small plant on the counter
  const smallPot = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.055, 0.12, 12), M.terracotta);
  smallPot.position.set(-3.3, 1.14, 1.6);
  group.add(smallPot);
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05;
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), M.leaf2);
    l.scale.set(0.6, 1.4, 0.5);
    l.position.set(-3.3 + Math.cos(a) * 0.04, 1.27, 1.6 + Math.sin(a) * 0.04);
    l.rotation.z = Math.cos(a) * 0.7;
    l.rotation.x = Math.sin(a) * 0.7;
    group.add(l);
  }

  /* ------------------------------------------------------------ wall decor */
  const poster = new THREE.Mesh(
    new THREE.PlaneGeometry(0.6, 0.82),
    new THREE.MeshStandardMaterial({ map: posterTexture(), roughness: 0.9 })
  );
  poster.position.set(-2.3, 1.72, ROOM.front + 0.045);
  add(poster);
  box(0.68, 0.9, 0.035, M.darkWood, -2.3, 1.72, ROOM.front + 0.03);

  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(1.7, 0.42),
    new THREE.MeshBasicMaterial({ map: signTexture("THE QUIET LIBRARY", "BOOKS · COFFEE · TIME"), transparent: true, toneMapped: false })
  );
  sign.position.set(0, 2.94, ROOM.front + 0.05);
  add(sign);

  // wall clock (static but tells a nice 10:10)
  const clockFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.19, 32),
    new THREE.MeshStandardMaterial({ color: 0xf1e4cb, roughness: 0.8 })
  );
  clockFace.position.set(2.3, 2.4, ROOM.front + 0.045);
  add(clockFace);
  const rimRing = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.012, 8, 40), M.brass);
  rimRing.position.copy(clockFace.position);
  add(rimRing);
  const hand = (len, ang, width) => {
    const h = new THREE.Mesh(new THREE.BoxGeometry(width, len, 0.006), M.iron);
    h.position.set(2.3, 2.4, ROOM.front + 0.05);
    h.position.x += Math.sin(ang) * len * 0.5;
    h.position.y += Math.cos(ang) * len * 0.5;
    h.rotation.z = -ang;
    add(h);
  };
  hand(0.11, 0.55, 0.012);
  hand(0.155, 1.9, 0.008);

  /* ------------------------------------------------------------------ dust */
  const dustCount = 260;
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(dustCount * 3);
  const dustBase = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    const i3 = i * 3;
    dustPos[i3] = 0.4 + Math.random() * 3.0;
    dustPos[i3 + 1] = 0.6 + Math.random() * 2.2;
    dustPos[i3 + 2] = -2.3 + Math.random() * 4.0;
    dustBase.set(dustPos.subarray(i3, i3 + 3), i3);
  }
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    size: 0.014,
    map: radialGlowTexture(64, "255, 232, 196"),
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
    toneMapped: false,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  group.add(dust);
  updaters.push((dt, t) => {
    const pos = dustGeo.attributes.position.array;
    for (let i = 0; i < dustCount; i++) {
      const i3 = i * 3;
      const bx = dustBase[i3];
      const by = dustBase[i3 + 1];
      const bz = dustBase[i3 + 2];
      pos[i3] = bx + Math.sin(t * 0.16 + i * 1.7) * 0.09;
      pos[i3 + 1] = 0.55 + ((by - 0.55 + t * 0.028 + i * 0.013) % 2.3);
      pos[i3 + 2] = bz + Math.cos(t * 0.13 + i * 0.9) * 0.07;
    }
    dustGeo.attributes.position.needsUpdate = true;
  });

  return {
    group,
    update(dt, t) {
      for (const fn of updaters) fn(dt, t);
    },
  };
}
