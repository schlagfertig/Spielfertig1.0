// Songablauf aus der Schwester-App Schlagfertig (Trainer) lesen.
// Link: https://spielfertig-trainer.vercel.app/#sf-song=<Nutzlast>
// Nutzlast = "z" + base64url(deflate-raw(JSON)) oder "r" + base64url(JSON), ohne Padding.
// JSON: [version, title, artist, parts, bpm?]
// parts: [[type, bars, text?, drums?, name?], ...]
// Live importiert nie von allein aus der Adresszeile. Nur das Blatt im Song-Dialog ruft decodeShareInput auf.

export const SHARE_PARAM = "sf-song";
export const SHARE_VERSION = 1;
export const MAX_PAYLOAD = 9000;
export const MAX_JSON_BYTES = 60000;
export const MAX_PARTS = 100;
export const CUE_MAX = 120;

export const MSG_BAD = "Das ist kein gültiger Songablauf-Link.";
export const MSG_NEWER = "Dieser Link stammt aus einer neueren Schlagfertig-Version";
export const MSG_SUPPORT = "Dieser komprimierte Link lässt sich in diesem Browser nicht lesen. Bitte in Schlagfertig erneut „Link kopieren“.";

const KNOWN = new Set(["intro", "verse", "pre", "chorus", "post", "bridge", "inst", "solo", "break", "outro", "custom"]);
const SECTION = { intro: "I", verse: "V", chorus: "C", bridge: "B", solo: "S", outro: "O" };
const X_LABEL = { pre: "Pre-Chorus", post: "Post-Chorus", inst: "Instrumental", break: "Break" };

export class ShareImportError extends Error {
  constructor(code) {
    super(code);
    this.name = "ShareImportError";
    this.code = code;
  }
}

export function messageForShareError(err, lang) {
  if (lang === "en") {
    if (err && err.code === "newer") return "This link comes from a newer version of Schlagfertig";
    if (err && err.code === "support") return "This browser can't read this compressed link. In Schlagfertig, copy the link again.";
    return "That isn't a valid song-form link.";
  }
  if (err && err.code === "newer") return MSG_NEWER;
  if (err && err.code === "support") return MSG_SUPPORT;
  return MSG_BAD;
}

// Ein #sf-song=-Hash auf dieser Domain wird ignoriert. Kein Auto-Import.
export function consumeAddressBarShare(loc) {
  try {
    const hash = loc && typeof loc.hash === "string"
      ? loc.hash
      : (typeof window !== "undefined" && window.location ? String(window.location.hash || "") : "");
    if (hash && /sf-song=/.test(hash)) return null;
  } catch (_) {}
  return null;
}

function clean(v) {
  if (typeof v !== "string") return "";
  return v
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, "")
    .normalize("NFC");
}

function oneLine(v) {
  return clean(v).replace(/\s+/g, " ").trim();
}

function clip(s, max) {
  const chars = Array.from(s);
  if (chars.length <= max) return s;
  return chars.slice(0, max).join("").trim();
}

function fromB64url(str) {
  if (!/^[A-Za-z0-9_-]*$/.test(str) || str.length % 4 === 1) throw new ShareImportError("bad");
  const b64 = str.replace(/-/g, "+").replace(/_/g, "/");
  const pad = b64.length % 4 === 0 ? "" : "=".repeat(4 - (b64.length % 4));
  let bin;
  try { bin = atob(b64 + pad); }
  catch (_) { throw new ShareImportError("bad"); }
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

async function readAll(stream, limit) {
  const reader = stream.getReader();
  const chunks = [];
  let n = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      n += value.length;
      if (n > limit) {
        try { await reader.cancel(); } catch (_) {}
        throw new ShareImportError("big");
      }
      chunks.push(value);
    }
  } catch (e) {
    if (e instanceof ShareImportError) throw e;
    throw new ShareImportError("bad");
  }
  const out = new Uint8Array(n);
  let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}

