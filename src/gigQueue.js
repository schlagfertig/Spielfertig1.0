// Session-only gig queue. Skip and "als Nächstes" never rewrite the setlist.

export const SKIP_PREFIX = "sf_skip_";
export const NEXT_PREFIX = "sf_next_";

// useSwipeBack claims the first 32px. The row gesture stays outside that zone
// so an edge swipe-back wins (the requested ~24px edge sits inside it).
export const SWIPE_EDGE_PX = 32;
export const SWIPE_LOCK_PX = 10;
export const SWIPE_DOMINANCE = 1.5;
export const SWIPE_COMMIT_PX = 80;
export const SWIPE_COMMIT_RATIO = 0.3;

export function skipStorageKey(playlistId) {
  return SKIP_PREFIX + playlistId;
}

export function playNextStorageKey(playlistId) {
  return NEXT_PREFIX + playlistId;
}

export function parseSkipped(raw) {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v : [];
  } catch (_) {
    return [];
  }
}

export function toggleSkipped(list, id) {
  const items = Array.isArray(list) ? list : [];
  return items.includes(id) ? items.filter(x => x !== id) : [...items, id];
}

export function parsePlayNext(raw) {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw);
    return v == null || v === "" ? null : v;
  } catch (_) {
    return null;
  }
}

export function serializePlayNext(id) {
  if (id == null || id === "") return "";
  return JSON.stringify(id);
}

export function togglePlayNext(currentId, songId) {
  if (songId == null || songId === "") return currentId == null ? null : currentId;
  if (currentId != null && String(currentId) === String(songId)) return null;
  return songId;
}

export function orderWithPlayNext(songs, currentId, nextId, skippedIds) {
  const list = Array.isArray(songs) ? songs : [];
  const skipped = new Set((skippedIds || []).map(id => String(id)));
  if (nextId == null || nextId === "" || skipped.has(String(nextId))) return list.slice();
  if (currentId != null && String(currentId) === String(nextId)) return list.slice();
  const from = list.findIndex(s => s && String(s.ps_id) === String(nextId));
  if (from < 0) return list.slice();
  let insertAt = 0;
  if (currentId != null && currentId !== "") {
    const cur = list.findIndex(s => s && String(s.ps_id) === String(currentId));
    if (cur >= 0) insertAt = cur + 1;
  }
  if (from === insertAt) return list.slice();
  const copy = list.slice();
  const [item] = copy.splice(from, 1);
  const at = from < insertAt ? insertAt - 1 : insertAt;
  copy.splice(at, 0, item);
  return copy;
}

export function commitDistance(width) {
  const w = Number(width);
  if (!Number.isFinite(w) || w <= 0) return SWIPE_COMMIT_PX;
  return Math.min(SWIPE_COMMIT_PX, w * SWIPE_COMMIT_RATIO);
}

export function classifyDrag(dx, dy) {
  const adx = Math.abs(Number(dx) || 0);
  const ady = Math.abs(Number(dy) || 0);
  if (adx > SWIPE_LOCK_PX && adx > SWIPE_DOMINANCE * ady) return "horizontal";
  if (ady > SWIPE_LOCK_PX && ady >= adx) return "vertical";
  return "";
}

export function swipeIntent(dx, width) {
  const need = commitDistance(width);
  if (dx <= -need) return "skip";
  if (dx >= need) return "next";
  return "";
}

export function revealFor(dx, skipped, queued, labels) {
  const on = labels && labels.on ? labels.on : "An";
  const off = labels && labels.off ? labels.off : "Aus";
  const undo = labels && labels.undo ? labels.undo : "Rückgängig";
  const next = labels && labels.next ? labels.next : "Als Nächstes";
  if (dx <= -8) return { label: skipped ? on : off, tone: skipped ? "grey" : "red" };
  if (dx >= 8) return { label: queued ? undo : next, tone: "teal" };
  return null;
}

export function rowGestureAllowed(clientX) {
  return Number(clientX) > SWIPE_EDGE_PX;
}
