// Chart / song-form display in a setlist.
// The form never renders inside a row or the dock. A song that has a
// form always gets the Ablauf / Form button, and that button only opens
// the pop-up. Older saved view prefs cannot bring the inline strip back.

export function showChartInline() {
  return false;
}

export function showChartButton(chartReady) {
  return !!chartReady;
}

// Tapping Ablauf opens that song's pop-up. The playhead is not an input
// to the chart id, so peeking at an upcoming song leaves NOW in place.
export function chartTap(nowId, openId, songId) {
  const now = nowId == null || nowId === "" ? null : nowId;
  return { nowId: now, chartId: chartIdAfterToggle(openId, songId) };
}

export function chartIdAfterToggle(openId, songId) {
  if (songId == null || songId === "") return openId == null || openId === "" ? null : openId;
  if (openId != null && openId !== "" && String(openId) === String(songId)) return null;
  return songId;
}

// A foot pedal, the next button, or a set change moves the playhead.
// An open pop-up closes on that move so the drummer is never left
// on a form that no longer matches the song in front of them.
export function chartIdAfterPlayheadChange(openId, prevKey, nextKey) {
  if (openId == null || openId === "") return null;
  if (String(prevKey) === String(nextKey)) return openId;
  return null;
}

// The pop-up starts at stage size and only steps down when the form
// does not fit the visible sheet. Spacing tightens first so the type
// stays large. The last step is the legibility floor: past that, the
// sheet scrolls instead of going microscopic.
export const CHART_FIT_STEP_COUNT = 12;
// Card width, not the viewport. Phones stay one column. An iPad
// (portrait or landscape) is wide enough that two columns can keep
// the same type size instead of shrinking it.
export const CHART_FIT_TWO_COL_MIN = 640;

const FIT_BIG = {
  title: 26,
  sub: 15,
  eyebrow: 11,
  headerPadT: 8,
  headerPadX: 12,
  headerPadB: 6,
  closeFont: 15,
  closePadX: 10,
  factLabel: 11,
  factValue: 22,
  factPadY: 8,
  factPadX: 10,
  factGap: 8,
  factMin: 132,
  formLabel: 11,
  formMb: 6,
  idSize: 26,
  idMin: 68,
  nameSize: 18,
  cueSize: 16,
  rowPadY: 11,
  rowPadX: 12,
  rowGap: 10,
  rowRadius: 10,
  formGap: 8,
  colGap: 12,
  bodyPadT: 2,
  bodyPadX: 12,
  bodyPadB: 10,
  bodyGap: 10,
  footerPadT: 2,
  footerPadX: 12,
  footerPadB: 10,
  ending: 17,
  btnPadY: 8,
  btnFont: 12,
};

const FIT_SMALL = {
  title: 17,
  sub: 12,
  eyebrow: 9,
  headerPadT: 4,
  headerPadX: 8,
  headerPadB: 2,
  closeFont: 13,
  closePadX: 8,
  factLabel: 9,
  factValue: 12,
  factPadY: 2,
  factPadX: 5,
  factGap: 4,
  factMin: 68,
  formLabel: 9,
  formMb: 2,
  idSize: 14,
  idMin: 38,
  nameSize: 13,
  cueSize: 12,
  rowPadY: 2,
  rowPadX: 6,
  rowGap: 6,
  rowRadius: 6,
  formGap: 2,
  colGap: 6,
  bodyPadT: 0,
  bodyPadX: 8,
  bodyPadB: 4,
  bodyGap: 4,
  footerPadT: 2,
  footerPadX: 8,
  footerPadB: 6,
  ending: 12,
  btnPadY: 5,
  btnFont: 11,
};

const FIT_FONT_KEYS = [
  "title", "sub", "eyebrow", "closeFont", "factLabel", "factValue", "formLabel",
  "idSize", "nameSize", "cueSize", "ending", "btnFont",
];
const FIT_SPACE_KEYS = [
  "headerPadT", "headerPadX", "headerPadB", "closePadX", "factPadY", "factPadX",
  "factGap", "factMin", "formMb", "idMin", "rowPadY", "rowPadX", "rowGap", "rowRadius",
  "formGap", "colGap", "bodyPadT", "bodyPadX", "bodyPadB", "bodyGap",
  "footerPadT", "footerPadX", "footerPadB", "btnPadY",
];

function mix(a, b, t) {
  return a + (b - a) * t;
}
// Type holds near full size, then eases down. Gaps drop early.
function easeIn(t) { return t * t; }
function easeOut(t) { return t * (2 - t); }

function buildChartFitSteps() {
  const last = CHART_FIT_STEP_COUNT - 1;
  const steps = [];
  for (let step = 0; step <= last; step++) {
    const t = step / last;
    const m = {
      cueOwnLine: step <= 3,
      factMode: step <= 4 ? "cards" : "line",
      titleLines: step <= 6 ? 2 : 1,
      showEyebrow: step <= 5,
      showFormLabel: step <= 9,
    };
    FIT_FONT_KEYS.forEach(k => { m[k] = Math.round(mix(FIT_BIG[k], FIT_SMALL[k], easeIn(t))); });
    FIT_SPACE_KEYS.forEach(k => { m[k] = Math.round(mix(FIT_BIG[k], FIT_SMALL[k], easeOut(t))); });
    const prev = steps[steps.length - 1];
    if (prev) {
      FIT_FONT_KEYS.concat(FIT_SPACE_KEYS).forEach(k => { m[k] = Math.min(m[k], prev[k]); });
    }
    steps.push(m);
  }
  return steps;
}