async function inflateRaw(bytes) {
  if (typeof DecompressionStream !== "function") throw new ShareImportError("support");
  try {
    let stream;
    if (typeof Blob === "function") {
      stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    } else {
      const ds = new DecompressionStream("deflate-raw");
      const writer = ds.writable.getWriter();
      await writer.write(bytes);
      await writer.close();
      stream = ds.readable;
    }
    return await readAll(stream, MAX_JSON_BYTES);
  } catch (e) {
    if (e instanceof ShareImportError) throw e;
    throw new ShareImportError("bad");
  }
}

// Ganze Zahl 1–999: darüber auf 999 kappen, sonst ungültig (Teil überspringen).
function readBars(raw) {
  let n = raw;
  if (typeof n === "string" && /^\d+$/.test(n.trim())) n = Number(n.trim());
  if (typeof n !== "number" || !Number.isFinite(n)) return null;
  n = Math.round(n);
  if (n < 1) return null;
  if (n > 999) return 999;
  return n;
}

function readBpm(value) {
  if (typeof value !== "number" || !Number.isInteger(value)) return null;
  if (value < 20 || value > 400) return null;
  return value;
}

function cueOf(label, text, drums) {
  const bits = [];
  if (label) bits.push(label);
  const t = clip(oneLine(text), 500);
  const d = clip(oneLine(drums), 500);
  if (t) bits.push(t);
  if (d) bits.push(d);
  return clip(bits.join(" · ").trim(), CUE_MAX);
}

function mapPart(row) {
  if (!Array.isArray(row)) throw new ShareImportError("bad");
  const known = typeof row[0] === "string" && KNOWN.has(row[0]);
  const type = known ? row[0] : "custom";
  const bars = readBars(row[1]);
  if (bars == null) return null;
  const id = SECTION[type] || "X";
  let label = "";
  if (id === "X") {
    if (type === "custom") label = clip(oneLine(row[4]), 60) || "Eigener Teil";
    else label = X_LABEL[type] || "Eigener Teil";
  }
  return { id, bars, cue: cueOf(label, row[2], row[3]) };
}

function unpackToChart(data) {
  if (!Array.isArray(data) || data.length < 4) throw new ShareImportError("bad");
  const version = data[0];
  if (typeof version !== "number" || !Number.isInteger(version) || version < 1) throw new ShareImportError("bad");
  if (version > SHARE_VERSION) throw new ShareImportError("newer");
  const rows = data[3];
  if (!Array.isArray(rows) || rows.length === 0) throw new ShareImportError("bad");
  if (rows.length > MAX_PARTS) throw new ShareImportError("big");
  const form = [];
  for (const row of rows) {
    const part = mapPart(row);
    if (part) form.push(part);
  }
  if (!form.length) throw new ShareImportError("bad");
  return {
    title: clip(oneLine(data[1]), 80),
    artist: clip(oneLine(data[2]), 80),
    bpm: data.length >= 5 ? readBpm(data[4]) : null,
    form,
  };
}

export function extractPayload(input) {
  const raw = String(input ?? "");
  if (!raw.trim() || raw.length > 50000) return null;
  const joined = raw.replace(/[\r\n\t\f\v\u00A0]+/g, "");
  const marked = /sf-song=([A-Za-z0-9_-]+)/.exec(joined);
  if (marked) return marked[1];
  const trimmed = joined.trim();
  if (/^[zr][A-Za-z0-9_-]{3,}$/.test(trimmed)) return trimmed;
  const squashed = raw.replace(/\s+/g, "");
  const markedFlat = /sf-song=([A-Za-z0-9_-]+)/.exec(squashed);
  if (markedFlat) return markedFlat[1];
  if (/^[zr][A-Za-z0-9_-]{3,}$/.test(squashed)) return squashed;
  return null;
}

