import { useState } from "react";
import { C } from "./core";
import { useI18n } from "./i18n.jsx";
import { VIEW_PREFS_KEY, readViewPrefs } from "./viewPrefsState.js";

function loadPrefs() {
  try { return readViewPrefs(localStorage.getItem(VIEW_PREFS_KEY)); }
  catch (_) { return readViewPrefs(null); }
}

function useViewPrefs() {
  const [prefs, setPrefs] = useState(loadPrefs);
  const setPref = (key, value) => {
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    try { localStorage.setItem(VIEW_PREFS_KEY, JSON.stringify(next)); } catch (_) {}
  };
  const toggle = (key) => setPref(key, !prefs[key]);
  return [prefs, toggle];
}

function PrefChip({ on, label, onClick }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={!!on} style={{
      background: on ? C.tealDim : "transparent",
      color: on ? C.teal : C.grayDim,
      border: "1px solid " + (on ? C.tealBorder : "#333"),
      borderRadius: 4,
      padding: "5px 10px",
      fontSize: 11,
      fontWeight: 700,
      letterSpacing: "0.06em",
      textTransform: "uppercase",
      cursor: "pointer",
      fontFamily: "inherit",
    }}>{label}</button>
  );
}

function ViewPrefBar({ prefs, toggle, showDrummer = true, showChart = false }) {
  const { t } = useI18n();
  return (
    <div style={{ display:"flex", gap:6, flexWrap:"wrap", alignItems:"center" }}>
      <PrefChip on={prefs.notes}   label={t("prefs.notes")} onClick={()=>toggle("notes")} />
      <PrefChip on={prefs.lyrics}  label={t("prefs.lyrics")}  onClick={()=>toggle("lyrics")} />
      <PrefChip on={prefs.click}   label={t("prefs.click")}    onClick={()=>toggle("click")} />
      {showDrummer && <PrefChip on={prefs.drummer} label={t("prefs.drummer")} onClick={()=>toggle("drummer")} />}
      {showChart && <PrefChip on={!!prefs.chart} label={t("prefs.chart")} onClick={()=>toggle("chart")} />}
    </div>
  );
}

export { useViewPrefs, ViewPrefBar };
