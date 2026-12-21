import { useState } from "react";
import { C } from "./core";
import { useI18n } from "./i18n.jsx";

const KEY = "sf_view_prefs";
const DEFAULTS = { notes: true, lyrics: true, click: true, drummer: true, chart: true, chartPopup: false };

function readPrefs() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULTS };
    return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch (_) {
    return { ...DEFAULTS };
  }
}

function useViewPrefs() {
  const [prefs, setPrefs] = useState(readPrefs);
  const setPref = (key, value) => {
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch (_) {}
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

function ChartPopupToggle({ on, onClick, dock }) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      data-chart-popup-toggle="1"
      onClick={onClick}
      aria-pressed={!!on}
      title={t("prefs.chartPopupTitle")}
      style={{
        background: on ? C.tealDim : "transparent",
        color: on ? C.teal : C.grayDim,
        border: "1px solid " + (on ? C.tealBorder : "#333"),
        borderRadius: 4,
        padding: "6px 10px",
        minHeight: 32,
        fontSize: 11,
        fontWeight: 700,
        letterSpacing: "0.06em",
        textTransform: "uppercase",
        cursor: "pointer",
        fontFamily: "inherit",
        flexShrink: 0,
        marginLeft: dock ? "auto" : 0,
      }}
    >{t("prefs.chartPopup")}</button>
  );
}

function ViewPrefBar({ prefs, toggle, showDrummer = true, showChartPopup = false }) {
  const { t } = useI18n();
  return (
    <div style={{ display:"flex", gap:6, flexWrap:"wrap", alignItems:"center" }}>
      <PrefChip on={prefs.notes}   label={t("prefs.notes")} onClick={()=>toggle("notes")} />
      <PrefChip on={prefs.lyrics}  label={t("prefs.lyrics")}  onClick={()=>toggle("lyrics")} />
      <PrefChip on={prefs.click}   label={t("prefs.click")}    onClick={()=>toggle("click")} />
      {showDrummer && <PrefChip on={prefs.drummer} label={t("prefs.drummer")} onClick={()=>toggle("drummer")} />}
      <PrefChip on={prefs.chart}   label={t("prefs.chart")}    onClick={()=>toggle("chart")} />
      {showChartPopup && <ChartPopupToggle on={!!prefs.chartPopup} onClick={() => toggle("chartPopup")} />}
    </div>
  );
}

export { useViewPrefs, ViewPrefBar, ChartPopupToggle };
