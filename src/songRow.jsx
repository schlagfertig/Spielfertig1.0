import { useState } from "react";
import { useI18n } from "./i18n.jsx";
import { setLabel } from "./i18n.js";
import { C, fmtDuration, sb, SETS, dStyle } from "./core";
import { Btn, Badge } from "./ui";
import { useMetronome } from "./audio";
import { SongFold, FoldBtn } from "./songPanels";
import { ChartLine, packSpecialties, songNotes, songChart, songDuration } from "./chart";

function DragHandle({ onPointerDown, roomy }) {
  const { t } = useI18n();
  return (
    <div
      role="button"
      aria-label={t("row.drag")}
      title={t("row.drag")}
      data-drag-handle="1"
      onPointerDown={(e) => { e.stopPropagation(); if (onPointerDown) onPointerDown(e); }}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}
      style={{
        width: roomy ? 44 : 28,
        height: roomy ? 44 : 32,
        flexShrink: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 6,
        color: C.grayDim,
        background: roomy ? "rgba(255,255,255,0.05)" : "transparent",
        border: roomy ? "1px solid #314044" : "none",
        cursor: "grab",
        touchAction: "none",
        userSelect: "none",
        WebkitUserSelect: "none",
        WebkitTouchCallout: "none",
        fontSize: roomy ? 18 : 16,
        lineHeight: 1,
      }}
    >⠿</div>
  );
}

