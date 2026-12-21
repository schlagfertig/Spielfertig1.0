import { C } from "./core";
import {
  CHART_METERS, CHART_FEELS, CHART_OPENS, CHART_SECTIONS,
  normalizeChart, hasChart, formLine, feelLabel, sectionLabel,
} from "./chart";
import { useI18n } from "./i18n.jsx";
import { translate } from "./i18n.js";

function Chip({ on, label, onClick, title }) {
  return (
    <button type="button" onClick={onClick} title={title || label} style={{
      background: on ? C.tealDim : "transparent",
      color: on ? C.teal : C.gray,
      border: "1px solid " + (on ? C.tealBorder : "#3a454b"),
      borderRadius: 4,
      padding: "5px 10px",
      fontSize: 11,
      fontWeight: 700,
      letterSpacing: "0.05em",
      textTransform: "uppercase",
      cursor: "pointer",
      fontFamily: "inherit",
    }}>{label}</button>
  );
}

export function ChartLine({ chart, style }) {
  const c = normalizeChart(chart);
  if (!hasChart(c)) return null;
  const form = formLine(c);
  return (
    <div style={{
      color: C.gray,
      fontSize: 11,
      fontFamily: "'Space Mono',monospace",
      letterSpacing: "0.02em",
      marginTop: 3,
      whiteSpace: "nowrap",
      overflow: "hidden",
      textOverflow: "ellipsis",
      ...style,
    }}>
      {c.meter && <span style={{ color: C.teal }}>{c.meter}</span>}
      {c.meter && (c.feel || form) ? " · " : ""}
      {c.feel ? feelLabel(c.feel) : ""}
      {c.feel && form ? " · " : ""}
      {form}
      {c.open ? <span style={{ color: C.grayDim }}> · {c.open}</span> : null}
    </div>
  );
}

export function ChartStrip({ chart }) {
  const { t } = useI18n();
  const c = normalizeChart(chart);
  if (!hasChart(c)) return null;
  const meta = [
    c.meter,
    c.feel ? feelLabel(c.feel) : "",
    c.countIn,
    c.open,
  ].filter(Boolean);
  return (
    <div style={{
      marginTop: 6,
      padding: "7px 8px",
      background: "rgba(92,200,184,0.08)",
      border: "1px solid " + C.tealBorder,
      borderRadius: 5,
    }}>
      {meta.length > 0 && (
        <div style={{
          color: C.teal,
          fontSize: 12,
          fontWeight: 700,
          letterSpacing: "0.06em",
          textTransform: "uppercase",
          marginBottom: c.form.length || c.ending ? 5 : 0,
        }}>{meta.join("  ·  ")}</div>
      )}
      {c.form.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
          {c.form.map((b, i) => (
            <div key={i} title={(sectionLabel(b.id)) + (b.cue ? " — " + b.cue : "")} style={{
              border: "1px solid " + C.tealBorder,
              color: C.white,
              borderRadius: 4,
              padding: "3px 7px",
              fontSize: 12,
              fontFamily: "'Space Mono',monospace",
            }}>
              <span style={{ color: C.teal, fontWeight: 700 }}>{b.id}{b.bars || ""}</span>
              {b.cue ? <span style={{ color: C.gray, marginLeft: 6, fontFamily: "Raleway,sans-serif", fontSize: 11 }}>{b.cue}</span> : null}
            </div>
          ))}
        </div>
      )}
      {c.ending ? (
        <div style={{ color: C.gray, fontSize: 12, marginTop: 5, fontStyle: "italic" }}>{t("chart.endPrefix", { text: c.ending })}</div>
      ) : null}
    </div>
  );
}

