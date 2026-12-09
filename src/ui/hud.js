import { BOOKS, WELCOME, PLAN_BOOK } from "../data/content.js";
import { state, getProgress } from "../state.js";

const $ = (id) => document.getElementById(id);

function fmt(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export function initHUD({
  onOpen,
  onEnter,
  onEnterVR,
  onSound,
  onDuration,
  onPauseResume,
  onStop,
}) {
  const intro = $("intro");
  const hud = $("hud");
  const panel = $("library-panel");
  const list = $("book-list");
  const chip = $("timer-chip");
  const toastEl = $("toast");
  const hint = $("hint");

  let toastTimer = null;
  let panelOpen = false;
  const coarsePointer =
    (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) ||
    (navigator.maxTouchPoints || 0) > 0;

  /* ---------------------------------------------------------------- intro */
  $("enter").addEventListener("click", () => onEnter());
  $("enter-vr").addEventListener("click", () => onEnterVR());

  const hideIntro = () => {
    intro.classList.add("is-hidden");
    hud.classList.add("is-live");
    setTimeout(() => {
      intro.style.display = "none";
    }, 700);
  };

  /* ------------------------------------------------------------- top bar */
  $("btn-library").addEventListener("click", () => togglePanel());
  $("panel-close").addEventListener("click", () => closePanel());

  const soundBtn = $("btn-sound");
  soundBtn.addEventListener("click", () => onSound(!state.sound));

  $("btn-vr").addEventListener("click", () => onEnterVR());

  $("timer-toggle").addEventListener("click", () => onPauseResume());
  $("timer-stop").addEventListener("click", () => onStop());

  /* -------------------------------------------------------------- library */
  const items = [WELCOME, ...BOOKS, PLAN_BOOK];

  function rowMarkup(book) {
    const page = getProgress(book.id);
    const pct = Math.min(100, Math.round((page / book.pages.length) * 100));
    const subtitle =
      book.type === "plan"
        ? "The hour, gently structured"
        : `${book.author} · ${book.pages.length} pages`;
    return `
      <button type="button" class="book-row" data-book="${book.id}">
        <span class="swatch" style="--swatch:${book.color}"></span>
        <span class="book-meta">
          <strong>${book.title}</strong>
          <small>${subtitle}</small>
          <span class="bar"><i style="width:${pct}%"></i></span>
        </span>
        <span class="go">${page > 0 ? "Continue" : "Read"} ›</span>
      </button>`;
  }

  function renderList() {
    list.innerHTML =
      `<div class="list-label">THE COLLECTION · ONE SYLLABUS</div>` +
      items.map(rowMarkup).join("");
    list.querySelectorAll(".book-row").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-book");
        const book = items.find((b) => b.id === id);
        onOpen(id, getProgress(id), book);
      });
    });
  }

  function updateStats() {
    $("stat-sessions").textContent = state.sessions;
    $("stat-minutes").textContent = state.minutes;
    const pills = $("duration-pills").querySelectorAll("button");
    pills.forEach((p) => {
      p.classList.toggle("active", Number(p.dataset.min) === state.duration);
    });
  }

  $("duration-pills").addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-min]");
    if (!btn) return;
    onDuration(Number(btn.dataset.min));
    updateStats();
  });

  function openPanel() {
    panelOpen = true;
    renderList();
    updateStats();
    panel.hidden = false;
    panel.classList.add("is-open");
  }

  function closePanel() {
    panelOpen = false;
    panel.classList.remove("is-open");
    setTimeout(() => {
      if (!panelOpen) panel.hidden = true;
    }, 240);
  }

  function togglePanel() {
    if (panelOpen) closePanel();
    else openPanel();
  }

  /* ---------------------------------------------------------------- timer */
  function setTimer(t) {
    if (!t || t.mode === "idle") {
      chip.hidden = true;
      return;
    }
    chip.hidden = false;
    chip.dataset.mode = t.mode;
    $("timer-time").textContent = fmt(t.remaining);
    $("timer-mode").textContent =
      t.mode === "running" ? "deep focus" : t.mode === "paused" ? "paused" : "complete";
    $("timer-toggle").textContent =
      t.mode === "running" ? "Pause" : t.mode === "paused" ? "Resume" : "New";
    $("timer-toggle").hidden = t.mode === "done";
    $("timer-stop").hidden = t.mode === "done";
  }

  function clearTimer() {
    chip.hidden = true;
  }

  /* ---------------------------------------------------------------- misc */
  function toast(message, ms = 3400) {
    toastEl.textContent = message;
    toastEl.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("is-visible"), ms);
  }

  function note(message) {
    const el = $("intro-note");
    if (!el) return;
    el.textContent = message;
    el.hidden = false;
  }

  function setSound(enabled) {
    soundBtn.classList.toggle("is-off", !enabled);
    soundBtn.querySelector(".label").textContent = enabled ? "Sound" : "Muted";
    soundBtn.setAttribute("aria-pressed", String(enabled));
  }

  function setDuration(mins) {
    const pills = $("duration-pills").querySelectorAll("button");
    pills.forEach((p) => {
      p.classList.toggle("active", Number(p.dataset.min) === mins);
    });
  }

  function setReading(reading) {
    if (reading) {
      hint.innerHTML = coarsePointer
        ? "Drag to look &nbsp;·&nbsp; tap the arrows to turn pages &nbsp;·&nbsp; × closes the book"
        : '<span class="key">Esc</span> close book &nbsp;·&nbsp; <span class="key">←</span><span class="key">→</span> turn pages &nbsp;·&nbsp; drag to look';
    } else {
      hint.innerHTML = coarsePointer
        ? "Drag to look around &nbsp;·&nbsp; tap a book to open it &nbsp;·&nbsp; Library lists them all"
        : "Drag to look around &nbsp;·&nbsp; click a book to open it &nbsp;·&nbsp; <span class=\"key\">L</span> library";
    }
  }

  function setVR(inVR) {
    document.body.classList.toggle("in-vr", inVR);
    if (inVR) {
      closePanel();
      hint.textContent = "Point with the controller · pull the trigger to open a book";
    } else {
      setReading(false);
    }
  }

  function refresh() {
    if (panelOpen) {
      renderList();
      updateStats();
    }
  }

  setSound(state.sound);
  setReading(false);

  return {
    hideIntro,
    setTimer,
    clearTimer,
    toast,
    note,
    setSound,
    setDuration,
    setReading,
    setVR,
    refresh,
    openPanel,
    closePanel,
    togglePanel,
    isPanelOpen: () => panelOpen,
  };
}
