import { C } from "./core";
import { useI18n } from "./i18n.jsx";

function SongFold({ notes, lyrics, notesOpen, lyricsOpen, border, compact, onEditNotes }) {
  const { t } = useI18n();
  const showN = !!(notesOpen && notes);
  const showL = !!(lyricsOpen && lyrics);
  if (!showN && !showL) return null;
  const pad = compact ? "12px 14px" : "14px 16px";
  const fs = compact ? 14 : 18;
  const sideBySide = showN && showL;
  return (
    <div
      onClick={e=>e.stopPropagation()}
      style={{
        display:"flex",
        flexWrap:"wrap",
        background:C.lyricsBg,
        border:"2px solid "+border,
        borderTop:"none",
        borderRadius:"0 0 7px 7px",
        overflow:"hidden",
      }}
    >
      {showN && (
        <div style={{
          flex: sideBySide ? "0 1 340px" : "1 1 100%",
          minWidth: sideBySide ? 220 : 0,
          maxWidth: sideBySide ? "42%" : "100%",
          padding:pad,
          borderRight: sideBySide ? "1px solid "+border : "none",
          boxSizing:"border-box",
        }}>
          <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:8 }}>
            <div style={{ color:C.teal, fontSize:10, fontWeight:700, letterSpacing:"0.12em", textTransform:"uppercase", flex:1 }}>{t("common.notes")}</div>
            {onEditNotes && (
              <button onClick={onEditNotes} style={{ background:"transparent", border:"none", color:C.teal, cursor:"pointer", fontSize:14, padding:0 }}>✎</button>
            )}
          </div>
          <div style={{ color:C.lyricsText, fontSize:fs, lineHeight:1.6, whiteSpace:"pre-wrap", fontStyle:"italic" }}>{notes}</div>
        </div>
      )}
      {showL && (
        <div style={{ flex:"1 1 380px", minWidth:0, padding:pad, boxSizing:"border-box" }}>
          <div style={{ color:C.teal, fontSize:10, fontWeight:700, letterSpacing:"0.12em", textTransform:"uppercase", marginBottom:8 }}>{t("common.lyrics")}</div>
          <div style={{ color:C.lyricsText, fontSize:fs, lineHeight:1.7, whiteSpace:"pre-wrap" }}>{lyrics}</div>
        </div>
      )}
    </div>
  );
}

function FoldBtn({ on, title, kind, icon, onClick, marker, label }) {
  const mark = label || (kind === "lyrics" ? "Tx" : kind === "notes" ? "N" : (icon || "·"));
  return (
    <button
      type="button"
      data-marker={marker || undefined}
      aria-label={title}
      aria-pressed={!!on}
      onClick={e=>{ e.stopPropagation(); if (onClick) onClick(); }}
      title={title}
      style={{
        background: on ? "rgba(0,0,0,0.12)" : "transparent",
        border: "1px solid " + (on ? "rgba(0,0,0,0.35)" : "rgba(0,0,0,0.22)"),
        borderRadius: 4,
        color: on ? "#000" : "inherit",
        cursor: "pointer",
        fontSize: label ? 11 : 12,
        fontWeight: 800,
        letterSpacing: "0.04em",
        textTransform: label ? "uppercase" : undefined,
        padding: label ? "6px 8px" : "4px 7px",
        minHeight: label ? 32 : undefined,
        flexShrink: 0,
        fontFamily: "inherit",
      }}
    >{mark}</button>
  );
}

export { SongFold, FoldBtn };
