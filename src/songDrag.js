/** Where a song lands.
 * `gap` is the 0-based slot in the list as it stands now (the dragged song still
 * counts): 0 is before the first song, `length` is after the last.
 * `fromIndex` is that song's index in the same list, or -1 when it comes from
 * the pool or another set.
 * The result is the 1-based position `moveSong` / `addToSet` already expect.
 */
export function dropPosition(gap, fromIndex) {
  const g = Math.max(0, gap | 0);
  const from = fromIndex == null ? -1 : fromIndex;
  let target = g;
  if (from >= 0 && from < target) target -= 1;
  return target + 1;
}

/** Dropping into the gap just before or just after the song doesn't move it. */
export function samePlace(gap, fromIndex) {
  if (fromIndex == null || fromIndex < 0) return false;
  return gap === fromIndex || gap === fromIndex + 1;
}

/** Top half of a row inserts before it, bottom half inserts after it. */
export function gapOnSlot(index, pointerY, rect) {
  if (!rect || !rect.height) return index;
  const mid = rect.top + rect.height / 2;
  return pointerY < mid ? index : index + 1;
}
