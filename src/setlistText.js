const REGULAR_SETS = ["Set 1", "Set 2", "Set 3"];
const MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];

function clean(value) {
  return String(value == null ? "" : value).replace(/\s+/g, " ").trim();
}

function formatGigDate(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ""));
  if (!match) return "";
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(year, month - 1, day);
  if (dt.getFullYear() !== year || dt.getMonth() !== month - 1 || dt.getDate() !== day) return "";
  return String(day).padStart(2, "0") + ". " + MONTHS[month - 1] + " " + year;
}

function setHeading(setName) {
  const match = /^Set\s+(\d+)$/.exec(setName);
  return match ? "S" + match[1] : setName;
}

function shareAppUrl(origin) {
  const raw = clean(origin);
  if (!raw) return "";
  let url;
  try { url = new URL(raw); }
  catch (_) { return ""; }
  if (url.protocol !== "https:") return "";
  const host = String(url.hostname || "").replace(/^\[|\]$/g, "").toLowerCase();
  if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) return "";
  if (host === "127.0.0.1" || host === "0.0.0.0" || host === "::1") return "";
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return "";
  if (host.includes(":")) return "";
  return url.origin;
}

function songLine(song, index, showBpm) {
  const title = clean(song.title);
  const artist = clean(song.artist);
  const head = title && artist ? title + " – " + artist : (title || artist);
  let line = (index + 1) + ". " + head;
  if (showBpm && song.bpm) line += " · " + clean(song.bpm) + " BPM";
  return line;
}

function linesForSet(rows, allSongs, showBpm) {
  const ordered = rows.slice().sort((a, b) => a.position - b.position);
  const lines = [];
  ordered.forEach((row) => {
    const song = (allSongs || []).find((item) => item && item.id === row.song_id);
    if (!song) return;
    lines.push(songLine(song, lines.length, showBpm));
  });
  return lines;
}

function formatSetlistText(input) {
  const playlist = input && input.playlist;
  if (!playlist || playlist.id == null) return "";
  const ps = (input.playlistSongs || []).filter((row) => row && row.playlist_id === playlist.id);
  const gigName = clean(input.gig && input.gig.name);
  const playlistName = clean(playlist.name);
  const title = gigName || playlistName || "Setlist";
  const lines = [title];
  if (playlistName && playlistName !== title) lines.push(playlistName);
  const date = formatGigDate(input.gig && input.gig.date);
  if (date) lines.push(date);

  const showBpm = !!(input.prefs && input.prefs.click);
  const groups = [];
  REGULAR_SETS.forEach((setName) => {
    const body = linesForSet(ps.filter((row) => row.set_name === setName), input.allSongs, showBpm);
    if (body.length) groups.push([setHeading(setName), ...body]);
  });
  const encore = linesForSet(ps.filter((row) => row.set_name === "Zugaben"), input.allSongs, showBpm);
  if (encore.length) groups.push(["Zugaben", ...encore]);

  if (groups.length) {
    lines.push("");
    groups.forEach((group, index) => {
      if (index) lines.push("");
      group.forEach((line) => lines.push(line));
    });
  }

  const link = shareAppUrl(input.origin);
  if (link) {
    lines.push("");
    lines.push(link);
  }
  return lines.join("\n");
}

function isShareCancel(err) {
  if (!err) return false;
  if (err.name === "AbortError") return true;
  const msg = String(err.message || err).toLowerCase();
  return msg.includes("abort") || msg.includes("cancel") || msg.includes("abgebrochen");
}

function isNativePlatform() {
  if (typeof window === "undefined" || !window.Capacitor) return false;
  try {
    const cap = window.Capacitor;
    if (typeof cap.isNativePlatform === "function") return !!cap.isNativePlatform();
    if (typeof cap.getPlatform === "function") return cap.getPlatform() !== "web";
  } catch (_) {}
  return false;
}

async function loadCapacitorShare() {
  try {
    const mod = await import("@capacitor/share");
    const Share = mod && mod.Share;
    if (!Share || typeof Share.share !== "function") return null;
    return (payload) => Share.share(payload);
  } catch (_) {
    return null;
  }
}

let capacitorSharePromise = null;

function primeSetlistShare() {
  if (!isNativePlatform() || capacitorSharePromise) return;
  capacitorSharePromise = loadCapacitorShare();
}

async function deliverSetlistText(text, options = {}) {
  const title = clean(options && options.title) || "Setlist";
  const body = String(text || "");
  const payload = { title, text: body, dialogTitle: "Setlist teilen" };
  let native = null;
  if (options && typeof options.nativeShare === "function") native = options.nativeShare;
  else if (isNativePlatform()) {
    if (!capacitorSharePromise) capacitorSharePromise = loadCapacitorShare();
    native = await capacitorSharePromise;
  }
  if (native) {
    try {
      await native(payload);
      return "shared";
    } catch (err) {
      if (isShareCancel(err)) return "cancelled";
    }
  }
  const nav = options && Object.prototype.hasOwnProperty.call(options, "navigator")
    ? options.navigator
    : (typeof navigator !== "undefined" ? navigator : null);
  if (nav && typeof nav.share === "function") {
    try {
      await nav.share({ title, text: body });
      return "shared";
    } catch (err) {
      if (isShareCancel(err)) return "cancelled";
    }
  }
  if (nav && nav.clipboard && typeof nav.clipboard.writeText === "function") {
    await nav.clipboard.writeText(body);
    return "copied";
  }
  const err = new Error("Teilen hat nicht geklappt");
  err.code = "share-unavailable";
  throw err;
}

export { formatSetlistText, deliverSetlistText, isShareCancel, primeSetlistShare, shareAppUrl };
