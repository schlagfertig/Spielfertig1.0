import { useEffect, useState } from "react";
import { C, glassStyle } from "./core";
import { useI18n } from "./i18n.jsx";


const swipeBackStack = [];
let swipeBackBound = false;
function bindSwipeBack() {
  if (swipeBackBound || typeof window === "undefined") return;
  swipeBackBound = true;
  let startX = 0, startY = 0, tracking = false;
  const start = (x, y, target) => {
    const tag = (target && target.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select") return;
    if (x > 32) return;
    startX = x; startY = y; tracking = true;
  };
  const end = (x, y) => {
    if (!tracking) return;
    tracking = false;
    const dx = x - startX;
    const dy = Math.abs(y - startY);
    if (dx > 72 && dy < 56 && swipeBackStack.length) {
      const fn = swipeBackStack[swipeBackStack.length - 1];
      if (fn) fn();
    }
  };
  window.addEventListener("touchstart", (e) => {
    const t = e.touches && e.touches[0];
    if (t) start(t.clientX, t.clientY, e.target);
  }, { passive: true });
  window.addEventListener("touchend", (e) => {
    const t = e.changedTouches && e.changedTouches[0];
    if (t) end(t.clientX, t.clientY);
  }, { passive: true });
  window.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch") return;
    start(e.clientX, e.clientY, e.target);
  });
  window.addEventListener("pointerup", (e) => {
    if (e.pointerType === "touch") return;
    end(e.clientX, e.clientY);
  });
}
function useSwipeBack(onBack) {
  useEffect(() => {
    if (!onBack) return;
    bindSwipeBack();
    swipeBackStack.push(onBack);
    return () => {
      const i = swipeBackStack.lastIndexOf(onBack);
      if (i >= 0) swipeBackStack.splice(i, 1);
    };
  }, [onBack]);
}

function useOffline() {
  const [off, setOff] = useState(() => typeof navigator !== "undefined" && navigator.onLine === false);
  useEffect(() => {
    const sync = () => setOff(typeof navigator !== "undefined" && navigator.onLine === false);
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);
  return off;
}

function useIsNarrow(max = 720) {
  const [narrow, setNarrow] = useState(() =>
    typeof window !== "undefined" && window.matchMedia("(max-width:" + max + "px)").matches
  );
  useEffect(() => {
    const mq = window.matchMedia("(max-width:" + max + "px)");
    const on = () => setNarrow(mq.matches);
    if (mq.addEventListener) mq.addEventListener("change", on);
    else mq.addListener(on);
    on();
    return () => {
      if (mq.removeEventListener) mq.removeEventListener("change", on);
      else mq.removeListener(on);
    };
  }, [max]);
  return narrow;
}

function HeadToggle({ open, onClick, title }) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      onClick={onClick}
      title={title || (open ? t("common.collapseHeader") : t("common.expandHeader"))}
      aria-expanded={open}
      style={{
        background:"transparent", border:"1px solid "+C.tealBorder, borderRadius:6,
        color:C.teal, cursor:"pointer", fontSize:14, lineHeight:1,
        padding:"6px 10px", flexShrink:0, letterSpacing:"0.06em",
        fontFamily:"inherit", fontWeight:700,
      }}
    >{open ? "▲" : "▼"}</button>
  );
}

