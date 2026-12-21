// Turn a decoded Schlagfertig song into the row this app already stores.
// Charts live in specialties. A new song starts from the same empty chart as
// the new-song form (4/4, no notes). Assigning replaces only the form and
// fills BPM when the song has none. Title, artist, notes, length and the
// other chart fields stay. The native app has no drummer field, so none is written.

import { emptyChart, packSpecialties, songChart, songDuration, songNotes } from "./chart.jsx";
import { applyShareToForm, applyShareToNewSong, bpmFieldIsSet } from "./songShareImport.js";

export function newSongPayload(bandId, imported) {
  const chart = emptyChart();
  chart.meter = "4/4";
  const applied = applyShareToNewSong(
    { title: "", artist: "", bpm: "", chart },
    imported || {},
    true,
    true,
  );
  return {
    band_id: bandId,
    title: String(applied.title || "").trim(),
    artist: String(applied.artist || ""),
    bpm: parseInt(applied.bpm, 10) || 0,
    specialties: packSpecialties("", applied.chart, 0),
  };
}

export function assignedSongPatch(song, imported) {
  const chart = songChart(song);
  const bpmNow = song && song.bpm != null && song.bpm !== "" ? String(song.bpm) : "";
  const applied = applyShareToForm(chart, bpmNow, imported || {}, !bpmFieldIsSet(bpmNow));
  return {
    bpm: parseInt(applied.bpm, 10) || 0,
    specialties: packSpecialties(songNotes(song), applied.chart, songDuration(song)),
  };
}
