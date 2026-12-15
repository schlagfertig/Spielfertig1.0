import { readFileSync } from "node:fs";
import {
  SKIP_PREFIX, NEXT_PREFIX, SWIPE_EDGE_PX, SWIPE_COMMIT_PX,
  skipStorageKey, playNextStorageKey,
  parseSkipped, toggleSkipped, parsePlayNext, serializePlayNext, togglePlayNext,
  orderWithPlayNext, commitDistance, classifyDrag, swipeIntent, revealFor, rowGestureAllowed,
} from "../src/gigQueue.js";

let failed = 0;
function assert(cond, msg) {
  if (!cond) {
    failed += 1;
    console.error("FAIL:", msg);
  }
}

const songs = [
  { ps_id: 1, title: "Alpha" },
  { ps_id: 2, title: "Bravo" },
  { ps_id: 3, title: "Charlie" },
  { ps_id: 4, title: "Delta" },
  { ps_id: 5, title: "Echo" },
];
const titles = (list) => list.map(s => s.title).join(",");

assert(skipStorageKey(7) === "sf_skip_7" && skipStorageKey(7).startsWith(SKIP_PREFIX), "skip key stays sf_skip_");
assert(playNextStorageKey(7) === "sf_next_7" && playNextStorageKey(7).startsWith(NEXT_PREFIX), "play-next key is session-only");

assert(parseSkipped(null).length === 0, "missing skip list is empty");
assert(parseSkipped("[1,2]").join(",") === "1,2", "skip list parses");
assert(parseSkipped("{").length === 0 && parseSkipped("\"x\"").length === 0, "bad skip payload is empty");

assert(toggleSkipped([], 2).join(",") === "2", "skip adds the song");
assert(toggleSkipped([2, 4], 2).join(",") === "4", "skip again removes it");
assert(toggleSkipped([4], 2).join(",") === "4,2", "skip appends a different song");
assert(songs.map(s => s.ps_id).join(",") === "1,2,3,4,5", "skip toggle does not touch the setlist");

assert(parsePlayNext(null) == null && parsePlayNext("") == null, "missing play-next is unset");
assert(parsePlayNext("5") === 5, "numeric play-next round-trips");
assert(parsePlayNext("\"ps-9\"") === "ps-9", "string play-next round-trips");
assert(parsePlayNext("nope") == null && parsePlayNext("null") == null, "bad play-next is unset");
assert(serializePlayNext(5) === "5" && serializePlayNext("ps-9") === "\"ps-9\"", "play-next serializes");
assert(serializePlayNext(null) === "" && serializePlayNext("") === "", "cleared play-next serializes empty");

assert(togglePlayNext(null, 5) === 5, "first swipe right queues the song");
assert(togglePlayNext(5, 5) == null, "swiping the queued song again clears it");
assert(togglePlayNext(5, 4) === 4, "a different song replaces the queue");
assert(togglePlayNext(5, null) === 5, "empty target leaves the queue");

const queued = orderWithPlayNext(songs, 2, 5);
assert(titles(queued) === "Alpha,Bravo,Echo,Charlie,Delta", "queued song moves to just after the current one");
assert(titles(songs) === "Alpha,Bravo,Charlie,Delta,Echo", "reorder does not write the original list");
assert(queued[2] === songs[4], "reorder keeps the same song object");
assert(titles(orderWithPlayNext(songs, 2, null)) === titles(songs), "clearing the queue restores the original order");
assert(titles(orderWithPlayNext(songs, null, 4)) === "Delta,Alpha,Bravo,Charlie,Echo", "with nothing current the song becomes first");
assert(titles(orderWithPlayNext(songs, 2, 3)) === titles(songs), "a song that is already next stays put");
assert(titles(orderWithPlayNext(songs, 2, 5, [5])) === titles(songs), "a skipped queue target does not move");
assert(titles(orderWithPlayNext(songs, 3, 1)) === "Bravo,Charlie,Alpha,Delta,Echo", "a song from earlier in the set moves to after current");
assert(titles(orderWithPlayNext(songs, 9, 5)) === "Echo,Alpha,Bravo,Charlie,Delta", "unknown current inserts at the start");
assert(orderWithPlayNext(null, 1, 2).length === 0, "no songs stays empty");

