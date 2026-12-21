import { readFileSync } from "node:fs";
import { deflateRawSync } from "node:zlib";
import {
  MAX_PARTS,
  MAX_PAYLOAD,
  MSG_BAD,
  MSG_NEWER,
  MSG_SUPPORT,
  ShareImportError,
  applyShareToForm,
  applyShareToNewSong,
  bpmFieldIsSet,
  consumeAddressBarShare,
  createLiveImportGate,
  namesNeedChoice,
  decodePayload,
  decodeShareInput,
  extractPayload,
  messageForShareError,
  readLiveImportUrl,
  suggestExistingSong,
} from "../src/songShareImport.js";
import { handleLiveImportUrl } from "../src/liveSongImport.js";

let failed = 0;
function assert(cond, msg) {
  if (!cond) {
    failed += 1;
    console.error("FAIL:", msg);
  }
}

function b64url(buf) {
  return Buffer.from(buf).toString("base64url");
}
function rPayload(data) {
  return "r" + b64url(Buffer.from(JSON.stringify(data), "utf8"));
}
function zPayload(data) {
  return "z" + b64url(deflateRawSync(Buffer.from(JSON.stringify(data), "utf8")));
}
function sameForm(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

async function expectCode(promise, code) {
  try {
    const value = await promise;
    assert(false, "expected " + code + " but got " + JSON.stringify(value));
  } catch (e) {
    assert(e instanceof ShareImportError && e.code === code, "expected " + code + " got " + (e && (e.code || e.message)));
  }
}

const sample = [1, "Rosanna", "Toto", [
  ["intro", 4, "", "Sidestick"],
  ["verse", 16, "leise", ""],
  ["pre", 4, "build", "HH"],
  ["chorus", 8, "voll", "Ride"],
  ["bridge", 8],
  ["solo", 16, "", "Crash"],
  ["break", 2, "", "Sticks"],
  ["custom", 4, "Tag", "BD", "Breakdown"],
  ["outro", 4, "Rit."],
], 112];

const expectedForm = [
  { id: "I", bars: 4, cue: "Sidestick" },
  { id: "V", bars: 16, cue: "leise" },
  { id: "X", bars: 4, cue: "Pre-Chorus · build · HH" },
  { id: "C", bars: 8, cue: "voll · Ride" },
  { id: "B", bars: 8, cue: "" },
  { id: "S", bars: 16, cue: "Crash" },
  { id: "X", bars: 2, cue: "Break · Sticks" },
  { id: "X", bars: 4, cue: "Breakdown · Tag · BD" },
  { id: "O", bars: 4, cue: "Rit." },
];

async function run() {
  const fromR = await decodePayload(rPayload(sample));
  const fromZ = await decodePayload(zPayload(sample));
  assert(fromR.bpm === 112 && fromZ.bpm === 112, "round-trip keeps BPM");
  assert(fromR.title === "Rosanna" && fromR.artist === "Toto", "round-trip keeps title and artist");
  assert(sameForm(fromR.form, expectedForm), "r-payload maps sections and cues");
  assert(sameForm(fromZ.form, fromR.form), "z-payload matches r-payload");

  const wrapped = " \nhttps://spielfertig-trainer.vercel.app/#sf-song=" + zPayload(sample).slice(0, 20) + "\n" + zPayload(sample).slice(20) + " \n";
  const viaUrl = await decodeShareInput(wrapped);
  assert(sameForm(viaUrl.form, expectedForm) && viaUrl.bpm === 112, "full link tolerates whitespace and line breaks");
  const hashOnly = await decodeShareInput("#sf-song=" + rPayload(sample));
  assert(sameForm(hashOnly.form, expectedForm), "hash-only payload decodes");
  const bare = await decodeShareInput("\n  " + rPayload([1, "A", "B", [["verse", 8]]]) + "  ");
  assert(bare.form[0].id === "V" && bare.form[0].bars === 8 && bare.bpm === null, "bare payload with surrounding space");

  const noBpm = await decodePayload(rPayload([1, "Nur", "Text", [["chorus", 8, "laut"]]]));
  assert(noBpm.bpm === null && noBpm.form[0].cue === "laut", "missing BPM is ignored");
  const badBpm = await decodePayload(rPayload([1, "Nur", "Text", [["chorus", 8]], 19]));
  assert(badBpm.bpm === null, "BPM below 20 is ignored");
  const highBpm = await decodePayload(rPayload([1, "Nur", "Text", [["chorus", 8]], 401]));
  assert(highBpm.bpm === null, "BPM above 400 is ignored");
  const edgeBpm = await decodePayload(rPayload([1, "Nur", "Text", [["chorus", 8]], 20]));
  const topBpm = await decodePayload(rPayload([1, "Nur", "Text", [["chorus", 8]], 400]));
  assert(edgeBpm.bpm === 20 && topBpm.bpm === 400, "BPM 20 and 400 are valid");
  const floatBpm = await decodePayload(rPayload([1, "Nur", "Text", [["chorus", 8]], 120.5]));
  assert(floatBpm.bpm === null, "non-integer BPM is ignored");

  await expectCode(decodePayload(rPayload([2, "Neu", "Band", [["verse", 8]]])), "newer");
  assert(messageForShareError(new ShareImportError("newer")) === MSG_NEWER, "newer version message");
  await expectCode(decodeShareInput("das ist kein link"), "bad");
  assert(messageForShareError(new ShareImportError("bad")) === MSG_BAD, "invalid link message");
  assert(messageForShareError(new ShareImportError("big")) === MSG_BAD, "oversize still uses the invalid-link message");
  assert(messageForShareError(new ShareImportError("support")) === MSG_SUPPORT, "missing inflate message");

  const unknown = await decodePayload(rPayload([1, "X", "Y", [["vamp", 1000, "hit", "BD", "Drop"], ["post", 2]]]));
  assert(unknown.form[0].id === "X" && unknown.form[0].bars === 999, "unknown type becomes X and bars clamp to 999");
  assert(unknown.form[0].cue === "Drop · hit · BD", "unknown type keeps its name");
  assert(unknown.form[1].cue === "Post-Chorus", "post maps to Post-Chorus");
  const customEmpty = await decodePayload(rPayload([1, "X", "Y", [["custom", 4, "", "", "   "]]]));
  assert(customEmpty.form[0].cue === "Eigener Teil", "empty custom name falls back");
  const skipped = await decodePayload(rPayload([1, "X", "Y", [["verse", 0], ["inst", "12", "nur Gitarre"]]]));
  assert(skipped.form.length === 1 && skipped.form[0].id === "X" && skipped.form[0].bars === 12, "invalid bars are skipped");
  assert(skipped.form[0].cue === "Instrumental · nur Gitarre", "inst cue");
  await expectCode(decodePayload(rPayload([1, "X", "Y", [["verse", 0], ["chorus", -3]]])), "bad");
  await expectCode(decodePayload(rPayload([1, "X", "Y", "nope"])), "bad");

  const dirty = await decodePayload(rPayload([1, "Cafe\u0301\u0000\u202E", "A\u0007B", [["verse", 8, "Ride\nBell", "BD\u0008"]]]));
  assert(dirty.title === "Café", "title is NFC and stripped of control and bidi");
  assert(dirty.artist === "AB", "artist drops control chars");
  assert(dirty.form[0].cue === "Ride Bell · BD", "cue collapses newlines and drops control chars");

  const longCue = "x".repeat(200);
  const capped = await decodePayload(rPayload([1, "T", "A", [["pre", 4, longCue, "YY"]]]));
  assert(capped.form[0].cue.length <= 120 && capped.form[0].cue.startsWith("Pre-Chorus · "), "cue is capped around 120 chars");

  const hundred = Array.from({ length: MAX_PARTS }, () => ["verse", 4]);
  const okMany = await decodePayload(rPayload([1, "Viel", "Teil", hundred]));
  assert(okMany.form.length === 100, "100 parts are allowed");
  await expectCode(decodePayload(rPayload([1, "Viel", "Teil", hundred.concat([["chorus", 4]])])), "big");
  await expectCode(decodePayload("r" + "A".repeat(MAX_PAYLOAD)), "big");

  const bulky = JSON.stringify([1, "T", "A", [["verse", 8, "A".repeat(70000)]]]);
  assert(Buffer.byteLength(bulky) > 60000, "fixture exceeds the decoded cap");
  const zBig = "z" + b64url(deflateRawSync(Buffer.from(bulky)));
  assert(zBig.length <= MAX_PAYLOAD, "compressed bomb still fits the payload cap");
  await expectCode(decodePayload(zBig), "big");

  const realInflate = globalThis.DecompressionStream;
  globalThis.DecompressionStream = undefined;
  try {
    await expectCode(decodePayload(zPayload([1, "T", "A", [["verse", 4]]])), "support");
  } finally {
    globalThis.DecompressionStream = realInflate;
  }
  const still = await decodePayload(zPayload([1, "T", "A", [["solo", 8, "offen"]]]));
  assert(still.form[0].id === "S" && still.form[0].cue === "offen", "inflate works again after the stub");

  assert(extractPayload("   ") === null, "blank paste is not a payload");
  assert(consumeAddressBarShare({ hash: "#sf-song=" + rPayload(sample) }) === null, "address bar hash is ignored");
  assert(consumeAddressBarShare({ hash: "#d=abc" }) === null, "other hashes are also not song imports");

  const chart = { meter: "6/8", feel: "shuffle", countIn: "2T Click", open: "Ride", ending: "Fermate", form: [{ id: "I", bars: 8, cue: "alt" }] };
  const imported = { bpm: 112, form: [{ id: "V", bars: 16, cue: "leise" }] };
  const kept = applyShareToForm(chart, "100", imported, false);
  assert(kept.bpm === "100", "unchecked BPM leaves the field");
  assert(kept.chart.meter === "6/8" && kept.chart.feel === "shuffle" && kept.chart.countIn === "2T Click", "meter, feel and count-in stay");
  assert(kept.chart.open === "Ride" && kept.chart.ending === "Fermate", "opening and ending stay");
  assert(kept.chart.form.length === 1 && kept.chart.form[0].id === "V" && chart.form[0].cue === "alt", "form is replaced without touching the previous array");
  assert(applyShareToForm(chart, "100", imported, true).bpm === "112", "checked BPM writes the new value");
  assert(applyShareToForm(chart, "112", imported, true).bpm === "112", "equal BPM is not rewritten");

  const fresh = applyShareToNewSong(
    { title: "", artist: "", bpm: "", chart: { meter: "4/4", feel: "", countIn: "", open: "", ending: "", form: [] } },
    { title: "Rosanna", artist: "Toto", bpm: 112, form: [{ id: "V", bars: 16, cue: "leise" }] },
    false,
    false,
  );
  assert(fresh.title === "Rosanna" && fresh.artist === "Toto" && fresh.bpm === "112", "empty new-song fields are filled, including BPM");
  assert(fresh.chart.meter === "4/4" && fresh.chart.form[0].id === "V", "new-song import keeps meter and writes the form");
  const typed = applyShareToNewSong(
    { title: "Alt", artist: "", bpm: "100", chart },
    { title: "Rosanna", artist: "Toto", bpm: 112, form: [{ id: "C", bars: 8, cue: "" }] },
    false,
    false,
  );
  assert(typed.title === "Alt" && typed.artist === "Toto", "unchecked names keep a filled title and fill an empty artist");
  assert(typed.bpm === "100", "unchecked BPM leaves a filled field");
  assert(typed.chart.feel === "shuffle" && typed.chart.form[0].id === "C" && chart.form[0].cue === "alt", "new-song form replace keeps the other chart fields");
  const overwritten = applyShareToNewSong(
    { title: "Alt", artist: "Wer", bpm: "100", chart },
    { title: "Rosanna", artist: "Toto", bpm: 112, form: [{ id: "O", bars: 4, cue: "" }] },
    true,
    true,
  );
  assert(overwritten.title === "Rosanna" && overwritten.artist === "Toto" && overwritten.bpm === "112", "checked names and BPM overwrite");
  const keptBpm = applyShareToNewSong(
    { title: "", artist: "Toto", bpm: "96", chart: { form: [] } },
    { title: "Nur", artist: "", bpm: null, form: [{ id: "I", bars: 4, cue: "" }] },
    true,
    true,
  );
  assert(keptBpm.bpm === "96" && keptBpm.title === "Nur" && keptBpm.artist === "Toto", "a link without BPM leaves the BPM field");
  assert(!namesNeedChoice("", "  ") && namesNeedChoice("Alt", ""), "name checkbox only when a field already has text");
  assert(!bpmFieldIsSet("") && !bpmFieldIsSet("0") && bpmFieldIsSet("100"), "empty BPM is not a set tempo");

  const appSrc = readFileSync(new URL("../src/App.jsx", import.meta.url), "utf8");
  const songsSrc = readFileSync(new URL("../src/songs.jsx", import.meta.url), "utf8");
  const gigSrc = readFileSync(new URL("../src/gigMode.jsx", import.meta.url), "utf8");
  assert(appSrc.includes("consumeAddressBarShare"), "app ignores a trainer hash on open");
  assert(!appSrc.includes("decodeShareInput"), "app does not decode trainer links from the address bar");
  assert(appSrc.includes("startLiveSongImportListener"), "app listens for native song imports");
  const liveSrc = readFileSync(new URL("../src/liveSongImport.js", import.meta.url), "utf8");
  assert(liveSrc.includes("getLaunchUrl") && liveSrc.includes("appUrlOpen"), "cold start and warm start both feed the listener");
  assert(liveSrc.includes("createLiveImportGate"), "duplicate cold-start delivery is gated");
  const writeSrc = readFileSync(new URL("../src/songImportWrite.js", import.meta.url), "utf8");
  assert(!/drummer\s*:/.test(writeSrc), "native import does not write a drummer");
  assert(writeSrc.includes("applyShareToNewSong") && writeSrc.includes("applyShareToForm"), "import uses the existing chart rules");
  const modalSrc = readFileSync(new URL("../src/songImportModal.jsx", import.meta.url), "utf8");
  assert(modalSrc.includes('t("liveImport.create")') && modalSrc.includes('t("liveImport.assign")'), "modal has both actions");
  assert(modalSrc.includes('t("liveImport.overwrite"'), "replacing a form asks first");
  const plist = readFileSync(new URL("../ios/App/App/Info.plist", import.meta.url), "utf8");
  assert(plist.includes("<string>schlagfertiglive</string>"), "iOS URL scheme is schlagfertiglive");
  assert(plist.includes("<string>Editor</string>") && plist.includes("<string>de.schlagfertig.live</string>"), "URL type names the app and the editor role");
  const podfile = readFileSync(new URL("../ios/App/Podfile", import.meta.url), "utf8");
  assert(podfile.includes("pod 'CapacitorApp'"), "Capacitor App plugin is in the Podfile");
  const pkg = readFileSync(new URL("../package.json", import.meta.url), "utf8");
  assert(pkg.includes('"@capacitor/app"'), "package.json depends on @capacitor/app");
  assert(songsSrc.split('t("songs.importForm")').length - 1 === 2, "new-song form and edit dialog both have the import button");
  assert((songsSrc.match(/<SongShareSheet/g) || []).length === 2, "both forms open the sheet");
  assert(songsSrc.includes('mode="new"'), "new-song sheet is marked as new");
  assert(!songsSrc.includes("decodeShareInput"), "songs.jsx does not decode on its own");
  const sheetSrc = readFileSync(new URL("../src/songShareSheet.jsx", import.meta.url), "utf8");
  assert(sheetSrc.includes('t("share.takeNames")'), "new-song sheet can overwrite title and artist");
  assert(sheetSrc.includes("applyShareToForm"), "edit sheet still uses the edit apply");
  assert(sheetSrc.includes('t("share.namesStay")'), "edit sheet still leaves title and artist");
  assert(!gigSrc.includes("ChartEditor"), "gig mode edit has no chart editor");

  const sketchRows = [
    ["verse", 8, "leise", "HH", "Name", "pencil sketch"],
    ["chorus", 4, "laut", "Ride", "", { strokes: [[1, 2]], note: "x" }],
    ["intro", 2, "", "", "", null],
    ["custom", 4, "Tag", "BD", "Breakdown", { sketch: "keep-out" }, "future-field"],
  ];
  const withSketch = [1, "Sketch", "Band", sketchRows, 96, { ignored: true }];
  const noSketch = [1, "Sketch", "Band", sketchRows.map((row) => row.slice(0, 5)), 96];
  const fromSketch = await decodeShareInput(rPayload(withSketch));
  const fromPlain = await decodeShareInput(zPayload(noSketch));
  assert(fromSketch.title === "Sketch" && fromSketch.bpm === 96, "sketch payload keeps title and BPM");
  assert(sameForm(fromSketch.form, fromPlain.form), "index 5 sketch and later fields do not change the form");
  assert(fromSketch.form.length === 4, "string, object and null sketches are all accepted");
  assert(fromSketch.form[0].cue === "leise · HH", "a string sketch is not copied into the cue");
  assert(fromSketch.form[1].id === "C" && fromSketch.form[1].cue === "laut · Ride", "an object sketch is ignored");
  assert(fromSketch.form[2].id === "I" && fromSketch.form[2].cue === "", "a null sketch is ignored");
  assert(fromSketch.form[3].cue === "Breakdown · Tag · BD", "a custom part still uses its name when a sketch follows");
  const dumped = JSON.stringify(fromSketch);
  assert(!dumped.includes("pencil") && !dumped.includes("strokes") && !dumped.includes("keep-out"), "sketch contents are dropped");
  await decodeShareInput(rPayload([1, "A", "B", [["bridge", 8, null, null, null, "sketch"]]]));

  const queryUrl = "schlagfertiglive://import-song?sf-song=" + rPayload(sample);
  const hashUrl = "schlagfertiglive://import-song#sf-song=" + zPayload(sample);
  const fromQuery = await decodeShareInput(queryUrl);
  const fromHash = await decodeShareInput(hashUrl);
  assert(fromQuery.title === "Rosanna" && fromQuery.bpm === 112 && sameForm(fromQuery.form, expectedForm), "query deep link decodes");
  assert(fromHash.title === "Rosanna" && sameForm(fromHash.form, expectedForm), "hash deep link decodes");
  const parsedQuery = readLiveImportUrl(queryUrl);
  const parsedHash = readLiveImportUrl(hashUrl);
  assert(parsedQuery.kind === "import" && parsedQuery.payload === rPayload(sample), "query URL yields the payload");
  assert(parsedHash.kind === "import" && (await decodePayload(parsedHash.payload)).artist === "Toto", "hash URL yields the payload");
  assert(readLiveImportUrl("schlagfertiglive://import").kind === "ignore", "bare import URL is harmless");
  assert(readLiveImportUrl("schlagfertiglive://import?sf-song=" + rPayload([1, "A", "B", [["verse", 4]]])).kind === "import", "import path still carries a payload");
  assert(readLiveImportUrl("schlagfertiglive://import-song").kind === "invalid", "import-song without a payload is invalid");
  assert(readLiveImportUrl("https://spielfertig-trainer.vercel.app/#sf-song=" + rPayload(sample)) === null, "a web hash is not a native import");
  assert(readLiveImportUrl("SCHLAGFERTIGLIVE://Import-Song?sf-song=" + rPayload(sample)).kind === "import", "scheme and host are case-insensitive");

  const gate = createLiveImportGate(1000);
  assert(gate(queryUrl, 0) === true, "first native URL is accepted");
  assert(gate(queryUrl, 500) === false, "the same cold-start URL is not handled twice");
  assert(gate(hashUrl, 500) === true, "a different URL still comes through");
  assert(gate(queryUrl, 1000) === true, "the same URL is accepted again after the window");
  assert(gate("", 2000) === false, "an empty URL is ignored");

  const delivered = [];
  const once = createLiveImportGate(1000);
  await handleLiveImportUrl(queryUrl, (result) => delivered.push(result), once, 0);
  await handleLiveImportUrl(queryUrl, (result) => delivered.push(result), once, 100);
  await handleLiveImportUrl("schlagfertiglive://import", (result) => delivered.push(result), once, 200);
  await handleLiveImportUrl("schlagfertiglive://import-song", (result) => delivered.push({ bad: result.ok === false && result.error && result.error.code }), once, 300);
  assert(delivered.length === 2 && delivered[0].ok === true && delivered[0].song.title === "Rosanna", "listener decodes one copy of a repeated URL");
  assert(delivered[1].bad === "bad", "import-song without a payload reports a bad link");

  const songs = [
    { id: 1, title: "Africa", artist: "Toto" },
    { id: 2, title: "Rosanna", artist: "Someone" },
    { id: 3, title: "Rosanna", artist: "Toto" },
  ];
  assert(suggestExistingSong(songs, { title: "Rosanna", artist: "Toto" }).id === 3, "title and artist outrank title only");
  assert(suggestExistingSong(songs, { title: "rosanna", artist: "" }).id === 2, "exact title is suggested when the artist is absent");
  assert(suggestExistingSong(songs, { title: "Hold the Line", artist: "Toto" }) === null, "a different title is not suggested");

  const link = "https://spielfertig-trainer.vercel.app/#sf-song=" + zPayload(sample);
  const fromLink = await decodeShareInput(link);
  assert(fromLink.title === "Rosanna" && fromLink.bpm === 112 && fromLink.form.length === 9, "sample share link decodes");
  console.log("SAMPLE_SHARE_LINK " + link);

  if (failed) {
    console.error(failed + " assertion(s) failed");
    process.exit(1);
  }
  console.log("song share import checks passed");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