export function ChartEditor({ value, onChange }) {
  const { t } = useI18n();
  const chart = normalizeChart(value);
  const set = (patch) => onChange({ ...chart, ...patch });
  const addBlock = (sec) => set({ form: [...chart.form, { id: sec.id, bars: sec.bars, cue: "" }] });
  const updateBlock = (i, patch) => set({
    form: chart.form.map((b, idx) => idx === i ? { ...b, ...patch } : b),
  });
  const removeBlock = (i) => set({ form: chart.form.filter((_, idx) => idx !== i) });

  const fieldStyle = {
    background: "#161a1d",
    border: "1px solid #222",
    color: C.white,
    borderRadius: 4,
    padding: "7px 8px",
    fontSize: 13,
    fontFamily: "inherit",
    width: "100%",
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ color: C.teal, fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase" }}>{t("prefs.chart").replace(/^▦\s*/, "")}</div>
      <div>
        <div style={{ color: C.grayDim, fontSize: 10, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 5 }}>{t("chart.meter")}</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {CHART_METERS.map(m => (
            <Chip key={m} label={m} on={chart.meter === m} onClick={() => set({ meter: chart.meter === m ? "" : m })} />
          ))}
        </div>
      </div>
      <div>
        <div style={{ color: C.grayDim, fontSize: 10, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 5 }}>{t("chart.feel")}</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {CHART_FEELS.map(f => (
            <Chip key={f.k} label={f.l} on={chart.feel === f.k} onClick={() => set({ feel: chart.feel === f.k ? "" : f.k })} />
          ))}
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        <div>
          <div style={{ color: C.grayDim, fontSize: 10, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 5 }}>{t("chart.countIn")}</div>
          <input value={chart.countIn} onChange={e => set({ countIn: e.target.value })} placeholder={t("chart.countInPh")} style={fieldStyle} />
        </div>
        <div>
          <div style={{ color: C.grayDim, fontSize: 10, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 5 }}>{t("chart.opening")}</div>
          <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
            {CHART_OPENS.map(o => (
              <Chip key={o} label={o} on={chart.open === o} onClick={() => set({ open: chart.open === o ? "" : o })} />
            ))}
          </div>
        </div>
      </div>
      <div>
        <div style={{ color: C.grayDim, fontSize: 10, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 5 }}>{t("chart.form")}</div>
        <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginBottom: 8 }}>
          {CHART_SECTIONS.map(s => (
            <Chip key={s.id} label={"+ " + s.id + s.bars} title={s.label} on={false} onClick={() => addBlock(s)} />
          ))}
        </div>
        {chart.form.length === 0
          ? <div style={{ color: C.grayDim, fontSize: 12 }}>{t("chart.empty")}</div>
          : chart.form.map((b, i) => (
            <div key={i} style={{ display: "flex", gap: 6, alignItems: "center", marginBottom: 6 }}>
              <div style={{
                width: 28, textAlign: "center", color: C.teal, fontWeight: 800,
                fontFamily: "'Space Mono',monospace", fontSize: 14, flexShrink: 0,
              }}>{b.id}</div>
              <input type="number" min="0" value={b.bars || ""} onChange={e => updateBlock(i, { bars: parseInt(e.target.value, 10) || 0 })}
                style={{ ...fieldStyle, width: 56, textAlign: "center", fontFamily: "'Space Mono',monospace" }} />
              <input value={b.cue} onChange={e => updateBlock(i, { cue: e.target.value })} placeholder={t("chart.cue")}
                style={{ ...fieldStyle, flex: 1 }} />
              <button type="button" onClick={() => removeBlock(i)}
                style={{ background: "transparent", border: "none", color: C.grayDim, cursor: "pointer", fontSize: 16, padding: "4px 6px" }}>✕</button>
            </div>
          ))
        }
      </div>
      <div>
        <div style={{ color: C.grayDim, fontSize: 10, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 5 }}>{t("chart.ending")}</div>
        <input value={chart.ending} onChange={e => set({ ending: e.target.value })} placeholder={t("chart.endingPh")} style={fieldStyle} />
      </div>
    </div>
  );
}

export function chartPrintText(chart, lang) {
  const c = normalizeChart(chart);
  if (!hasChart(c)) return "";
  const bits = [];
  if (c.meter) bits.push(c.meter);
  if (c.feel) bits.push(feelLabel(c.feel));
  if (c.countIn) bits.push(c.countIn);
  if (c.open) bits.push(c.open);
  const form = formLine(c);
  if (form) bits.push(form);
  const cues = c.form.filter(b => b.cue).map(b => b.id + ": " + b.cue);
  if (cues.length) bits.push(cues.join(" · "));
  if (c.ending) bits.push(translate(lang === "en" ? "en" : "de", "chart.endPrefix", { text: c.ending }));
  return bits.join(" · ");
}
