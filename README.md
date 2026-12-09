# Focus Café

A small VR study room you can walk into. Four short books, one syllabus, a café
that never quite goes silent, and a timer that keeps its promise. Built as a
working prototype: no build step, no account, no external assets.

![WebXR](https://img.shields.io/badge/WebXR-ready-e9c68a) ![No build](https://img.shields.io/badge/build-none-b8a58c)

---

## Run it

You need Python 3 (already on this machine). Node.js is **not** required.

1. Double-click **`serve.cmd`**, or run:

   ```bat
   cd C:\Users\yoyoy\vr-study-cafe
   python -m http.server 8123 --bind 127.0.0.1
   ```

2. Open <http://127.0.0.1:8123> in Chrome, Edge, or Firefox.

> Open the page over HTTP, not by double-clicking `index.html`. ES modules and
> WebGL need a server; `file://` will show a friendly error instead of a black
> screen.

### In a headset

WebXR needs a **secure context**. `http://localhost` counts as secure, so the
easiest path with a Quest is USB:

```bat
adb reverse tcp:8123 tcp:8123
```

Then open `http://localhost:8123` in the headset browser and press **Enter in
VR**. For a headset on the same Wi-Fi you will need an HTTPS tunnel or a local
certificate — plain LAN HTTP is blocked by the browser, by design.

---

## What is in the room

| | |
| --- | --- |
| **The Quiet Hour** | On attention, interruptions, and the cost of a broken minute. |
| **Algorithms of Calm** | Why the feed is not a room, and how to build a quieter one. |
| **Slow Mornings** | Small, repeatable ways to start the day before the world arrives. |
| **The Art of Noticing** | Attention as a practice, not a productivity trick. |
| **Today's Syllabus** | A one-hour plan on the wall: 25 minutes, a break, 25 minutes, a review. |
| **How This Room Works** | A two-page welcome on the table, in case you sit down first. |

Each of the four books is five original pages with a running head, chapter opener,
and pull quotes. Your place is stored in `localStorage` and restored the next
time you open the book. The six entries (welcome, four books, syllabus) are also
listed in the DOM **Library** drawer (press **L**), which works with a mouse,
keyboard, or touch.

### The focus mechanic

- Pick a session length: **15**, **25** (default), or **50** minutes.
- Start it from the book (**Start Focus**) or from the floating timer pill.
- The timer is real wall-clock time: pause it, resume it, end it early.
- When it finishes you get a chime, a quiet line of encouragement, and the
  session is counted in the Library footer.
- Café ambience (brown-noise room tone, cup clinks, page turns, completion
  chime) is synthesised with WebAudio. It starts on your first interaction, as
  browsers require.

---

## Controls

| Action | Desktop | VR |
| --- | --- | --- |
| Look around | Drag | Move your head |
| Open a book | Click its spine / the welcome book / the syllabus frame | Point + trigger |
| Turn pages | `←` `→` or `Space`, or the arrows in the book | Point + trigger |
| Close a book | `Esc` or the × in the book | Point + trigger |
| Library drawer | `L` or the Library button | DOM panel is hidden in VR; use the shelf |
| Start / pause focus | The book's focus button or the timer pill | The book's focus button |

The book is head-locked: it stays in front of you while you look around, so you
can glance at the room and come back to the page.

---

## How it is built

```
vr-study-cafe/
├─ index.html            HTML shell, intro overlay, HUD, error fallback
├─ styles.css            warm café palette, panels, responsive layout
├─ serve.cmd             one-click local server
├─ src/
│  ├─ main.js            renderer, scene wiring, input, boot
│  ├─ state.js           localStorage persistence
│  ├─ timer.js           wall-clock session timer
│  ├─ interact.js        mouse drag + raycast, XR controller rays
│  ├─ data/content.js    all original book text and the syllabus
│  ├─ lib/textures.js    procedural canvas textures (wood, paper, covers…)
│  ├─ lib/audio.js       procedural WebAudio ambience and SFX
│  ├─ ui/hud.js          DOM HUD, intro, library drawer, toasts
│  └─ world/
│     ├─ room.js         café shell, lights, window, counter, tables, plants
│     ├─ library.js      bookshelf, interactive books, hover cards, syllabus frame
│     ├─ reader.js       head-locked open book, page spread, 3D buttons
│     └─ focusPanel.js   floating 3D timer
├─ vendor/               Three.js r187, vendored for offline use
└─ tools/                headless Chrome smoke tests (development only)
```

- **Three.js r187** is vendored in `vendor/` (ES modules, no import map, no CDN).
- **Every texture is drawn on a `<canvas>` at runtime**: wood grain, plaster,
  rug weave, window dusk, chalkboard menu, book covers and spines, page paper.
  There are no image or font files, so the room works offline.
- **Every sound is synthesised**; there are no audio files.
- Rendering is a single `WebGLRenderer` with `ACESFilmicToneMapping`,
  `PCFShadowMap`, and ~17k triangles. It uses `renderer.setAnimationLoop`, so
  desktop and WebXR share the same loop.
- Interactive targets are invisible planes with a `userData.pick` payload. The
  same `Raycaster` path serves mouse clicks and XR controller triggers.

### Local state

`localStorage["focus-cafe-v1"]` holds:

```json
{ "progress": { "quiet-hour": 5 }, "sessions": 1, "minutes": 25, "sound": true, "duration": 25 }
```

Nothing leaves the browser. Clearing site data resets the room.

---

## Development notes

The prototype was verified with headless Chrome (SwiftShader) using the helper
scripts in `tools/`. They need Playwright once:

```bat
pip install playwright
python tools/e2e.py          # 36 assertions: boot, raycast, reader, timer, persistence, intro, mobile
python tools/shot.py room    # screenshot a mode: room | reader | library | plan | welcome | intro
python tools/probe.py <png>  # project each book to screen space and sample its pixels
python tools/describe.py <png>  # numeric/ASCII readout of a screenshot
```

The scripts use the installed Chrome (`channel="chrome"`), not a downloaded
browser. Debug hooks are exposed on `window.__cafe` and `window.__focusCafeBooted`.

### Design decisions

- **No build step** was the hard constraint: no Node.js on the machine, and a
  prototype that can be opened and edited directly is easier to trust.
- **Vanilla Three.js over A-Frame** keeps the dependency surface tiny and makes
  the reading UI (a canvas-textured open book) precise.
- **All content is original** and intentionally short. The point is to finish
  something, not to browse a library.
- **The timer owns the clock**; the DOM chip, the 3D panel, and the book button
  are all views of `timer.state`, so they cannot disagree.

### Known limits

- The desktop camera is deliberately limited to a seated look-around; there is
  no locomotion. The room is built around one chair.
- WebXR controller interaction is implemented but was not testable in headless
  Chrome; it is the one path worth checking on real hardware first.
- The ambient bed is intentionally simple. It fades out when muted, but it does
  not duck under speech or change with the time of day.
- Progress is per browser, not per person. There is no sync and no account.

---

## Credits

- [Three.js](https://threejs.org/) r187 — MIT, vendored in `vendor/`.
- Text, room layout, canvas textures, and synthesized audio were written for
  this prototype. There are no third-party images, fonts, or sound files.

---

Made to be a room you leave feeling a little less scattered.