function SongRow({ song, onDelete, onEdit, pos, draggable, grip, onDragStart, onDrop, onDragOver, isDragging, dropActive, extra, showDrummer=true, tintDrummer=true, onGripPointerDown, onCardPointerDown, columns }) {
  const { t } = useI18n();
  const st = tintDrummer ? dStyle(song.drummer) : { bg: C.bgCard, border: "#2f383d", badge: C.gray };
  const { active, beat, toggle } = useMetronome(song.bpm);
  const [showLyrics, setShowLyrics] = useState(false);
  const [showNotes, setShowNotes] = useState(false);
  const notes = songNotes(song);
  const chart = songChart(song);
  const foldOpen = (showNotes && notes) || (showLyrics && song.lyrics);
  const pulseColor  = beat?"#fff":active?C.teal:C.grayDim;
  const pulseGlow   = beat?`0 0 10px 4px ${C.teal}`:active?`0 0 4px 1px ${C.tealBorder}`:"none";
  const pulseBorder = active?`1px solid ${beat?"#fff":C.teal}`:"1px solid #3a454b";
  const posEl = pos!==undefined&&<div style={{ color:C.grayDim, fontSize:11, width:18, textAlign:"right", flexShrink:0, fontFamily:"'Space Mono',monospace" }}>{pos}</div>;
  const showGrip = !!(grip || draggable);
  const gripEl = showGrip&&<DragHandle roomy={!!columns} onPointerDown={onGripPointerDown}/>;
  const bpmEl = song.bpm>0&&(
    <button onClick={toggle} title={`${active ? t("row.clickStop") : t("row.clickStart")} (${song.bpm} BPM)`}
      style={{ background:"transparent", border:pulseBorder, borderRadius: columns?16:"50%", width: columns?"auto":32, minWidth:32, height:32, flexShrink:0, cursor:"pointer", padding: columns?"0 6px 0 4px":0, display:"flex", alignItems:"center", justifyContent:"center", gap: columns?4:0, boxShadow:pulseGlow, transition:"border-color .05s,box-shadow .05s" }}>
      <div style={{ width:14, height:14, borderRadius:"50%", background:pulseColor, transition:"background .05s", boxShadow:beat?`0 0 6px 3px ${C.teal}`:"none", flexShrink:0 }}/>
      {columns&&<span style={{ color:active?C.teal:C.grayDim, fontFamily:"'Space Mono',monospace", fontSize:10, fontWeight:700 }}>{song.bpm}</span>}
    </button>
  );
  const titleEl = (
    <div style={{ flex:1, minWidth:0 }}>
      <div style={{ fontWeight:600, color:C.white, fontSize:15, lineHeight:1.25, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>{song.title}</div>
      <div style={{ color:C.gray, fontSize:12, ...(columns ? { whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" } : null) }}>
        {song.artist}
        {song.bpm>0 && !columns && <span style={{ color:active?C.teal:C.grayDim, fontFamily:"'Space Mono',monospace", fontSize:11, marginLeft:6, transition:"color .2s" }}>{song.bpm} BPM</span>}
        {fmtDuration(songDuration(song))&&<span style={{ color:C.grayDim, fontFamily:"'Space Mono',monospace", fontSize:11, marginLeft:6 }}>{fmtDuration(songDuration(song))}</span>}
      </div>
      <ChartLine chart={chart}/>
    </div>
  );
  const badgeEl = !columns && song.drummer&&showDrummer&&<Badge color={st.badge}>{song.drummer}</Badge>;
  const drumMark = columns && song.drummer && showDrummer && (
    <span style={{ color:st.badge, fontSize:10, fontWeight:800, letterSpacing:"0.08em", textTransform:"uppercase", flexShrink:0 }}>{song.drummer}</span>
  );
  const notesEl = notes&&<FoldBtn on={showNotes} title={t("row.notes")} icon="📝" onClick={()=>setShowNotes(v=>!v)}/>;
  const lyricsEl = song.lyrics&&<FoldBtn on={showLyrics} title={t("common.lyrics")} icon="📓" onClick={()=>setShowLyrics(v=>!v)}/>;
  const iconHit = columns ? { minWidth:36, minHeight:36, padding:"4px 6px" } : null;
  const editEl = onEdit&&<button onClick={e=>{e.stopPropagation();onEdit(song);}} style={{ background:"transparent", border:"none", color:C.grayDim, cursor:"pointer", padding:"4px 6px", fontSize:17, flexShrink:0, ...iconHit }} onMouseEnter={e=>e.currentTarget.style.color=C.teal} onMouseLeave={e=>e.currentTarget.style.color=C.grayDim}>✎</button>;
  const deleteEl = onDelete&&<button onClick={e=>{e.stopPropagation();onDelete(song);}} aria-label={t("row.remove")} style={{ background:"transparent", border:"none", color:C.grayDim, cursor:"pointer", padding:"4px 6px", fontSize:17, flexShrink:0, ...iconHit }} onMouseEnter={e=>e.currentTarget.style.color=C.red} onMouseLeave={e=>e.currentTarget.style.color=C.grayDim}>✕</button>;
  const titleButtonStyle = { flex:1, minWidth:0, display:"flex", flexDirection:"column", justifyContent:"center", background:"transparent", border:"none", padding:"2px 0", margin:0, textAlign:"left", cursor: onEdit ? "pointer" : "default", fontFamily:"inherit", color:"inherit" };
  const titleBlock = (
    <>
      <div style={{ fontWeight:600, color:C.white, fontSize:14, lineHeight:1.15, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>{song.title}</div>
      <div style={{ display:"flex", alignItems:"baseline", gap:6, minWidth:0, marginTop:1 }}>
        <div style={{ color:C.gray, fontSize:11, lineHeight:1.2, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis", minWidth:0 }}>{song.artist}</div>
        {drumMark}
      </div>
    </>
  );
  return (
    <div style={{ display:"flex", flexDirection:"column" }}>
      <div draggable={!!draggable} onDragStart={draggable?onDragStart:undefined} onDragOver={draggable?(e=>{ e.preventDefault(); onDragOver && onDragOver(e); }):undefined} onDrop={draggable?onDrop:undefined} onPointerDown={onCardPointerDown}
        style={{ background:isDragging?"#161a1d":st.bg, border:`1px solid ${isDragging?C.teal:dropActive?C.teal:st.border}`, borderRadius: foldOpen?"6px 6px 0 0":6, padding: columns?"3px 4px 3px 2px":"9px 13px", display:"flex", flexDirection:"column", gap: columns?0:6, opacity:isDragging?.45:1, transition:"background .1s,border-color .1s", cursor: columns ? "default" : (draggable?"grab":"default"), WebkitUserDrag:draggable?undefined:"none" }}>
        {columns ? (
          <div style={{ display:"flex", alignItems:"stretch", gap:6, minWidth:0 }}>
            {posEl}{gripEl}
            {onEdit ? (
              <button type="button" onClick={()=>onEdit(song)} aria-label={t("row.editAria", { title: song.title || t("overview.songFallback") })} style={titleButtonStyle}>{titleBlock}</button>
            ) : (
              <div style={{ flex:1, minWidth:0, display:"flex", flexDirection:"column", justifyContent:"center" }}>{titleBlock}</div>
            )}
            {deleteEl}
          </div>
        ) : (
          <div style={{ display:"flex", alignItems:"center", gap:8 }}>
            {posEl}{gripEl}{bpmEl}{titleEl}{badgeEl}{notesEl}{lyricsEl}{editEl}{deleteEl}{extra}
          </div>
        )}
      </div>
      <SongFold notes={notes} lyrics={song.lyrics} notesOpen={showNotes} lyricsOpen={showLyrics} border={st.border} compact/>
    </div>
  );
}

function SongRowMove({ song, mySongs, playlist, onDelete, onRefresh, setSaving, saving, showDrummer=true, tintDrummer=true, canEdit=true, draggable, grip, onDragStart, onDrop, onDragOver, isDragging, dropActive, onGripPointerDown, onCardPointerDown, columns }) {
  const { t, lang } = useI18n();
  const [open, setOpen] = useState(false);
  const [newSet, setNewSet] = useState(song.set_name);
  const [newPos, setNewPos] = useState(String(song.position));
  const [notes, setNotes] = useState(songNotes(song));
  const apply = async () => {
    setOpen(false);
    setSaving(true);
    try {
      const targetSet = newSet;
      const targetPos = parseInt(newPos) || 1;
      const psId = song.ps_id;
      const setItems = mySongs.filter(ps=>ps.set_name===song.set_name && ps.playlist_id===playlist.id).sort((a,b)=>a.position-b.position);
      const targetItems = mySongs.filter(ps=>ps.set_name===targetSet && ps.playlist_id===playlist.id).sort((a,b)=>a.position-b.position);
      if (targetSet === song.set_name) {
        const others = setItems.filter(ps=>ps.id!==psId);
        const clamped = Math.max(1, Math.min(targetPos, setItems.length));
        others.splice(clamped-1, 0, setItems.find(ps=>ps.id===psId));
        for (let i=0;i<others.length;i++) await sb.update("playlist_songs",{position:i+1},"id=eq."+others[i].id);
      } else {
        const oldOthers = setItems.filter(ps=>ps.id!==psId);
        for (let i=0;i<oldOthers.length;i++) await sb.update("playlist_songs",{position:i+1},"id=eq."+oldOthers[i].id);
        const newOthers = [...targetItems];
        const clamped = Math.max(1, Math.min(targetPos, targetItems.length+1));
        newOthers.splice(clamped-1, 0, { id: psId });
        for (let i=0;i<newOthers.length;i++) await sb.update("playlist_songs",{set_name:targetSet,position:i+1},"id=eq."+newOthers[i].id);
      }
      if (notes !== songNotes(song)) {
        await sb.update("songs", { specialties: packSpecialties(notes, songChart(song), songDuration(song)) }, "id=eq."+song.id);
      }
      await onRefresh();
    } catch (e) {
      if (!(e && e.offline)) throw e;
    } finally {
      setSaving(false);
    }
  };
  return (
    <div style={{ position:"relative" }}>
      <SongRow song={song} pos={song.position} showDrummer={showDrummer} tintDrummer={tintDrummer} onDelete={onDelete}
        draggable={draggable} grip={grip} onDragStart={onDragStart} onDrop={onDrop} onDragOver={onDragOver}
        isDragging={isDragging} dropActive={dropActive} onGripPointerDown={onGripPointerDown} onCardPointerDown={onCardPointerDown} columns={columns}
        onEdit={canEdit?(()=>{ setNewSet(song.set_name); setNewPos(String(song.position)); setNotes(songNotes(song)); setOpen(!open); }):undefined}/>
      {open&&(
        <div style={{ position:"absolute", right:0, top:"100%", zIndex:100, background:"#2f383d", border:"1px solid "+C.tealBorder, borderRadius:8, padding:14, minWidth:220, boxShadow:"0 8px 32px rgba(0,0,0,.8)" }}>
          <div style={{ color:C.teal, fontSize:11, fontWeight:700, letterSpacing:"0.08em", textTransform:"uppercase", marginBottom:10 }}>{t("row.moveTo")}</div>
          <div style={{ display:"flex", gap:8, marginBottom:10 }}>
            <div style={{ flex:1 }}>
              <div style={{ color:C.grayDim, fontSize:10, marginBottom:4 }}>{t("row.set")}</div>
              <select value={newSet} onChange={e=>setNewSet(e.target.value)}
                style={{ background:"#161a1d", border:"1px solid #333", color:C.white, borderRadius:4, padding:"7px 8px", fontSize:12, fontFamily:"inherit", width:"100%" }}>
                {SETS.map(s=><option key={s} value={s}>{setLabel(s, lang)}</option>)}
              </select>
            </div>
            <div style={{ width:64 }}>
              <div style={{ color:C.grayDim, fontSize:10, marginBottom:4 }}>{t("row.slot")}</div>
              <input type="number" min="1" value={newPos} onChange={e=>setNewPos(e.target.value)}
                style={{ background:"#161a1d", border:"1px solid #333", color:C.white, borderRadius:4, padding:"7px 8px", fontSize:13, fontFamily:"'Space Mono',monospace", width:"100%", textAlign:"center" }}/>
            </div>
          </div>
          <div style={{ marginBottom:10 }}>
            <div style={{ color:C.grayDim, fontSize:10, marginBottom:4 }}>{t("common.notes").toUpperCase()}</div>
            <textarea value={notes} onChange={e=>setNotes(e.target.value)} placeholder={t("common.exampleNotes")} rows={5}
              style={{ background:"#161a1d", border:"1px solid #333", color:C.white, borderRadius:4, padding:"7px 8px", fontSize:12, fontFamily:"inherit", width:"100%", resize:"vertical", lineHeight:1.5 }}/>
          </div>
          <div style={{ display:"flex", gap:6 }}>
            <Btn variant="ghost" size="sm" onClick={()=>setOpen(false)}>{t("common.cancel")}</Btn>
            <Btn size="sm" onClick={apply} disabled={saving}>OK ✓</Btn>
          </div>
        </div>
      )}
    </div>
  );
}

export { DragHandle, SongRow, SongRowMove };
