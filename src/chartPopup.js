// Chart / song-form display in a setlist.
// Inline keeps the previous strip inside the current song.
// Pop-up leaves every row compact and paints the form over the list.

export function showChartInline(prefs, chartReady) {
  return !!(prefs && prefs.chart && !prefs.chartPopup && chartReady);
}

export function showChartButton(prefs, chartReady) {
  return !!(prefs && prefs.chart && prefs.chartPopup && chartReady);
}

export function chartIdAfterToggle(openId, songId) {
  if (songId == null || songId === "") return openId == null || openId === "" ? null : openId;
  if (openId != null && openId !== "" && String(openId) === String(songId)) return null;
  return songId;
}

// A foot pedal, the next button, or a set change moves the playhead.
// An open pop-up closes on that move so the drummer is never left
// on a form that no longer matches the song in front of them.
export function chartIdAfterPlayheadChange(openId, prevKey, nextKey) {
  if (openId == null || openId === "") return null;
  if (String(prevKey) === String(nextKey)) return openId;
  return null;
}
