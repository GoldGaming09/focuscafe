"""Headless smoke test + screenshot helper for the Focus Cafe prototype.

Usage:  python tools/shot.py <mode> [out.png]

Modes: room, reader, library, plan, welcome, intro, click, focus, mobile
Requires: pip install playwright  (uses the installed Chrome, no browser download)
"""
import json
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:8123/"

MODES = {
    "room": ("?auto&debug", (1440, 900)),
    "reader": ("?auto&debug&book=quiet-hour", (1440, 900)),
    "library": ("?auto&debug&library", (1440, 900)),
    "plan": ("?auto&debug&book=today-plan", (1440, 900)),
    "welcome": ("?auto&debug&book=welcome", (1440, 900)),
    "intro": ("?debug", (1440, 900)),
    "click": ("?auto&debug", (1440, 900)),
    "focus": ("?auto&debug&book=quiet-hour", (1440, 900)),
    "mobile": ("?auto&debug&library", (390, 844)),
}

DIAG = """() => {
  const c = window.__cafe;
  const r = c && c.renderer;
  const intro = document.getElementById('intro');
  const errors = document.getElementById('errors');
  const rows = [...document.querySelectorAll('.book-row')];
  return {
    booted: !!window.__focusCafeBooted,
    body: document.body.className,
    introDisplay: intro ? getComputedStyle(intro).display : null,
    introOpacity: intro ? getComputedStyle(intro).opacity : null,
    errors: errors && !errors.hidden ? errors.textContent : null,
    info: r ? {
      calls: r.info.render.calls,
      triangles: r.info.render.triangles,
      geometries: r.info.memory.geometries,
      textures: r.info.memory.textures,
    } : null,
    reader: c ? { open: c.reader.isOpen(), book: c.reader.bookId, spread: c.reader.spread } : null,
    panel: c ? c.hud.isPanelOpen() : null,
    rows: rows.map((r) => r.querySelector('strong').textContent.trim()),
    timer: c ? { mode: c.timer.state.mode, remaining: Math.round(c.timer.state.remaining) } : null,
    chipHidden: document.getElementById('timer-chip').hidden,
    hint: document.getElementById('hint').textContent.trim(),
    camera: c ? c.camera.position.toArray().map((n) => Math.round(n * 1000) / 1000) : null,
    targets: c ? c.library.targets.length : null,
    webxr: !!(navigator.xr),
  };
}"""

PICK_SCREEN = """(action) => {
  const c = window.__cafe;
  const t = action === 'book'
    ? c.library.targets.find((o) => o.userData.pick && o.userData.pick.bookId === 'quiet-hour')
    : c.reader.targets.find((o) => o.userData.pick && o.userData.pick.action === action);
  if (!t) return null;
  t.updateWorldMatrix(true, false);
  const v = new c.camera.position.constructor();
  v.setFromMatrixPosition(t.matrixWorld);
  v.project(c.camera);
  return [ (v.x * 0.5 + 0.5) * innerWidth, (-v.y * 0.5 + 0.5) * innerHeight ];
}"""


def click_at(page, action, log):
    pos = page.evaluate(PICK_SCREEN, action)
    if not pos:
        log.append(f"no target for {action}")
        return None
    page.mouse.move(pos[0], pos[1])
    page.wait_for_timeout(500)
    page.mouse.click(pos[0], pos[1])
    page.wait_for_timeout(1600)
    return [round(pos[0]), round(pos[1])]


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else "room"
    out = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(f"shot-{mode}.png")
    query, viewport = MODES.get(mode, MODES["room"])

    logs = []
    with sync_playwright() as p:
        browser = p.chromium.launch(
            channel="chrome",
            headless=True,
            args=[
                "--enable-unsafe-swiftshader",
                "--use-angle=swiftshader",
                "--hide-scrollbars",
                "--mute-audio",
            ],
        )
        ctx = browser.new_context(viewport={"width": viewport[0], "height": viewport[1]})
        page = ctx.new_page()
        page.on("console", lambda m: logs.append(f"{m.type}: {m.text}"))
        page.on("pageerror", lambda e: logs.append(f"pageerror: {e}"))
        page.goto(BASE + query, wait_until="load")
        page.wait_for_timeout(6000)

        diag = page.evaluate(DIAG)

        if mode == "click":
            diag["clickAt"] = click_at(page, "book", logs)
            diag["afterClick"] = page.evaluate(
                "() => ({ open: window.__cafe.reader.isOpen(), book: window.__cafe.reader.bookId })"
            )
        elif mode == "focus":
            diag["clickAt"] = click_at(page, "focus", logs)
            diag["afterClick"] = page.evaluate(DIAG)
            page.wait_for_timeout(600)
        elif mode == "reader":
            # also exercise page navigation
            page.keyboard.press("ArrowRight")
            page.wait_for_timeout(400)
            page.keyboard.press("ArrowRight")
            page.wait_for_timeout(400)
            diag["afterTurns"] = page.evaluate(DIAG)["reader"]

        page.screenshot(path=str(out))
        print(json.dumps(diag, indent=2))
        print("--- console ---")
        for line in logs[:60]:
            print(line)
        browser.close()


if __name__ == "__main__":
    main()
