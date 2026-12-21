import { useState } from "react";
import { C, sb, SETS, parseDuration, fmtDuration } from "./core";
import { drummerPatch, multiDrummerUi } from "./native";
import { Btn, Field, Sel, Modal, Confirm, Spinner } from "./ui";
import { SongRow } from "./songRow";
import { ChartEditor, emptyChart, packSpecialties, songNotes, songChart, songDuration, songMeter, formatDurationField } from "./chart";
import { SongShareSheet } from "./songShareSheet";
import { useI18n } from "./i18n.jsx";
import { setLabel } from "./i18n.js";

function SongDatabase({ band, songs, gigs, playlists, playlistSongs, allBands, canEdit, canDelete, onRefresh, show }) {
  const { t, lang } = useI18n();
  const [search, setSearch]   = useState("");
  const [form, setForm]       = useState({ title:"", artist:"", bpm:"", duration:"", meter:"4/4", drummer:band.drummers[0]||"Tom", specialties:"", chart: emptyChart() });
  const [editSong, setEdit]   = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [saving, setSaving]   = useState(false);
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected]     = useState([]);
  const [bulkConfirm, setBulkConfirm] = useState(false);
  const [bulkSaving, setBulkSaving] = useState(false);
  const [copyTarget, setCopyTarget] = useState("");
  const [showCopy, setShowCopy]     = useState(false);
  const toggleSel = (id) => setSelected(s => s.includes(id) ? s.filter(x=>x!==id) : [...s, id]);
  const [addTarget, setAddTarget] = useState(null);
  const [atGig,    setAtGig]    = useState("");
  const [atPl,     setAtPl]     = useState("");
  const [atSet,    setAtSet]    = useState("Set 1");
  const [atSaving, setAtSaving] = useState(false);
  const [sortBy, setSortBy] = useState("none");
  const [addOpen, setAddOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [addShareOpen, setAddShareOpen] = useState(false);
  const closeEdit = () => { setShareOpen(false); setEdit(null); };
  const multiDrummer = multiDrummerUi();
  const bandSongs = songs.filter(s=>s.band_id===band.id);
  const filtered = bandSongs
    .filter(s=>s.title.toLowerCase().includes(search.toLowerCase())||(s.artist?.toLowerCase()??"").includes(search.toLowerCase()))
    .sort((a,b)=>{
      if(sortBy==="title") return a.title.localeCompare(b.title);
      if(sortBy==="artist") return (a.artist||"").localeCompare(b.artist||"");
      return 0;
    });

  const handleAdd = async () => {
    if (!form.title||!form.artist||!form.bpm) return;
    setSaving(true);
    try {
      const chart = { ...(form.chart || emptyChart()), meter: form.meter || (form.chart && form.chart.meter) || "" };
      const row = await sb.insert("songs", { band_id:band.id, title:form.title, artist:form.artist, bpm:parseInt(form.bpm, 10) || 0, ...drummerPatch(form.drummer), specialties:packSpecialties(form.specialties, chart, parseDuration(form.duration)) });
      if (!row || row.id == null || row.message || row.code) {
        if (!(row && row.offline)) show(t("songs.saveFailed"), "error");
        setSaving(false);
        return;
      }
      setForm({ title:"", artist:"", bpm:"", duration:"", meter:"4/4", drummer:band.drummers[0]||"Tom", specialties:"", chart: emptyChart() });
      await onRefresh(); show(t("songs.added")); setSaving(false); setAddOpen(false); setAddShareOpen(false);
    } catch (e) {
      if (!(e && e.offline)) show(t("songs.saveFailed"), "error");
      setSaving(false);
    }
  };
  const handleDelete = async (song) => {
    try {
      await sb.delete("songs", "id=eq."+song.id);
      await onRefresh(); show(t("songs.deleted")); setConfirm(null);
    } catch (e) {
      if (!(e && e.offline)) show((e && e.message) || t("common.failed"), "error");
    }
  };
  const handleUpdate = async () => {
    try {
      const chart = { ...(editSong.chart || emptyChart()), meter: editSong.meter || (editSong.chart && editSong.chart.meter) || "" };
      await sb.update("songs", { title:editSong.title, artist:editSong.artist, bpm:parseInt(editSong.bpm, 10) || 0, ...drummerPatch(editSong.drummer), specialties:packSpecialties(editSong.specialties, chart, parseDuration(editSong.duration)), lyrics:editSong.lyrics||null }, "id=eq."+editSong.id);
      await onRefresh(); show(t("songs.saved")); closeEdit();
    } catch (e) {
      if (!(e && e.offline)) show(t("songs.saveFailed"), "error");
    }
  };
  const handleBulkDelete = async () => {
    setBulkSaving(true);
    try {
      for (const id of selected) { await sb.delete("songs", "id=eq." + id); }
      await onRefresh();
      show(t("songs.deletedMany", { n: selected.length }));
      setSelected([]); setSelectMode(false); setBulkConfirm(false);
    } catch (e) {
      if (!(e && e.offline)) show((e && e.message) || t("common.failed"), "error");
    }
    setBulkSaving(false);
  };
  const handleBulkCopy = async () => {
    if (!copyTarget) return;
    setBulkSaving(true);
    try {
      const targetId = parseInt(copyTarget);
      const toCopy = bandSongs.filter(s=>selected.includes(s.id));
      for (const s of toCopy) {
        const chart = { ...songChart(s), meter: songMeter(s) || (songChart(s).meter || "") };
        await sb.insert("songs", { band_id: targetId, title: s.title, artist: s.artist, bpm: s.bpm, drummer: s.drummer, lyrics: s.lyrics || null, specialties: packSpecialties(songNotes(s), chart, songDuration(s)) });
      }
      await onRefresh();
      show(t("songs.copiedMany", { n: toCopy.length }));
      setSelected([]); setSelectMode(false); setShowCopy(false); setCopyTarget("");
    } catch (e) {
      if (!(e && e.offline)) show((e && e.message) || t("common.failed"), "error");
    }
    setBulkSaving(false);
  };

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:13 }}>
      <div style={{ display:"flex", gap:8 }}>
        {multiDrummer && band.drummers.map(d=>(
          <div key={d} style={{ flex:1, background:C.bgCard, border:"1px solid #2f383d", borderRadius:4, padding:"8px 12px", textAlign:"center" }}>
            <div style={{ color:d==="Ron"?C.red:C.teal, fontSize:20, fontWeight:800, fontFamily:"'Space Mono',monospace" }}>{bandSongs.filter(s=>s.drummer===d).length}</div>
            <div style={{ color:C.grayDim, fontSize:10, letterSpacing:"0.1em", textTransform:"uppercase" }}>{d}</div>
          </div>
        ))}
        <div style={{ flex:1, background:C.bgCard, border:"1px solid #2f383d", borderRadius:4, padding:"8px 12px", textAlign:"center" }}>
          <div style={{ color:C.gray, fontSize:20, fontWeight:800, fontFamily:"'Space Mono',monospace" }}>{bandSongs.length}</div>
          <div style={{ color:C.grayDim, fontSize:10, letterSpacing:"0.1em", textTransform:"uppercase" }}>{t("songs.countLabel")}</div>
        </div>
      </div>
      {(canEdit || canDelete) && <div style={{ display:"flex", gap:8, alignItems:"center" }}>
        <Btn variant={selectMode?"primary":"outline"} size="sm" onClick={(e)=>{if(e){e.stopPropagation();e.preventDefault();}setSelectMode(m=>!m);setSelected([]);}}>
          {selectMode ? t("songs.selectDone") : t("songs.select")}
        </Btn>
        {selectMode && (
          <>
            <Btn variant="ghost" size="sm" onClick={(e)=>{if(e){e.stopPropagation();}setSelected(filtered.map(s=>s.id));}}>{t("common.all")}</Btn>
            <Btn variant="ghost" size="sm" onClick={(e)=>{if(e){e.stopPropagation();}setSelected([]);}}>{t("common.none")}</Btn>
            <span style={{ color:C.gray, fontSize:12, marginLeft:"auto" }}>{t("songs.chosen", { n: selected.length })}</span>
            {canEdit && <Btn variant="outline" size="sm" disabled={!selected.length} onClick={(e)=>{if(e){e.stopPropagation();}setShowCopy(true);}}>{t("songs.toBand")}</Btn>}
            {canDelete && <Btn variant="danger" size="sm" disabled={!selected.length} onClick={(e)=>{if(e){e.stopPropagation();}setBulkConfirm(true);}}>{t("songs.delete")}</Btn>}
          </>
        )}
      </div>}
      <Field value={search} onChange={setSearch} placeholder={t("songs.search")}/>
      <div style={{display:"flex",gap:6}}>
        {[{k:"none",l:t("songs.sortDefault")},{k:"title",l:t("songs.sortTitle")},{k:"artist",l:t("songs.sortArtist")}].map(({k,l})=>(
          <button key={k} onClick={()=>setSortBy(k)} style={{
            flex:1, background:sortBy===k?C.teal:"transparent",
            color:sortBy===k?"#000":C.gray,
            border:"1px solid "+(sortBy===k?C.teal:"#222"),
            borderRadius:4, padding:"5px 0", fontSize:11, fontWeight:700,
            letterSpacing:"0.06em", textTransform:"uppercase",
            cursor:"pointer", fontFamily:"inherit"
          }}>{l}</button>
        ))}
      </div>
      {canEdit && (
      <div style={{ background:C.bgCard, border:"1px solid #2f383d", borderRadius:6, padding: addOpen ? 15 : "10px 15px" }}>
        <button type="button" onClick={()=>setAddOpen(o=>{ if(o) setAddShareOpen(false); return !o; })} style={{
          width:"100%", display:"flex", alignItems:"center", justifyContent:"space-between", gap:8,
          background:"transparent", border:"none", padding:0, cursor:"pointer", fontFamily:"inherit"
        }}>
          <div style={{ color:C.teal, fontSize:11, fontWeight:700, letterSpacing:"0.1em", textTransform:"uppercase" }}>{t("songs.new")}</div>
          <div style={{ color:C.teal, fontSize:11, fontWeight:700, letterSpacing:"0.08em", textTransform:"uppercase" }}>{addOpen ? t("common.collapseUp") : t("common.expandDown")}</div>
        </button>
        {addOpen && (<>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8, margin:"12px 0 8px" }}>
          <Field value={form.title}  onChange={v=>setForm(f=>({...f,title:v}))}  placeholder={t("songs.titleReq")}/>
          <Field value={form.artist} onChange={v=>setForm(f=>({...f,artist:v}))} placeholder={t("songs.artistReq")}/>
          <Field value={form.bpm}    onChange={v=>setForm(f=>({...f,bpm:v}))}    placeholder={t("songs.bpmReq")} type="number"/>
          <Field value={form.duration} onChange={v=>setForm(f=>({...f,duration:v}))} placeholder={t("songs.duration")}/>
          <Sel value={form.meter} onChange={v=>setForm(f=>({...f,meter:v}))} options={["4/4","3/4","6/8","2/4","5/4"]}/>
          {multiDrummer && <Sel value={form.drummer} onChange={v=>setForm(f=>({...f,drummer:v}))} options={band.drummers}/>}
        </div>
        <div style={{ marginBottom:8 }}>
          <div style={{ marginBottom:8 }}>
            <Btn full variant="outline" onClick={()=>setAddShareOpen(true)}>{t("songs.importForm")}</Btn>
          </div>
          <ChartEditor value={form.chart} onChange={v=>setForm(f=>({...f,chart:v}))}/>
        </div>
        <div style={{ marginBottom:8 }}>
          <div style={{ color:C.grayDim, fontSize:10, fontWeight:700, letterSpacing:"0.08em", textTransform:"uppercase", marginBottom:4 }}>{t("common.notes")}</div>
          <Field value={form.specialties} onChange={v=>setForm(f=>({...f,specialties:v}))} placeholder={t("common.exampleNotes")} rows={3}/>
        </div>
        <Btn full disabled={!form.title||!form.artist||!form.bpm||saving} onClick={handleAdd}>{saving?<Spinner/>:t("songs.add")}</Btn>
        </>)}
      </div>
      )}
      <div style={{ display:"flex", flexDirection:"column", gap:5 }}>
        {filtered.length===0?<div style={{ textAlign:"center", color:C.grayDim, padding:32, fontSize:13 }}>{t("songs.empty")}</div>
        :filtered.map(song=>(
          <div key={song.id} style={{position:"relative", display:"flex", alignItems:"stretch", gap:8}}>
            {selectMode && (
              <button onClick={(e)=>{e.stopPropagation();toggleSel(song.id);}}
                style={{ flexShrink:0, width:38, borderRadius:4, cursor:"pointer",
                  background: selected.includes(song.id) ? C.tealDim : "#161a1d",
                  border: "1px solid " + (selected.includes(song.id) ? C.tealBorder : "#222"),
                  color: selected.includes(song.id) ? C.teal : C.grayDim, fontSize:18 }}>
                {selected.includes(song.id) ? "✓" : ""}
              </button>
            )}
            <div style={{flex:1,minWidth:0,overflow:"hidden"}}>
            <SongRow song={song} showDrummer={multiDrummer && (band.drummers||[]).length>1} tintDrummer={multiDrummer}
              onDelete={canDelete?(s=>setConfirm(s)):undefined}
              onEdit={canEdit?(s=>setEdit({...s,bpm:String(s.bpm),duration:formatDurationField(songDuration(s)) || fmtDuration(s.duration),meter:songMeter(s)||s.meter||"4/4",specialties:songNotes(s),chart:songChart(s)})):undefined}
              extra={canEdit?(<button onClick={e=>{e.stopPropagation();setAddTarget(song);setAtGig("");setAtPl("");setAtSet("Set 1");}}
                style={{background:"transparent",border:"none",color:C.grayDim,cursor:"pointer",padding:"6px 10px",fontSize:16}}
                title={t("songs.addToSetlist")}
                onMouseEnter={e=>e.currentTarget.style.color=C.teal}
                onMouseLeave={e=>e.currentTarget.style.color=C.grayDim}>➡️</button>):undefined}/>
            {addTarget?.id===song.id&&(
              <div style={{background:"#2f383d",border:"1px solid "+C.tealBorder,borderRadius:8,padding:14,marginTop:4,display:"flex",flexDirection:"column",gap:8,zIndex:10}}>
                <div style={{color:C.teal,fontSize:11,fontWeight:700,letterSpacing:"0.08em",textTransform:"uppercase"}}>{t("songs.addToSetlist")}</div>
                <select value={atGig} onChange={e=>{setAtGig(e.target.value);setAtPl("");}}
                  style={{background:"#161a1d",border:"1px solid #333",color:C.white,borderRadius:4,padding:"7px 8px",fontSize:12,fontFamily:"inherit"}}>
                  <option value="">{t("songs.pickGig")}</option>
                  {(gigs||[]).filter(g=>g.band_id===band.id).map(g=><option key={g.id} value={g.id}>{g.name}</option>)}
                </select>
                {atGig&&<select value={atPl} onChange={e=>setAtPl(e.target.value)}
                  style={{background:"#161a1d",border:"1px solid #333",color:C.white,borderRadius:4,padding:"7px 8px",fontSize:12,fontFamily:"inherit"}}>
                  <option value="">{t("songs.pickPlaylist")}</option>
                  {(playlists||[]).filter(p=>p.gig_id===parseInt(atGig)).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
                </select>}
                {atPl&&<div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
                  {SETS.map(s=><button key={s} onClick={()=>setAtSet(s)} style={{
                    background:atSet===s?C.teal:"transparent",color:atSet===s?"#000":C.gray,
                    border:"1px solid "+(atSet===s?C.teal:"#333"),borderRadius:4,
                    padding:"5px 10px",fontSize:11,fontWeight:700,cursor:"pointer",fontFamily:"inherit"
                  }}>{setLabel(s, lang)}</button>)}
                </div>}
                <div style={{display:"flex",gap:6}}>
                  <Btn variant="ghost" size="sm" onClick={()=>setAddTarget(null)}>{t("common.cancel")}</Btn>
                  {atPl&&<Btn size="sm" disabled={atSaving} onClick={async()=>{
                    setAtSaving(true);
                    try {
                      const plId=parseInt(atPl);
                      const already=(playlistSongs||[]).some(ps=>ps.playlist_id===plId&&ps.song_id===song.id);
                      if(already){ show(t("songs.alreadyIn"),"error"); setAtSaving(false); return; }
                      const pos=(playlistSongs||[]).filter(ps=>ps.playlist_id===plId&&ps.set_name===atSet).length+1;
                      await sb.insert("playlist_songs",{playlist_id:plId,song_id:song.id,set_name:atSet,position:pos});
                      await onRefresh(); show(t("songs.addedCheck")); setAddTarget(null);
                    } catch (e) {
                      if (!(e && e.offline)) show((e && e.message) || t("common.failed"), "error");
                    }
                    setAtSaving(false);
                  }}>{t("songs.addCheck")}</Btn>}
                </div>
              </div>
            )}
            </div>
          </div>
        ))}
      </div>
      {editSong&&<Modal title={t("songs.edit")} onClose={closeEdit}>
        <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
          <Field value={editSong.title}       onChange={v=>setEdit(s=>({...s,title:v}))}       placeholder={t("songs.title")}/>
          <Field value={editSong.artist}      onChange={v=>setEdit(s=>({...s,artist:v}))}      placeholder={t("songs.artist")}/>
          <Field value={editSong.bpm}         onChange={v=>setEdit(s=>({...s,bpm:v}))}         placeholder={t("songs.bpm")} type="number"/>
          <Field value={editSong.duration||""} onChange={v=>setEdit(s=>({...s,duration:v}))}     placeholder={t("songs.duration")}/>
          <Sel value={editSong.meter||"4/4"} onChange={v=>setEdit(s=>({...s,meter:v}))} options={["4/4","3/4","6/8","2/4","5/4"]}/>
          {multiDrummer && <Sel value={editSong.drummer} onChange={v=>setEdit(s=>({...s,drummer:v}))} options={band.drummers}/>}
          <Btn full variant="outline" onClick={()=>setShareOpen(true)}>{t("songs.importForm")}</Btn>
          <ChartEditor value={editSong.chart} onChange={v=>setEdit(s=>({...s,chart:v}))}/>
          <div>
            <div style={{ color:C.teal, fontSize:11, fontWeight:700, letterSpacing:"0.08em", textTransform:"uppercase", marginBottom:6 }}>{t("common.notes")}</div>
            <Field value={editSong.specialties||""} onChange={v=>setEdit(s=>({...s,specialties:v}))} placeholder={t("common.exampleNotes")} rows={5}/>
          </div>
          <div>
            <div style={{ color:C.teal, fontSize:11, fontWeight:700, letterSpacing:"0.08em", textTransform:"uppercase", marginBottom:6 }}>{t("common.lyrics")}</div>
            <Field value={editSong.lyrics||""} onChange={v=>setEdit(s=>({...s,lyrics:v}))} placeholder={t("songs.lyricsPh")} rows={8}/>
          </div>
          <Btn full onClick={handleUpdate}>{t("common.save")}</Btn>
        </div>
      </Modal>}
      {shareOpen&&editSong&&(
        <SongShareSheet
          chart={editSong.chart}
          bpm={editSong.bpm}
          onClose={()=>setShareOpen(false)}
          onApply={(next)=>{ setEdit(s=>s?({...s,chart:next.chart,bpm:next.bpm}):s); setShareOpen(false); }}
        />
      )}
      {addShareOpen&&addOpen&&(
        <SongShareSheet
          mode="new"
          chart={form.chart}
          bpm={form.bpm}
          title={form.title}
          artist={form.artist}
          onClose={()=>setAddShareOpen(false)}
          onApply={(next)=>{ setForm(f=>({...f,title:next.title,artist:next.artist,bpm:next.bpm,chart:next.chart})); setAddShareOpen(false); }}
        />
      )}
      {confirm&&<Confirm msg={t("songs.deleteAsk", { name: confirm.title })} onOk={()=>handleDelete(confirm)} onCancel={()=>setConfirm(null)}/>}
      {bulkConfirm&&<Confirm msg={t("songs.deleteManyAsk", { n: selected.length })} onOk={handleBulkDelete} onCancel={()=>setBulkConfirm(false)}/>}
      {showCopy&&<Modal title={t("songs.copyTitle", { n: selected.length })} onClose={()=>{setShowCopy(false);setCopyTarget("");}}>
        <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
          <div style={{ color:C.grayDim, fontSize:12 }}>{t("songs.copyBody")}</div>
          <div style={{ color:C.teal, fontSize:11, fontWeight:700, letterSpacing:"0.08em", textTransform:"uppercase" }}>{t("songs.targetBand")}</div>
          <select value={copyTarget} onChange={e=>setCopyTarget(e.target.value)}
            style={{ background:"#161a1d", border:"1px solid #222", color:C.white, borderRadius:4, padding:"9px 12px", fontSize:13, fontFamily:"inherit" }}>
            <option value="">{t("songs.pickBand")}</option>
            {(allBands||[]).filter(b=>b.id!==band.id).map(b=><option key={b.id} value={b.id}>{b.emoji} {b.name}</option>)}
          </select>
          <Btn full disabled={!copyTarget||bulkSaving} onClick={handleBulkCopy}>{bulkSaving?<Spinner/>:t("songs.copyGo")}</Btn>
        </div>
      </Modal>}
    </div>
  );
}

export { SongDatabase };
export { SongRow, SongRowMove } from "./songRow";
export { exportPDF } from "./songPdf";
