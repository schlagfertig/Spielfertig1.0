import { useEffect, useRef, useState } from "react";
import { C, sb, getBandLogo, bandLogoImgStyle, glassStyle, pageWash, orderBands, readBandOrder } from "./core";
import { multiDrummerUi } from "./native";
import { packFromExport, importPackIntoAccount } from "./takeover";
import { Btn, Field, Badge, Modal, SealLine, Spinner, BrandWordmark, LiveMark, useOffline } from "./ui";
import { LegalLinks } from "./legal";

const BAND_COLORS = [
  { name:"Teal",   val:"#5cc8b8" },
  { name:"Rot",    val:"#e05555" },
  { name:"Gold",   val:"#d4a843" },
  { name:"Violett",val:"#9b7ede" },
  { name:"Blau",   val:"#5b9bd5" },
  { name:"Grün",   val:"#6bbf6b" },
];
const BAND_EMOJIS = ["🎸","🥁","🎤","🎹","🎺","🎻","🎷","🎵","🎶","⭐","🔥","🌊"];

function AddBandModal({ user, onClose, onRefresh, show }) {
  const [name, setName]     = useState("");
  const [color, setColor]   = useState(BAND_COLORS[0].val);
  const [emoji, setEmoji]   = useState(BAND_EMOJIS[0]);
  const [drummers, setDrummers] = useState("Tom");
  const [saving, setSaving] = useState(false);
  const multiDrummer = multiDrummerUi();

  const handleSave = async () => {
    if (!name.trim()) return;
    setSaving(true);
    try {
      const drummerList = drummers.split(",").map(d=>d.trim()).filter(Boolean);
      await sb.insert("bands", {
        name: name.trim(), color, emoji,
        drummers: drummerList.length ? drummerList : ["Tom"],
        user_id: user.id,
      });
      await onRefresh();
      show("Band erstellt!");
      onClose();
    } catch(e) {
      show(e && e.offline ? e.message : ("Fehler: " + (e && e.message ? e.message : "")), "error");
      setSaving(false);
    }
  };

  return (
    <Modal title="Neue Band" onClose={onClose}>
      <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
        <Field value={name} onChange={setName} placeholder="Band-Name"/>
        <div>
          <div style={{ color:C.teal, fontSize:11, fontWeight:700, letterSpacing:"0.08em", textTransform:"uppercase", marginBottom:8 }}>Farbe</div>
          <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
            {BAND_COLORS.map(c=>(
              <button key={c.val} onClick={(e)=>{e.stopPropagation();setColor(c.val);}} title={c.name}
                style={{ width:34, height:34, borderRadius:"50%", background:c.val, cursor:"pointer",
                  border: color===c.val ? "2px solid #fff" : "2px solid transparent",
                  boxShadow: color===c.val ? "0 0 8px 2px "+c.val : "none" }}/>
            ))}
          </div>
        </div>
        <div>
          <div style={{ color:C.teal, fontSize:11, fontWeight:700, letterSpacing:"0.08em", textTransform:"uppercase", marginBottom:8 }}>Emoji</div>
          <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
            {BAND_EMOJIS.map(e=>(
              <button key={e} onClick={(ev)=>{ev.stopPropagation();setEmoji(e);}}
                style={{ width:38, height:38, borderRadius:6, fontSize:20, cursor:"pointer", background: emoji===e ? C.tealDim : "#161a1d",
                  border: emoji===e ? "1px solid "+C.tealBorder : "1px solid #222" }}>{e}</button>
            ))}
          </div>
        </div>
        {multiDrummer && (
        <div>
          <div style={{ color:C.teal, fontSize:11, fontWeight:700, letterSpacing:"0.08em", textTransform:"uppercase", marginBottom:8 }}>Drummer</div>
          <Field value={drummers} onChange={setDrummers} placeholder="z.B. Tom, Tobi"/>
        </div>
        )}
        <Btn full disabled={!name.trim()||saving} onClick={handleSave}>{saving ? <Spinner/> : "Band erstellen"}</Btn>
      </div>
    </Modal>
  );
}

