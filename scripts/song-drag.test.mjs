import { dropPosition, gapOnSlot, samePlace } from "../src/songDrag.js";

let failed = 0;
function assert(cond, msg) {
  if (!cond) {
    failed += 1;
    console.error("FAIL:", msg);
  }
}

assert(dropPosition(0, -1) === 1, "pool or other set lands before the first song");
assert(dropPosition(3, -1) === 4, "appending uses the slot after the last song");
assert(dropPosition(2, 0) === 2, "moving the first song down one accounts for its removal");
assert(dropPosition(3, 0) === 3, "moving the first song to the end");
assert(dropPosition(0, 2) === 1, "moving the last song to the front");
assert(dropPosition(1, 2) === 2, "moving the last song up by one");
assert(dropPosition(2, 2) === 3, "a gap on the song itself stays put");
assert(dropPosition(3, 2) === 3, "the gap just after the song stays put");
assert(dropPosition(-4, -1) === 1, "a negative gap clamps to the start");

assert(samePlace(2, 2) === true, "gap on the dragged song is a no-op");
assert(samePlace(3, 2) === true, "gap just after the dragged song is a no-op");
assert(samePlace(1, 2) === false, "a real move up is not a no-op");
assert(samePlace(4, 2) === false, "a real move down is not a no-op");
assert(samePlace(0, -1) === false, "a song from outside the set always lands");

assert(gapOnSlot(1, 90, { top: 80, height: 40 }) === 1, "top half inserts before the row");
assert(gapOnSlot(1, 100, { top: 80, height: 40 }) === 2, "the midline and below insert after the row");
assert(gapOnSlot(1, 110, { top: 80, height: 40 }) === 2, "bottom half inserts after the row");
assert(gapOnSlot(0, 0, null) === 0, "a missing rect still returns the slot");

if (failed) {
  console.error(failed + " failed");
  process.exit(1);
}
console.log("song-drag ok");
