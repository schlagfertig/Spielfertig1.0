import { readFileSync } from "node:fs";
import { formatSetlistText, deliverSetlistText, isShareCancel, shareAppUrl } from "../src/setlistText.js";

let failed = 0;
function assert(cond, msg) {
  if (!cond) {
    failed += 1;
    console.error("FAIL:", msg);
  }
}

const playlist = { id: 7, name: "Kultursommer Kaufering" };
const gig = { name: "Kultursommer Kaufering", date: "2026-08-15" };
const songs = [
  { id: 1, title: "Africa", artist: "Toto", bpm: 92, key: "F#m" },
  { id: 2, title: "Billie Jean", artist: "Michael Jackson", bpm: 117 },
  { id: 3, title: "September", artist: "Earth, Wind & Fire", bpm: 126 },
  { id: 4, title: "Rosanna", artist: "Toto", bpm: 84 },
];
const rows = [
  { playlist_id: 7, song_id: 2, set_name: "Set 1", position: 2 },
  { playlist_id: 7, song_id: 1, set_name: "Set 1", position: 1 },
  { playlist_id: 7, song_id: 99, set_name: "Set 1", position: 3 },
  { playlist_id: 7, song_id: 3, set_name: "Set 2", position: 1 },
  { playlist_id: 7, song_id: 4, set_name: "Zugaben", position: 1 },
  { playlist_id: 8, song_id: 1, set_name: "Set 1", position: 1 },
];

const full = formatSetlistText({
  playlist,
  gig,
  allSongs: songs,
  playlistSongs: rows,
  prefs: { click: true },
  origin: "https://spielfertig7.vercel.app/setlist",
});

assert(full === [
  "Kultursommer Kaufering",
  "15. August 2026",
  "",
  "S1",
  "1. Africa – Toto · 92 BPM",
  "2. Billie Jean – Michael Jackson · 117 BPM",
  "",
  "S2",
  "1. September – Earth, Wind & Fire · 126 BPM",
  "",
  "Zugaben",
  "1. Rosanna – Toto · 84 BPM",
  "",
  "https://spielfertig7.vercel.app",
].join("\n"), "plain text uses gig name, date, S1/S2, numbers, BPM and the public app");
assert(!full.includes("F#m"), "musical key stays out because the print view does not show it");
assert(!full.includes("Set 3") && !full.includes("\nS3\n"), "an empty set is left out");

const quiet = formatSetlistText({
  playlist,
  gig,
  allSongs: songs,
  playlistSongs: rows,
  prefs: { click: false },
  origin: "http://localhost:5173",
});
assert(quiet.includes("1. Africa – Toto\n"), "without the print click option the BPM column stays hidden");
assert(!quiet.includes("BPM"), "BPM is omitted when print would hide it");
assert(!quiet.includes("http"), "localhost is not a public app link");

const named = formatSetlistText({
  playlist: { id: 7, name: "Abendset" },
  gig,
  allSongs: songs,
  playlistSongs: rows,
  prefs: { click: false },
});
assert(named.startsWith("Kultursommer Kaufering\nAbendset\n15. August 2026\n"), "a different playlist name is kept under the gig");

const bare = formatSetlistText({
  playlist: { id: 7, name: "Probe" },
  allSongs: [{ id: 1, title: "Nur Titel", bpm: 100 }],
  playlistSongs: [{ playlist_id: 7, song_id: 1, set_name: "Set 3", position: 1 }],
});
assert(bare === "Probe\n\nS3\n1. Nur Titel", "no gig falls back to the playlist name and still groups the set");

assert(formatSetlistText(null) === "", "missing playlist shares nothing");
assert(shareAppUrl("capacitor://localhost") === "", "a capacitor origin is not a public link");
assert(shareAppUrl("https://192.168.0.8:5173") === "", "a private address is not a public link");

const pdfSrc = readFileSync(new URL("../src/songPdf.js", import.meta.url), "utf8");
assert(!pdfSrc.includes("skip"), "print view does not drop skipped songs");
assert(full.includes("Africa") && full.includes("Billie Jean") && full.includes("September") && full.includes("Rosanna"), "every song the print view would list is in the text");

const editorSrc = readFileSync(new URL("../src/playlistEditor.jsx", import.meta.url), "utf8");
const pdfAt = editorSrc.indexOf('t("editor.pdf")');
const shareAt = editorSrc.indexOf('t("editor.share")');
const linkAt = editorSrc.indexOf('t("editor.link")');
assert(pdfAt > -1 && shareAt > pdfAt && linkAt > shareAt, "Teilen sits next to PDF, the member link keeps its own button");
assert(editorSrc.includes('show(t("editor.copied"))'), "clipboard fallback uses the existing toast");
assert(editorSrc.includes("isShareCancel"), "a cancelled share is not treated as a failure");
assert(!readFileSync(new URL("../src/setlistText.js", import.meta.url), "utf8").includes("sb."), "share text does not touch stored data");

assert(isShareCancel(Object.assign(new Error("The operation was aborted"), { name: "AbortError" })), "AbortError is a cancel");
assert(isShareCancel(new Error("Share canceled")), "native share cancel is a cancel");
assert(!isShareCancel(new Error("not allowed")), "a real share failure is not a cancel");

function navOf(share, clipboard) {
  return { share, clipboard };
}

let copied = "";
assert(await deliverSetlistText("Geheim", {
  title: "Gig",
  navigator: navOf(async () => {
    const err = new Error("aborted");
    err.name = "AbortError";
    throw err;
  }, { writeText: async (value) => { copied = value; } }),
}) === "cancelled", "AbortError does not fall through");
assert(copied === "", "a cancel does not copy the setlist");

let shared = null;
assert(await deliverSetlistText("Hallo", {
  title: "Gig",
  navigator: navOf(async (payload) => { shared = payload; }, { writeText: async () => { throw new Error("clipboard should stay unused"); } }),
}) === "shared", "navigator.share sends the text");
assert(shared && shared.text === "Hallo" && shared.title === "Gig", "share payload is title plus text");

copied = "";
assert(await deliverSetlistText("Nur Text", {
  title: "Gig",
  navigator: navOf(undefined, { writeText: async (value) => { copied = value; } }),
}) === "copied", "without share the text is copied");
assert(copied === "Nur Text", "clipboard receives the setlist");

let nativePayload = null;
assert(await deliverSetlistText("Nativ", {
  title: "Live",
  navigator: navOf(async () => { throw new Error("web share should wait"); }, { writeText: async () => { throw new Error("no"); } }),
  nativeShare: async (payload) => { nativePayload = payload; },
}) === "shared", "capacitor share is preferred when it is passed");
assert(nativePayload && nativePayload.text === "Nativ" && nativePayload.dialogTitle === "Setlist teilen", "native share gets the setlist");

copied = "";
assert(await deliverSetlistText("Danach", {
  navigator: navOf(undefined, { writeText: async (value) => { copied = value; } }),
  nativeShare: async () => { throw new Error("plugin missing"); },
}) === "copied", "a missing native share falls back to the clipboard");
assert(copied === "Danach", "fallback copy keeps the text");

copied = "";
assert(await deliverSetlistText("Weg", {
  navigator: navOf(undefined, { writeText: async (value) => { copied = value; } }),
  nativeShare: async () => {
    const err = new Error("Share canceled");
    throw err;
  },
}) === "cancelled", "cancelling the native sheet does not copy");
assert(copied === "", "a native cancel does not copy the setlist");

if (failed) {
  console.error(failed + " assertion(s) failed");
  process.exit(1);
}
console.log("setlist text checks passed");