export const CHART_FIT_STEPS = buildChartFitSteps();

export function chartFitMetrics(step) {
  const n = CHART_FIT_STEPS.length;
  const i = Math.max(0, Math.min(n - 1, step | 0));
  return CHART_FIT_STEPS[i];
}

export function chartFitWide(cardWidth, formCount) {
  return cardWidth >= CHART_FIT_TWO_COL_MIN && formCount >= 4;
}

// At one type size, try the airy layouts first (stacked cues, fact cards,
// one column). A wider screen may keep that type by splitting into two
// columns. Inline cues and a one-line fact row are only used when they
// are what lets this size fit. The floor keeps its scroll flag.
const CHART_FIT_LAYOUTS = [
  { cols: 1, cueOwnLine: true, factMode: "cards" },
  { cols: 2, cueOwnLine: true, factMode: "cards" },
  { cols: 1, cueOwnLine: true, factMode: "line" },
  { cols: 2, cueOwnLine: true, factMode: "line" },
  { cols: 1, cueOwnLine: false, factMode: "cards" },
  { cols: 2, cueOwnLine: false, factMode: "cards" },
  { cols: 1, cueOwnLine: false, factMode: "line" },
  { cols: 2, cueOwnLine: false, factMode: "line" },
];

export function pickChartFit({ fitsAt, wide, steps }) {
  const last = (steps || CHART_FIT_STEPS.length) - 1;
  for (let step = 0; step <= last; step++) {
    for (let i = 0; i < CHART_FIT_LAYOUTS.length; i++) {
      const layout = CHART_FIT_LAYOUTS[i];
      if (layout.cols === 2 && !wide) continue;
      if (fitsAt(step, layout)) return { step, cols: layout.cols, cueOwnLine: layout.cueOwnLine, factMode: layout.factMode, scroll: false };
    }
  }
  return { step: last, cols: wide ? 2 : 1, cueOwnLine: false, factMode: "line", scroll: true };
}

export function chartFitVars(step, layout) {
  const base = chartFitMetrics(step);
  const cueOwnLine = layout && layout.cueOwnLine != null ? !!layout.cueOwnLine : base.cueOwnLine;
  const factMode = layout && layout.factMode ? layout.factMode : base.factMode;
  const m = base;
  const cueMt = cueOwnLine ? Math.max(2, Math.round(m.nameSize * 0.14)) : 0;
  return {
    "--c-title": m.title + "px",
    "--c-sub": m.sub + "px",
    "--c-eyebrow": m.eyebrow + "px",
    "--c-eyebrow-display": m.showEyebrow ? "block" : "none",
    "--c-header-pad": m.headerPadT + "px " + m.headerPadX + "px " + m.headerPadB + "px",
    "--c-close-font": m.closeFont + "px",
    "--c-close-pad": m.closePadX + "px",
    "--c-cards": factMode === "cards" ? "grid" : "none",
    "--c-line": factMode === "line" ? "flex" : "none",
    "--c-fact-label": m.factLabel + "px",
    "--c-fact-value": m.factValue + "px",
    "--c-fact-pad": m.factPadY + "px " + m.factPadX + "px",
    "--c-fact-gap": m.factGap + "px",
    "--c-fact-min": m.factMin + "px",
    "--c-form-label-display": m.showFormLabel ? "block" : "none",
    "--c-form-label": m.formLabel + "px",
    "--c-form-mb": m.formMb + "px",
    "--c-id": m.idSize + "px",
    "--c-id-min": m.idMin + "px",
    "--c-name": m.nameSize + "px",
    "--c-cue": m.cueSize + "px",
    "--c-cue-mt": cueMt + "px",
    "--c-cue-flex": cueOwnLine ? "1 0 100%" : "1 1 0%",
    "--c-row-pad": m.rowPadY + "px " + m.rowPadX + "px",
    "--c-row-gap": m.rowGap + "px",
    "--c-row-radius": m.rowRadius + "px",
    "--c-form-gap": m.formGap + "px",
    "--c-col-gap": m.colGap + "px",
    "--c-body-pad": m.bodyPadT + "px " + m.bodyPadX + "px " + m.bodyPadB + "px",
    "--c-body-gap": m.bodyGap + "px",
    "--c-footer-pad": m.footerPadT + "px " + m.footerPadX + "px " + m.footerPadB + "px",
    "--c-ending": m.ending + "px",
    "--c-btn-pad": m.btnPadY + "px 16px",
    "--c-btn-font": m.btnFont + "px",
  };
}

// Column-major: read down the left column, then down the right.
export function chartFormGridStyle(cols, formCount) {
  const two = cols === 2 && formCount > 1;
  const rows = Math.max(1, Math.ceil(formCount / 2));
  if (!two) {
    return {
      display: "grid",
      gridTemplateColumns: "1fr",
      gridAutoFlow: "row",
      gridTemplateRows: "none",
      columnGap: "var(--c-col-gap)",
      rowGap: "var(--c-form-gap)",
      alignItems: "start",
    };
  }
  return {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gridAutoFlow: "column",
    gridTemplateRows: "repeat(" + rows + ", auto)",
    columnGap: "var(--c-col-gap)",
    rowGap: "var(--c-form-gap)",
    alignItems: "start",
  };
}