const after = orderWithPlayNext(songs, 2, 5);
assert(after[after.findIndex(s => s.ps_id === 2) + 1].ps_id === 5, "the dock next song is the queued one");
assert(after.length === songs.length, "queue does not drop songs");

assert(commitDistance(390) === SWIPE_COMMIT_PX, "wide rows commit at 80px");
assert(commitDistance(200) === 60, "narrow rows commit at 30% of the width");
assert(commitDistance(0) === 80 && commitDistance(null) === 80, "unknown width uses 80px");
assert(swipeIntent(-80, 390) === "skip" && swipeIntent(-79, 390) === "", "right-to-left commits skip at 80px");
assert(swipeIntent(80, 390) === "next" && swipeIntent(79, 390) === "", "left-to-right commits play-next at 80px");
assert(swipeIntent(-60, 200) === "skip" && swipeIntent(60, 200) === "next", "30% width is enough on a short row");
assert(swipeIntent(20, 390) === "", "a short drag snaps back");

assert(classifyDrag(20, 4) === "horizontal", "horizontal movement locks the swipe");
assert(classifyDrag(16, 10) === "horizontal", "horizontal must dominate vertical");
assert(classifyDrag(12, 10) === "", "a shallow diagonal does not lock yet");
assert(classifyDrag(8, 4) === "", "movement under 10px does not lock");
assert(classifyDrag(4, 18) === "vertical", "vertical movement stays a scroll");
assert(classifyDrag(30, 30) === "vertical", "an even diagonal scrolls instead of swiping");

assert(revealFor(-40, false, false).label === "Aus" && revealFor(-40, false, false).tone === "red", "swipe left reveals Aus");
assert(revealFor(-40, true, false).label === "An" && revealFor(-40, true, false).tone === "grey", "swipe left on a skipped row reveals An");
assert(revealFor(40, false, false).label === "Als Nächstes" && revealFor(40, false, false).tone === "teal", "swipe right reveals Als Nächstes");
assert(revealFor(40, false, true).label === "Rückgängig", "swipe right on the queued row reveals Rückgängig");
assert(revealFor(2, false, false) == null, "a tiny drag shows no label");

assert(SWIPE_EDGE_PX >= 24, "edge guard covers the requested left edge");
assert(rowGestureAllowed(10) === false && rowGestureAllowed(24) === false && rowGestureAllowed(SWIPE_EDGE_PX) === false, "row swipes do not start in the edge zone");
assert(rowGestureAllowed(SWIPE_EDGE_PX + 1) === true, "row swipes start inward of the edge");

const gigSrc = readFileSync(new URL("../src/gigMode.jsx", import.meta.url), "utf8");
assert(gigSrc.includes("Tipp: Song nach links wischen = aus, nach rechts = als Nächstes"), "gig mode shows the swipe hint");
assert(gigSrc.includes("sf_gig_swipe_hint"), "the hint is remembered");
assert(gigSrc.includes("skipStorageKey") && gigSrc.includes("playNextStorageKey"), "gig mode uses the session keys");
assert(!gigSrc.includes("AUS") && !gigSrc.includes(">AN<"), "gig mode rows have no AUS button");
assert(!gigSrc.includes("GigMetronome") && !gigSrc.includes("BpmBadge"), "rows do not mount the BPM circle");
assert(!gigSrc.includes("song.drummer"), "per-row drummer is hidden");
assert(gigSrc.includes("nächster"), "queued rows are tagged");
assert(gigSrc.includes("touchAction:\"pan-y\"") || gigSrc.includes("touchAction: \"pan-y\""), "rows keep vertical scrolling");

if (failed) {
  console.error(failed + " assertion(s) failed");
  process.exit(1);
}
console.log("gig queue checks passed");
