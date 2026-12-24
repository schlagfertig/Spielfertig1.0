import { useState, useMemo, useEffect, useLayoutEffect, useRef, useCallback } from "react";
import { C, sb, SETS, encodeShare, fmtDuration, setDrummerName } from "./core";
import { multiDrummerUi } from "./native";
import { songDuration } from "./chart";
import { Btn, Field, SealLine, Spinner, useIsNarrow, useSwipeBack, ToolTile } from "./ui";
import { DragHandle, SongRowMove } from "./songRow";
import { useSongDrag } from "./useSongDrag";
import { exportPDF } from "./songPdf";
import { printErrorMessage } from "./nativePrint";
import { GigMode } from "./gigMode";
import { parseSetlistText, matchParsedSongs } from "./playlistImport";
import { useViewPrefs, ViewPrefBar } from "./viewPrefs";
import { SetlistOverview, joinSetlist } from "./overview";
import { primeWakeLock } from "./wakeLock";
import { deliverSetlistText, formatSetlistText, isShareCancel, primeSetlistShare } from "./setlistText";
import { useI18n } from "./i18n.jsx";
import { setChip, setLabel } from "./i18n.js";

const REGULAR_SETS = SETS.filter(s => s !== "Zugaben");

function InsertLine() {
  return <div data-insert="1" aria-hidden="true" style={{ height:4, borderRadius:2, background:C.teal, margin:"1px 2px", boxShadow:"0 0 0 1px rgba(92,200,184,0.35), 0 0 12px rgba(92,200,184,0.7)", flexShrink:0 }} />;
}

function rowsForPlaylist(rows, playlistId) {
  return (Array.isArray(rows) ? rows : []).filter(r => r && r.set_name && String(r.playlist_id) === String(playlistId));
}