function ToolTile({ icon, label, onClick, active, primary, style }) {
  const on = !!(primary || active);
  return (
    <button type="button" onClick={onClick} style={{
      flex: "1 1 0", minWidth: 0, display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center", gap: 4, padding: "8px 2px",
      ...(on ? { background: C.teal } : glassStyle({ background: "rgba(92,200,184,0.12)" })),
      color: on ? "#06120f" : C.teal,
      border: "1px solid " + (on ? C.teal : "rgba(255,255,255,0.22)"),
      borderRadius: 12, cursor: "pointer", fontFamily: "inherit", fontWeight: 700,
      fontSize: 9, letterSpacing: "0.05em", textTransform: "uppercase",
      ...style,
    }}>
      <span style={{ fontSize: 18, lineHeight: 1 }}>{icon}</span>
      <span style={{ overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap", maxWidth:"100%" }}>{label}</span>
    </button>
  );
}

const SealLine = ({ color = C.teal }) => (
  <div style={{ display:"flex", alignItems:"center", gap:10, margin:"4px 0" }}>
    <div style={{ flex:1, height:1, background:color, opacity:.4 }} />
    <div style={{ width:5, height:5, borderRadius:"50%", background:color, opacity:.6 }} />
    <div style={{ flex:1, height:1, background:color, opacity:.4 }} />
  </div>
);

function Bang({ size=28, color }) {
  const fill = color || C.teal;
  return (
    <span aria-hidden="true" style={{
      color: fill,
      fontFamily: "'Bebas Neue', cursive",
      fontWeight: 400,
      fontSize: size,
      lineHeight: 1,
      letterSpacing: 0,
      marginLeft: 1,
    }}>‽</span>
  );
}

function LiveMark({ size=34, hero }) {
  return (
    <span style={{
      color: C.teal,
      fontFamily: "'Bebas Neue', cursive",
      fontStyle: "normal",
      fontWeight: 400,
      fontSize: hero ? size : Math.round(size * 0.92),
      lineHeight: 0.9,
      display: "inline-block",
      letterSpacing: "0.08em",
    }}>LIVE</span>
  );
}

function BrandWordmark({ size=34 }) {
  return (
    <div style={{ color:C.white, fontWeight:400, fontSize:size, fontFamily:"'Bebas Neue',cursive", letterSpacing:"0.06em", lineHeight:1, display:"inline-flex", alignItems:"baseline" }}>
      SCHLAGFERTIG<Bang size={size} />
    </div>
  );
}

function Btn({ children, onClick, variant="primary", size="md", disabled, full, style:s={} }) {
  const sz = { sm:{padding:"5px 11px",fontSize:11}, md:{padding:"8px 18px",fontSize:12}, lg:{padding:"12px 28px",fontSize:13} };
  const vr = {
    primary: { background:C.teal, color:"#000", border:"none" },
    outline: { ...glassStyle({ background: "rgba(92,200,184,0.12)" }), color:C.teal, border:"1px solid rgba(255,255,255,0.22)" },
    danger:  { background:C.redDim, color:C.red, border:"1px solid "+C.redBorder },
    ghost:   { background:"transparent", color:C.gray, border:"none" },
  };
  return <button onClick={disabled?undefined:onClick} style={{ ...sz[size],...vr[variant], borderRadius:4, fontWeight:700, fontFamily:"inherit", letterSpacing:"0.06em", textTransform:"uppercase", cursor:disabled?"not-allowed":"pointer", opacity:disabled?.4:1, display:"inline-flex", alignItems:"center", gap:6, transition:"opacity .15s", width:full?"100%":undefined, justifyContent:full?"center":undefined, ...s }}>{children}</button>;
}

function Field({ value, onChange, placeholder, type="text", rows, spellCheck, style:s={} }) {
  const base = { background:"#161a1d", border:"1px solid #3a454b", color:C.white, borderRadius:6, padding:"12px 14px", fontSize:15, fontFamily:"inherit", outline:"none", width:"100%", boxSizing:"border-box", ...s };
  const check = spellCheck === false ? false : undefined;
  if (rows) return <textarea value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder} rows={rows} spellCheck={check} autoCapitalize={spellCheck===false?"none":undefined} autoCorrect={spellCheck===false?"off":undefined} onFocus={e=>e.target.style.borderColor=C.tealBorder} onBlur={e=>e.target.style.borderColor="#3a454b"} style={{...base,resize:"vertical",lineHeight:1.6}}/>;
  return <input type={type} value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder} spellCheck={check} autoCapitalize="none" autoCorrect="off" onFocus={e=>e.target.style.borderColor=C.tealBorder} onBlur={e=>e.target.style.borderColor="#3a454b"} style={base}/>;
}

function Sel({ value, onChange, options, style:s={} }) {
  return <select value={value} onChange={e=>onChange(e.target.value)} style={{ background:"#161a1d", border:"1px solid #222", color:C.white, borderRadius:4, padding:"9px 12px", fontSize:13, fontFamily:"inherit", width:"100%", ...s }}>{options.map(o=><option key={o} value={o}>{o}</option>)}</select>;
}

