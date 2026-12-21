import { useEffect, useState } from "react";
import { SETS, fmtDuration, setDrummerName } from "./core";
import { multiDrummerUi } from "./native";
import { songDuration, songNotes } from "./chart";
import { useIsNarrow } from "./ui";
import { useWakeLock } from "./wakeLock";
import { LangToggle, useI18n } from "./i18n.jsx";
import { formatLongDate, setLabel } from "./i18n.js";

const BG = "#161A1D";
const TEAL = "#5CC8B8";
const GOLD = "#E8B84B";
const WHITE = "#f4f7f6";
const GRAY = "#8a969c";
const DIM = "#5a666c";
const LINE = "#2a3236";
const MONO = "'Space Mono',monospace";
const STORE = "sf_my_notes";

function readStore() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE) || "{}");
    return raw && typeof raw === "object" ? raw : {};
  } catch (_) { return {}; }
}

function notesFor(scope) {
  const all = readStore();
  const prefix = String(scope) + ":";
  const out = {};
  Object.keys(all).forEach((key) => {
    if (!key.startsWith(prefix)) return;
    const text = String(all[key] || "").trim();
    if (text) out[key.slice(prefix.length)] = text;
  });
  return out;
}

function writeNote(scope, songId, text) {
  const all = readStore();
  const key = String(scope) + ":" + String(songId);
  const next = String(text || "").trim();
  if (next) all[key] = next;
  else delete all[key];
  try { localStorage.setItem(STORE, JSON.stringify(all)); } catch (_) {}
  return notesFor(scope);
}

function clockOf(list, openLabel) {
  let total = 0;
  let missing = 0;
  (list || []).forEach((song) => {
    const n = songDuration(song);
    if (n) total += n;
    else missing += 1;
  });
  if (!total) return missing ? (openLabel || "Dauer offen") : "";
  return fmtDuration(total) + (missing ? "+" : "");
}

function songKey(song) {
  if (song && song.id != null && song.id !== "") return String(song.id);
  return "ps:" + String((song && (song.ps_id || song.position)) || "");
}

export function joinSetlist(psRows, songRows) {
  return (psRows || []).map((row) => {
    const song = (songRows || []).find((s) => String(s.id) === String(row.song_id)) || {};
    return {
      ...song,
      id: song.id != null ? song.id : row.song_id,
      set_name: row.set_name,
      position: row.position,
      ps_id: row.id,
    };
  });
}

export function SurfaceToggle({ mode, onOverview, onLive }) {
  const { t } = useI18n();
  const item = (id, label, onClick) => {
    const on = mode === id;
    return (
      <button type="button" onClick={onClick} aria-pressed={on} style={{
        flex: 1, border: "none", cursor: "pointer", fontFamily: "inherit",
        background: on ? TEAL : "transparent", color: on ? "#06120f" : GRAY,
        borderRadius: 6, padding: "7px 8px", fontSize: 12, fontWeight: 800,
        letterSpacing: "0.06em", textTransform: "uppercase",
      }}>{label}</button>
    );
  };
  return (
    <div role="group" aria-label={t("overview.view")} style={{ display: "flex", gap: 4, padding: 3, background: "#101416", border: "1px solid " + LINE, borderRadius: 8 }}>
      {item("overview", t("overview.overview"), onOverview)}
      {item("live", t("overview.live"), onLive)}
    </div>
  );
}

const btnQuiet = {
  background: "transparent", color: GRAY, border: "1px solid " + LINE, borderRadius: 6,
  padding: "8px 12px", fontFamily: "inherit", fontWeight: 700, cursor: "pointer",
};