function PlaylistEditor({ playlist, allSongs, playlistSongs, cachedSetDrummers, onBack, onRefresh, bandName, bandId, canEdit, canManage, show, theme, toggleTheme, startInGig, onWideEditor, gig }) {
  const { t, lang } = useI18n();
  const [overviewOpen, setOverviewOpen] = useState(false);
  const leaveEditor = useCallback(() => {
    if (overviewOpen) setOverviewOpen(false);
    else if (onBack) onBack();
  }, [overviewOpen, onBack]);
  useSwipeBack(leaveEditor);
  const [activeSet, setActiveSet] = useState("Set 1");
  const [search, setSearch]       = useState("");
  const [poolSearch, setPoolSearch] = useState("");
  const narrow = useIsNarrow();
  const desktop = !useIsNarrow(1023);
  const [poolOpen, setPoolOpen]   = useState(() => typeof window === "undefined" || window.innerWidth > 720);
  const [addSet, setAddSet]       = useState(null);
  const [saving, setSaving]       = useState(false);
  const [gigMode, setGigMode]     = useState(!!startInGig);
  const [orderEdit, setOrderEdit] = useState(false);
  const [printOpen, setPrintOpen] = useState(false);
  const [printBusy, setPrintBusy] = useState(false);
  const [printError, setPrintError] = useState("");
  const [printPrefs, togglePrintPref] = useViewPrefs();
  const [dragId, setDragId]       = useState(null);
  const [over, setOver]           = useState(null);
  const [ghost, setGhost]         = useState(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [importClear, setImportClear] = useState(true);
  const dragRef = useRef(null);
  const [picked, setPicked] = useState([]);
  const songDrag = useSongDrag({
    enabled: desktop && canEdit && !saving,
    onDrop: (payload, setName, pos) => {
      if (payload.kind === "pool") addToSet(payload.song, setName, pos);
      else moveSong(payload.song, setName, pos);
    },
  });
  const [setDrummers, setSetDrummers] = useState(() => rowsForPlaylist(cachedSetDrummers, playlist.id));

  const loadSetDrummers = async () => {
    const seeded = rowsForPlaylist(cachedSetDrummers, playlist.id);
    if (seeded.length) setSetDrummers(seeded);
    try {
      const rows = await sb.query("playlist_set_drummers", { select: "*", filter: "playlist_id=eq." + playlist.id });
      if (Array.isArray(rows)) setSetDrummers(rows.filter(r => r && r.set_name));
    } catch (_) {}
  };
  useEffect(() => { loadSetDrummers(); }, [playlist.id, cachedSetDrummers]);
  useEffect(() => { primeSetlistShare(); }, []);

  const mySongs  = playlistSongs.filter(ps=>ps.playlist_id===playlist.id);
  const bandSongs= allSongs.filter(s=>s.band_id===bandId);
  const hydrate = (ps) => {
    const song = { ...ps, ...(allSongs.find(s=>s.id===ps.song_id)||{}), ps_id:ps.id, set_name:ps.set_name, position:ps.position };
    const override = setDrummerName(setDrummers, playlist.id, ps.set_name);
    if (override) song.drummer = override;
    return song;
  };
  const q = search.toLowerCase();
  const match = (s) => !q || s.title?.toLowerCase().includes(q) || (s.artist?.toLowerCase()??"").includes(q);
  const songsBySet = useMemo(()=>{
    const map = {};
    SETS.forEach(set => {
      map[set] = mySongs.filter(ps=>ps.set_name===set).map(hydrate).filter(match).sort((a,b)=>a.position-b.position);
    });
    return map;
  }, [mySongs, search, allSongs, setDrummers, playlist.id]);
  const setCounts = SETS.reduce((a,s)=>{a[s]=mySongs.filter(ps=>ps.set_name===s).length;return a;},{});
  const setDurations = SETS.reduce((a,s)=>{
    const list = mySongs.filter(ps=>ps.set_name===s).map(hydrate);
    a[s] = list.reduce((sum, x) => sum + songDuration(x), 0);
    a[s+"_missing"] = list.filter(x=>!songDuration(x)).length;
    return a;
  },{});
  const lastRegular = [...REGULAR_SETS].reverse().find(s => (setCounts[s]||0) > 0) || "Set 1";
  const encoreSongs = (songsBySet["Zugaben"] || []).map(s => ({...s, isEncore: true}));
  const gigActive = activeSet === "Zugaben" ? lastRegular : activeSet;
  const songsInSet = gigActive === lastRegular ? [...(songsBySet[gigActive] || []), ...encoreSongs] : (songsBySet[gigActive] || []);
  const usedIds = new Set(mySongs.map(ps=>ps.song_id));
  const pq = poolSearch.toLowerCase();
  const available = bandSongs.filter(s=>!usedIds.has(s.id)).filter(s=>!pq || s.title?.toLowerCase().includes(pq) || (s.artist?.toLowerCase()??"").includes(pq)).sort((a,b)=>a.title.localeCompare(b.title));
  const multiDrummer = multiDrummerUi();
  const showDrummer = multiDrummer && new Set(mySongs.map(s=>{ const song = allSongs.find(x=>x.id===s.song_id); return song?.drummer; }).filter(Boolean)).size>1;
  const parsedImport = useMemo(() => parseSetlistText(importText), [importText]);
  const matchedImport = useMemo(() => matchParsedSongs(parsedImport, bandSongs), [parsedImport, bandSongs]);
  const importHits = matchedImport.filter(r => r.song);
  const importMiss = matchedImport.filter(r => !r.song);

  const togglePick = (song) => {
    if (!song || saving) return;
    setPicked(list => list.some(s => s.id === song.id) ? list.filter(s => s.id !== song.id) : [...list, song]);
  };
  const guardSave = async (work) => {
    setSaving(true);
    try {
      await work();
    } catch (e) {
      if (!(e && e.offline) && show) show((e && e.message) || t("common.failed"), "error");
    } finally {
      setSaving(false);
    }
  };
  const addManyToSet = async (songs, setName) => {
    const batch = (songs || []).filter(s => s && !usedIds.has(s.id));
    if (!batch.length || saving) return;
    await guardSave(async () => {
      let pos = mySongs.filter(ps=>ps.set_name===setName&&ps.playlist_id===playlist.id).length;
      const seen = new Set();
      for (const song of batch) {
        if (seen.has(song.id)) continue;
        seen.add(song.id);
        pos += 1;
        await sb.insert("playlist_songs", { playlist_id:playlist.id, song_id:song.id, set_name:setName, position:pos });
      }
      setPicked([]);
      await onRefresh();
      if (show) show(t("editor.addedMany", { n: seen.size, set: setLabel(setName, lang) }));
    });
  };
  const addToSet = async (song, setName, toPos) => {
    if (!song || saving) return;
    await guardSave(async () => {
      const items = mySongs.filter(ps=>ps.set_name===setName&&ps.playlist_id===playlist.id).sort((a,b)=>a.position-b.position);
      const pos = Math.max(1, Math.min(toPos || items.length+1, items.length+1));
      await sb.insert("playlist_songs", { playlist_id:playlist.id, song_id:song.id, set_name:setName, position:pos });
      for (let i=0;i<items.length;i++) {
        const newPos = i+1 >= pos ? i+2 : i+1;
        if (items[i].position !== newPos) await sb.update("playlist_songs",{position:newPos},"id=eq."+items[i].id);
      }
      await onRefresh();
    });
  };
  const removeFromSet = async (song) => {
    await guardSave(async () => {
      const psId = song.ps_id;
      await sb.delete("playlist_songs", "id=eq."+psId);
      const remaining = mySongs.filter(x=>x.set_name===song.set_name&&x.playlist_id===playlist.id&&x.id!==psId).sort((a,b)=>a.position-b.position);
      for (let i=0;i<remaining.length;i++) await sb.update("playlist_songs",{position:i+1},"id=eq."+remaining[i].id);
      await onRefresh();
    });
  };
  const moveSong = async (song, toSet, toPos) => {
    if (!song || saving) return;
    const psId = song.ps_id;
    const fromSet = song.set_name;
    if (fromSet === toSet && song.position === toPos) return;
    await guardSave(async () => {
      const itemsOf = (set) => mySongs.filter(ps=>ps.set_name===set && ps.playlist_id===playlist.id).sort((a,b)=>a.position-b.position);
      if (fromSet === toSet) {
        const items = itemsOf(fromSet);
        const others = items.filter(ps=>ps.id!==psId);
        const clamped = Math.max(1, Math.min(toPos, items.length));
        const self = items.find(ps=>ps.id===psId);
        others.splice(clamped-1, 0, self);
        for (let i=0;i<others.length;i++) {
          if (others[i].position !== i+1) await sb.update("playlist_songs",{position:i+1},"id=eq."+others[i].id);
        }
      } else {
        const oldOthers = itemsOf(fromSet).filter(ps=>ps.id!==psId);
        for (let i=0;i<oldOthers.length;i++) await sb.update("playlist_songs",{position:i+1},"id=eq."+oldOthers[i].id);
        const targetItems = itemsOf(toSet);
        const clamped = Math.max(1, Math.min(toPos, targetItems.length+1));
        const ids = targetItems.map(x=>x.id);
        ids.splice(clamped-1, 0, psId);
        for (let i=0;i<ids.length;i++) await sb.update("playlist_songs",{set_name:toSet,position:i+1},"id=eq."+ids[i]);
      }
      await onRefresh();
    });
  };
  const drummerChoices = [...new Set(bandSongs.map(s => String(s.drummer || "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "de"));
  const saveSetDrummer = async (setName, raw) => {
    if (!canEdit || saving) return;
    const name = String(raw || "").trim();
    const filter = "playlist_id=eq." + playlist.id + "&set_name=eq." + encodeURIComponent(setName);
    const existing = setDrummers.find(r => r.set_name === setName);
    const previous = setDrummers.slice();
    setSetDrummers(list => {
      const rest = list.filter(r => r.set_name !== setName);
      return name || existing ? [...rest, { playlist_id: playlist.id, set_name: setName, drummer: name }] : rest;
    });
    setSaving(true);
    let wrote = false;
    try {
      let result = null;
      if (existing) {
        result = await sb.update("playlist_set_drummers", { drummer: name }, filter);
        if (Array.isArray(result) && result.length === 0 && name) {
          result = await sb.insert("playlist_set_drummers", { playlist_id: playlist.id, set_name: setName, drummer: name });
        }
      } else if (name) {
        result = await sb.insert("playlist_set_drummers", { playlist_id: playlist.id, set_name: setName, drummer: name });
      }
      wrote = result == null || Array.isArray(result) || (result.playlist_id != null && !result.code);
      if (!wrote) {
        setSetDrummers(previous);
        if (show) show(t("editor.drummerFail"), "error");
      }
    } catch (e) {
      setSetDrummers(previous);
      if (show && !(e && e.offline)) show(t("editor.drummerFail"), "error");
    }
    if (wrote) await loadSetDrummers();
    setSaving(false);
  };
  const runImport = async () => {
    if (!importHits.length || saving) return;
    await guardSave(async () => {
      if (importClear) { for (const ps of mySongs) await sb.delete("playlist_songs", "id=eq."+ps.id); }
      const counts = {};
      SETS.forEach(s => { counts[s] = importClear ? 0 : mySongs.filter(ps=>ps.set_name===s).length; });
      const already = new Set(importClear ? [] : mySongs.map(ps=>ps.song_id));
      for (const row of importHits) {
        if (already.has(row.song.id)) continue;
        counts[row.set] = (counts[row.set] || 0) + 1;
        await sb.insert("playlist_songs", { playlist_id: playlist.id, song_id: row.song.id, set_name: row.set, position: counts[row.set] });
        already.add(row.song.id);
      }
      await onRefresh();
      setImportOpen(false);
      show(t("editor.imported", { n: importHits.length }));
    });
  };

  const dragged = dragRef.current;
  const draggedTitle = dragged?.song?.title || "";
  const beginDrag = (payload, e) => {
    if (!canEdit || saving || !orderEdit) return;
    dragRef.current = payload;
    setDragId(payload.kind === "pool" ? "pool-"+payload.song.id : payload.song.ps_id);
    if (e?.dataTransfer) { e.dataTransfer.effectAllowed = "copyMove"; e.dataTransfer.setData("text/plain", payload.kind === "pool" ? "pool-"+payload.song.id : String(payload.song.ps_id)); }
  };
  const endDrag = () => { setDragId(null); setOver(null); setGhost(null); dragRef.current = null; };
  const dropAt = (setName, pos) => {
    const payload = dragRef.current; endDrag();
    if (!payload) return;
    if (payload.kind === "pool") addToSet(payload.song, setName, pos);
    else moveSong(payload.song, setName, pos);
  };
  useEffect(() => {
    if (!dragId || desktop) return;
    const onUp = (e) => {
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const slot = el && el.closest && el.closest("[data-drop]");
      if (slot) { const [setName, pos] = slot.getAttribute("data-drop").split("|"); dropAt(setName, parseInt(pos, 10)); }
      else endDrag();
    };
    const onMove = (e) => {
      setGhost({ x: e.clientX, y: e.clientY });
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const slot = el && el.closest && el.closest("[data-drop]");
      if (slot) { const [setName, pos] = slot.getAttribute("data-drop").split("|"); setOver({ set: setName, pos: parseInt(pos, 10) }); }
    };
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("dragend", endDrag);
    return () => { window.removeEventListener("pointerup", onUp); window.removeEventListener("pointermove", onMove); window.removeEventListener("dragend", endDrag); };
  }, [dragId, desktop]);

  useLayoutEffect(() => {
    if (!onWideEditor) return undefined;
    onWideEditor(desktop && !gigMode);
    return () => onWideEditor(false);
  }, [desktop, gigMode, onWideEditor]);

  if (overviewOpen) {
    return (
      <SetlistOverview
        playlist={playlist}
        bandName={bandName}
        gigName={(gig && gig.name) || playlist.name}
        gigDate={(gig && gig.date) || ""}
        songs={joinSetlist(mySongs, allSongs)}
        setDrummers={setDrummers}
        onBack={() => setOverviewOpen(false)}
      />
    );
  }

  if (gigMode) {
    return <GigMode playlist={playlist} songsInSet={songsInSet} setCounts={setCounts} setDurations={setDurations} setDrummers={setDrummers} activeSet={gigActive} onSetChange={(set)=>{ setActiveSet(set === "Zugaben" ? lastRegular : set); setSearch(""); }} theme={theme} toggleTheme={toggleTheme} onClose={()=>setGigMode(false)} canEdit={canEdit} onRefresh={onRefresh} />;
  }

  const sharePl = async (e) => {
    if (e) { e.stopPropagation(); e.preventDefault(); }
    try {
      if (canManage) await sb.update("playlists", { is_shared: true }, "id=eq." + playlist.id);
    } catch (e) {
      if (!(e && e.offline) && show) show((e && e.message) || t("common.failed"), "error");
      return;
    }
    const ps = playlistSongs.filter(p => p.playlist_id === playlist.id);
    const ids = new Set(ps.map(p => p.song_id));
    const songs = allSongs.filter(s => ids.has(s.id));
    const packed = encodeShare({ playlist: { ...playlist, is_shared: true }, ps, songs, bandName: bandName || "", setDrummers, gig: gig ? { name: gig.name || "", date: gig.date || "" } : null });
    const url = window.location.origin + "/?share=" + playlist.id + (packed ? "#d=" + encodeURIComponent(packed) : "");
    if (navigator.clipboard&&navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(()=>show(t("editor.linkCopied"))).catch(()=>show(url,"success"));
    } else { show(url,"success"); }
  };

  const openPrint = () => {
    setPrintError("");
    setPrintOpen(true);
  };

  const closePrint = () => {
    if (printBusy) return;
    setPrintOpen(false);
    setPrintError("");
  };

  const runPrint = async () => {
    if (printBusy) return;
    setPrintBusy(true);
    setPrintError("");
    try {
      await exportPDF(playlist, allSongs, playlistSongs, bandName, multiDrummer ? printPrefs : { ...printPrefs, drummer: false }, setDrummers, { showDrummer: multiDrummer, lang });
      setPrintOpen(false);
    } catch (err) {
      const reason = printErrorMessage(err);
      setPrintError(reason ? t("editor.printFail") + " " + reason : t("editor.printFail"));
    } finally {
      setPrintBusy(false);
    }
  };

  const shareSetlist = async (e) => {
    if (e) { e.stopPropagation(); e.preventDefault(); }
    const text = formatSetlistText({
      playlist,
      gig,
      allSongs,
      playlistSongs,
      prefs: printPrefs,
      origin: typeof window !== "undefined" ? window.location.origin : "",
      lang,
    });
    try {
      const mode = await deliverSetlistText(text, {
        title: (gig && gig.name) || (playlist && playlist.name) || "Setlist",
        dialogTitle: t("editor.shareDialog"),
      });
      if (mode === "copied" && show) show(t("editor.copied"));
    } catch (err) {
      if (isShareCancel(err)) return;
      if (show) show(t("editor.shareFail"), "error");
    }
  };

  const poolSongRow = (song) => {
    const chosen = picked.some(s=>s.id===song.id);
    const pickAt = picked.findIndex(s=>s.id===song.id);
    const poolDragId = desktop ? (songDrag.drag && songDrag.drag.id) : dragId;
    const draggingThis = poolDragId === "pool-"+song.id;
    return (
    <div key={song.id} data-pool-song={song.id} onClick={()=>{ if (!orderEdit) togglePick(song); }} onPointerDown={!desktop && orderEdit?(e)=>{ e.preventDefault(); beginDrag({ kind:"pool", song }, e); setGhost({ x:e.clientX, y:e.clientY }); }:undefined} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:8, padding: desktop?"6px 8px 6px 6px":"7px 8px", minHeight: desktop?48:undefined, background: chosen?"#161a1d":"#1c2226", borderRadius: desktop?6:4, border:"1px solid "+(draggingThis||chosen?C.teal:"#2f383d"), opacity: draggingThis ? .45 : 1, cursor: !desktop && orderEdit?"grab":"pointer", touchAction: !desktop && orderEdit ? "none" : (desktop ? "pan-y" : "auto"), userSelect:"none" }}>
      <div style={{ display:"flex", alignItems:"center", gap:8, minWidth:0, flex:1 }}>
        {desktop && canEdit && <DragHandle roomy onPointerDown={songDrag.startHandle({ kind:"pool", song }, -1)} />}
        {(!desktop || chosen) && <div style={{ width:22, height:22, borderRadius:11, flexShrink:0, display:"flex", alignItems:"center", justifyContent:"center", fontSize:11, fontWeight:800, fontFamily:"'Space Mono',monospace", background: chosen?C.teal:"#151515", color: chosen?"#000":C.grayDim }}>{pickAt>=0 ? pickAt+1 : ""}</div>}
        <div style={{ minWidth:0, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}><span style={{ color:C.white, fontSize:13 }}>{song.title}</span><span style={{ color:C.grayDim, fontSize:12 }}> · {song.artist}</span></div>
      </div>
      <div data-nodrag="1" onPointerDown={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()}><Btn size="sm" onClick={(e)=>{ e.stopPropagation(); addToSet(song, activeSet); }} style={desktop?{ minHeight:36, padding:"0 10px" }:undefined}>＋ {setChip(activeSet, lang)}</Btn></div>
    </div>
    );
  };
  const renderPool = (column) => {
    if (!canEdit) return null;
    const open = column || poolOpen;
    const pickedBar = picked.length>0 && (
      <div style={{ display:"flex", flexDirection:"column", gap:8, marginBottom:8, padding:"8px", background:"#161a1d", border:"1px solid "+C.tealBorder, borderRadius:6 }}>
        <div style={{ color:C.teal, fontSize:11, fontWeight:800, letterSpacing:"0.08em", textTransform:"uppercase" }}>{t("editor.picked", { n: picked.length })}</div>
        <div style={{ display:"flex", flexWrap:"wrap", gap:4 }}>
          {picked.map((s,i)=>(
            <button key={s.id} type="button" onClick={()=>togglePick(s)} style={{ background:"#1c2226", border:"1px solid "+C.tealBorder, color:C.white, borderRadius:4, padding:"3px 7px", fontSize:11, cursor:"pointer", fontFamily:"inherit" }}>{i+1}. {s.title}</button>
          ))}
        </div>
        <div style={{ display:"flex", flexWrap:"wrap", gap:5, alignItems:"center" }}>
          {SETS.map(set=>(
            <Btn key={set} size="sm" disabled={saving} onClick={()=>addManyToSet(picked, set)}>→ {setChip(set, lang)}</Btn>
          ))}
          <Btn variant="ghost" size="sm" onClick={()=>setPicked([])}>{t("editor.clear")}</Btn>
        </div>
      </div>
    );
    const head = (
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:8, marginBottom: open?8:0 }}>
        <div style={{ color:C.teal, fontSize:12, fontWeight:800, letterSpacing:"0.1em", textTransform:"uppercase" }}>{t("editor.pool")} <span style={{ color:C.grayDim, fontWeight:600, letterSpacing:0 }}>{t("editor.free", { n: available.length })}</span></div>
        {!column && <Btn variant="outline" size="sm" onClick={()=>setPoolOpen(o=>!o)}>{poolOpen ? t("common.collapse") : t("common.expand")}</Btn>}
      </div>
    );
    const tools = (
      <>
        <Field value={poolSearch} onChange={setPoolSearch} placeholder={t("editor.poolSearch")}/>
        <div style={{ color:C.grayDim, fontSize:11, margin:"6px 0 8px", lineHeight:1.45 }}>{column ? t("editor.poolWide", { set: setChip(activeSet, lang) }) : (orderEdit ? t("editor.poolDrag") : t("editor.poolTap"))}</div>
        {pickedBar}
      </>
    );
    const list = available.length===0
      ? <div style={{ color:C.grayDim, fontSize:12, padding: column ? "4px 12px 12px" : "8px 0" }}>{pq ? t("editor.poolEmptySearch") : t("editor.poolEmpty")}</div>
      : <div style={column
          ? { display:"flex", flexDirection:"column", gap:4, padding:"0 12px 12px" }
          : { display:"flex", flexDirection:"column", gap:4, maxHeight:220, overflowY:"auto" }}>{available.map(poolSongRow)}</div>;
    if (!column) {
      return (
        <div style={{ background:C.bgCard, border:"1px solid #2f383d", borderRadius:6, padding:12 }}>
          {head}
          {open && (<>{tools}{list}</>)}
        </div>
      );
    }
    return (
      <div style={{ background:C.bgCard, border:"1px solid #2f383d", borderRadius:8, position:"sticky", top:"calc(var(--sf-head, 96px) + 8px)", width:"clamp(228px, 22vw, 300px)", flex:"0 0 clamp(228px, 22vw, 300px)", maxHeight:"calc(100vh - var(--sf-head, 96px) - 16px)", overflowY:"auto", overscrollBehavior:"contain", WebkitOverflowScrolling:"touch", alignSelf:"flex-start", zIndex:3 }}>
        <div style={{ position:"sticky", top:0, zIndex:2, background:C.bgCard, padding:"12px 12px 4px" }}>
          {head}
          {tools}
        </div>
        {list}
      </div>
    );
  };
  const renderSet = (set, column) => {
    const list = songsBySet[set] || [];
    const full = mySongs.filter(ps => ps.set_name === set && ps.playlist_id === playlist.id).slice().sort((a,b)=>a.position-b.position);
    const slotIndex = (song) => full.findIndex(ps => ps.id === song.ps_id);
    const wideOver = column && songDrag.over && songDrag.over.set === set ? songDrag.over : null;
    const isOverSet = column ? !!wideOver : !!(over && over.set === set);
    const draggingWide = !!(column && songDrag.drag);
    const setDrum = setDrummerName(setDrummers, playlist.id, set);
    const durationLabel = setDurations[set] ? " · "+fmtDuration(setDurations[set])+(setDurations[set+"_missing"] ? "+" : "") : "";
    const headDrop = column ? {} : {
      "data-drop": set+"|"+(list.length+1),
      onDragOver: (e)=>{ e.preventDefault(); setOver({ set, pos: list.length+1 }); },
      onDrop: (e)=>{ e.preventDefault(); dropAt(set, list.length+1); },
    };
    return (
      <div key={set} id={"set-block-"+set.replace(/\s+/g,"-")} data-set-card={column ? set : undefined} style={{ background:C.bgCard, border:"1px solid "+(isOverSet?C.teal:(column && activeSet===set?C.tealBorder:"#2f383d")), borderRadius: column?8:6, padding: column?10:12, transition:"border-color .15s, box-shadow .15s", boxShadow: isOverSet && column ? "inset 0 0 0 1px "+C.teal : "none", ...(column ? { minWidth:0, display:"flex", flexDirection:"column", height:"100%", boxSizing:"border-box" } : null) }}>
        <div {...headDrop} data-set-head={column ? "1" : undefined} style={{ marginBottom: column?8:10, paddingBottom:8, borderBottom:"2px solid "+C.tealBorder, flexShrink:0, ...(column ? { position:"sticky", top:"calc(var(--sf-head, 96px) + 8px)", background:C.bgCard, zIndex:2 } : null) }}>
          {column ? (
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", gap:8 }}>
              <div style={{ minWidth:0 }}>
                <div style={{ color:C.teal, fontSize:14, fontWeight:800, letterSpacing:"0.14em", textTransform:"uppercase" }}>{setLabel(set, lang)}</div>
                <div style={{ color:C.grayDim, fontSize:11, marginTop:3, lineHeight:1.35 }}>{t(list.length===1?"editor.songOne":"editor.songMany", { n: list.length })}{durationLabel}{multiDrummer && setDrum ? " · "+setDrum : ""}</div>
              </div>
              {canEdit&&<Btn variant="outline" size="sm" onClick={()=>setAddSet(addSet===set?null:set)} style={{flexShrink:0, minHeight:32}}>{addSet===set?"✕":t("editor.addList")}</Btn>}
            </div>
          ) : (
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:8, flexWrap:"wrap" }}>
            <div style={{ color:C.teal, fontSize:13, fontWeight:800, letterSpacing:"0.12em", textTransform:"uppercase", minWidth:0 }}>{setLabel(set, lang)}{multiDrummer && setDrum ? <span style={{ textTransform:"none", letterSpacing:"0.04em" }}> · {setDrum}</span> : null} <span style={{ color:C.grayDim, fontWeight:600, letterSpacing:0, fontSize:11 }}>· {t("editor.songMany", { n: list.length })}{durationLabel}</span></div>
            {canEdit&&<Btn variant="outline" size="sm" onClick={()=>setAddSet(addSet===set?null:set)} style={{flexShrink:0}}>{addSet===set?t("editor.closeList"):t("editor.addList")}</Btn>}
          </div>
          )}
          {multiDrummer && canEdit && (
            <select
              aria-label={t("editor.drummerFor", { set: setLabel(set, lang) })}
              title={t("editor.drummerTitle")}
              value={setDrum}
              disabled={saving}
              onChange={e=>saveSetDrummer(set, e.target.value)}
              onPointerDown={e=>e.stopPropagation()}
              onClick={e=>e.stopPropagation()}
              style={{ display:"block", width:"100%", boxSizing:"border-box", marginTop:8, background:"#161a1d", color: setDrum ? C.white : C.grayDim, border:"1px solid #2f383d", borderRadius:4, padding:"6px 8px", fontSize:16, lineHeight:1.2, fontFamily:"inherit" }}
            >
              <option value="">{t("editor.asSong")}</option>
              {drummerChoices.map(name => <option key={name} value={name}>{name}</option>)}
              {setDrum && !drummerChoices.includes(setDrum) ? <option value={setDrum}>{setDrum}</option> : null}
            </select>
          )}
        </div>
        {addSet===set&&(
          <div style={{ marginBottom:12, background:"#080808", border:"1px solid #2f383d", borderRadius:4, padding:10 }}>
            {available.length===0 ? <div style={{ color:C.grayDim, fontSize:12 }}>{t("editor.poolNone")}</div>
            : <div style={{ display:"flex", flexDirection:"column", gap:4, maxHeight:180, overflowY:"auto" }}>
                {available.map(song=>(
                  <div key={song.id} onClick={()=>togglePick(song)} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"5px 8px", background: picked.some(s=>s.id===song.id)?"#161a1d":"#1c2226", border:"1px solid "+(picked.some(s=>s.id===song.id)?C.teal:"transparent"), borderRadius:3, cursor:"pointer" }}>
                    <div style={{ display:"flex", alignItems:"center", gap:8, minWidth:0 }}>
                      <div style={{ width:20, textAlign:"center", color:C.teal, fontSize:11, fontWeight:800, fontFamily:"'Space Mono',monospace" }}>{picked.findIndex(s=>s.id===song.id)>=0 ? picked.findIndex(s=>s.id===song.id)+1 : ""}</div>
                      <div><span style={{ color:C.white, fontSize:13 }}>{song.title}</span><span style={{ color:C.grayDim, fontSize:12 }}> · {song.artist}</span></div>
                    </div>
                    <div onClick={e=>e.stopPropagation()}><Btn size="sm" onClick={()=>addToSet(song, set)} disabled={saving}>+</Btn></div>
                  </div>
                ))}
                {picked.length>0 && (
                  <div style={{ display:"flex", gap:6, marginTop:8 }}>
                    <Btn size="sm" disabled={saving} onClick={()=>addManyToSet(picked, set)}>{t("editor.takeCount", { n: picked.length, set: setLabel(set, lang) })}</Btn>
                    <Btn variant="ghost" size="sm" onClick={()=>setPicked([])}>{t("editor.clear")}</Btn>
                  </div>
                )}
              </div>}
          </div>
        )}
        {column ? (
          <>
            {list.length>0 && (
              <div style={{ display:"flex", flexDirection:"column", gap:4 }}>
                {list.map((song) => {
                  const index = slotIndex(song);
                  const activeId = songDrag.drag && songDrag.drag.id;
                  return (
                    <div key={song.ps_id} data-song-slot={set} data-slot-index={index} style={{ minWidth:0 }}>
                      {wideOver && wideOver.gap === index && <InsertLine />}
                      <SongRowMove song={song} mySongs={mySongs} playlist={playlist} showDrummer={showDrummer || (multiDrummer && !!setDrum)} tintDrummer={multiDrummer} canEdit={canEdit} onDelete={canManage?(()=>removeFromSet(song)):undefined} onRefresh={onRefresh} setSaving={setSaving} saving={saving} grip={canEdit} draggable={false} isDragging={activeId===song.ps_id} onGripPointerDown={canEdit?songDrag.startHandle({ kind:"set", song }, index):undefined} onCardPointerDown={canEdit?songDrag.startMouse({ kind:"set", song }, index):undefined} columns />
                    </div>
                  );
                })}
              </div>
            )}
            <div data-drop-end={set} data-len={full.length} style={{ flex:"1 1 auto", minHeight: list.length===0?96:48, marginTop:8, borderRadius:6, border:"1px dashed "+((wideOver && wideOver.gap===full.length) || (list.length===0 && draggingWide) ? C.teal : (list.length===0 ? "#314044" : "transparent")), background: wideOver && wideOver.gap===full.length ? C.tealDim : "transparent", color: (wideOver && wideOver.gap===full.length) || list.length===0 ? C.teal : C.grayDim, display:"flex", flexDirection:"column", alignItems:"stretch", justifyContent:"flex-start", textAlign:"center", gap:4, fontSize:12, lineHeight:1.35, padding: list.length===0 ? "10px 8px" : "4px 2px" }}>
              {wideOver && wideOver.gap===full.length && list.length>0 && <InsertLine />}
              <div style={{ flex:"1 1 auto", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:2 }}>
                {list.length===0 ? (draggingWide ? t("editor.dropHere") : t("editor.emptySet")) : (wideOver && wideOver.gap===full.length ? t("editor.toEnd") : "")}
                {list.length===0 && !draggingWide && <span style={{ color:C.grayDim, fontSize:11 }}>{t("editor.dragHere")}</span>}
              </div>
            </div>
          </>
        ) : list.length===0 ? (
          <div data-drop={set+"|1"} onDragOver={e=>{ e.preventDefault(); setOver({ set, pos: 1 }); }} onDrop={e=>{ e.preventDefault(); dropAt(set, 1); }} style={{ textAlign:"center", color:isOverSet?C.teal:C.grayDim, padding:22, fontSize:13, border:"1px dashed "+(isOverSet?C.teal:"#222"), borderRadius:4 }}>{dragId ? t("editor.dropHere") : t("editor.emptyPool")}</div>
        ) : (
          <div style={{ display:"flex", flexDirection:"column", gap:5 }}>
            {list.map((song) => {
              const dropPos = song.position;
              const isOverHere = isOverSet && over.pos === dropPos && dragId !== song.ps_id;
              return (
                <div key={song.ps_id} data-drop={set+"|"+dropPos}>
                  {isOverHere && <div style={{ height:3, background:C.teal, borderRadius:2, margin:"0 8px 4px" }}/>}
                  <SongRowMove song={song} mySongs={mySongs} playlist={playlist} showDrummer={showDrummer || (multiDrummer && !!setDrum)} tintDrummer={multiDrummer} canEdit={canEdit} onDelete={canManage?(()=>removeFromSet(song)):undefined} onRefresh={onRefresh} setSaving={setSaving} saving={saving} draggable={canEdit && orderEdit} isDragging={dragId===song.ps_id} dropActive={isOverHere} onDragStart={(e)=>beginDrag({ kind:"set", song }, e)} onDragOver={(e)=>{ e.preventDefault(); setOver({ set, pos: dropPos }); }} onDrop={(e)=>{ e.preventDefault(); e.stopPropagation(); dropAt(set, dropPos); }} onGripPointerDown={orderEdit?(e)=>{ e.stopPropagation(); e.currentTarget.setPointerCapture?.(e.pointerId); beginDrag({ kind:"set", song }, e); setGhost({ x:e.clientX, y:e.clientY }); }:undefined} />
                </div>
              );
            })}
            {isOverSet && over.pos === list.length+1 && dragId && (<div style={{ height:3, background:C.teal, borderRadius:2, margin:"4px 8px 0" }}/>)}
          </div>
        )}
      </div>
    );
  };
  const setChipBar = (
    <div style={{ background:"#161a1d", border:"1px solid "+C.tealBorder, borderRadius:6, padding:"8px 10px", display:"flex", gap:5, flexWrap: desktop ? "wrap" : "nowrap", alignItems:"center", overflowX:"auto", WebkitOverflowScrolling:"touch" }}>
      <div style={{ color:C.teal, fontSize:9, fontWeight:800, letterSpacing:"0.16em", textTransform:"uppercase", flexShrink:0 }}>{t("common.sets")}</div>
      {SETS.map(set=>(
        <button key={set} onClick={()=>{ if (!desktop) { const el = document.getElementById("set-block-"+set.replace(/\s+/g,"-")); if (el) el.scrollIntoView({ behavior:"smooth", block:"start" }); } setActiveSet(set); }} style={{ background:activeSet===set?C.teal:"transparent", color:activeSet===set?"#000":C.gray, border:"1px solid "+(activeSet===set?C.teal:"#222"), borderRadius:3, padding: desktop?"8px 14px":"5px 12px", minHeight: desktop?36:undefined, fontSize:11, fontWeight:700, letterSpacing:"0.08em", textTransform:"uppercase", cursor:"pointer", fontFamily:"inherit", flexShrink:0 }}>
          {setLabel(set, lang)} <span style={{ opacity:.7 }}>({setCounts[set]}{setDurations[set] ? " · "+fmtDuration(setDurations[set]) : ""})</span>
        </button>
      ))}
    </div>
  );

  const tileStyle = narrow ? { flex:"1 1 calc(50% - 6px)", minWidth:"calc(50% - 6px)" } : null;

  return (
    <div data-editor-layout={desktop ? "desktop" : "mobile"} style={{ display:"flex", flexDirection:"column", gap:14, minWidth:0, overflowX: desktop ? "visible" : "hidden" }}>
      <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
        <div style={{ display:"flex", alignItems:"center", gap:8, minWidth:0 }}>
          <Btn variant="ghost" size="sm" onClick={onBack} style={{ padding:"6px 8px", flexShrink:0 }}>{narrow ? "←" : t("editor.back")}</Btn>
          <div style={{ flex:1, minWidth:0 }}>
            <div style={{ color:C.white, fontWeight:700, fontSize:15, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{playlist.name}</div>
            <div style={{ color:C.grayDim, fontSize:11 }}>{t("editor.songCount", { n: mySongs.length })}{desktop && canEdit ? t("editor.dragHint") : (orderEdit ? t("editor.orderOn") : "")}</div>
          </div>
          {saving&&<Spinner/>}
        </div>
        <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
          {canEdit && <ToolTile style={tileStyle} icon="↕" label={orderEdit ? t("common.done") : t("editor.order")} active={orderEdit} onClick={()=>setOrderEdit(o=>!o)}/>}
          {canEdit && <ToolTile style={tileStyle} icon="📥" label={t("editor.import")} onClick={()=>setImportOpen(true)}/>}
          <ToolTile style={tileStyle} icon="🖨" label={t("editor.pdf")} onClick={openPrint}/>
          <ToolTile style={tileStyle} icon="📤" label={t("editor.share")} onClick={shareSetlist}/>
          <ToolTile style={tileStyle} icon="🔗" label={t("editor.link")} onClick={sharePl}/>
          <ToolTile style={tileStyle} icon="☰" label={t("editor.overview")} onClick={()=>setOverviewOpen(true)}/>
          <ToolTile style={tileStyle} icon="🎸" label={t("editor.gig")} primary onClick={()=>{ primeWakeLock(); setGigMode(true); }}/>
        </div>
      </div>
      <SealLine/>
      {desktop ? (
        <div style={{ display:"flex", alignItems:"flex-start", gap:12, minWidth:0 }}>
          {renderPool(true)}
          <div style={{ flex:"1 1 auto", minWidth:0, display:"flex", flexDirection:"column", gap:10 }}>
            {setChipBar}
            <Field value={search} onChange={setSearch} placeholder={t("editor.search")}/>
            <div style={{ display:"grid", gridTemplateColumns:`repeat(${SETS.length}, minmax(0, 1fr))`, gap:12, alignItems:"stretch", minWidth:0 }}>
              {SETS.map((set) => renderSet(set, true))}
            </div>
          </div>
        </div>
      ) : (
        <>
          {setChipBar}
          <Field value={search} onChange={setSearch} placeholder={t("editor.search")}/>
          {renderPool(false)}
          {SETS.map((set) => renderSet(set, false))}
        </>
      )}
      {!desktop && ghost && draggedTitle && (<div style={{ position:"fixed", left: ghost.x+12, top: ghost.y+12, pointerEvents:"none", zIndex:400, background:"#1c2226", border:"1px solid "+C.teal, borderRadius:6, padding:"6px 10px", color:C.white, fontSize:13, fontWeight:600, boxShadow:"0 8px 24px rgba(0,0,0,.6)" }}>{draggedTitle}</div>)}
      {desktop && songDrag.drag && (
        <div ref={songDrag.ghostRef} data-drag-ghost style={{ position:"fixed", left:0, top:0, transform:"translate3d(-9999px,-9999px,0)", pointerEvents:"none", zIndex:400, maxWidth:260, background:"#1c2226", border:"1px solid "+C.teal, borderRadius:8, padding:"8px 12px", color:C.white, boxShadow:"0 12px 32px rgba(0,0,0,.55)", userSelect:"none" }}>
          <div style={{ display:"flex", alignItems:"center", gap:8, minWidth:0 }}>
            <span style={{ color:C.teal, fontSize:16, flexShrink:0 }}>⠿</span>
            <div style={{ minWidth:0 }}>
              <div style={{ fontWeight:700, fontSize:14, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>{songDrag.drag.title}</div>
              {songDrag.drag.artist ? <div style={{ color:C.gray, fontSize:12, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>{songDrag.drag.artist}</div> : null}
            </div>
          </div>
        </div>
      )}
      {printOpen && (
        <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,.85)", zIndex:1000, display:"flex", alignItems:"center", justifyContent:"center", padding:16 }}>
          <div style={{ background:C.bgCard, border:"1px solid "+C.grayDim, borderRadius:8, padding:22, maxWidth:440, width:"100%" }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:10 }}>
              <span style={{ color:C.teal, fontWeight:700, fontSize:11, letterSpacing:"0.1em", textTransform:"uppercase" }}>{t("editor.printTitle")}</span>
              <Btn variant="ghost" size="sm" disabled={printBusy} onClick={closePrint}>✕</Btn>
            </div>
            <div style={{ color:C.grayDim, fontSize:12, marginBottom:12 }}>{t("editor.printSize")}{multiDrummer ? " " + t("editor.printNoColors") : ""}</div>
            <ViewPrefBar prefs={printPrefs} toggle={togglePrintPref} showDrummer={multiDrummer} showChart />
            <div style={{ height:14 }}/><Btn full disabled={printBusy} onClick={runPrint}>{printBusy ? t("editor.printBusy") : t("editor.print")}</Btn>
            {printError ? <div style={{ color:C.red, fontSize:12, marginTop:10, lineHeight:1.4 }}>{printError}</div> : null}
          </div>
        </div>
      )}
      {importOpen && (
        <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,.85)", zIndex:1000, display:"flex", alignItems:"center", justifyContent:"center", padding:16 }}>
          <div style={{ background:C.bgCard, border:"1px solid "+C.grayDim, borderRadius:8, padding:22, maxWidth:640, width:"100%", maxHeight:"90vh", overflowY:"auto" }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:10 }}>
              <span style={{ color:C.teal, fontWeight:700, fontSize:11, letterSpacing:"0.1em", textTransform:"uppercase" }}>{t("editor.importTitle")}</span>
              <Btn variant="ghost" size="sm" onClick={()=>setImportOpen(false)}>✕</Btn>
            </div>
            <div style={{ color:C.grayDim, fontSize:12, marginBottom:10 }}>{t("editor.importBody")}</div>
            <Field rows={10} value={importText} onChange={setImportText} placeholder={t("editor.importPh")}/>
            <label style={{ display:"flex", alignItems:"center", gap:8, margin:"10px 0", color:C.gray, fontSize:12 }}><input type="checkbox" checked={importClear} onChange={e=>setImportClear(e.target.checked)} />{t("editor.importClear")}</label>
            {matchedImport.length>0 && (
              <div style={{ marginBottom:12 }}>
                <div style={{ color:C.teal, fontSize:11, fontWeight:700, marginBottom:6 }}>{t("editor.importStats", { hit: importHits.length, miss: importMiss.length })}</div>
                <div style={{ maxHeight:220, overflowY:"auto", display:"flex", flexDirection:"column", gap:3 }}>
                  {matchedImport.map((row, i)=>(
                    <div key={i} style={{ display:"flex", justifyContent:"space-between", gap:8, fontSize:12, padding:"4px 6px", background:"#080808", borderRadius:3 }}>
                      <span style={{ color:C.grayDim, minWidth:64 }}>{setLabel(row.set, lang)}</span>
                      <span style={{ flex:1, color: row.song ? C.white : C.red }}>{row.title}</span>
                      <span style={{ color: row.song ? C.teal : C.red }}>{row.song ? "→ "+row.song.title : t("editor.notFound")}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <Btn full disabled={!importHits.length||saving} onClick={runImport}>{saving ? t("editor.importing") : t("editor.importGo", { n: importHits.length })}</Btn>
          </div>
        </div>
      )}
    </div>
  );
}

export { PlaylistEditor };
