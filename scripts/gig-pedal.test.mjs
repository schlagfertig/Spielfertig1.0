import { readFileSync } from "node:fs";
import { orderWithPlayNext } from "../src/gigQueue.js";
import {
  PEDAL_DEBOUNCE_MS,
  pedalDirection, isPedalTypingTarget, pedalShouldSwallow, pedalKeyDecision, pedalNeighbor,
} from "../src/gigPedal.js";

let failed = 0;
function assert(cond, msg) {
  if (!cond) {
    failed += 1;
    console.error("FAIL:", msg);
  }
}

assert(PEDAL_DEBOUNCE_MS === 300, "a pedal press is debounced by about 300ms");

const forwardKeys = ["ArrowRight", "ArrowDown", "PageDown", " ", "Space", "Spacebar", "Enter"];
const backKeys = ["ArrowLeft", "ArrowUp", "PageUp"];
for (const key of forwardKeys) {
  assert(pedalDirection(key) === "forward", key + " steps forward");
}
for (const key of backKeys) {
  assert(pedalDirection(key) === "back", key + " steps back");
}
assert(pedalDirection("ArrowRight", "PageDown") === "forward", "the key wins when key and code disagree");
assert(pedalDirection("Unidentified", "ArrowRight") === "forward", "an unidentified forward code still steps");
assert(pedalDirection("Unidentified", "PageUp") === "back", "an unidentified back code still steps");
assert(pedalDirection("Unidentified", "Space") === "forward", "an unidentified space code still steps");
assert(pedalDirection("Unidentified", "NumpadEnter") === "forward", "numpad enter counts as forward");
assert(pedalDirection("Tab") === "" && pedalDirection("Escape") === "" && pedalDirection("Home") === "", "other keys are left alone");
assert(pedalDirection("a") === "" && pedalDirection("") === "" && pedalDirection(undefined) === "", "plain typing is not a pedal");

assert(isPedalTypingTarget({ tagName: "TEXTAREA" }) === true, "a textarea is typing");
assert(isPedalTypingTarget({ tagName: "INPUT" }) === true, "an input is typing");
assert(isPedalTypingTarget({ tagName: "input" }) === true, "a lowercase input is typing");
assert(isPedalTypingTarget({ tagName: "BUTTON" }) === false, "a button is not typing");
assert(isPedalTypingTarget({ tagName: "DIV", closest: () => null }) === false, "a plain div is not typing");
assert(isPedalTypingTarget({ tagName: "DIV", closest: (sel) => sel === "input, textarea" ? { tagName: "TEXTAREA" } : null }) === true, "a node inside a field counts as typing");
assert(isPedalTypingTarget(null) === false && isPedalTypingTarget(undefined) === false, "no target is not typing");

const press = (over = {}) => pedalKeyDecision({
  key: "ArrowRight", repeat: false, typing: false, now: 1000, lastAt: Number.NEGATIVE_INFINITY, ...over,
});

let step = press();
assert(step.step && step.direction === "forward" && step.prevent && step.lastAt === 1000, "the first forward press steps and is swallowed");

step = press({ key: " ", now: 1000 });
assert(step.step && step.prevent && step.direction === "forward", "space steps forward and is swallowed so it cannot scroll");

step = press({ key: "Enter" });
assert(step.direction === "forward" && step.step && step.prevent, "enter steps forward and is swallowed");

step = press({ key: "PageDown" });
assert(step.direction === "forward" && step.step, "page down steps forward");

step = press({ key: "ArrowLeft" });
assert(step.direction === "back" && step.step && step.prevent, "arrow left steps back");

step = press({ key: "ArrowUp" });
assert(step.direction === "back" && step.step, "arrow up steps back");

step = press({ key: "PageUp" });
assert(step.direction === "back" && step.step, "page up steps back");

step = press({ key: "ArrowDown", now: 1100, lastAt: 1000 });
assert(!step.step && step.prevent && step.lastAt === 1000 && step.direction === "forward", "a second pedal key inside 300ms does not take another step");

step = press({ key: "PageDown", now: 1299, lastAt: 1000 });
assert(!step.step && step.prevent, "299ms is still the same press");

step = press({ key: "ArrowRight", now: 1300, lastAt: 1000 });
assert(step.step && step.lastAt === 1300, "a press at 300ms is a new step");

step = press({ key: "ArrowLeft", now: 1050, lastAt: 1000 });
assert(!step.step && step.prevent && step.direction === "back", "the debounce is shared across directions so one press cannot step twice");

step = press({ repeat: true, now: 5000, lastAt: 1000 });
assert(!step.step && step.prevent && step.lastAt === 1000, "key repeat never steps, even after the debounce window");

step = press({ key: " ", typing: true, now: 1000 });
assert(!step.step && !step.prevent && step.direction === "", "space in a field is left alone");