export async function decodePayload(payload) {
  const p = String(payload || "");
  if (p.length < 2 || p.length > MAX_PAYLOAD) throw new ShareImportError(p.length > MAX_PAYLOAD ? "big" : "bad");
  const kind = p[0];
  if (kind !== "z" && kind !== "r") throw new ShareImportError("bad");
  let bytes = fromB64url(p.slice(1));
  if (kind === "z") bytes = await inflateRaw(bytes);
  else if (bytes.length > MAX_JSON_BYTES) throw new ShareImportError("big");
  let data;
  try { data = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)); }
  catch (_) { throw new ShareImportError("bad"); }
  return unpackToChart(data);
}

export async function decodeShareInput(input) {
  try {
    const payload = extractPayload(input);
    if (!payload) throw new ShareImportError("bad");
    return await decodePayload(payload);
  } catch (e) {
    if (e instanceof ShareImportError) throw e;
    throw new ShareImportError("bad");
  }
}

export function chartHasForm(chart) {
  return !!(chart && Array.isArray(chart.form) && chart.form.length > 0);
}

export function fieldIsBlank(value) {
  return !String(value ?? "").trim();
}

export function namesNeedChoice(title, artist) {
  return !fieldIsBlank(title) || !fieldIsBlank(artist);
}

export function bpmFieldIsSet(bpm) {
  const n = parseInt(bpm, 10);
  return Number.isFinite(n) && n > 0;
}

// Neuer-Song-Formular. Leere Titel-/Interpret-Felder werden immer gefüllt.
// takeNames überschreibt Felder, die schon Text haben. Ein leeres BPM-Feld
// wird gefüllt, sobald der Link einen BPM hat. Ohne BPM im Link bleibt das Feld.
export function applyShareToNewSong(fields, imported, takeNames, takeBpm) {
  const src = fields && typeof fields === "object" ? fields : {};
  const titleNow = src.title == null ? "" : String(src.title);
  const artistNow = src.artist == null ? "" : String(src.artist);
  const bpmNow = src.bpm == null ? "" : String(src.bpm);
  const linkTitle = imported && imported.title ? String(imported.title) : "";
  const linkArtist = imported && imported.artist ? String(imported.artist) : "";
  const title = fieldIsBlank(titleNow) ? (linkTitle || titleNow) : (takeNames && linkTitle ? linkTitle : titleNow);
  const artist = fieldIsBlank(artistNow) ? (linkArtist || artistNow) : (takeNames && linkArtist ? linkArtist : artistNow);
  const fillBpm = !bpmFieldIsSet(bpmNow) || !!takeBpm;
  const applied = applyShareToForm(src.chart, bpmNow, imported, fillBpm);
  return { title, artist, bpm: applied.bpm, chart: applied.chart };
}

// Ersetzt nur chart.form. Metrum, Feel, Count-In, Opening und Ende bleiben.
// BPM nur, wenn takeBpm und der Wert ein anderer gültiger BPM ist.
export function applyShareToForm(chart, bpmValue, imported, takeBpm) {
  const base = chart && typeof chart === "object" ? chart : {};
  const form = (imported && Array.isArray(imported.form) ? imported.form : []).map((b) => ({
    id: String((b && b.id) || ""),
    bars: Math.max(0, parseInt(b && b.bars, 10) || 0),
    cue: String((b && b.cue) || ""),
  })).filter((b) => b.id);
  const next = {
    meter: String(base.meter || ""),
    feel: String(base.feel || ""),
    countIn: String(base.countIn || ""),
    open: String(base.open || ""),
    ending: String(base.ending || ""),
    form,
  };
  const oldNum = parseInt(bpmValue, 10);
  const incoming = imported && typeof imported.bpm === "number" ? imported.bpm : null;
  const useBpm = !!(takeBpm && incoming != null && incoming !== oldNum);
  return {
    chart: next,
    bpm: useBpm ? String(incoming) : (bpmValue == null ? "" : String(bpmValue)),
  };
}
