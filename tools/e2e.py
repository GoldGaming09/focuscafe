"""End-to-end checks for the Focus Cafe prototype (persistence, timer, panel).

Usage: python tools/e2e.py
"""
import json
import sys

from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:8123/"

results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f"  [{detail}]" if detail else ""))


def main():
    logs = []
    with sync_playwright() as p:
        browser = p.chromium.launch(
            channel="chrome",
            headless=True,
            args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--mute-audio"],
        )
        ctx = browser.new_context(viewport={"width": 1440, "height": 900})
        page = ctx.new_page()
        page.on("pageerror", lambda e: logs.append(str(e)))
        page.on("console", lambda m: logs.append(m.text) if m.type == "error" else None)

        page.goto(BASE + "?auto&debug", wait_until="load")
        page.wait_for_timeout(5000)

        check("boots without page errors", page.evaluate("!!window.__focusCafeBooted"), logs[:1])
        check("no error overlay", page.evaluate("document.getElementById('errors').hidden"))
        check("webgl renders geometry", page.evaluate("window.__cafe.renderer.info.render.triangles") > 1000)
        check("timer panel stays out of the way when idle", not page.evaluate("window.__cafe.panel.mesh.visible"))

        # library panel
        page.click("#btn-library")
        page.wait_for_timeout(400)
        rows = page.evaluate("[...document.querySelectorAll('.book-row strong')].map(e => e.textContent.trim())")
        check("library lists every book", len(rows) == 6, str(rows))
        check(
            "syllabus is last in library",
            rows[-1] == "Today's Syllabus" or "Syllabus" in rows[-1],
            rows[-1] if rows else "",
        )
        page.click("#panel-close")
        page.wait_for_timeout(300)

        # duration choice persists
        page.click("#btn-library")
        page.wait_for_timeout(250)
        page.click("#duration-pills button[data-min='15']")
        page.wait_for_timeout(250)
        page.click("#panel-close")
        page.wait_for_timeout(250)
        check("duration pill sets 15 min", page.evaluate("window.__cafe.state.duration") == 15)
        check("duration pill shows active", page.evaluate("document.querySelector('#duration-pills button[data-min=\\'15\\']').classList.contains('active')"))

        # open a book through the 3D shelf (raycast)
        pos = page.evaluate(
            """() => {
              const c = window.__cafe;
              const t = c.library.targets.find(o => o.userData.pick && o.userData.pick.bookId === 'quiet-hour');
              c.camera.updateMatrixWorld(); t.updateWorldMatrix(true, false);
              const v = new c.camera.position.constructor();
              v.setFromMatrixPosition(t.matrixWorld); v.project(c.camera);
              return [(v.x*0.5+0.5)*innerWidth, (-v.y*0.5+0.5)*innerHeight];
            }"""
        )
        page.mouse.click(pos[0], pos[1])
        page.wait_for_timeout(700)
        check("click opens the book", page.evaluate("window.__cafe.reader.isOpen()"))
        check("reader starts on spread 0", page.evaluate("window.__cafe.reader.spread") == 0)

        page.keyboard.press("ArrowRight")
        page.wait_for_timeout(300)
        page.keyboard.press("ArrowRight")
        page.wait_for_timeout(400)
        check("arrow keys turn pages", page.evaluate("window.__cafe.reader.spread") == 2)

        saved = page.evaluate("JSON.parse(localStorage.getItem('focus-cafe-v1')).progress['quiet-hour']")
        check("page progress saved", saved == 5, f"progress={saved}")

        page.keyboard.press("Escape")
        page.wait_for_timeout(300)
        check("Escape closes the book", not page.evaluate("window.__cafe.reader.isOpen()"))

        # focus the reader, start the timer with the in-world button, then force completion
        page.reload(wait_until="load")
        page.wait_for_timeout(5000)
        page.evaluate("window.__cafe.openBook('quiet-hour')")
        page.wait_for_timeout(600)
        check("resume lands on the saved spread", page.evaluate("window.__cafe.reader.spread") == 2)

        focus_pos = page.evaluate(
            """() => {
              const c = window.__cafe;
              const t = c.reader.targets.find(o => o.userData.pick && o.userData.pick.action === 'focus');
              c.camera.updateMatrixWorld(); t.updateWorldMatrix(true, false);
              const v = new c.camera.position.constructor();
              v.setFromMatrixPosition(t.matrixWorld); v.project(c.camera);
              return [(v.x*0.5+0.5)*innerWidth, (-v.y*0.5+0.5)*innerHeight];
            }"""
        )
        page.mouse.click(focus_pos[0], focus_pos[1])
        page.wait_for_timeout(800)
        check("3D focus button starts timer", page.evaluate("window.__cafe.timer.state.mode") == "running")
        check("timer chip appears", not page.evaluate("document.getElementById('timer-chip').hidden"))
        check("chip counts down from 15:00", page.evaluate("document.getElementById('timer-time').textContent").startswith("1"))
        check("in-world timer panel appears", page.evaluate("window.__cafe.panel.mesh.visible"))

        page.click("#timer-toggle")
        page.wait_for_timeout(300)
        check("chip pauses the timer", page.evaluate("window.__cafe.timer.state.mode") == "paused")
        page.click("#timer-toggle")
        page.wait_for_timeout(300)
        check("chip resumes the timer", page.evaluate("window.__cafe.timer.state.mode") == "running")

        page.evaluate("window.__cafe.timer.state.endsAt = performance.now() - 10")
        page.wait_for_timeout(900)
        state = page.evaluate("({mode: window.__cafe.timer.state.mode, sessions: window.__cafe.state.sessions, minutes: window.__cafe.state.minutes})")
        check("completed session is recorded", state["sessions"] >= 1 and state["minutes"] >= 15, json.dumps(state))
        check("timer shows completed", state["mode"] == "done")

        # sound toggle
        page.click("#btn-sound")
        page.wait_for_timeout(300)
        check("sound toggles off", page.evaluate("window.__cafe.state.sound") is False)
        check("sound label updates", page.evaluate("document.querySelector('#btn-sound .label').textContent") == "Muted")

        # reload: progress, duration and sound persist
        page.reload(wait_until="load")
        page.wait_for_timeout(5000)
        persisted = page.evaluate(
            "JSON.parse(localStorage.getItem('focus-cafe-v1'))"
        )
        check("progress survives reload", persisted.get("progress", {}).get("quiet-hour") == 5)
        check("duration survives reload", persisted.get("duration") == 15)
        check("sound preference survives reload", persisted.get("sound") is False)
        check("sessions survive reload", persisted.get("sessions", 0) >= 1)

        # intro flow in a fresh page (no ?auto: the door is still closed)
        intro_page = ctx.new_page()
        intro_page.goto(BASE + "?debug", wait_until="load")
        intro_page.wait_for_timeout(4000)
        check("intro is visible on first load", intro_page.evaluate("getComputedStyle(document.getElementById('intro')).display") == "grid")
        check("enter button is on screen", intro_page.evaluate(
            "() => { const r = document.getElementById('enter').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.width > 0; }"
        ))
        intro_page.click("#enter")
        intro_page.wait_for_timeout(1200)
        check("enter opens the room", intro_page.evaluate("document.body.classList.contains('is-live')"))
        check("intro fades away", intro_page.evaluate("document.getElementById('intro').classList.contains('is-hidden')"))
        intro_page.close()

        # mobile panel
        mobile = browser.new_context(
            viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True
        )
        mp = mobile.new_page()
        mp.goto(BASE + "?auto&debug&library", wait_until="load")
        mp.wait_for_timeout(5000)
        box = mp.evaluate(
            """() => {
              const r = document.getElementById('library-panel').getBoundingClientRect();
              return {x: r.x, y: r.y, w: r.width, h: r.height, vw: innerWidth, vh: innerHeight};
            }"""
        )
        check(
            "mobile library fits the viewport",
            box["x"] >= -1 and box["x"] + box["w"] <= box["vw"] + 1 and box["y"] >= 0 and box["y"] + box["h"] <= box["vh"] + 1,
            json.dumps(box),
        )
        check("mobile shows all book rows", mp.evaluate("document.querySelectorAll('.book-row').length") == 6)
        hint = mp.evaluate(
            "() => { const h = document.getElementById('hint'); const s = getComputedStyle(h); return {text: h.textContent.trim(), display: s.display, bottom: h.getBoundingClientRect().bottom, vh: innerHeight}; }"
        )
        check("mobile keeps a touch hint", hint["display"] != "none" and "tap a book" in hint["text"], hint["text"])
        check("mobile hint sits inside the viewport", hint["bottom"] <= hint["vh"], f"bottom={hint['bottom']:.0f}")
        mobile.close()

        browser.close()

    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)}/{len(results)} checks passed")
    if logs:
        print("console errors:")
        for line in logs[:10]:
            print("  " + line)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
