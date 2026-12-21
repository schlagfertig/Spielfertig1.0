import { useState, useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { C, getBandLogo, bandLogoImgStyle } from "./core";
import { Btn, SealLine, useIsNarrow, useOffline, useSwipeBack, HeadToggle } from "./ui";
import { SongDatabase } from "./songs";
import { SetlistManager } from "./setlist";
import { MemberManager } from "./members";
import { capsFor } from "./roles";
import { LangToggle, useI18n } from "./i18n.jsx";

function BandDetail({ band, songs, gigs, playlists, playlistSongs, setDrummers, allBands, members, user, onBack, onRefresh, show, theme, toggleTheme, startGig, onGigConsumed, initialTab, focusSongs }) {
  const { t } = useI18n();
  const [tab, setTab] = useState(startGig ? "setlist" : (initialTab === "members" ? "members" : "songs"));
  useEffect(() => {
    if (focusSongs) setTab("songs");
  }, [focusSongs]);
  useSwipeBack(onBack);
  const narrow = useIsNarrow();
  const [headOpen, setHeadOpen] = useState(false);
  const [wideEditor, setWideEditor] = useState(false);
  const onWideEditor = useCallback((on) => setWideEditor(!!on), []);
  const headRef = useRef(null);
  const showBrand = !narrow || headOpen;
  const offline = useOffline();
  const caps = capsFor(band, user, members);
  const canEdit = caps.editSongs;
  const canManage = caps.manage;
  const logo = getBandLogo(band.name);
  const hardys = /hardy/i.test(band.name || "");
  const shellMax = wideEditor ? 1680 : 720;
  useLayoutEffect(() => {
    const el = headRef.current;
    if (!el) return;
    const apply = () => document.documentElement.style.setProperty("--sf-head", el.offsetHeight + "px");
    apply();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => ro.disconnect();
  }, [narrow, headOpen, showBrand, wideEditor, tab]);
  return (
    <div style={{ minHeight:"100vh", background:C.bg, overflowX: wideEditor ? "visible" : "hidden", paddingTop: offline ? 34 : 0 }}>
      <header ref={headRef} style={{ borderBottom:"1px solid #111", background:"rgba(0,0,0,.97)", backdropFilter:"blur(12px)", position:"sticky", top: offline ? 34 : 0, zIndex:50 }}>
        <div style={{ maxWidth:shellMax, margin:"0 auto", padding: narrow ? "8px 12px 0 12px" : "8px 16px 0", display:"flex", alignItems:"center", gap:8 }}>
          <Btn variant="outline" size="md" onClick={onBack} style={{fontSize: narrow?18:20, padding: narrow?"6px 10px":"6px 18px", flexShrink:0}}>{narrow ? "←" : t("common.back")}</Btn>
          {narrow && !showBrand && (
            <div style={{ flex:1, minWidth:0, color:C.white, fontFamily:"'Bebas Neue',cursive", fontSize:18, letterSpacing:"0.06em", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
              {band.name}
            </div>
          )}
          <div style={{ marginLeft:"auto", display:"flex", alignItems:"center", gap:8, flexShrink:0 }}>
            <LangToggle/>
            <button type="button" onClick={toggleTheme} title={t("common.theme")}
              style={{ width:36, height:36, borderRadius:"50%", background:"rgba(92,200,184,0.12)", border:"1px solid rgba(255,255,255,0.22)", color:C.teal, fontSize:16, cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
              {theme==="dark" ? "☀️" : "🌙"}
            </button>
            {narrow && <HeadToggle open={headOpen} onClick={()=>setHeadOpen(o=>!o)}/>}
          </div>
        </div>
        {showBrand && (
          <div style={{ maxWidth:shellMax, margin:"0 auto", padding:"6px 16px 10px", display:"flex", justifyContent:"center" }}>
            {logo
              ? <img src={logo} alt={band.name} style={bandLogoImgStyle({ width:"auto", height:"auto", maxWidth: hardys ? "70%" : "86%", maxHeight: hardys ? 72 : 48 })}/>
              : <div style={{ color:C.white, fontWeight:400, fontSize:26, fontFamily:"'Bebas Neue',cursive", letterSpacing:"0.06em" }}>{band.name}</div>}
          </div>
        )}
        <div style={{ maxWidth:shellMax, margin:"0 auto", padding: showBrand ? "0 16px 10px" : "8px 12px 10px", display:"flex", gap:6 }}>
            {[{key:"songs",label:t("nav.songs")},{key:"setlist",label:t("nav.setlist")},{key:"members",label:t("nav.team")}].map(({key,label})=>(
            <button key={key} onClick={()=>setTab(key)} style={{ flex:1, background:tab===key?C.teal:"transparent", color:tab===key?"#000":C.gray, border:`1px solid ${tab===key?C.teal:"#222"}`, borderRadius:4, padding:"8px 0", fontSize:12, fontWeight:700, letterSpacing:"0.06em", textTransform:"uppercase", cursor:"pointer", fontFamily:"inherit" }}>{label}</button>
            ))}
        </div>
        <SealLine color={band.color}/>
      </header>
      <main style={{ maxWidth:shellMax, margin:"0 auto", padding: narrow ? "14px 12px 28px" : "20px 16px", minWidth:0, overflowX: wideEditor ? "visible" : "hidden" }}>
        {tab==="songs"   &&<SongDatabase key={focusSongs || "songs"} band={band} songs={songs} gigs={gigs} playlists={playlists} playlistSongs={playlistSongs} allBands={allBands} canEdit={canEdit} canDelete={caps.deleteSongs} onRefresh={onRefresh} show={show}/>}
        {tab==="setlist" &&<SetlistManager band={band} allSongs={songs} gigs={gigs} playlists={playlists} playlistSongs={playlistSongs} setDrummers={setDrummers} canEdit={canEdit} canManage={canManage} onRefresh={onRefresh} show={show} theme={theme} toggleTheme={toggleTheme} startGig={startGig} onGigConsumed={onGigConsumed} onWideEditor={onWideEditor}/>}
        {tab==="members" &&<MemberManager band={band} user={user} members={members} bands={allBands} canManage={canManage} canLeave={caps.leave} show={show} onRefresh={onRefresh}/>}
      </main>
    </div>
  );
}

export { BandDetail };
