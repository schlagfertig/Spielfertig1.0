// Bluetooth page-turner pedals show up as keyboards. Gig mode maps the common
// foot-pedal keys onto the same next/previous step the dock already uses.
// The listener that calls these lives only while gig mode is mounted.

export const PEDAL_DEBOUNCE_MS = 300;

const FORWARD_KEYS = new Set(["ArrowRight", "ArrowDown", "PageDown", " ", "Space", "Spacebar", "Enter"]);
const BACK_KEYS = new Set(["ArrowLeft", "ArrowUp", "PageUp"]);
const FORWARD_CODES = new Set(["ArrowRight", "ArrowDown", "PageDown", "Space", "Enter", "NumpadEnter"]);
const BACK_CODES = new Set(["ArrowLeft", "ArrowUp", "PageUp"]);

export function pedalDirection(key, code) {
  if (FORWARD_KEYS.has(key)) return "forward";
  if (BACK_KEYS.has(key)) return "back";
  if (FORWARD_CODES.has(code)) return "forward";
  if (BACK_CODES.has(code)) return "back";
  return "";
}

export function isPedalTypingTarget(target) {
  const el = target && target.nodeType === 3 ? target.parentElement : target;
  if (!el || typeof el !== "object") return false;
  const tag = String(el.tagName || "").toLowerCase();
  if (tag === "input" || tag === "textarea") return true;
  if (typeof el.closest === "function" && el.closest("input, textarea")) return true;
  return false;
}

export function pedalShouldSwallow(opts) {
  const o = opts || {};
  if (o.typing || o.altKey || o.ctrlKey || o.metaKey) return false;
  return pedalDirection(o.key, o.code) !== "";
}

// One accepted step updates lastAt. Repeats and anything inside the window
// are swallowed (so Space does not scroll or activate a focused control)
// but do not move the song.
export function pedalKeyDecision(opts) {
  const o = opts || {};
  if (!pedalShouldSwallow(o)) {
    return { direction: "", step: false, prevent: false, lastAt: o.lastAt };
  }
  const direction = pedalDirection(o.key, o.code);
  if (o.repeat) return { direction, step: false, prevent: true, lastAt: o.lastAt };
  const now = Number(o.now);
  const lastAt = Number(o.lastAt);
  if (Number.isFinite(lastAt) && Number.isFinite(now) && now - lastAt < PEDAL_DEBOUNCE_MS) {
    return { direction, step: false, prevent: true, lastAt };
  }
  return { direction, step: true, prevent: true, lastAt: Number.isFinite(now) ? now : o.lastAt };
}

// live is the on-stage order: skipped songs already removed, "als Nächstes" already moved.
// Forward with nothing current starts at the first song, matching the dock.
export function pedalNeighbor(live, currentId, direction) {
  const list = Array.isArray(live) ? live : [];
  if (direction !== "forward" && direction !== "back") return null;
  const current = list.find(s => s && s.ps_id === currentId) || null;
  const idx = current ? list.findIndex(s => s && s.ps_id === current.ps_id) : -1;
  if (direction === "forward") {
    return idx >= 0 ? (list[idx + 1] || null) : (list[0] || null);
  }
  if (idx <= 0) return null;
  return list[idx - 1] || null;
}
