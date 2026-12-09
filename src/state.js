const KEY = "focus-cafe-v1";

const defaults = {
  progress: {},      // { [bookId]: pageIndex }
  sessions: 0,
  minutes: 0,
  sound: true,
  duration: 25,      // minutes
};

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...defaults };
    const parsed = JSON.parse(raw);
    return {
      ...defaults,
      ...parsed,
      progress: { ...(parsed.progress || {}) },
    };
  } catch {
    return { ...defaults };
  }
}

export const state = load();
const listeners = new Set();

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* private mode / quota — the room still works, it just forgets */
  }
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emit() {
  for (const fn of listeners) fn(state);
}

export function setState(patch) {
  Object.assign(state, patch);
  persist();
  emit();
}

export function getProgress(bookId) {
  return state.progress[bookId] || 0;
}

export function setProgress(bookId, page) {
  const pageIndex = Math.max(0, Math.floor(page));
  if (state.progress[bookId] === pageIndex) return;
  state.progress = { ...state.progress, [bookId]: pageIndex };
  persist();
  emit();
}

export function addSession(minutes) {
  state.sessions += 1;
  state.minutes += minutes;
  persist();
  emit();
}
