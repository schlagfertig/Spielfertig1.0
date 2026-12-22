// Live display prefs. `chart` stays so the PDF dialog can still seed its
// own chart chip. `chartPopup` is leftover from the removed pop-up toggle:
// older devices saved it, and reading it must never throw or affect Live.

export const VIEW_PREFS_KEY = "sf_view_prefs";

export const VIEW_PREF_DEFAULTS = {
  notes: true,
  lyrics: true,
  click: true,
  drummer: true,
  chart: true,
};

const KNOWN = Object.keys(VIEW_PREF_DEFAULTS);

export function readViewPrefs(raw) {
  let parsed = null;
  if (typeof raw === "string") {
    try { parsed = JSON.parse(raw); } catch (_) { parsed = null; }
  } else if (raw && typeof raw === "object") {
    parsed = raw;
  }
  const src = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  const next = { ...VIEW_PREF_DEFAULTS };
  KNOWN.forEach((key) => {
    if (typeof src[key] === "boolean") next[key] = src[key];
  });
  return next;
}
