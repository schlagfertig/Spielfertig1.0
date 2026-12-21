import { useState, useEffect, useCallback, useRef } from "react";
import { AUTH_EXPIRED_HINT, OFFLINE_SAVE_HINT, C, acceptLists, isNetworkFailure, sb, applyTheme, getLogo, pageWash } from "./core";
import { SealIcon, Spinner, Toast, Btn } from "./ui";
import { AuthScreen } from "./auth";
import { BandDetail, Landing } from "./bands";
import { SharedView } from "./shared";
import { LegalView, takeLegalReturn } from "./legal";
import { readDevicePack, fingerprint, alreadyTaken, markTaken, dismissedLater, dismissLater, packCounts, dropExistingBands, accountBandNames, importPackIntoAccount } from "./takeover";
import { consumeAddressBarShare, messageForShareError } from "./songShareImport";
import { startLiveSongImportListener } from "./liveSongImport";
import { ImportErrorDialog, SongImportModal, devPreviewSong } from "./songImportModal";
import { assignedSongPatch, newSongPayload } from "./songImportWrite";
import { primeWakeLock } from "./wakeLock";
import { useI18n } from "./i18n.jsx";
import { presentNotice, translate } from "./i18n.js";

function readCache() {
  try { const raw = localStorage.getItem("sf_cache"); return raw ? JSON.parse(raw) : null; }
  catch(_) { return null; }
}