function Badge({ children, color }) {
  return <span style={{ color, border:"1px solid "+color, fontSize:10, fontWeight:700, padding:"2px 7px", borderRadius:2, letterSpacing:"0.08em", textTransform:"uppercase" }}>{children}</span>;
}

function Toast({ msg, type, onClose }) {
  useEffect(()=>{ const t=setTimeout(onClose,3200); return ()=>clearTimeout(t); },[]);
  return <div style={{ position:"fixed", bottom:24, right:24, zIndex:9999, background:type==="error"?"#1a0000":"#001a16", border:"1px solid "+(type==="error"?C.red:C.teal), color:type==="error"?C.red:C.teal, padding:"10px 18px", borderRadius:4, fontSize:12, fontWeight:700, letterSpacing:"0.06em", textTransform:"uppercase", animation:"fadeUp .2s ease" }}>{msg}</div>;
}

function Confirm({ msg, onOk, onCancel }) {
  const { t } = useI18n();
  return (
    <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,.85)", zIndex:1000, display:"flex", alignItems:"center", justifyContent:"center" }}>
      <div style={{ ...glassStyle(), borderRadius:22, padding:28, maxWidth:340, width:"90%" }}>
        <p style={{ color:C.white, fontSize:14, fontWeight:600, marginBottom:6 }}>{t("common.confirmDeleteTitle")}</p>
        <p style={{ color:C.gray, fontSize:13, marginBottom:20 }}>{msg}</p>
        <SealLine/><div style={{ display:"flex", gap:8, justifyContent:"flex-end", marginTop:14 }}>
          <Btn variant="ghost" onClick={onCancel}>{t("common.cancel")}</Btn>
          <Btn variant="danger" onClick={onOk}>{t("common.delete")}</Btn>
        </div>
      </div>
    </div>
  );
}

function Modal({ title, onClose, children }) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);
  return (
    <div
      onClick={onClose}
      style={{ position:"fixed", inset:0, background:"rgba(0,0,0,.85)", zIndex:1000, display:"flex", alignItems:"center", justifyContent:"center", padding:"16px 12px", boxSizing:"border-box" }}
    >
      <div
        onClick={e=>e.stopPropagation()}
        style={{ ...glassStyle(), borderRadius:22, width:"100%", maxWidth:440, maxHeight:"92dvh", display:"flex", flexDirection:"column", overflow:"hidden" }}
      >
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"16px 18px 10px", flexShrink:0 }}>
          <span style={{ color:C.teal, fontWeight:700, fontSize:11, letterSpacing:"0.1em", textTransform:"uppercase" }}>{title}</span>
          <Btn variant="ghost" size="sm" onClick={onClose}>✕</Btn>
        </div>
        <div style={{ padding:"0 18px", flexShrink:0 }}><SealLine/></div>
        <div style={{ marginTop:10, padding:"0 18px 20px", overflowY:"auto", WebkitOverflowScrolling:"touch", overscrollBehavior:"contain", flex:"1 1 auto", minHeight:0 }}>
          {children}
        </div>
      </div>
    </div>
  );
}

function SealIcon({ size=40 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 80 80" fill="none">
      <circle cx="40" cy="40" r="36" stroke={C.teal} strokeWidth="1.5" opacity=".6"/>
      <circle cx="40" cy="40" r="29" stroke={C.teal} strokeWidth=".8" opacity=".4"/>
      <circle cx="40" cy="40" r="22" stroke={C.teal} strokeWidth=".5" opacity=".3"/>
      <path d="M26 40 L35 50 L54 30" stroke={C.white} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}

function Spinner() {
  return <div style={{ width:20, height:20, border:"2px solid #222", borderTop:"2px solid "+C.teal, borderRadius:"50%", animation:"spin .7s linear infinite" }}/>;
}

export { useIsNarrow, useOffline, useSwipeBack, HeadToggle, ToolTile, SealLine, Bang, LiveMark, BrandWordmark, Btn, Field, Sel, Badge, Toast, Confirm, Modal, SealIcon, Spinner };