function downloadJSON(filename, dataObj) {
  try {
    const json = typeof dataObj === "string" ? dataObj : JSON.stringify(dataObj, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename.endsWith(".json") ? filename : filename + ".json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return true;
  } catch(e) { return false; }
}

function buildBandExport(band, songs, gigs, playlists, playlistSongs) {
  const bandGigs = (gigs||[]).filter(g=>g.band_id===band.id);
  const gigIds = bandGigs.map(g=>g.id);
  const bandPlaylists = (playlists||[]).filter(p=>gigIds.includes(p.gig_id));
  const plIds = bandPlaylists.map(p=>p.id);
  return {
    band,
    songs: (songs||[]).filter(s=>s.band_id===band.id),
    gigs: bandGigs,
    playlists: bandPlaylists,
    playlist_songs: (playlistSongs||[]).filter(ps=>plIds.includes(ps.playlist_id)),
  };
}

function todayStamp() {
  const d = new Date();
  const p = n => String(n).padStart(2,"0");
  return d.getFullYear() + "-" + p(d.getMonth()+1) + "-" + p(d.getDate());
}

function bandCardLogoStyle(name) {
  const hardys = /hardy/i.test(name || "");
  return bandLogoImgStyle({
    width: "auto",
    height: "auto",
    maxWidth: hardys ? "80%" : "88%",
    maxHeight: hardys ? 86 : 64,
  });
}

function nextGigFor(band, gigs) {
  const today = new Date(); today.setHours(0,0,0,0);
  return (gigs||[])
    .filter(g => g.band_id === band.id && g.date)
    .map(g => ({ ...g, t: new Date(g.date + "T00:00:00") }))
    .filter(g => !isNaN(g.t) && g.t >= today)
    .sort((a, b) => a.t - b.t)[0] || null;
}
function relDay(dateStr) {
  const d = new Date(dateStr + "T00:00:00");
  const today = new Date(); today.setHours(0,0,0,0);
  const n = Math.round((d - today) / 86400000);
  if (n === 0) return "Heute";
  if (n === 1) return "Morgen";
  return "in " + n + " Tagen";
}
function shortDate(dateStr) {
  const d = new Date(dateStr + "T00:00:00");
  if (isNaN(d)) return dateStr;
  return String(d.getDate()).padStart(2,"0") + "." + String(d.getMonth()+1).padStart(2,"0");
}

function Landing({ bands, songs, gigs, playlists, playlistSongs, user, onSelect, onOpenNext, onLogout, onLeaveLocal, onDeleteAccount, onRefresh, show, theme, toggleTheme }) {
  const offline = useOffline();
  const [showAddBand, setShowAddBand] = useState(false);
  const [delBand, setDelBand] = useState(null);
  const [delSaving, setDelSaving] = useState(false);
  const [backupText, setBackupText] = useState(null);
  const [showBackupPick, setShowBackupPick] = useState(false);
  const [backupIds, setBackupIds] = useState([]);
  const [importText, setImportText] = useState("");
  const [showImport, setShowImport] = useState(false);
  const [importing, setImporting] = useState(false);
  const [showAccount, setShowAccount] = useState(false);
  const [newPw, setNewPw] = useState("");
  const [newPw2, setNewPw2] = useState("");
  const [pwSaving, setPwSaving] = useState(false);
  const [delStep, setDelStep] = useState(0);
  const [delBusy, setDelBusy] = useState(false);
  const [delError, setDelError] = useState("");
  const [orderIds, setOrderIds] = useState(() => readBandOrder() || []);
  const [orderEdit, setOrderEdit] = useState(false);
  const [orderHint, setOrderHint] = useState("");
  const editingRef = useRef(false);
  const savingOrder = useRef(false);

  const openBackup = () => {
    setBackupIds((bands||[]).map(b => b.id));
    setShowAccount(false);
    setShowBackupPick(true);
  };
  const toggleBackupId = (id) => {
    setBackupIds(list => list.includes(id) ? list.filter(x => x !== id) : [...list, id]);
  };
  const runBackup = () => {
    try {
      const chosen = (bands||[]).filter(b => backupIds.includes(b.id));
      if (!chosen.length) { show("Keine Band ausgewählt.", "error"); return; }
      const payload = {
        exported_at: new Date().toISOString(),
        version: 1,
        bands: chosen.map(b=>buildBandExport(b, songs, gigs, playlists, playlistSongs))
      };
      const json = JSON.stringify(payload, null, 2);
      setBackupText(json);
      setShowBackupPick(false);
      const ok = downloadJSON("schlagfertig-live-" + todayStamp() + ".json", json);
      show(ok ? "Backup-Datei gespeichert (" + chosen.length + ")." : "Datei konnte nicht gespeichert werden.");
    } catch(err) {
      show("Export-Fehler: " + (err&&err.message ? err.message : "unbekannt"));
    }
  };

  const accountMode = user && user.id !== "local";
  const shownBands = orderBands(bands, orderIds);

  useEffect(() => {
    if (!accountMode) return undefined;
    let cancel = false;
    sb.auth.loadBandOrder().then(ids => {
      if (cancel || editingRef.current || !Array.isArray(ids)) return;
      setOrderIds(ids);
    }).catch(() => {});
    return () => { cancel = true; };
  }, [accountMode]);

  const startOrderEdit = () => {
    setOrderIds(orderBands(bands, orderIds).map(b => b.id));
    editingRef.current = true;
    setOrderEdit(true);
  };
  const moveBand = (id, dir) => {
    setOrderIds(prev => {
      const current = orderBands(bands, prev).map(b => b.id);
      const i = current.findIndex(x => String(x) === String(id));
      const j = i + dir;
      if (i < 0 || j < 0 || j >= current.length) return current;
      const next = current.slice();
      const swap = next[i];
      next[i] = next[j];
      next[j] = swap;
      return next;
    });
  };
  const finishOrder = async () => {
    if (savingOrder.current) return;
    savingOrder.current = true;
    const ids = orderBands(bands, orderIds).map(b => b.id);
    setOrderIds(ids);
    editingRef.current = false;
    setOrderEdit(false);
    try {
      const result = await sb.auth.saveBandOrder(ids);
      if (!result || result.ok === false) setOrderHint("Reihenfolge nur auf diesem Gerät gespeichert.");
      else setOrderHint("");
    } catch (_) {
      setOrderHint("Reihenfolge nur auf diesem Gerät gespeichert.");
    }
    savingOrder.current = false;
  };
  const runImport = async () => {
    if (!importText.trim()) return;
    setImporting(true);
    try {
      const payload = JSON.parse(importText);
      if (accountMode) {
        const pack = packFromExport(payload);
        const res = await importPackIntoAccount(sb, pack, user.id);
        if (!res.ok) {
          show(res.leftover && res.leftover.length
            ? "hat nicht geklappt. ein teil liegt vielleicht noch im konto."
            : "hat nicht geklappt. es wurde nichts halb gespeichert.", "error");
        } else {
          await onRefresh();
          show("liegt jetzt in deinem konto.");
          setShowImport(false);
          setImportText("");
          setShowAccount(false);
        }
      } else {
        const res = sb.importBackup(payload);
        await onRefresh();
        show("Import fertig: " + res.bands + " Bands, " + res.songs + " Songs.");
        setShowImport(false);
        setImportText("");
        setShowAccount(false);
      }
    } catch(err) {
      show(accountMode
        ? ((err && err.message) ? err.message : "die datei konnte nicht gelesen werden")
        : ("Import-Fehler: " + (err&&err.message ? err.message : "ungültiges Backup")), "error");
    }
    setImporting(false);
  };

  const openDeleteAccount = () => {
    setDelError("");
    setDelStep(1);
  };
  const cancelDeleteAccount = () => {
    if (delBusy) return;
    setDelStep(0);
    setDelError("");
  };
  const runDeleteAccount = async () => {
    if (delBusy || !onDeleteAccount) return;
    setDelBusy(true);
    setDelError("");
    try {
      await onDeleteAccount();
    } catch (_) {
      setDelError("hat nicht geklappt. dein konto ist noch da.");
      setDelBusy(false);
    }
  };

  const handleDeleteBand = async () => {
    setDelSaving(true);
    try {
      await sb.delete("bands", "id=eq." + delBand.id);
      await onRefresh();
      show("Band gelöscht.");
      setDelBand(null);
    } catch (e) {
      if (!(e && e.offline)) show((e && e.message) || "hat nicht geklappt", "error");
    }
    setDelSaving(false);
  };

  return (
    <div style={{ height:"100vh", background:pageWash, backgroundAttachment:"fixed", display:"flex", flexDirection:"column", overflow:"hidden", paddingTop: offline ? 34 : 0, boxSizing:"border-box" }}>
      <header style={{ ...glassStyle({ background: "rgba(22,30,34,0.62)", borderRadius: 0, border: "none", borderBottom: "1px solid rgba(255,255,255,0.16)" }), padding:"14px 16px", flexShrink:0, zIndex:20 }}>
        <div style={{ maxWidth:760, margin:"0 auto", display:"flex", alignItems:"center", gap:14, flexWrap:"wrap" }}>
          <img src="/logo-schlagfertig.png" alt="" style={{ height:44, width:"auto", objectFit:"contain", flexShrink:0 }}/>
          <div style={{ flex:1, minWidth:160 }}>
            <BrandWordmark size={22}/>
            <div style={{ marginTop:2 }}><LiveMark size={22}/></div>
          </div>
          <div style={{ display:"flex", gap:8, alignItems:"center", flexShrink:0 }}>
            <button type="button" onClick={toggleTheme} title="Hell/Dunkel umschalten"
              style={{ width:36, height:36, borderRadius:"50%", background:"rgba(92,200,184,0.12)", border:"1px solid rgba(255,255,255,0.22)", color:C.teal, fontSize:16, cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
              {theme==="dark" ? "☀️" : "🌙"}
            </button>
            <Btn variant="outline" size="sm" onClick={()=>{setShowAccount(true);setNewPw("");setNewPw2("");setDelStep(0);setDelError("");}}>Konto</Btn>
          </div>
        </div>
      </header>
      {showAccount&&<Modal title="Konto" onClose={()=>setShowAccount(false)}>
        <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
          <div style={{ color:C.grayDim, fontSize:12 }}>Angemeldet als</div>
          <div style={{ color:C.white, fontSize:14, fontWeight:600, wordBreak:"break-all" }}>{user.email}</div>
          <SealLine/>
          <Btn full variant="outline" onClick={openBackup}>Backup sichern</Btn>
          <Btn full variant="outline" onClick={()=>{ setShowAccount(false); setShowImport(true); setImportText(""); }}>Backup importieren</Btn>
          <SealLine/>
          {user && user.id === "local" ? (
            <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
              <div style={{ color:C.grayDim, fontSize:13, lineHeight:1.5 }}>nur auf diesem gerät. songs und setlists bleiben hier. sichere sie über backup, oder melde dich mit dem konto an.</div>
              {onLeaveLocal && <Btn full onClick={onLeaveLocal} style={{ textTransform:"none", letterSpacing:"0.01em" }}>mit konto anmelden</Btn>}
            </div>
          ) : (<>
          <div style={{ color:C.teal, fontSize:11, fontWeight:700, letterSpacing:"0.08em", textTransform:"uppercase" }}>Passwort ändern</div>
          <Field value={newPw} onChange={setNewPw} type="password" placeholder="Neues Passwort…"/>
          <Field value={newPw2} onChange={setNewPw2} type="password" placeholder="Passwort bestätigen…"/>
          <Btn full disabled={!newPw||newPw.length<6||newPw!==newPw2||pwSaving} onClick={async()=>{
            setPwSaving(true);
            try {
              await sb.auth.updateUser({ password: newPw });
              show("Passwort geändert!");
              setShowAccount(false); setNewPw(""); setNewPw2("");
            } catch(err) {
              show("Fehler: " + (err&&err.message ? err.message : "unbekannt"), "error");
            }
            setPwSaving(false);
          }}>{pwSaving?"Speichere…":"Passwort speichern"}</Btn>
          {newPw&&newPw.length<6&&<div style={{ color:C.grayDim, fontSize:11 }}>Mindestens 6 Zeichen.</div>}
          {newPw&&newPw2&&newPw!==newPw2&&<div style={{ color:C.red, fontSize:11 }}>Passwörter stimmen nicht überein.</div>}
          <SealLine/>
          <div style={{ color:C.grayDim, fontSize:13, lineHeight:1.5 }}>konto löschen nimmt deine bands mit songs und setlists mit. in bands von anderen bist du danach nicht mehr dabei.</div>
          <Btn full variant="danger" onClick={openDeleteAccount} style={{ textTransform:"none", letterSpacing:"0.01em" }}>konto löschen</Btn>
          </>)}
          <SealLine/>
          <Btn full variant="ghost" onClick={onLogout}>{user && user.id === "local" ? "Lokal" : "Abmelden"}</Btn>
        </div>
      </Modal>}
      <main style={{ flex:1, minHeight:0, overflowY:"auto", WebkitOverflowScrolling:"touch", maxWidth:760, margin:"0 auto", padding:"28px 20px", width:"100%", boxSizing:"border-box" }}>
        <div style={{ marginBottom:20 }}>
          <div style={{ color:C.teal, fontSize:11, fontWeight:800, letterSpacing:"0.16em", textTransform:"uppercase", marginBottom:6 }}>Bands</div>
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:12, flexWrap:"wrap" }}>
            <h2 style={{ color:C.white, fontSize:22, fontWeight:800, margin:0, fontFamily:"'Raleway',sans-serif" }}>Welche Band spielst du?</h2>
            {(shownBands.length >= 2 || orderEdit) && (
              <button type="button" onClick={() => orderEdit ? finishOrder() : startOrderEdit()}
                style={{
                  background: orderEdit ? C.teal : "rgba(92,200,184,0.12)",
                  color: orderEdit ? "#06120f" : C.teal,
                  border: "1px solid " + (orderEdit ? C.teal : "rgba(255,255,255,0.22)"),
                  borderRadius: 12,
                  padding: "10px 14px",
                  minHeight: 44,
                  fontWeight: 800,
                  fontSize: 14,
                  fontFamily: "inherit",
                  cursor: "pointer",
                  letterSpacing: "0.01em",
                  flexShrink: 0,
                }}>
                {orderEdit ? "Fertig" : "Reihenfolge ändern"}
              </button>
            )}
          </div>
          {orderHint && (
            <div style={{ color:"#d4a843", fontSize:13, lineHeight:1.45, marginTop:10 }}>{orderHint}</div>
          )}
        </div>
        <div style={{ display:"grid", gridTemplateColumns: orderEdit ? "1fr" : "repeat(auto-fill,minmax(260px,1fr))", gap:14 }}>
            {shownBands.map((band, index)=>{
              const count = songs.filter(s=>s.band_id===band.id).length;
              const logo = getBandLogo(band.name);
              const arrowBtn = {
                width: 48, height: 48, borderRadius: 12, flexShrink: 0,
                background: "rgba(92,200,184,0.12)",
                border: "1px solid rgba(92,200,184,0.45)",
                color: C.teal, fontSize: 22, fontWeight: 800, lineHeight: 1,
                cursor: "pointer", fontFamily: "inherit",
                display: "flex", alignItems: "center", justifyContent: "center",
              };
              return (
                <div key={band.id} onClick={()=>{ if (!orderEdit) onSelect(band); }}
                  style={{
                    ...glassStyle({
                      borderRadius: 22,
                      background: "rgba(22, 30, 34, 0.16)",
                      backgroundImage: "linear-gradient(165deg, rgba(255,255,255,0.20) 0%, rgba(255,255,255,0.04) 36%, transparent 62%)",
                    }),
                    cursor: orderEdit ? "default" : "pointer",
                    position:"relative",
                    overflow:"hidden",
                    display:"flex",
                    flexDirection:"column",
                    boxShadow:"0 0 0 0 transparent",
                    transition:"border-color .15s, transform .15s",
                  }}
                  onMouseEnter={e=>{ if (orderEdit) return; e.currentTarget.style.borderColor=C.teal;e.currentTarget.style.transform="translateY(-2px)";}}
                  onMouseLeave={e=>{e.currentTarget.style.borderColor="#1c1c1c";e.currentTarget.style.transform="none";}}>
                  <div style={{ position:"absolute", top:0, left:0, right:0, height:3, background:band.color || C.teal }}/>
                  <div style={{ minHeight:132, display:"flex", alignItems:"center", justifyContent:"center", padding:"28px 20px 16px" }}>
                    {logo
                      ? <img src={logo} alt={band.name} style={bandCardLogoStyle(band.name)}/>
                      : <div style={{ fontSize:48 }}>{band.emoji}</div>}
                  </div>
                  <div style={{ borderTop:"1px solid rgba(255,255,255,0.12)", padding:"12px 16px 14px", background:"transparent" }}>
                    <div style={{ color:C.white, fontFamily:"'Raleway',sans-serif", fontWeight:800, fontSize:16, letterSpacing:"-0.02em", marginBottom:6, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>
                      {band.name}
                    </div>
                    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                      <span style={{ color:C.grayDim, fontSize:11, letterSpacing:"0.08em", textTransform:"uppercase" }}>Songs & Setlist</span>
                      <Badge color={band.color || C.teal}>{count} Songs</Badge>
                    </div>
                    {orderEdit && (
                      <div style={{ display:"flex", gap:8, marginTop:12 }}>
                        {index > 0 && (
                          <button type="button" aria-label={band.name + " nach oben"} onClick={(e)=>{ e.stopPropagation(); moveBand(band.id, -1); }} style={arrowBtn}>↑</button>
                        )}
                        {index < shownBands.length - 1 && (
                          <button type="button" aria-label={band.name + " nach unten"} onClick={(e)=>{ e.stopPropagation(); moveBand(band.id, 1); }} style={arrowBtn}>↓</button>
                        )}
                      </div>
                    )}
                    {(() => {
                      const next = nextGigFor(band, gigs);
                      if (!next || orderEdit) return null;
                      return (
                        <button type="button" onClick={(e)=>{ e.stopPropagation(); if (onOpenNext) onOpenNext(band, next); else onSelect(band); }}
                          style={{
                            marginTop:10, width:"100%", textAlign:"left",
                            background:"rgba(92,200,184,0.12)",
                            border:"1px solid rgba(92,200,184,0.35)",
                            borderRadius:12, padding:"8px 10px",
                            color:C.white, cursor:"pointer", fontFamily:"inherit",
                            display:"flex", alignItems:"center", gap:8,
                          }}>
                          <span style={{ color:C.teal, fontWeight:800, fontSize:11, letterSpacing:"0.08em", textTransform:"uppercase", flexShrink:0 }}>{relDay(next.date)}</span>
                          <span style={{ flex:1, minWidth:0, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap", fontWeight:700, fontSize:13 }}>{next.name || "Gig"} · {shortDate(next.date)}</span>
                          <span style={{ color:C.teal, fontWeight:800, fontSize:12, flexShrink:0 }}>▶</span>
                        </button>
                      );
                    })()}
                  </div>
                </div>
              );
            })}
            <button type="button" onClick={()=>setShowAddBand(true)}
              style={{
                ...glassStyle({
                borderRadius: 22,
                background: "rgba(92,200,184,0.07)",
                backgroundImage: "linear-gradient(165deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.03) 36%, transparent 62%)",
              }),
                cursor:"pointer",
                minHeight: 188,
                display:"flex",
                flexDirection:"column",
                alignItems:"center",
                justifyContent:"center",
                gap:10,
                color:C.teal,
                fontFamily:"inherit",
                padding:"28px 16px",
              }}
              onMouseEnter={e=>{e.currentTarget.style.borderColor=C.teal;e.currentTarget.style.transform="translateY(-2px)";}}
              onMouseLeave={e=>{e.currentTarget.style.borderColor="rgba(255,255,255,0.22)";e.currentTarget.style.transform="none";}}>
              <div style={{ fontSize:42, fontWeight:300, lineHeight:1 }}>+</div>
              <div style={{ fontWeight:800, fontSize:15, letterSpacing:"0.02em" }}>Neue Band anlegen</div>
            </button>
          </div>
      </main>
      <footer style={{ padding:"12px 24px 20px", textAlign:"center" }}>
        <div style={{ color:"#1e1e1e", fontSize:10, letterSpacing:"0.15em", marginBottom:8 }}>THOMAS SCHUSTER · <span style={{ color:C.teal }}>SCHLAGFERTIG‽ Live</span></div>
        <LegalLinks dim/>
      </footer>
      {showAddBand && <AddBandModal user={user} onClose={()=>setShowAddBand(false)} onRefresh={onRefresh} show={show}/>}
      {showBackupPick && (
        <Modal title="Backup – Bands wählen" onClose={()=>setShowBackupPick(false)}>
          <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
            <div style={{ color:C.grayDim, fontSize:12, lineHeight:1.5 }}>
              Wähle die Bands, die in die Datei sollen.
            </div>
            <div style={{ display:"flex", gap:8 }}>
              <Btn size="sm" variant="outline" onClick={()=>setBackupIds((bands||[]).map(b=>b.id))}>Alle</Btn>
              <Btn size="sm" variant="ghost" onClick={()=>setBackupIds([])}>Keine</Btn>
            </div>
            <div style={{ display:"flex", flexDirection:"column", gap:6, maxHeight:280, overflowY:"auto" }}>
              {(bands||[]).length===0 && <div style={{ color:C.grayDim, fontSize:13 }}>Noch keine Band.</div>}
              {(bands||[]).map(band => {
                const on = backupIds.includes(band.id);
                const count = (songs||[]).filter(s=>s.band_id===band.id).length;
                return (
                  <button key={band.id} onClick={()=>toggleBackupId(band.id)}
                    style={{ display:"flex", alignItems:"center", gap:10, textAlign:"left", background:on?C.tealDim:"#161a1d", border:"1px solid "+(on?C.tealBorder:"#222"), borderRadius:6, padding:"10px 12px", color:C.white, cursor:"pointer", fontFamily:"inherit" }}>
                    <span style={{ width:18, height:18, borderRadius:4, border:"1px solid "+(on?C.teal:"#444"), background:on?C.teal:"transparent", color:"#000", fontSize:12, fontWeight:800, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>{on?"✓":""}</span>
                    <span style={{ flex:1, fontWeight:700, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{band.emoji ? band.emoji + " " : ""}{band.name}</span>
                    <span style={{ color:C.grayDim, fontSize:11, flexShrink:0 }}>{count} Songs</span>
                  </button>
                );
              })}
            </div>
            <Btn full disabled={!backupIds.length} onClick={runBackup}>Datei speichern ({backupIds.length})</Btn>
          </div>
        </Modal>
      )}
      {backupText!==null && (
        <Modal title="Backup – Daten sichern" onClose={()=>setBackupText(null)}>
          <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
            <div style={{ color:C.grayDim, fontSize:12, lineHeight:1.5 }}>
              Die Datei sollte gerade heruntergeladen worden sein. Sonst hier nochmal speichern oder den Text kopieren.
            </div>
            <Btn full onClick={()=>{
              const ok = downloadJSON("schlagfertig-live-" + todayStamp() + ".json", backupText);
              show(ok ? "Datei gespeichert." : "Bitte manuell kopieren");
            }}>Datei speichern</Btn>
            <textarea readOnly value={backupText} onFocus={e=>e.target.select()}
              style={{ width:"100%", height:180, background:"#161a1d", border:"1px solid #222", borderRadius:4, color:"#cfcfcf", fontFamily:"monospace", fontSize:11, padding:10, whiteSpace:"pre", boxSizing:"border-box" }}/>
            <Btn full variant="outline" onClick={()=>{
              if (navigator.clipboard&&navigator.clipboard.writeText) {
                navigator.clipboard.writeText(backupText).then(()=>show("Backup kopiert!")).catch(()=>show("Bitte manuell kopieren"));
              } else { show("Bitte manuell kopieren"); }
            }}>Kopieren</Btn>
          </div>
        </Modal>
      )}
      {showImport && (
        <Modal title="Backup importieren" onClose={()=>setShowImport(false)}>
          <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
            <div style={{ color:C.grayDim, fontSize:13, lineHeight:1.5 }}>
              {accountMode
                ? "datei ins konto laden. das legt alles noch einmal an. auf dem gerät wird nichts gelöscht."
                : "Füge das gesicherte JSON ein oder wähle die Datei. Vorhandene Daten auf diesem Gerät werden ersetzt."}
            </div>
            <input type="file" accept="application/json,.json,.txt" onChange={(e)=>{
              const file = e.target.files && e.target.files[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = () => setImportText(String(reader.result || ""));
              reader.readAsText(file);
            }} style={{ color:C.gray, fontSize:12 }}/>
            <textarea value={importText} onChange={e=>setImportText(e.target.value)} placeholder="JSON hier einfügen…"
              style={{ width:"100%", height:180, background:"#161a1d", border:"1px solid #222", borderRadius:4, color:"#cfcfcf", fontFamily:"monospace", fontSize:11, padding:10, boxSizing:"border-box" }}/>
            <Btn full disabled={!importText.trim()||importing} onClick={runImport}>{importing ? "Importiere…" : "Importieren"}</Btn>
          </div>
        </Modal>
      )}
      {delStep > 0 && (
        <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,.85)", zIndex:1100, display:"flex", alignItems:"center", justifyContent:"center", padding:16 }}>
          <div style={{ ...glassStyle(), borderRadius:22, padding:28, maxWidth:360, width:"90%", border: delStep===2 ? "1px solid "+C.redBorder : undefined }}>
            <p style={{ color: delStep===2 ? C.red : C.white, fontSize:16, fontWeight:700, marginBottom:8 }}>
              {delStep===2 ? "wirklich endgültig?" : "konto löschen?"}
            </p>
            <p style={{ color:C.gray, fontSize:14, lineHeight:1.5, marginBottom: delError ? 10 : 18 }}>
              {delStep===2
                ? "danach ist das konto weg. anmelden geht damit nicht mehr."
                : "deine bands, songs und setlists werden gelöscht. in bands von anderen bist du nicht mehr dabei. das geht nicht zurück."}
            </p>
            {delError && <p style={{ color:C.red, fontSize:13, lineHeight:1.45, marginBottom:16 }}>{delError}</p>}
            <div style={{ display:"flex", gap:8, justifyContent:"flex-end", flexWrap:"wrap" }}>
              <Btn variant="ghost" onClick={cancelDeleteAccount} disabled={delBusy} style={{ textTransform:"none", letterSpacing:"0.01em" }}>abbrechen</Btn>
              {delStep===2
                ? <Btn variant="danger" onClick={runDeleteAccount} disabled={delBusy} style={{ textTransform:"none", letterSpacing:"0.01em" }}>{delBusy ? "lösche…" : "endgültig löschen"}</Btn>
                : <Btn variant="danger" onClick={()=>{ setDelError(""); setDelStep(2); }} disabled={delBusy} style={{ textTransform:"none", letterSpacing:"0.01em" }}>weiter</Btn>}
            </div>
          </div>
        </div>
      )}
      {delBand && (
        <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,.85)", zIndex:1000, display:"flex", alignItems:"center", justifyContent:"center" }}>
          <div style={{ background:C.bgCard, border:"1px solid "+C.redBorder, borderRadius:8, padding:28, maxWidth:360, width:"90%" }}>
            <p style={{ color:C.red, fontSize:14, fontWeight:700, marginBottom:8 }}>Band wirklich löschen?</p>
            <p style={{ color:C.gray, fontSize:13, marginBottom:18 }}>Alle Songs, Gigs und Setlists werden gelöscht.</p>
            <div style={{ display:"flex", gap:8, justifyContent:"flex-end" }}>
              <Btn variant="ghost" onClick={()=>setDelBand(null)}>Abbrechen</Btn>
              <Btn variant="danger" disabled={delSaving} onClick={handleDeleteBand}>{delSaving?<Spinner/>:"Endgültig löschen"}</Btn>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export { Landing, AddBandModal, BAND_COLORS, BAND_EMOJIS, downloadJSON, buildBandExport, todayStamp };
