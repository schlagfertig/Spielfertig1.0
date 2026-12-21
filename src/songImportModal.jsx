import { useEffect, useMemo, useState } from "react";
import { C } from "./core";
import { Btn, Field, Modal } from "./ui";
import { ChartStrip, sectionLabel, songChart } from "./chart";
import { chartHasForm, suggestExistingSong } from "./songShareImport";
import { capsFor } from "./roles";
import { useI18n } from "./i18n.jsx";

function partBits(part) {
  const cue = String((part && part.cue) || "");
  const bits = cue.split(" · ").map((s) => s.trim()).filter(Boolean);
  if (part && part.id === "X" && bits.length) {
    return { name: bits[0], detail: bits.slice(1).join(" · ") };
  }
  return { name: sectionLabel(part && part.id), detail: cue };
}

function devPreviewSong() {
  return {
    title: "Rosanna",
    artist: "Toto",
    bpm: 112,
    form: [
      { id: "I", bars: 4, cue: "Sidestick" },
      { id: "V", bars: 16, cue: "leise" },
      { id: "X", bars: 4, cue: "Pre-Chorus · build · HH" },
      { id: "C", bars: 8, cue: "voll · Ride" },
      { id: "B", bars: 8, cue: "" },
      { id: "O", bars: 4, cue: "Rit." },
    ],
  };
}

function defaultBandId(bands, activeBandId) {
  const list = Array.isArray(bands) ? bands : [];
  if (activeBandId != null && activeBandId !== "") {
    const hit = list.find((b) => String(b.id) === String(activeBandId));
    if (hit) return String(hit.id);
  }
  if (list.length === 1) return String(list[0].id);
  return "";
}

function ImportErrorDialog({ message, onClose }) {
  const { t } = useI18n();
  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="live-import-error-title"
      style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.85)", zIndex: 1100, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}
    >
      <div style={{ background: C.bgCard, border: "1px solid " + C.redBorder, borderRadius: 14, padding: 22, maxWidth: 420, width: "100%" }}>
        <p id="live-import-error-title" style={{ color: C.white, fontSize: 16, fontWeight: 700, lineHeight: 1.4, marginBottom: 10 }}>
          {t("liveImport.errorTitle")}
        </p>
        <p style={{ color: C.gray, fontSize: 14, lineHeight: 1.5, marginBottom: 16 }}>{message}</p>
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <Btn onClick={onClose} style={{ textTransform: "none", letterSpacing: "0.01em" }}>{t("common.close")}</Btn>
        </div>
      </div>
    </div>
  );
}

