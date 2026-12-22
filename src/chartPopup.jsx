import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { C } from "./core";
import { Btn, useSwipeBack } from "./ui";
import { useI18n } from "./i18n.jsx";
import { normalizeChart, feelLabel, sectionLabel } from "./chart";
import {
  CHART_FIT_TWO_COL_MIN,
  chartFitMetrics, chartFitVars, chartFitWide, chartFormGridStyle, pickChartFit,
} from "./chartPopup.js";

const CHART_INK = "#071512";
const CHART_PAPER = "#f7fbfa";

function chartButtonColors(tone, open) {
  const light = C.bg === "#f4f4f2";
  if (tone === "now") {
    return {
      background: open ? CHART_PAPER : CHART_INK,
      color: open ? CHART_INK : CHART_PAPER,
      border: "1px solid rgba(0,0,0,0.55)",
    };
  }
  if (light) {
    return {
      background: open ? CHART_INK : "#0f6f61",
      color: CHART_PAPER,
      border: "1px solid " + (open ? CHART_INK : "#0f6f61"),
    };
  }
  return {
    background: open ? CHART_INK : C.teal,
    color: open ? C.teal : CHART_INK,
    border: "1px solid " + (open ? C.teal : "transparent"),
  };
}

export function ChartFoldButton({ open, onClick, tone = "row", block = false }) {
  const { t } = useI18n();
  const now = tone === "now";
  const colors = chartButtonColors(tone, !!open);
  return (
    <button
      type="button"
      data-marker="chart"
      data-chart-btn="1"
      data-chart-tone={now ? "now" : "row"}
      aria-label={open ? t("chart.popupClose") : t("chart.popupOpen")}
      aria-pressed={!!open}
      title={open ? t("chart.popupClose") : t("chart.popupOpen")}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => { e.stopPropagation(); if (onClick) onClick(e); }}
      style={{
        ...colors,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: block ? "100%" : undefined,
        boxSizing: "border-box",
        borderRadius: 8,
        cursor: "pointer",
        fontSize: now ? 15 : 13,
        fontWeight: 800,
        letterSpacing: "0.02em",
        padding: now ? "0 14px" : "0 12px",
        minHeight: 44,
        minWidth: block ? 0 : (now ? 88 : 76),
        flexShrink: 0,
        fontFamily: "inherit",
        lineHeight: 1,
        touchAction: "manipulation",
        WebkitTapHighlightColor: "transparent",
      }}
    >{t("chart.popupMark")}</button>
  );
}

function Fact({ label, value }) {
  return (
    <div style={{
      background: C.tealDim,
      border: "1px solid " + C.tealBorder,
      borderRadius: "var(--c-row-radius)",
      padding: "var(--c-fact-pad)",
      minWidth: 0,
    }}>
      <div style={{ color: C.teal, fontSize: "var(--c-fact-label)", fontWeight: 800, letterSpacing: "0.12em", textTransform: "uppercase", lineHeight: 1.1 }}>{label}</div>
      <div style={{ color: C.white, fontSize: "var(--c-fact-value)", fontWeight: 800, fontFamily: "'Space Mono',monospace", marginTop: 2, lineHeight: 1.15, overflowWrap: "anywhere" }}>{value}</div>
    </div>
  );
}

function applyChartFit(nodes, step, layout, formCount) {
  const card = nodes.card;
  if (!card) return;
  const cols = layout && layout.cols ? layout.cols : 1;
  const vars = chartFitVars(step, layout);
  for (const key in vars) card.style.setProperty(key, vars[key]);
  const metrics = chartFitMetrics(step);
  if (nodes.title) nodes.title.style.webkitLineClamp = String(metrics.titleLines);
  const grid = nodes.grid;
  if (grid) {
    const g = chartFormGridStyle(cols, formCount);
    grid.style.display = g.display;
    grid.style.gridTemplateColumns = g.gridTemplateColumns;
    grid.style.gridAutoFlow = g.gridAutoFlow;
    grid.style.gridTemplateRows = g.gridTemplateRows;
    grid.style.columnGap = g.columnGap;
    grid.style.rowGap = g.rowGap;
    grid.style.alignItems = g.alignItems;
  }
}

