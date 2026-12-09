// A small, honest timer. It owns the clock; the UI only reads it.
export function createTimer({ onTick, onComplete }) {
  const t = {
    mode: "idle", // idle | running | paused | done
    duration: 25 * 60,
    remaining: 25 * 60,
    endsAt: 0,
    completedAt: 0,
  };
  let lastShown = -1;

  function emit(force) {
    const shown = Math.ceil(t.remaining);
    if (force || shown !== lastShown) {
      lastShown = shown;
      onTick?.(t);
    }
  }

  function start(minutes) {
    const mins = Math.max(1, Math.round(minutes ?? t.duration / 60));
    t.duration = mins * 60;
    t.remaining = t.duration;
    t.endsAt = performance.now() + t.duration * 1000;
    t.mode = "running";
    t.completedAt = 0;
    emit(true);
  }

  function pause() {
    if (t.mode !== "running") return;
    t.remaining = Math.max(0, (t.endsAt - performance.now()) / 1000);
    t.mode = "paused";
    emit(true);
  }

  function resume() {
    if (t.mode !== "paused") return;
    t.endsAt = performance.now() + t.remaining * 1000;
    t.mode = "running";
    emit(true);
  }

  function stop() {
    t.mode = "idle";
    t.remaining = t.duration;
    lastShown = -1;
    emit(true);
  }

  function complete() {
    t.remaining = 0;
    t.mode = "done";
    t.completedAt = performance.now();
    emit(true);
    onComplete?.(t.duration / 60);
  }

  function update() {
    if (t.mode !== "running") return;
    const left = (t.endsAt - performance.now()) / 1000;
    if (left <= 0) {
      complete();
      return;
    }
    t.remaining = left;
    emit(false);
  }

  return { state: t, start, pause, resume, stop, update, complete };
}
