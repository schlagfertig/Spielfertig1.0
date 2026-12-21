import { useEffect, useRef } from "react";
import { C } from "./core";
import { Btn, useSwipeBack } from "./ui";
import { FoldBtn } from "./songPanels";
import { useI18n } from "./i18n.jsx";
import { normalizeChart, feelLabel, sectionLabel } from "./chart";

export function ChartFoldButton({ open, onClick }) {
  const { t } = useI18n();
  return (
    <FoldBtn
      on={!!open}
      title={open ? t("chart.popupClose") : t("chart.popupOpen")}
      label={t("chart.popupMark")}
      marker="chart"
      onClick={onClick}
    />
  );
}

function Fact({ label, value }) {
  return (
    <div style={{
      background: C.tealDim,
      border: "1px solid " + C.tealBorder,
      borderRadius: 10,
      padding: "10px 12px",
      minWidth: 0,
    }}>
      <div style={{ color: C.teal, fontSize: 11, fontWeight: 800, letterSpacing: "0.12em", textTransform: "uppercase" }}>{label}</div>
      <div style={{ color: C.white, fontSize: 22, fontWeight: 800, fontFamily: "'Space Mono',monospace", marginTop: 4, lineHeight: 1.2, overflowWrap: "anywhere" }}>{value}</div>
    </div>
  );
}

export function ChartPopup({ song, chart, onClose }) {
  const { t } = useI18n();
  const closeRef = useRef(null);
  useSwipeBack(onClose);
  const c = normalizeChart(chart);
  const title = (song && song.title) || t("chart.popupOpen");

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const node = closeRef.current;
    if (node && node.focus) node.focus({ preventScroll: true });
    return () => { document.body.style.overflow = prev; };
  }, []);

  const facts = [
    c.meter ? { k: t("chart.meter"), v: c.meter } : null,
    c.feel ? { k: t("chart.feel"), v: feelLabel(c.feel) } : null,
    c.countIn ? { k: t("chart.countIn"), v: c.countIn } : null,
    c.open ? { k: t("chart.opening"), v: c.open } : null,
  ].filter(Boolean);
  const bpm = song && song.bpm > 0 ? song.bpm + " BPM" : "";
  const artist = song && song.artist ? song.artist : "";
  const sub = [artist, bpm].filter(Boolean).join("  ·  ");

  return (
    <div
      data-chart-popup="1"
      role="dialog"
      aria-modal="true"
      aria-label={t("chart.popupAria", { title })}
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1400,
        background: "rgba(0,0,0,0.72)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "max(12px, env(safe-area-inset-top)) 12px max(12px, env(safe-area-inset-bottom))",
        boxSizing: "border-box",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "min(720px, 100%)",
          maxHeight: "100%",
          background: C.bgCard,
          color: C.white,
          border: "1px solid " + C.tealBorder,
          borderRadius: 18,
          boxShadow: "0 24px 70px rgba(0,0,0,0.45)",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >
        <div style={{ display: "flex", alignItems: "flex-start", gap: 12, padding: "16px 16px 10px", flexShrink: 0 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ color: C.teal, fontSize: 12, fontWeight: 800, letterSpacing: "0.14em", textTransform: "uppercase" }}>{t("chart.popupOpen")}</div>
            <div style={{ color: C.white, fontFamily: "'Raleway',sans-serif", fontWeight: 800, fontSize: "clamp(26px, 4vw, 40px)", lineHeight: 1.12, letterSpacing: "-0.02em", marginTop: 4, overflowWrap: "anywhere" }}>{title}</div>
            {sub ? <div style={{ color: C.gray, fontSize: 16, marginTop: 6, fontWeight: 700 }}>{artist}{artist && bpm ? "  ·  " : ""}{bpm ? <span style={{ color: C.teal, fontFamily: "'Space Mono',monospace" }}>{bpm}</span> : null}</div> : null}
          </div>
          <button
            ref={closeRef}
            type="button"
            data-chart-popup-close="1"
            onClick={onClose}
            aria-label={t("chart.popupClose")}
            style={{
              flexShrink: 0,
              minWidth: 44,
              minHeight: 44,
              padding: "10px 14px",
              borderRadius: 10,
              border: "1px solid " + C.tealBorder,
              background: C.tealDim,
              color: C.teal,
              fontWeight: 800,
              fontSize: 16,
              cursor: "pointer",
              fontFamily: "inherit",
              whiteSpace: "nowrap",
            }}
          >{t("common.close")}</button>
        </div>
        <div style={{ overflowY: "auto", WebkitOverflowScrolling: "touch", overscrollBehavior: "contain", flex: "1 1 auto", minHeight: 0, padding: "4px 16px 16px", display: "flex", flexDirection: "column", gap: 12 }}>
          {facts.length > 0 && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 8 }}>
              {facts.map((f) => <Fact key={f.k} label={f.k} value={f.v} />)}
            </div>
          )}
          {c.form.length > 0 && (
            <div>
              <div style={{ color: C.grayDim, fontSize: 11, fontWeight: 800, letterSpacing: "0.12em", textTransform: "uppercase", marginBottom: 8 }}>{t("chart.form")}</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {c.form.map((b, i) => (
                  <div key={i} style={{
                    display: "flex",
                    gap: 12,
                    alignItems: "baseline",
                    padding: "12px 14px",
                    borderRadius: 10,
                    background: C.bg,
                    border: "1px solid " + C.tealBorder,
                  }}>
                    <div style={{ color: C.teal, fontFamily: "'Space Mono',monospace", fontWeight: 800, fontSize: 26, lineHeight: 1, minWidth: 72, flexShrink: 0 }}>{b.id}{b.bars || ""}</div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ color: C.white, fontWeight: 800, fontSize: 18, lineHeight: 1.25 }}>{sectionLabel(b.id)}</div>
                      {b.cue ? <div style={{ color: C.gray, fontSize: 16, lineHeight: 1.35, marginTop: 3, overflowWrap: "anywhere" }}>{b.cue}</div> : null}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          {c.ending ? (
            <div style={{ color: C.white, fontSize: 18, fontWeight: 700, lineHeight: 1.4, padding: "4px 2px 8px" }}>{t("chart.endPrefix", { text: c.ending })}</div>
          ) : null}
        </div>
        <div style={{ padding: "0 16px 16px", flexShrink: 0 }}>
          <Btn full onClick={onClose}>{t("common.close")}</Btn>
        </div>
      </div>
    </div>
  );
}
