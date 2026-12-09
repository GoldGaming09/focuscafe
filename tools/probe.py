"""Project every 3D book target to screen space and sample the rendered pixels.

Run after tools/shot.py has produced a screenshot. Uses the live page so the
camera matrix is exactly what was rendered.
"""
import json
import sys

from PIL import Image

from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:8123/?auto&debug"
SHOT = sys.argv[1] if len(sys.argv) > 1 else r"C:\Users\yoyoy\AppData\Local\Temp\opencode\pw-room.png"

PROBE = """() => {
  const c = window.__cafe;
  c.camera.updateMatrixWorld();
  const out = [];
  for (const t of c.library.targets) {
    const p = t.userData.pick;
    if (!p) continue;
    t.updateWorldMatrix(true, false);
    const v = new c.camera.position.constructor();
    v.setFromMatrixPosition(t.matrixWorld);
    const world = [v.x, v.y, v.z];
    v.project(c.camera);
    out.push({
      id: p.bookId,
      title: p.title,
      world: world.map((n) => Math.round(n * 100) / 100),
      px: Math.round((v.x * 0.5 + 0.5) * innerWidth),
      py: Math.round((-v.y * 0.5 + 0.5) * innerHeight),
      ndcZ: Math.round(v.z * 1000) / 1000,
    });
  }
  return out;
}"""


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(
            channel="chrome",
            headless=True,
            args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--mute-audio"],
        )
        page = browser.new_context(viewport={"width": 1440, "height": 900}).new_page()
        page.goto(BASE, wait_until="load")
        page.wait_for_timeout(3200)
        probes = page.evaluate(PROBE)
        browser.close()

    im = Image.open(SHOT).convert("RGB")
    w, h = im.size
    print(f"image {w}x{h}")
    for pr in probes:
        cx, cy = pr["px"], pr["py"]
        if not (0 <= cx < w and 0 <= cy < h):
            print(f"{pr['id']:18s} offscreen at {cx},{cy}")
            continue
        box = im.crop((max(0, cx - 6), max(0, cy - 10), min(w, cx + 6), min(h, cy + 10)))
        px = list(box.getdata())
        avg = tuple(sum(c[i] for c in px) // len(px) for i in range(3))
        print(
            f"{pr['id']:18s} screen=({cx:4d},{cy:3d}) world={pr['world']} "
            f"sample=#{avg[0]:02x}{avg[1]:02x}{avg[2]:02x} lum={sum(avg)/3/255:.2f}"
        )


if __name__ == "__main__":
    main()
