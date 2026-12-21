import { useState, useEffect } from "react";
import { C, sb } from "./core";
import { Btn, Field, SealLine, Modal, Confirm, useSwipeBack } from "./ui";
import { PlaylistEditor } from "./playlistEditor";
import { useI18n } from "./i18n.jsx";
import { formatLongDate } from "./i18n.js";

function SetlistManager({ band, allSongs, gigs, playlists, playlistSongs, setDrummers, canEdit, canManage, onRefresh, show, theme, toggleTheme, startGig, onGigConsumed, onWideEditor }) {
  const { t, lang } = useI18n();
  const [view, setView]         = useState("gigs");
  const [selGig, setSelGig]     = useState(null);
  const [selPl, setSelPl]       = useState(null);
  const [gigName, setGigName]   = useState(""); const [gigDate, setGigDate] = useState("");
  const [plName, setPlName]     = useState("");
  const [confirm, setConfirm]   = useState(null);
  const [saving, setSaving]     = useState(false);
  const [renaming, setRenaming]   = useState(null);
  const [renameTxt, setRenameTxt] = useState("");
  const [template, setTemplate]   = useState(null);
  const [tmplGig,  setTmplGig]    = useState("");
  const [tmplName, setTmplName]   = useState("");
  const [copying,  setCopying]    = useState(false);

  const bandGigs   = gigs.filter(g=>g.band_id===band.id);
  const gigPls     = playlists.filter(p=>p.gig_id===selGig?.id);

  const openEditor = (gig, pl, intoGig) => {
    setSelGig(gig);
    setSelPl(pl);
    setView(intoGig ? "gig" : "editor");
  };
  useEffect(() => {
    if (!startGig) return;
    const pl = (playlists||[]).find(p => p.gig_id === startGig.id);
    if (pl) {
      setSelGig(startGig);
      setSelPl(pl);
      setView("gig");
      if (onGigConsumed) onGigConsumed();
    } else {
      setSelGig(startGig);
      setView("playlists");
      if (onGigConsumed) onGigConsumed();
    }
  }, [startGig]);

  if ((view==="editor"||view==="gig")&&selPl) return <PlaylistEditor playlist={selPl} allSongs={allSongs} playlistSongs={playlistSongs} cachedSetDrummers={setDrummers} canEdit={canEdit} canManage={canManage} onBack={()=>setView("playlists")} onRefresh={onRefresh} bandName={band.name} bandId={band.id} show={show} theme={theme} toggleTheme={toggleTheme} startInGig={view==="gig"} onWideEditor={onWideEditor} gig={selGig}/>;

  if (view==="playlists"&&selGig) return (
    <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
      <div style={{ display:"flex", alignItems:"center", gap:10 }}>
        <Btn variant="ghost" size="sm" onClick={()=>setView("gigs")}>{t("setlists.backGigs")}</Btn>
        <div style={{ color:C.white, fontWeight:700, fontSize:15 }}>{selGig.name}</div>
      </div>
      <SealLine/>
      {canManage&&(
      <div style={{ background:C.bgCard, border:"1px solid #2f383d", borderRadius:6, padding:14 }}>
        <div style={{ color:C.teal, fontSize:11, fontWeight:700, letterSpacing:"0.1em", textTransform:"uppercase", marginBottom:10 }}>{t("setlists.another")}</div>
        <div style={{ display:"flex", gap:8 }}>
          <Field value={plName} onChange={setPlName} placeholder={t("setlists.namePh")}/>
          <Btn onClick={async()=>{ if(!plName) return; setSaving(true); try { const pl = await sb.insert("playlists",{gig_id:selGig.id,name:plName}); setPlName(""); await onRefresh(); if(pl?.id){ openEditor(selGig, pl); show(t("setlists.plCreated")); } else if(!(pl&&pl.offline)) { show(t("setlists.plFail")); } } catch(e) { if(!(e&&e.offline)) show((e&&e.message)||t("common.failed"),"error"); } finally { setSaving(false); } }} disabled={!plName||saving}>{t("setlists.createPl")}</Btn>
        </div>
      </div>
      )}
      <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
        {gigPls.length===0?<div style={{ textAlign:"center", color:C.grayDim, padding:28, fontSize:13 }}>{t("setlists.noPl")}</div>
        :gigPls.map(p=>(
          <div key={p.id} style={{ background:C.bgCard, border:"1px solid #2f383d", borderRadius:5, padding:"12px 14px", display:"flex", justifyContent:"space-between", alignItems:"center" }}>
            <div>
              <div style={{ color:C.white, fontWeight:600, fontSize:14 }}>{p.name}</div>
              <div style={{ color:C.grayDim, fontSize:11 }}>{t("setlists.songCount", { n: playlistSongs.filter(ps=>ps.playlist_id===p.id).length })}</div>
            </div>
            <div style={{ display:"flex", gap:6 }}>
              <Btn size="sm" onClick={()=>{setSelPl(p);setView("editor");}}>{t("setlists.open")}</Btn>
              {canManage&&<Btn variant="outline" size="sm" onClick={()=>{setTemplate(p);setTmplName(p.name+" (Kopie)");setTmplGig("");}}>⎘</Btn>}
              {canManage&&<Btn variant="outline" size="sm" onClick={()=>{setRenaming(p);setRenameTxt(p.name);}}>✎</Btn>}
              {canManage&&<Btn variant="danger" size="sm" onClick={()=>setConfirm({type:"pl",item:p})}>✕</Btn>}
            </div>
          </div>
        ))}
      </div>
      {template&&<Modal title={t("setlists.templateTitle", { name: template.name })} onClose={()=>setTemplate(null)}>
        <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
          <div style={{ color:C.grayDim, fontSize:12 }}>{t("setlists.templateBody")}</div>
          <Field value={tmplName} onChange={setTmplName} placeholder={t("setlists.templateName")}/>
          <div style={{ color:C.teal, fontSize:11, fontWeight:700, letterSpacing:"0.08em", textTransform:"uppercase" }}>{t("setlists.targetGig")}</div>
          <select value={tmplGig} onChange={e=>setTmplGig(e.target.value)}
            style={{ background:"#161a1d", border:"1px solid #222", color:C.white, borderRadius:4, padding:"9px 12px", fontSize:13, fontFamily:"inherit" }}>
            <option value="">{t("songs.pickGig")}</option>
            {bandGigs.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
          <Btn full disabled={!tmplGig||!tmplName||copying} onClick={async()=>{
            setCopying(true);
            try {
              const newPl = await sb.insert("playlists",{gig_id:parseInt(tmplGig),name:tmplName});
              if (!newPl?.id) {
                if (!(newPl && newPl.offline)) show(t("setlists.copyFail"));
                return;
              }
              const srcSongs = playlistSongs.filter(ps=>ps.playlist_id===template.id);
              for (const ps of srcSongs) {
                await sb.insert("playlist_songs",{playlist_id:newPl.id,song_id:ps.song_id,set_name:ps.set_name,position:ps.position});
              }
              const drums = await sb.query("playlist_set_drummers", { select:"*", filter:"playlist_id=eq."+template.id });
              if (Array.isArray(drums)) {
                for (const d of drums) {
                  const name = String(d.drummer || "").trim();
                  if (!name || !d.set_name) continue;
                  await sb.insert("playlist_set_drummers", { playlist_id:newPl.id, set_name:d.set_name, drummer:name });
                }
              }
              await onRefresh();
              const targetGig = bandGigs.find(g=>String(g.id)===String(tmplGig)) || selGig;
              setTemplate(null);
              openEditor(targetGig, newPl); show(t("setlists.copied"));
            } catch (e) {
              if (!(e && e.offline)) show((e && e.message) || t("setlists.copyFail"), "error");
            } finally {
              setCopying(false);
            }
          }}>{copying ? t("setlists.copying") : t("setlists.copyGo")}</Btn>
        </div>
      </Modal>}
      {renaming&&<Modal title={t("setlists.rename")} onClose={()=>setRenaming(null)}>
        <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
          <Field value={renameTxt} onChange={setRenameTxt} placeholder={t("setlists.renamePh")}/>
          <Btn full disabled={!renameTxt||saving} onClick={async()=>{
            setSaving(true);
            try {
              await sb.update("playlists",{name:renameTxt},"id=eq."+renaming.id);
              await onRefresh(); show(t("setlists.renamed")); setRenaming(null);
            } catch (e) {
              if (!(e && e.offline)) show((e && e.message) || t("common.failed"), "error");
            } finally {
              setSaving(false);
            }
          }}>{t("setlists.renameGo")}</Btn>
        </div>
      </Modal>}
      {confirm&&<Confirm msg={t("setlists.deletePl", { name: confirm.item.name })} onOk={async()=>{ try { await sb.delete("playlists","id=eq."+confirm.item.id); await onRefresh(); show(t("setlists.deletedPl")); setConfirm(null); } catch(e) { if(!(e&&e.offline)) show((e&&e.message)||t("common.failed"),"error"); } }} onCancel={()=>setConfirm(null)}/>}
    </div>
  );

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
      <div style={{ color:C.white, fontWeight:700, fontSize:15 }}>{t("setlists.title")}</div>
      <SealLine/>
      {canManage&&(
      <div style={{ background:C.bgCard, border:"1px solid #2f383d", borderRadius:6, padding:14 }}>
        <div style={{ color:C.teal, fontSize:11, fontWeight:700, letterSpacing:"0.1em", textTransform:"uppercase", marginBottom:10 }}>{t("setlists.new")}</div>
        <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
          <Field value={gigName} onChange={setGigName} placeholder={t("setlists.gigName")}/>
          <Field value={gigDate} onChange={setGigDate} type="date" placeholder={t("setlists.date")}/>
          <div style={{ color:C.grayDim, fontSize:11 }}>{t("setlists.firstHint")}</div>
          <Btn full disabled={!gigName||saving} onClick={async()=>{
            setSaving(true);
            try {
              const gig = await sb.insert("gigs",{band_id:band.id,name:gigName,date:gigDate||null});
              if(!gig?.id){
                if (!(gig && gig.offline)) show(t("setlists.gigFail"));
                return;
              }
              const pl = await sb.insert("playlists",{gig_id:gig.id,name:gigName});
              setGigName(""); setGigDate("");
              await onRefresh();
              if(pl?.id){
                openEditor(gig, pl);
                show(t("setlists.created"));
              } else if (!(pl && pl.offline)) {
                setSelGig(gig);
                setView("playlists");
                show(t("setlists.gigOnly"));
              }
            } catch (e) {
              if (!(e && e.offline)) show((e && e.message) || t("common.failed"), "error");
            } finally {
              setSaving(false);
            }
          }}>{saving ? t("setlists.creating") : t("setlists.create")}</Btn>
        </div>
      </div>
      )}
      <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
        {bandGigs.length===0?<div style={{ textAlign:"center", color:C.grayDim, padding:28, fontSize:13 }}>{t("setlists.empty")}</div>
        :bandGigs.map(gig=>(
          <div key={gig.id} onClick={()=>{setSelGig(gig);setView("playlists");}}
            style={{ background:C.bgCard, border:"1px solid #2f383d", borderRadius:5, padding:"12px 14px", display:"flex", justifyContent:"space-between", alignItems:"center", cursor:"pointer" }}
            onMouseEnter={e=>e.currentTarget.style.borderColor="#3a454b"} onMouseLeave={e=>e.currentTarget.style.borderColor="#2f383d"}>
            <div>
              <div style={{ color:C.white, fontWeight:600, fontSize:14 }}>{gig.name}</div>
              {gig.date&&<div style={{ color:C.grayDim, fontSize:11 }}>{formatLongDate(gig.date, lang)}</div>}
              <div style={{ color:C.grayDim, fontSize:11 }}>{t("setlists.playlistCount", { n: playlists.filter(p=>p.gig_id===gig.id).length })}</div>
            </div>
            {canManage&&<div onClick={e=>e.stopPropagation()}>
              <Btn variant="danger" size="sm" onClick={()=>setConfirm({item:gig})}>✕</Btn>
            </div>}
          </div>
        ))}
      </div>
      {confirm&&<Confirm msg={t("setlists.deleteGig", { name: confirm.item.name })} onOk={async()=>{ try { await sb.delete("gigs","id=eq."+confirm.item.id); await onRefresh(); show(t("setlists.deletedGig")); setConfirm(null); } catch(e) { if(!(e&&e.offline)) show((e&&e.message)||t("common.failed"),"error"); } }} onCancel={()=>setConfirm(null)}/>}
    </div>
  );
}

export { SetlistManager };
export { PlaylistEditor } from "./playlistEditor";