// The form pane gets an explicit height so flex min-content cannot
// inflate it past the screen. The fit loop trusts scrollHeight against
// that pane. A short form then shrinks the sheet to its content.
function pinFormPane(card, header, footer, body) {
  if (!card || !header || !footer || !body) return 0;
  const h = Math.max(0, card.clientHeight - header.offsetHeight - footer.offsetHeight);
  body.style.flex = "0 0 auto";
  body.style.height = h + "px";
  return h;
}

export function ChartPopup({ song, chart, onClose }) {
  const { t, lang } = useI18n();
  const closeRef = useRef(null);
  const overlayRef = useRef(null);
  const cardRef = useRef(null);
  const headerRef = useRef(null);
  const bodyRef = useRef(null);
  const footerRef = useRef(null);
  const gridRef = useRef(null);
  const titleRef = useRef(null);
  const formCountRef = useRef(0);
  useSwipeBack(onClose);
  const c = normalizeChart(chart);
  formCountRef.current = c.form.length;
  const title = (song && song.title) || t("chart.popupOpen");
  const [fit, setFit] = useState({
    step: 0, cols: 1, scroll: false, bodyH: 0, fill: true, cueOwnLine: true, factMode: "cards",
  });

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
  const fitKey = [
    lang, title, sub, c.meter, c.feel, c.countIn, c.open, c.ending,
    c.form.map(b => b.id + ":" + (b.bars || "") + ":" + b.cue).join("|"),
  ].join("\n");

  useLayoutEffect(() => {
    const overlay = overlayRef.current;
    const card = cardRef.current;
    const body = bodyRef.current;
    if (!overlay || !card || !body) return;
    let alive = true;
    let running = false;
    const nodes = () => ({
      card,
      grid: gridRef.current,
      title: titleRef.current,
    });

    const stretch = () => {
      card.style.flex = "1 1 auto";
      card.style.height = "100%";
      card.style.maxHeight = "100%";
    };
    const setWidth = (cols) => {
      card.style.width = cols === 2 ? "100%" : "min(720px, 100%)";
    };

    const measure = () => {
      if (!alive || running) return;
      running = true;
      try {
        stretch();
        setWidth(2);
        if (card.clientWidth < 80 || overlay.clientHeight < 80) return;
        const formCount = formCountRef.current;
        const wide = chartFitWide(card.clientWidth, formCount);
        const chosen = pickChartFit({
          wide,
          fitsAt(step, layout) {
            setWidth(layout.cols);
            stretch();
            // Narrow fact cards wrap "Straight" and "4 clicks" in half.
            // On a phone those steps use the one-line fact row instead.
            if (layout.factMode === "cards" && chartFitMetrics(step).factMin < 124 && card.clientWidth < CHART_FIT_TWO_COL_MIN) {
              return false;
            }
            applyChartFit(nodes(), step, layout, formCount);
            const bodyH = pinFormPane(card, headerRef.current, footerRef.current, body);
            body.style.overflowY = "hidden";
            return bodyH > 0 && body.scrollHeight <= body.clientHeight;
          },
        });
        setWidth(chosen.cols);
        stretch();
        applyChartFit(nodes(), chosen.step, chosen, formCount);
        const budget = pinFormPane(card, headerRef.current, footerRef.current, body);
        const needed = body.scrollHeight;
        const fill = chosen.scroll || needed >= budget - 1;
        const bodyH = fill ? budget : needed;
        if (!fill) {
          body.style.height = bodyH + "px";
          card.style.flex = "0 0 auto";
          card.style.height = "auto";
        }
        body.style.overflowY = chosen.scroll ? "auto" : "hidden";
        const next = {
          step: chosen.step,
          cols: chosen.cols,
          scroll: chosen.scroll,
          bodyH,
          fill,
          cueOwnLine: chosen.cueOwnLine,
          factMode: chosen.factMode,
        };
        setFit(prev => (
          prev.step === next.step && prev.cols === next.cols && prev.scroll === next.scroll
            && prev.bodyH === next.bodyH && prev.fill === next.fill
            && prev.cueOwnLine === next.cueOwnLine && prev.factMode === next.factMode
            ? prev
            : next
        ));
      } finally {
        running = false;
      }
    };

    measure();
    const ro = new ResizeObserver(() => measure());
    ro.observe(overlay);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => { if (alive) measure(); });
    }
    return () => {
      alive = false;
      ro.disconnect();
    };
  }, [fitKey]);

  const metrics = chartFitMetrics(fit.step);
  const paneH = fit.bodyH > 0;
  const fitVars = chartFitVars(fit.step, fit);

  return (
    <div
      ref={overlayRef}
      data-chart-popup="1"
      role="dialog"
      aria-modal="true"
      aria-label={t("chart.popupAria", { title })}
      onClick={onClose}
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        height: "100vh",
        maxHeight: "100dvh",
        zIndex: 1400,
        background: "rgba(0,0,0,0.72)",
        display: "flex",
        flexDirection: "column",
        boxSizing: "border-box",
        overflow: "hidden",
        paddingTop: "max(8px, env(safe-area-inset-top))",
        paddingRight: "max(8px, env(safe-area-inset-right))",
        paddingBottom: "max(8px, env(safe-area-inset-bottom))",
        paddingLeft: "max(8px, env(safe-area-inset-left))",
      }}
    >
      <div
        ref={cardRef}
        data-chart-sheet="1"
        data-chart-fit={fit.step}
        data-chart-cols={fit.cols}
        data-chart-scroll={fit.scroll ? "1" : "0"}
        onClick={(e) => e.stopPropagation()}
        style={{
          ...fitVars,
          flex: fit.fill ? "1 1 auto" : "0 0 auto",
          height: fit.fill ? "100%" : "auto",
          maxHeight: "100%",
          minHeight: 0,
          minWidth: 0,
          width: fit.cols === 2 ? "100%" : "min(720px, 100%)",
          alignSelf: "center",
          marginTop: fit.fill ? 0 : "auto",
          marginBottom: fit.fill ? 0 : "auto",
          boxSizing: "border-box",
          background: C.bgCard,
          color: C.white,
          border: "1px solid " + C.tealBorder,
          borderRadius: 16,
          boxShadow: "0 24px 70px rgba(0,0,0,0.45)",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >
        <div ref={headerRef} style={{ display: "flex", alignItems: "flex-start", gap: 8, padding: "var(--c-header-pad)", flexShrink: 0, boxSizing: "border-box" }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: "var(--c-eyebrow-display)", color: C.teal, fontSize: "var(--c-eyebrow)", fontWeight: 800, letterSpacing: "0.14em", textTransform: "uppercase", lineHeight: 1.1 }}>{t("chart.popupOpen")}</div>
            <div
              ref={titleRef}
              data-chart-title="1"
              style={{
                color: C.white,
                fontFamily: "'Raleway',sans-serif",
                fontWeight: 800,
                fontSize: "var(--c-title)",
                lineHeight: 1.1,
                letterSpacing: "-0.02em",
                marginTop: 2,
                overflowWrap: "anywhere",
                display: "-webkit-box",
                WebkitLineClamp: metrics.titleLines,
                WebkitBoxOrient: "vertical",
                overflow: "hidden",
              }}
            >{title}</div>
            {sub ? (
              <div style={{ color: C.gray, fontSize: "var(--c-sub)", marginTop: 2, fontWeight: 700, lineHeight: 1.2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {artist}{artist && bpm ? "  ·  " : ""}{bpm ? <span style={{ color: C.teal, fontFamily: "'Space Mono',monospace" }}>{bpm}</span> : null}
              </div>
            ) : null}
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
              padding: "0 var(--c-close-pad)",
              borderRadius: 10,
              border: "1px solid " + C.tealBorder,
              background: C.tealDim,
              color: C.teal,
              fontWeight: 800,
              fontSize: "var(--c-close-font)",
              cursor: "pointer",
              fontFamily: "inherit",
              whiteSpace: "nowrap",
            }}
          >{t("common.close")}</button>
        </div>
        <div
          ref={bodyRef}
          data-chart-body="1"
          style={{
            overflowX: "hidden",
            overflowY: fit.scroll ? "auto" : "hidden",
            WebkitOverflowScrolling: "touch",
            overscrollBehavior: "contain",
            flex: paneH ? "0 0 auto" : "1 1 auto",
            height: paneH ? fit.bodyH + "px" : undefined,
            minHeight: 0,
            boxSizing: "border-box",
            padding: "var(--c-body-pad)",
            display: "flex",
            flexDirection: "column",
            gap: "var(--c-body-gap)",
          }}
        >
          {facts.length > 0 && (
            <div style={{
              display: "var(--c-cards)",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, var(--c-fact-min)), 1fr))",
              gap: "var(--c-fact-gap)",
              flexShrink: 0,
            }}>
              {facts.map((f) => <Fact key={f.k} label={f.k} value={f.v} />)}
            </div>
          )}
          {facts.length > 0 && (
            <div style={{
              display: "var(--c-line)",
              flexWrap: "wrap",
              alignItems: "baseline",
              gap: "2px 10px",
              flexShrink: 0,
              color: C.white,
              fontWeight: 800,
              lineHeight: 1.2,
              fontSize: "var(--c-fact-value)",
            }}>
              {facts.map((f) => (
                <span key={f.k} style={{ display: "inline-flex", gap: 5, alignItems: "baseline", whiteSpace: "nowrap" }}>
                  <span style={{ color: C.teal, fontSize: "var(--c-fact-label)", letterSpacing: "0.08em", textTransform: "uppercase" }}>{f.k}</span>
                  <span style={{ fontFamily: "'Space Mono',monospace", overflowWrap: "anywhere" }}>{f.v}</span>
                </span>
              ))}
            </div>
          )}
          {c.form.length > 0 && (
            <div style={{ flexShrink: 0, minWidth: 0 }}>
              <div style={{
                display: "var(--c-form-label-display)",
                color: C.grayDim,
                fontSize: "var(--c-form-label)",
                fontWeight: 800,
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                marginBottom: "var(--c-form-mb)",
                lineHeight: 1.1,
              }}>{t("chart.form")}</div>
              <div ref={gridRef} data-chart-form="1" style={chartFormGridStyle(fit.cols, c.form.length)}>
                {c.form.map((b, i) => (
                  <div key={i} data-chart-part="1" style={{
                    display: "flex",
                    gap: "var(--c-row-gap)",
                    alignItems: "baseline",
                    padding: "var(--c-row-pad)",
                    borderRadius: "var(--c-row-radius)",
                    background: C.bg,
                    border: "1px solid " + C.tealBorder,
                    minWidth: 0,
                    boxSizing: "border-box",
                  }}>
                    <div data-chart-id="1" style={{ color: C.teal, fontFamily: "'Space Mono',monospace", fontWeight: 800, fontSize: "var(--c-id)", lineHeight: 1, minWidth: "var(--c-id-min)", flexShrink: 0, whiteSpace: "nowrap" }}>{b.id}{b.bars || ""}</div>
                    <div style={{ minWidth: 0, flex: "1 1 auto", display: "flex", flexWrap: "wrap", columnGap: "0.4em", alignItems: "baseline" }}>
                      <div data-chart-name="1" style={{ color: C.white, fontWeight: 800, fontSize: "var(--c-name)", lineHeight: 1.2 }}>{sectionLabel(b.id)}</div>
                      {b.cue ? <div data-chart-cue="1" style={{ color: C.gray, fontSize: "var(--c-cue)", lineHeight: 1.25, marginTop: "var(--c-cue-mt)", flex: "var(--c-cue-flex)", minWidth: 0, overflowWrap: "anywhere" }}>{b.cue}</div> : null}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          {c.ending ? (
            <div style={{ color: C.white, fontSize: "var(--c-ending)", fontWeight: 800, lineHeight: 1.25, flexShrink: 0 }}>{t("chart.endPrefix", { text: c.ending })}</div>
          ) : null}
        </div>
        <div ref={footerRef} style={{ padding: "var(--c-footer-pad)", flexShrink: 0, boxSizing: "border-box" }}>
          <Btn full onClick={onClose} style={{ padding: "var(--c-btn-pad)", fontSize: "var(--c-btn-font)", minHeight: 36, borderRadius: 8 }}>{t("common.close")}</Btn>
        </div>
      </div>
    </div>
  );
}