export function SetlistOverview({ playlist, bandName, gigName, gigDate, songs, setDrummers, onBack, onShowLive }) {
  const { t, lang } = useI18n();
  useWakeLock(true);
  const wide = !useIsNarrow(800);
  const list = Array.isArray(songs) ? songs : [];
  const filled = SETS.filter((set) => list.some((song) => song.set_name === set));
  const [active, setActive] = useState(filled[0] || "");
  const shown = filled.includes(active) ? active : (filled[0] || "");
  const scope = playlist && playlist.id != null && playlist.id !== "" ? String(playlist.id) : "share";
  const [mine, setMine] = useState(() => notesFor(scope));
  const [editId, setEditId] = useState(null);
  const [draft, setDraft] = useState("");
  useEffect(() => { setMine(notesFor(scope)); setEditId(null); setActive(""); }, [scope]);

  const inSet = list.filter((song) => song.set_name === shown).slice().sort((a, b) => (a.position || 0) - (b.position || 0));
  const multiDrummer = multiDrummerUi();
  const setDrum = multiDrummer ? setDrummerName(setDrummers, playlist && playlist.id, shown) : "";
  const title = (gigName || (playlist && playlist.name) || "Setlist");
  const playlistName = playlist && playlist.name && playlist.name !== title ? playlist.name : "";
  const dateLabel = formatLongDate(gigDate, lang);
  const total = clockOf(list, t("overview.durationOpen"));
  const setDur = clockOf(inSet, t("overview.durationOpen"));
  const cols = wide ? "40px minmax(0,1.5fr) minmax(0,1fr) 56px 56px" : "32px minmax(0,1fr) 46px 50px";
  const pad = wide ? "0 28px" : "0 16px";
  const num = { fontFamily: MONO, fontSize: 12, textAlign: "right", color: WHITE, paddingTop: 2, whiteSpace: "nowrap" };
  const titleStyle = {
    color: WHITE, fontWeight: 700, fontSize: wide ? 17 : 15, lineHeight: 1.25,
    display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical",
    overflow: "hidden", overflowWrap: "anywhere",
  };

  const openNote = (song) => {
    const id = songKey(song);
    if (editId === id) { setEditId(null); return; }
    setEditId(id);
    setDraft(mine[id] || "");
  };

  return (
    <div data-screen="setlist-overview" style={{ position: "fixed", inset: 0, zIndex: 200, background: BG, color: WHITE, display: "flex", flexDirection: "column", fontFamily: "'Raleway',sans-serif", paddingTop: "env(safe-area-inset-top)", overflow: "hidden" }}>
      <style>{"[data-screen=setlist-overview] .ov-row:focus-visible{outline:1px solid #5CC8B8;outline-offset:-2px}[data-screen=setlist-overview] .ov-row:hover{background:rgba(255,255,255,0.03)}"}</style>
      <header style={{ flexShrink: 0, padding: wide ? "16px 28px 8px" : "12px 16px 6px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6, minWidth: 0 }}>
          {onBack ? <button type="button" onClick={onBack} style={{ ...btnQuiet, color: TEAL, padding: "6px 10px", flexShrink: 0 }}>{t("common.back")}</button> : null}
          <LangToggle/>
          {bandName ? <div style={{ color: TEAL, fontSize: 10, fontWeight: 800, letterSpacing: "0.16em", textTransform: "uppercase", overflowWrap: "anywhere" }}>{bandName}</div> : null}
        </div>
        <div style={{ fontFamily: "'Bebas Neue',cursive", fontSize: wide ? 40 : 32, letterSpacing: "0.04em", lineHeight: 0.95, overflowWrap: "anywhere" }}>{title}</div>
        {playlistName ? <div style={{ color: GRAY, fontSize: 13, marginTop: 3 }}>{playlistName}</div> : null}
        {(dateLabel || total) ? (
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, marginTop: 6, color: GRAY, fontSize: 13 }}>
            <span>{dateLabel}</span>
            <span style={{ fontFamily: MONO, color: WHITE, flexShrink: 0 }}>{total ? t("overview.total", { time: total }) : ""}</span>
          </div>
        ) : null}
        {onShowLive ? <div style={{ marginTop: 10, maxWidth: wide ? 420 : "none" }}><SurfaceToggle mode="overview" onOverview={() => {}} onLive={onShowLive} /></div> : null}
      </header>
      <div role="tablist" aria-label={t("overview.sets")} style={{ flexShrink: 0, display: "flex", gap: 6, overflowX: "auto", padding: wide ? "4px 28px 8px" : "4px 16px 8px" }}>
        {filled.map((set) => {
          const on = set === shown;
          return (
            <button key={set} type="button" role="tab" aria-selected={on} onClick={() => { setActive(set); setEditId(null); }} style={{
              flexShrink: 0, background: on ? TEAL : "transparent", color: on ? "#06120f" : GRAY,
              border: "1px solid " + (on ? TEAL : "#333"), borderRadius: 4, padding: "7px 14px",
              fontSize: 12, fontWeight: 800, letterSpacing: "0.06em", textTransform: "uppercase",
              cursor: "pointer", fontFamily: "inherit",
            }}>{setLabel(set, lang)}</button>
          );
        })}
      </div>
      <div style={{ flex: 1, minHeight: 0, overflowY: "auto", paddingBottom: "calc(12px + env(safe-area-inset-bottom))" }}>
        {shown ? (
          <div style={{ position: "sticky", top: 0, zIndex: 2, background: BG, padding: pad, borderBottom: "1px solid " + LINE }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8, paddingTop: 8 }}>
              <div style={{ color: TEAL, fontSize: 13, fontWeight: 800, letterSpacing: "0.14em", textTransform: "uppercase" }}>{setLabel(shown, lang)}</div>
              <div style={{ color: GRAY, fontSize: 12, fontFamily: MONO }}>{t(inSet.length === 1 ? "overview.songOne" : "overview.songMany", { n: inSet.length })}{setDur ? " · " + setDur : ""}</div>
            </div>
            {setDrum ? <div style={{ color: WHITE, fontSize: 15, fontWeight: 700, marginTop: 3 }}>{t("overview.drums", { name: "" })}<span style={{ color: TEAL }}>{setDrum}</span></div> : null}
            <div style={{ display: "grid", gridTemplateColumns: cols, columnGap: 8, color: DIM, fontSize: 9, fontWeight: 800, letterSpacing: "0.12em", textTransform: "uppercase", padding: "8px 0 6px" }}>
              <div>#</div>
              <div>{t("overview.title")}</div>
              {wide ? <div>{t("overview.artist")}</div> : null}
              <div style={{ textAlign: "right" }}>BPM</div>
              <div style={{ textAlign: "right" }}>{t("overview.time")}</div>
            </div>
          </div>
        ) : null}
        <div style={{ padding: pad }}>
          {!shown ? <div style={{ color: DIM, textAlign: "center", padding: "28px 0" }}>{t("overview.empty")}</div> : null}
          {inSet.map((song) => {
            const id = songKey(song);
            const note = String(songNotes(song) || "").trim();
            const personal = mine[id] || "";
            const editing = editId === id;
            const rowDrum = !multiDrummer || setDrum ? "" : String(song.drummer || "").trim();
            return (
              <div key={song.ps_id || id} style={{ borderBottom: "1px solid " + LINE, background: editing ? "#1c2226" : "transparent" }}>
                <button type="button" className="ov-row" onClick={() => openNote(song)} aria-label={t("overview.noteAria", { title: song.title || t("overview.songFallback") })} style={{
                  display: "block", width: "100%", textAlign: "left", background: "transparent", border: "none",
                  boxShadow: personal ? "inset 2px 0 0 " + TEAL : "none",
                  color: "inherit", font: "inherit", cursor: "pointer", padding: "10px 0 8px",
                }}>
                  <div style={{ display: "grid", gridTemplateColumns: cols, columnGap: 8, alignItems: "start" }}>
                    <div style={{ ...num, textAlign: "left", color: DIM }}>{song.position}</div>
                    <div style={{ minWidth: 0 }}>
                      <div style={titleStyle}>{song.title}</div>
                      {!wide && song.artist ? <div style={{ color: GRAY, fontSize: 12, marginTop: 2, overflowWrap: "anywhere" }}>{song.artist}</div> : null}
                      {rowDrum ? <div style={{ color: GRAY, fontSize: 11, marginTop: 2 }}>{t("overview.drums", { name: rowDrum })}</div> : null}
                    </div>
                    {wide ? <div style={{ color: GRAY, fontSize: 14, paddingTop: 2, overflowWrap: "anywhere" }}>{song.artist}</div> : null}
                    <div style={{ ...num, color: song.bpm > 0 ? TEAL : DIM }}>{song.bpm > 0 ? song.bpm : "–"}</div>
                    <div style={num}>{fmtDuration(songDuration(song)) || "–"}</div>
                  </div>
                  {note ? <div style={{ color: GOLD, fontSize: 13, lineHeight: 1.35, marginTop: 6, whiteSpace: "pre-wrap" }}>{note}</div> : null}
                  {personal && !editing ? (
                    <div style={{ marginTop: 5 }}>
                      <div style={{ color: TEAL, fontSize: 13, lineHeight: 1.35, whiteSpace: "pre-wrap" }}>
                        <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase", marginRight: 6 }}>{t("overview.myNote")}</span>
                        {personal}
                      </div>
                      <div style={{ color: DIM, fontSize: 10, marginTop: 2 }}>{t("overview.deviceOnly")}</div>
                    </div>
                  ) : null}
                </button>
                {editing ? (
                  <form onSubmit={(e) => { e.preventDefault(); setMine(writeNote(scope, id, draft)); setEditId(null); }} style={{ padding: "0 0 12px" }}>
                    <label style={{ display: "block", color: TEAL, fontSize: 10, fontWeight: 800, letterSpacing: "0.12em", textTransform: "uppercase", marginBottom: 6 }}>{t("overview.myNote")}</label>
                    <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={2} placeholder={t("overview.notePh")} autoFocus aria-label={t("overview.myNote")}
                      style={{ width: "100%", boxSizing: "border-box", background: BG, color: WHITE, border: "1px solid " + TEAL, borderRadius: 6, padding: "8px 10px", fontFamily: "inherit", fontSize: 16, lineHeight: 1.4, resize: "vertical" }} />
                    <div style={{ color: DIM, fontSize: 11, margin: "6px 0 8px" }}>{t("overview.noteStays")}</div>
                    <div style={{ display: "flex", gap: 8 }}>
                      <button type="submit" style={{ background: TEAL, color: "#06120f", border: "none", borderRadius: 6, padding: "8px 12px", fontWeight: 800, fontFamily: "inherit", cursor: "pointer" }}>{t("common.save")}</button>
                      {personal ? <button type="button" onClick={() => { setDraft(""); setMine(writeNote(scope, id, "")); setEditId(null); }} style={btnQuiet}>{t("overview.delete")}</button> : null}
                    </div>
                  </form>
                ) : null}
              </div>
            );
          })}
          <div style={{ color: DIM, fontSize: 11, lineHeight: 1.4, padding: "14px 0 8px" }}>{t("overview.tapHint")}</div>
        </div>
      </div>
    </div>
  );
}