step = press({ key: "Enter", typing: true });
assert(!step.prevent && !step.step, "enter in a field is left alone");

step = press({ key: "ArrowRight", ctrlKey: true });
assert(!step.prevent && !step.step, "ctrl plus an arrow is not a pedal");

step = press({ key: "ArrowLeft", metaKey: true });
assert(!step.prevent, "meta plus an arrow is not a pedal");

step = press({ key: "PageDown", altKey: true });
assert(!step.prevent, "alt plus page down is not a pedal");

step = press({ key: "Tab" });
assert(!step.prevent && !step.step, "tab is not swallowed");

step = press({ key: "Unidentified", code: "ArrowDown", now: 2000, lastAt: 1000 });
assert(step.step && step.direction === "forward" && step.prevent, "a pedal that only reports a code still steps");

assert(pedalShouldSwallow({ key: " ", typing: false }) === true, "space is swallowed outside a field");
assert(pedalShouldSwallow({ key: " ", typing: true }) === false, "space is not swallowed inside a field");
assert(pedalShouldSwallow({ key: "a" }) === false, "a letter is not swallowed");
assert(pedalKeyDecision().step === false && pedalKeyDecision(null).prevent === false, "an empty event does nothing");

const songs = [
  { ps_id: 1, title: "Alpha" },
  { ps_id: 2, title: "Bravo" },
  { ps_id: 3, title: "Charlie" },
  { ps_id: 4, title: "Delta" },
  { ps_id: 5, title: "Echo" },
];
const skipped = [2];
const ordered = orderWithPlayNext(songs, 1, 5, skipped);
const live = ordered.filter(s => !skipped.includes(s.ps_id));
assert(live.map(s => s.title).join(",") === "Alpha,Echo,Charlie,Delta", "the stage order drops the skipped song and plays the queued one next");

assert(pedalNeighbor(live, null, "forward").title === "Alpha", "with nothing current, forward starts the first song");
assert(pedalNeighbor(live, null, "back") == null, "with nothing current, back stays put");
assert(pedalNeighbor(live, 1, "forward").title === "Echo", "forward follows als Nächstes");
assert(pedalNeighbor(live, 5, "forward").title === "Charlie", "forward continues after the queued song");
assert(pedalNeighbor(live, 5, "back").title === "Alpha", "back returns to the song before als Nächstes");
assert(pedalNeighbor(live, 1, "back") == null, "back on the first song stays put");
assert(pedalNeighbor(live, 4, "forward") == null, "forward on the last song stays put");
assert(pedalNeighbor(live, 3, "back").title === "Echo", "back walks the stage order");
assert(!live.some(s => s.ps_id === 2) && pedalNeighbor(live, 1, "forward").ps_id !== 2, "a skipped song is never the next step");
assert(pedalNeighbor(live, 9, "forward").title === "Alpha", "an unknown current song starts at the first");
assert(pedalNeighbor(live, "1", "forward").title === "Alpha", "a mismatched id is not the current song");
assert(pedalNeighbor([], 1, "forward") == null && pedalNeighbor(null, 1, "back") == null, "no songs means no step");
assert(pedalNeighbor(live, 1, "sideways") == null, "an unknown direction does not pick a song");
assert(titlesStay(songs), "choosing a neighbor does not rewrite the setlist");

function titlesStay(list) {
  return list.map(s => s.title).join(",") === "Alpha,Bravo,Charlie,Delta,Echo";
}

const gigSrc = readFileSync(new URL("../src/gigMode.jsx", import.meta.url), "utf8");
const sharedSrc = readFileSync(new URL("../src/shared.jsx", import.meta.url), "utf8");
const editorSrc = readFileSync(new URL("../src/playlistEditor.jsx", import.meta.url), "utf8");
assert(gigSrc.includes("pedalKeyDecision") && gigSrc.includes("pedalNeighbor"), "gig mode uses the pedal step");
assert(gigSrc.includes('addEventListener("keydown"') && gigSrc.includes('addEventListener("keyup"'), "gig mode listens for pedal keys");
assert(gigSrc.includes('removeEventListener("keydown"') && gigSrc.includes('removeEventListener("keyup"'), "the pedal listener leaves with gig mode");
assert(gigSrc.includes("isPedalTypingTarget"), "gig mode ignores keys while typing");
assert(gigSrc.includes('pedalNeighbor(live, currentSongId, "forward")'), "the dock next song and the pedal share one step");
assert(!sharedSrc.includes("pedalKeyDecision") && !editorSrc.includes("pedalKeyDecision"), "other views do not listen for the pedal");

if (failed) {
  console.error(failed + " assertion(s) failed");
  process.exit(1);
}
console.log("gig pedal checks passed");