function SongImportModal({ imported, bands, songs, members, user, activeBandId, saving, onClose, onCreate, onAssign }) {
  const { t } = useI18n();
  const [bandId, setBandId] = useState(() => defaultBandId(bands, activeBandId));
  const [picked, setPicked] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const song = imported || { title: "", artist: "", bpm: null, form: [] };
  const form = Array.isArray(song.form) ? song.form : [];

  useEffect(() => {
    if (picked) return;
    setBandId(defaultBandId(bands, activeBandId));
  }, [bands, activeBandId, picked]);

  const band = (bands || []).find((b) => String(b.id) === String(bandId)) || null;
  const canEdit = band ? capsFor(band, user, members).editSongs : false;
  const bandSongs = useMemo(
    () => (songs || []).filter((s) => band && String(s.band_id) === String(band.id)),
    [songs, band],
  );
  const suggestion = useMemo(() => suggestExistingSong(bandSongs, song), [bandSongs, song]);
  const suggestionId = suggestion ? suggestion.id : null;

  useEffect(() => {
    setQuery("");
    setSelectedId(null);
  }, [bandId]);

  useEffect(() => {
    if (!assignOpen) return;
    setSelectedId(suggestionId);
  }, [assignOpen, bandId, suggestionId]);

  const q = query.trim().toLowerCase();
  const matched = bandSongs.filter((s) => {
    if (!q) return true;
    const title = String(s.title || "").toLowerCase();
    const artist = String(s.artist || "").toLowerCase();
    return title.includes(q) || artist.includes(q);
  });
  const visible = (() => {
    if (!suggestion) return matched;
    const suggestVisible = matched.some((s) => String(s.id) === String(suggestion.id));
    if (!suggestVisible) return matched;
    return [suggestion, ...matched.filter((s) => String(s.id) !== String(suggestion.id))];
  })();
  const selected = bandSongs.find((s) => String(s.id) === String(selectedId)) || null;
  const overwrite = !!(selected && chartHasForm(songChart(selected)));
  const busy = !!saving;
  const close = () => { if (!busy) onClose(); };

  return (
    <Modal title={t("liveImport.title")} onClose={close}>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <p style={{ color: C.gray, fontSize: 13, lineHeight: 1.45 }}>{t("liveImport.lead")}</p>
        <div style={{ background: "rgba(92,200,184,0.08)", border: "1px solid " + C.tealBorder, borderRadius: 10, padding: "12px 12px 10px" }}>
          <div style={{ color: C.white, fontWeight: 800, fontSize: 20, lineHeight: 1.15 }}>{song.title || t("share.noTitle")}</div>
          <div style={{ color: C.gray, fontSize: 14, marginTop: 3 }}>{song.artist || t("share.noArtist")}</div>
          <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 8, flexWrap: "wrap" }}>
            {typeof song.bpm === "number" && (
              <span style={{ color: "#06120f", background: C.teal, borderRadius: 4, padding: "3px 8px", fontSize: 12, fontWeight: 800, fontFamily: "'Space Mono',monospace" }}>
                {t("liveImport.bpm", { bpm: song.bpm })}
              </span>
            )}
            <span style={{ color: C.grayDim, fontSize: 12, fontWeight: 700, letterSpacing: "0.04em" }}>
              {t("liveImport.parts", { n: form.length })}
            </span>
          </div>
          <ChartStrip chart={{ form }} />
          {form.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 4, marginTop: 8 }}>
              {form.map((part, i) => {
                const bits = partBits(part);
                return (
                  <div key={i} style={{ display: "flex", gap: 8, alignItems: "baseline", fontSize: 13, lineHeight: 1.3 }}>
                    <span style={{ color: C.teal, fontFamily: "'Space Mono',monospace", fontWeight: 700, minWidth: 36, flexShrink: 0 }}>{part.id}{part.bars || ""}</span>
                    <span style={{ color: C.white, fontWeight: 700 }}>{bits.name}</span>
                    {bits.detail ? <span style={{ color: C.gray, minWidth: 0 }}>{bits.detail}</span> : null}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {(bands || []).length === 0 ? (
          <p style={{ color: C.gray, fontSize: 14, lineHeight: 1.45 }}>{t("liveImport.noBands")}</p>
        ) : (
          <div>
            <div style={{ color: C.grayDim, fontSize: 10, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 5 }}>{t("liveImport.band")}</div>
            {(bands || []).length === 1 ? (
              <div style={{ color: C.white, fontSize: 15, fontWeight: 700 }}>{bands[0].name}</div>
            ) : (
              <select
                value={bandId}
                onChange={(e) => { setPicked(true); setBandId(e.target.value); }}
                aria-label={t("liveImport.band")}
                style={{ background: "#161a1d", border: "1px solid #3a454b", color: C.white, borderRadius: 6, padding: "12px 14px", fontSize: 15, fontFamily: "inherit", width: "100%" }}
              >
                <option value="">{t("liveImport.pickBand")}</option>
                {(bands || []).map((b) => (
                  <option key={b.id} value={String(b.id)}>{b.name}</option>
                ))}
              </select>
            )}
          </div>
        )}

        {band && !canEdit && (
          <p style={{ color: C.red, fontSize: 13, lineHeight: 1.4 }}>{t("liveImport.readOnly")}</p>
        )}

        <Btn full disabled={!band || !canEdit || busy} onClick={() => onCreate(band)} style={{ textTransform: "none", letterSpacing: "0.01em" }}>
          {busy ? t("common.saving") : t("liveImport.create")}
        </Btn>
        <Btn
          full
          variant={assignOpen ? "primary" : "outline"}
          disabled={!band || !canEdit || busy}
          onClick={() => setAssignOpen((open) => !open)}
          style={{ textTransform: "none", letterSpacing: "0.01em" }}
        >
          {t("liveImport.assign")}
        </Btn>

        {assignOpen && band && canEdit && (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <Field value={query} onChange={setQuery} placeholder={t("liveImport.search")} spellCheck={false} />
            {bandSongs.length === 0 ? (
              <p style={{ color: C.gray, fontSize: 13 }}>{t("liveImport.noSongs")}</p>
            ) : visible.length === 0 ? (
              <p style={{ color: C.gray, fontSize: 13 }}>{t("liveImport.noMatch")}</p>
            ) : (
              <div role="listbox" aria-label={t("liveImport.assign")} style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 220, overflowY: "auto" }}>
                {visible.map((s) => {
                  const on = selected && String(selected.id) === String(s.id);
                  const suggested = suggestion && String(suggestion.id) === String(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      role="option"
                      aria-selected={on}
                      onClick={() => setSelectedId(s.id)}
                      style={{
                        textAlign: "left",
                        background: on ? C.tealDim : "#161a1d",
                        border: "1px solid " + (on ? C.teal : "#3a454b"),
                        borderRadius: 8,
                        padding: "10px 12px",
                        color: C.white,
                        fontFamily: "inherit",
                        cursor: "pointer",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "baseline" }}>
                        <span style={{ fontWeight: 800, fontSize: 15 }}>{s.title || t("share.noTitle")}</span>
                        {suggested && (
                          <span style={{ color: C.teal, fontSize: 10, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase", flexShrink: 0 }}>{t("liveImport.suggested")}</span>
                        )}
                      </div>
                      <div style={{ color: C.gray, fontSize: 13, marginTop: 2 }}>{s.artist || t("share.noArtist")}</div>
                    </button>
                  );
                })}
              </div>
            )}
            {overwrite && (
              <div style={{ color: C.red, fontSize: 13, lineHeight: 1.4, background: C.redDim, border: "1px solid " + C.redBorder, borderRadius: 6, padding: "8px 10px" }}>
                {t("liveImport.overwrite", { name: selected.title || t("share.noTitle") })}
              </div>
            )}
            <Btn
              full
              disabled={!selected || busy}
              variant={overwrite ? "danger" : "primary"}
              onClick={() => onAssign(band, selected)}
              style={{ textTransform: "none", letterSpacing: "0.01em" }}
            >
              {busy ? t("common.saving") : (overwrite ? t("liveImport.replace") : t("liveImport.assignGo"))}
            </Btn>
          </div>
        )}

        <Btn full variant="ghost" onClick={close} disabled={busy} style={{ textTransform: "none", letterSpacing: "0.01em" }}>{t("common.cancel")}</Btn>
      </div>
    </Modal>
  );
}

export { ImportErrorDialog, SongImportModal, devPreviewSong };