function deviceOffline() {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

function readBoot() {
  const empty = { user: null, notice: "", skip: false };
  if (typeof window === "undefined") return empty;
  const params = new URLSearchParams(window.location.search);
  if (params.get("share") || params.get("legal")) return { ...empty, skip: true };
  const lokal = params.get("lokal") === "1" || (() => { try { return sessionStorage.getItem("sf_lokal") === "1"; } catch (_) { return false; } })();
  if (lokal) {
    try { sessionStorage.setItem("sf_lokal", "1"); } catch (_) {}
    sb.enableLocal();
    return { user: { id: "local", email: "Lokal" }, notice: "", skip: false };
  }
  try {
    const boot = sb.bootStoredAuth();
    if (boot.ok) return { user: boot.user, notice: "", skip: false };
    return { user: null, notice: boot.notice || "", skip: false };
  } catch (_) {
    return empty;
  }
}

function OfflineBar({ on }) {
  const { t } = useI18n();
  if (!on) return null;
  return (
    <div role="status" aria-live="polite" style={{
      position:"fixed", top:0, left:0, right:0, zIndex:400, pointerEvents:"none",
      padding:"6px 12px", paddingTop:"max(6px, env(safe-area-inset-top))",
      background:"rgba(22,20,14,0.94)", color:"#e8c56b",
      borderBottom:"1px solid rgba(232,184,75,0.45)",
      textAlign:"center", fontSize:12, fontWeight:700, letterSpacing:"0.01em",
      fontFamily:"'Raleway',sans-serif",
    }}>{t("offline.bar")}</div>
  );
}

export default function App() {
  const { t, lang } = useI18n();
  const langRef = useRef(lang);
  langRef.current = lang;
  const _cache = readCache();
  const [boot] = useState(readBoot);
  const [user,          setUser]   = useState(boot.user);
  const [bands,         setBands]  = useState(_cache?.bands || []);
  const [songs,         setSongs]  = useState(_cache?.songs || []);
  const [gigs,          setGigs]   = useState(_cache?.gigs || []);
  const [playlists,     setPls]    = useState(_cache?.pls || []);
  const [playlistSongs, setPS]     = useState(_cache?.ps || []);
  const [setDrummers,   setSetDrummers] = useState(_cache?.drums || []);
  const [members,       setMembers]= useState(_cache?.members || []);
  const [selBand,       setSelBand]= useState(null);
  const [openTab,      setOpenTab]= useState(null);
  const [gigIntent, setGigIntent] = useState(null);
  const [loading,       setLoading]= useState(() => {
    if (boot.skip || !boot.user) return false;
    if (_cache) return false;
    if (deviceOffline()) return false;
    return true;
  });
  const [toast,         setToast]  = useState(null);
  const [incoming, setIncoming] = useState(null);
  const [importError, setImportError] = useState(null);
  const [importSaving, setImportSaving] = useState(false);
  const [songFocus, setSongFocus] = useState(0);
  const [offer,         setOffer]  = useState(null);
  const [taking,        setTaking] = useState(false);
  const [theme, setTheme] = useState(localStorage.getItem("sf_theme") || "dark");
  const [authNotice, setAuthNotice] = useState(boot.notice || "");
  const [offline, setOffline] = useState(deviceOffline);
  const loadAllRef = useRef(null);
  applyTheme(theme);
  const toggleTheme = () => { const t = theme==="dark"?"light":"dark"; localStorage.setItem("sf_theme",t); setTheme(t); };
  const show = (msg, type="success") => setToast({msg,type});

  const params = typeof window!=="undefined" ? new URLSearchParams(window.location.search) : new URLSearchParams();
  const shareId = params.get("share");
  const legalPage = params.get("legal");

  useEffect(()=>{
    const native = typeof window !== "undefined" && window.Capacitor?.isNativePlatform?.();
    if (native) return;
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(()=>{});
    }
  }, []);

  useEffect(() => { consumeAddressBarShare(); }, []);

  useEffect(() => {
    let stop = () => {};
    let dead = false;
    startLiveSongImportListener((result) => {
      if (dead || !result) return;
      if (result.ok && result.song) {
        setImportError(null);
        setIncoming(result.song);
        return;
      }
      if (result.ok === false) {
        setIncoming(null);
        setImportError(result.error || { code: "bad" });
      }
    }).then((fn) => {
      if (dead) {
        if (typeof fn === "function") fn();
        return;
      }
      if (typeof fn === "function") stop = fn;
    });
    return () => {
      dead = true;
      stop();
    };
  }, []);

  useEffect(() => {
    if (!import.meta.env.DEV || typeof window === "undefined") return;
    const q = new URLSearchParams(window.location.search);
    if (q.get("preview-song-import") !== "1") return;
    setIncoming(devPreviewSong());
  }, []);

  const startLocal = () => {
    try { sessionStorage.setItem("sf_lokal", "1"); } catch (_) {}
    sb.enableLocal();
    setUser({ id: "local", email: "Lokal" });
  };

  useEffect(() => {
    sb._onAuthLost = (hint) => {
      setAuthNotice(hint || AUTH_EXPIRED_HINT);
      setUser(null);
      setLoading(false);
    };
    sb._onOfflineSave = (hint) => {
      setToast({ msg: hint || OFFLINE_SAVE_HINT, type: "error" });
    };
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      setOffline(deviceOffline());
      if (deviceOffline()) return;
      sb.auth.refreshOnForeground().catch(() => {});
    };
    const onOffline = () => setOffline(true);
    const onOnline = () => {
      setOffline(false);
      sb.auth.refreshOnForeground().catch(() => {}).then(() => {
        const reload = loadAllRef.current;
        if (reload && (sb._token || sb._local)) reload();
      });
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
      sb._onAuthLost = null;
      sb._onOfflineSave = null;
    };
  }, []);

  useEffect(()=>{
    if (shareId || legalPage) { setLoading(false); return; }
    const lokal = params.get("lokal") === "1" || (() => { try { return sessionStorage.getItem("sf_lokal") === "1"; } catch (_) { return false; } })();
    if (lokal) { startLocal(); return; }
    try {
      const boot = sb.bootStoredAuth();
      if (boot.ok) {
        setUser(boot.user);
        return;
      }
      if (boot.notice) setAuthNotice(boot.notice);
    } catch (_) {}
    setLoading(false);
  },[shareId, legalPage]);

  const loadAll = useCallback(async () => {
    if (!sb._local && !sb._token) return;
    if (deviceOffline()) {
      setOffline(true);
      setLoading(false);
      return;
    }
    try {
      const [b,s,g,pl,ps,mem,drums] = await Promise.all([
        sb.query("bands",         { select:"*", order:"created_at.asc" }),
        sb.query("songs",         { select:"*", order:"created_at.asc" }),
        sb.query("gigs",          { select:"*", order:"date.desc,created_at.desc" }),
        sb.query("playlists",     { select:"*", order:"created_at.asc" }),
        sb.query("playlist_songs",{ select:"*", order:"position.asc" }),
        sb.query("band_members",  { select:"*", order:"created_at.asc" }),
        sb.query("playlist_set_drummers", { select:"*", order:"playlist_id.asc" }),
      ]);
      const got = acceptLists([b, s, g, pl, ps, mem, drums]);
      if (!got.ok) {
        if (!deviceOffline()) show(translate(langRef.current, "load.fail", { error: got.error }), "error");
      } else {
        const [_b, _s, _g, _pl, _ps, _mem, _drums] = got.rows;
        setBands(_b); setSongs(_s); setGigs(_g); setPls(_pl); setPS(_ps); setMembers(_mem); setSetDrummers(_drums);
        const back = takeLegalReturn();
        if (back) {
          const band = _b.find(b => String(b.id) === back.bandId);
          if (band) {
            setOpenTab(back.tab === "members" ? "members" : null);
            setSelBand(band);
          }
        }
        try {
          // songs carry charts and specialties. drums are the per-set drummer rows.
          localStorage.setItem("sf_cache", JSON.stringify({ bands:_b, songs:_s, gigs:_g, pls:_pl, ps:_ps, members:_mem, drums:_drums, ts:Date.now() }));
        } catch(_) {}
      }
    } catch(e) {
      if (isNetworkFailure(e) || deviceOffline()) setOffline(deviceOffline());
      else if (!e || e.message !== AUTH_EXPIRED_HINT) show(translate(langRef.current, "load.fail", { error: e && e.message ? e.message : "" }), "error");
    }
    setLoading(false);
  },[]);
  loadAllRef.current = loadAll;

  const joinPendingInvites = useCallback(async () => {
    if (!user?.email) return;
    try {
      const inv = await sb.query("invites", { select:"*", filter:"email=eq."+encodeURIComponent(user.email.toLowerCase()) });
      const list = Array.isArray(inv) ? inv : [];
      for (const i of list) {
        try {
          const role = ["viewer", "editor", "manager"].includes(i.role) ? i.role : "editor";
          const mail = (user.email || "").toLowerCase();
          let row = await sb.insert("band_members", { band_id: i.band_id, user_id: user.id, role, email: mail });
          if (row && row.code === "PGRST204") row = await sb.insert("band_members", { band_id: i.band_id, user_id: user.id, role });
          if (row && row.id != null) await sb.delete("invites", "id=eq."+i.id);
        } catch(_) {}
      }
    } catch(_) {}
  },[user]);

  useEffect(()=>{ if(user && !shareId && !legalPage) { joinPendingInvites().then(loadAll); } },[user,loadAll,joinPendingInvites,shareId,legalPage]);

  useEffect(() => {
    if (!user || user.id === "local" || shareId || legalPage) { setOffer(null); return; }
    let cancelled = false;
    (async () => {
      const pack = readDevicePack();
      if (cancelled) return;
      if (!pack) { setOffer(null); return; }
      const hash = fingerprint(pack);
      if (alreadyTaken(user.id, hash) || dismissedLater(user.id, hash)) { setOffer(null); return; }
      let accountBands;
      try { accountBands = await accountBandNames(sb); }
      catch (_) { return; }
      if (cancelled) return;
      const fresh = dropExistingBands(pack, accountBands);
      if (!fresh) {
        markTaken(user.id, hash);
        setOffer(null);
        return;
      }
      setOffer({ pack: fresh, hash });
    })();
    return () => { cancelled = true; };
  }, [user, shareId, legalPage]);

  const handleAuth = (u) => { setAuthNotice(""); setUser(u); };
  const handleLogout = async () => {
    if (!user || user.id === "local") {
      show(t("auth.localStay"));
      return;
    }
    await sb.auth.signOut();
    setAuthNotice("");
    setUser(null);
    setBands([]); setSongs([]); setGigs([]); setPls([]); setPS([]); setSetDrummers([]); setMembers([]);
    setSelBand(null);
    setOffer(null);
  };
  const handleDeleteAccount = async () => {
    await sb.auth.deleteAccount();
    setBands([]); setSongs([]); setGigs([]); setPls([]); setPS([]); setSetDrummers([]); setMembers([]);
    setSelBand(null);
    setOffer(null);
    setUser(null);
    setAuthNotice(t("auth.accountDeleted"));
  };
  const leaveLocal = () => {
    try { sessionStorage.removeItem("sf_lokal"); } catch (_) {}
    const url = new URL(window.location.href);
    url.searchParams.delete("lokal");
    window.location.href = url.toString();
  };
  const runTakeover = async () => {
    if (!offer || !user || taking) return;
    setTaking(true);
    const result = await importPackIntoAccount(sb, offer.pack, user.id);
    if (result.ok) {
      markTaken(user.id, offer.hash);
      setOffer(null);
      show(t("takeover.done"));
      await loadAll();
    } else if (result.leftover && result.leftover.length) {
      show(t("takeover.partial"), "error");
    } else {
      show(t("takeover.none"), "error");
    }
    setTaking(false);
  };
  const offerLater = () => {
    if (offer && user) dismissLater(user.id, offer.hash);
    setOffer(null);
  };

  const finishImport = async (band, message) => {
    await loadAll();
    setIncoming(null);
    setImportSaving(false);
    setSongFocus((n) => n + 1);
    setOpenTab("songs");
    if (band) setSelBand(band);
    show(message);
  };
  const createImportedSong = async (band) => {
    if (!band || !incoming || importSaving) return;
    setImportSaving(true);
    try {
      const payload = newSongPayload(band.id, incoming);
      if (!String(payload.title || "").trim()) payload.title = t("share.noTitle");
      const row = await sb.insert("songs", payload);
      if (!row || row.id == null || row.message || row.code) {
        if (!(row && row.offline)) show(t("songs.saveFailed"), "error");
        setImportSaving(false);
        return;
      }
      await finishImport(band, t("liveImport.created"));
    } catch (e) {
      if (!(e && e.offline)) show(t("songs.saveFailed"), "error");
      setImportSaving(false);
    }
  };
  const assignImportedSong = async (band, song) => {
    if (!band || !song || !incoming || importSaving) return;
    setImportSaving(true);
    try {
      const updated = await sb.update("songs", assignedSongPatch(song, incoming), "id=eq." + song.id);
      if (updated && !Array.isArray(updated) && (updated.message || updated.code) && !updated.offline) {
        show(t("songs.saveFailed"), "error");
        setImportSaving(false);
        return;
      }
      await finishImport(band, t("liveImport.assigned"));
    } catch (e) {
      if (!(e && e.offline)) show(t("songs.saveFailed"), "error");
      setImportSaving(false);
    }
  };

  const workspaceReady = !!(user && !loading && !shareId && !legalPage);
  const errorDialog = importError ? (
    <ImportErrorDialog
      message={messageForShareError(importError, lang)}
      onClose={() => setImportError(null)}
    />
  ) : null;

  if (legalPage === "impressum" || legalPage === "datenschutz") return <><LegalView page={legalPage}/>{errorDialog}</>;
  if (shareId) return <><SharedView playlistId={shareId}/>{errorDialog}</>;

  if (loading) return (
    <>
      <div style={{ minHeight:"100vh", background:C.bg, display:"flex", alignItems:"center", justifyContent:"center", flexDirection:"column", gap:16 }}>
        <OfflineBar on={offline}/>
        <SealIcon size={52}/><Spinner/>
        <div style={{ color:C.grayDim, fontSize:11, letterSpacing:"0.15em" }}>{t("common.loading")}</div>
      </div>
      {errorDialog}
    </>
  );

  if (!user) return <><AuthScreen onAuth={handleAuth} onLocal={startLocal} notice={authNotice}/>{errorDialog}</>;

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Raleway:wght@400;500;600;700;800;900&family=Space+Mono:wght@400;700&display=swap');
        *,*::before,*::after{box-sizing:border-box;margin:0;padding:0;}
        body{font-family:'Raleway',sans-serif;background:${pageWash};background-attachment:fixed;color:${C.white};-webkit-font-smoothing:antialiased;}
        input::placeholder,textarea::placeholder{color:${C.grayDim};}
        @keyframes fadeUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
        @keyframes spin{to{transform:rotate(360deg)}}
        ::-webkit-scrollbar{width:4px}::-webkit-scrollbar-track{background:#161a1d}::-webkit-scrollbar-thumb{background:#222;border-radius:2px}
        input[type=date]::-webkit-calendar-picker-indicator{filter:invert(.3)}
      `}</style>

      <div style={{ position:"fixed", inset:0, zIndex:0, pointerEvents:"none", display:"flex", alignItems:"center", justifyContent:"center" }}>
        <img src={getLogo()} alt="" style={{ width:340, height:"auto", objectFit:"contain", opacity:theme==="dark"?0.07:0.12, userSelect:"none" }}/>
      </div>
      <div style={{ position:"fixed", bottom:12, right:12, zIndex:5, pointerEvents:"none" }}>
        <img src={getLogo()} alt="" style={{ width:56, height:56, objectFit:"contain", opacity:0.85, userSelect:"none" }}/>
      </div>
      <OfflineBar on={offline}/>
      {selBand ? (
        <BandDetail band={selBand} songs={songs} gigs={gigs} playlists={playlists} playlistSongs={playlistSongs} setDrummers={setDrummers} allBands={bands} members={members} user={user}
          onBack={()=>{setSelBand(null);setGigIntent(null);setOpenTab(null);}} onRefresh={loadAll} show={show} theme={theme} toggleTheme={toggleTheme} startGig={gigIntent} onGigConsumed={()=>setGigIntent(null)} initialTab={openTab} focusSongs={songFocus}/>
      ) : (
        <Landing bands={bands} songs={songs} gigs={gigs} playlists={playlists} playlistSongs={playlistSongs} user={user} onSelect={(band)=>{setOpenTab(null);setSelBand(band);}} onOpenNext={(band,gig)=>{primeWakeLock();setOpenTab(null);setGigIntent(gig);setSelBand(band);}} onLogout={handleLogout} onLeaveLocal={leaveLocal} onDeleteAccount={handleDeleteAccount} onRefresh={loadAll} show={show} theme={theme} toggleTheme={toggleTheme}/>
      )}

      {offer && (
        <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,.85)", zIndex:1000, display:"flex", alignItems:"center", justifyContent:"center", padding:16 }}>
          <div style={{ background:C.bgCard, border:"1px solid "+C.tealBorder, borderRadius:14, padding:22, maxWidth:420, width:"100%" }}>
            <p style={{ color:C.white, fontSize:16, fontWeight:700, lineHeight:1.45, marginBottom:10 }}>
              {t("takeover.title")}
            </p>
            <p style={{ color:C.gray, fontSize:14, lineHeight:1.5, marginBottom:8 }}>
              {(() => {
                const n = packCounts(offer.pack);
                const bits = [];
                const piece = (count, one, many) => count + " " + (count === 1 ? one : many);
                if (n.bands) bits.push(piece(n.bands, lang === "en" ? "band" : "band", lang === "en" ? "bands" : "bands"));
                if (n.songs) bits.push(piece(n.songs, "song", "songs"));
                if (n.gigs) bits.push(piece(n.gigs, "gig", "gigs"));
                if (n.playlists) bits.push(piece(n.playlists, "setlist", "setlists"));
                return bits.length ? t("takeover.here", { bits: bits.join(", ") }) : t("takeover.hereEmpty");
              })()}
            </p>
            <p style={{ color:C.grayDim, fontSize:13, lineHeight:1.5, marginBottom:16 }}>
              {t("takeover.copy")}
            </p>
            <div style={{ display:"flex", gap:8, justifyContent:"flex-end", flexWrap:"wrap" }}>
              <Btn variant="ghost" onClick={offerLater} disabled={taking} style={{ textTransform:"none", letterSpacing:"0.01em" }}>{t("takeover.later")}</Btn>
              <Btn onClick={runTakeover} disabled={taking} style={{ textTransform:"none", letterSpacing:"0.01em" }}>{taking ? t("takeover.working") : t("takeover.go")}</Btn>
            </div>
          </div>
        </div>
      )}

      {toast&&<Toast msg={presentNotice(lang, toast.msg)} type={toast.type} onClose={()=>setToast(null)}/>}
      {workspaceReady && incoming && (
        <SongImportModal
          imported={incoming}
          bands={bands}
          songs={songs}
          members={members}
          user={user}
          activeBandId={selBand && selBand.id}
          saving={importSaving}
          onClose={() => { if (!importSaving) setIncoming(null); }}
          onCreate={createImportedSong}
          onAssign={assignImportedSong}
        />
      )}
      {errorDialog}
    </>
  );
}
