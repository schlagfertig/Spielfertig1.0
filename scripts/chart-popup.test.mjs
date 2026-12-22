import { readFileSync } from "node:fs";
import { register } from "node:module";

register(new URL("./ext-loader.mjs", import.meta.url));

const { translate } = await import("../src/i18n.js");
const { readViewPrefs } = await import("../src/viewPrefsState.js");
const {
  showChartInline,
  showChartButton,
  chartTap,
  chartIdAfterToggle,
  chartIdAfterPlayheadChange,
  CHART_FIT_STEPS,
  CHART_FIT_TWO_COL_MIN,
  chartFitWide,
  pickChartFit,
} = await import("../src/chartPopup.js");

let failed = 0;
function assert(cond, msg) {
  if (!cond) {
    failed += 1;
    console.error("FAIL:", msg);
  }
}

assert(showChartInline() === false, "the setlist never paints an inline chart");
assert(showChartInline({ chart: true, chartPopup: false }, true) === false, "an old inline preference stays compact");
assert(showChartInline({ chart: true }, true) === false, "a saved chart flag does not expand the row");
assert(showChartButton(true) === true, "a song with a form gets the Ablauf button");
assert(showChartButton(false) === false, "a song without a form has no button");
assert(showChartButton(null) === false && showChartButton(undefined) === false, "missing chart stays clean");

assert(chartIdAfterToggle(null, "a") === "a", "the chart button opens that song");
assert(chartIdAfterToggle("a", "a") === null, "the same button closes the pop-up");
assert(chartIdAfterToggle("a", "b") === "b", "another song's button switches the pop-up");
assert(chartIdAfterToggle("a", "") === "a", "an empty id does not dismiss");
assert(chartIdAfterToggle(null, null) === null, "nothing open stays closed");

const peek = chartTap("now-africa", null, "upcoming-rosanna");
assert(peek.nowId === "now-africa", "peeking at an upcoming song leaves NOW");
assert(peek.chartId === "upcoming-rosanna", "peeking opens that song's pop-up");
const same = chartTap(peek.nowId, peek.chartId, "upcoming-rosanna");
assert(same.nowId === "now-africa" && same.chartId === null, "tapping Ablauf again closes it and NOW stays");
const other = chartTap("now-africa", "upcoming-rosanna", "later-hold");
assert(other.nowId === "now-africa" && other.chartId === "later-hold", "another row switches the pop-up without moving NOW");
const fromNow = chartTap("now-africa", null, "now-africa");
assert(fromNow.nowId === "now-africa" && fromNow.chartId === "now-africa", "the NOW card opens its own form without changing songs");
const closed = chartTap(null, null, "upcoming-rosanna");
assert(closed.nowId === null && closed.chartId === "upcoming-rosanna", "opening a form before a song is current does not select it");

const oldPrefs = readViewPrefs(JSON.stringify({
  notes: false, lyrics: true, chart: false, chartPopup: true, extra: 1,
}));
assert(oldPrefs.notes === false && oldPrefs.lyrics === true, "older display toggles still load");
assert(oldPrefs.click === true && oldPrefs.drummer === true, "missing keys keep their defaults");
assert(oldPrefs.chart === false, "the print dialog still receives a saved chart flag");
assert(!Object.prototype.hasOwnProperty.call(oldPrefs, "chartPopup"), "the removed pop-up flag is ignored");
assert(oldPrefs.extra === undefined, "unknown keys are dropped");
const broken = readViewPrefs("{not json");
assert(broken.notes === true && broken.chart === true, "broken storage falls back without throwing");
const weird = readViewPrefs(JSON.stringify({ chart: "yes", chartPopup: { on: true }, notes: "no" }));
assert(weird.chart === true && weird.notes === true && weird.chartPopup === undefined, "non-booleans do not throw and do not stick");
const fresh = readViewPrefs(null);
assert(fresh.notes && fresh.lyrics && fresh.click && fresh.drummer && fresh.chart, "empty storage uses the defaults");

assert(chartIdAfterPlayheadChange("a", "set\0s1", "set\0s1") === "a", "the pop-up stays while the playhead is still");
assert(chartIdAfterPlayheadChange("a", "set\0s1", "set\0s2") === null, "the next pedal closes the pop-up");
assert(chartIdAfterPlayheadChange("a", "set\0s1", "other\0s1") === null, "changing set closes the pop-up");
assert(chartIdAfterPlayheadChange(null, "set\0s1", "set\0s2") === null, "a closed pop-up stays closed when the song changes");

assert(translate("de", "chart.popupOpen") === "Songablauf", "German chart name");
assert(translate("en", "chart.popupOpen") === "Song form", "English chart name");
assert(translate("de", "chart.popupMark") === "Ablauf", "German chart button");
assert(translate("en", "chart.popupMark") === "Form", "English chart button");
assert(translate("de", "chart.popupClose") === "Songablauf schließen", "German close label");
assert(translate("en", "chart.popupClose") === "Close song form", "English close label");
assert(translate("de", "chart.popupAria", { title: "Africa" }) === "Songablauf · Africa", "German dialog name keeps the title");
assert(translate("en", "chart.popupAria", { title: "Africa" }) === "Song form · Africa", "English dialog name keeps the title");
assert(translate("de", "prefs.notes") === "📝 Notizen", "German notes toggle stays");
assert(translate("en", "prefs.lyrics") === "📓 Lyrics", "English lyrics toggle stays");
assert(translate("de", "prefs.chart") === "▦ Chart", "the print dialog still has a chart label");
assert(translate("de", "prefs.chartPopup") === "prefs.chartPopup", "the pop-up toggle copy is gone");
assert(translate("en", "prefs.chartPopupTitle") === "prefs.chartPopupTitle", "the pop-up toggle hint is gone");

function source(name) {
  return readFileSync(new URL("../src/" + name, import.meta.url), "utf8");
}
const buttonSrc = source("chartPopup.jsx");
assert(buttonSrc.includes("e.stopPropagation()"), "Ablauf stops the row press so peeking does not change NOW");
assert(buttonSrc.includes('t("chart.popupMark")'), "the button uses the Ablauf / Form label");
for (const file of ["gigMode.jsx", "gigNow.jsx", "gigDock.jsx", "shared.jsx"]) {
  const src = source(file);
  assert(!src.includes("ChartStrip"), file + " does not render an inline chart");
  assert(!src.includes("nextChartText"), file + " does not put a chart line in the dock");
  assert(!src.includes("ChartPopupToggle"), file + " has no pop-up toggle");
  assert(!src.includes("prefs.chartPopup") && !src.includes("\"chartPopup\""), file + " does not branch on the old pop-up pref");
}
const prefsSrc = source("viewPrefs.jsx");
assert(!prefsSrc.includes("Pop-up") && !prefsSrc.includes("chartPopup"), "live prefs no longer offer the chart toggles");
assert(prefsSrc.includes('t("prefs.notes")') && prefsSrc.includes('t("prefs.lyrics")'), "notes and lyrics toggles stay");
assert(prefsSrc.includes("showChart"), "the print dialog can still opt into the chart chip");

const big = CHART_FIT_STEPS[0];
const floor = CHART_FIT_STEPS[CHART_FIT_STEPS.length - 1];
assert(CHART_FIT_STEPS.length >= 8, "the fit has several steps");
assert(big.idSize === 26 && big.nameSize === 18 && big.cueSize === 16, "short songs keep the large form type");
assert(big.cueOwnLine === true && big.factMode === "cards", "short songs keep stacked cues and fact cards");
assert(big.formGap > floor.formGap && big.rowPadY > floor.rowPadY, "spacing can step down");
assert(floor.nameSize >= 13 && floor.cueSize >= 12 && floor.idSize >= 14, "the floor stays legible");
assert(floor.cueOwnLine === false && floor.factMode === "line", "the tightest step is a one-line form");
for (let i = 1; i < CHART_FIT_STEPS.length; i++) {
  const prev = CHART_FIT_STEPS[i - 1];
  const step = CHART_FIT_STEPS[i];
  assert(step.idSize <= prev.idSize && step.nameSize <= prev.nameSize && step.cueSize <= prev.cueSize, "type never grows as the step increases");
  assert(step.formGap <= prev.formGap && step.rowPadY <= prev.rowPadY && step.bodyGap <= prev.bodyGap, "spacing never grows as the step increases");
}
const mid = CHART_FIT_STEPS[4];
const fontDrop = (big.nameSize - mid.nameSize) / big.nameSize;
const gapDrop = (big.formGap - mid.formGap) / big.formGap;
assert(gapDrop > fontDrop, "spacing tightens before the type shrinks");

assert(CHART_FIT_TWO_COL_MIN > 480 && CHART_FIT_TWO_COL_MIN < 760, "two columns start between a phone and an iPad");
assert(chartFitWide(390, 18) === false, "an iPhone card stays one column");
assert(chartFitWide(430, 22) === false, "a large phone stays one column");
assert(chartFitWide(800, 18) === true, "an iPad card may use two columns");
assert(chartFitWide(1100, 16) === true, "iPad landscape may use two columns");
assert(chartFitWide(800, 3) === false, "a tiny form stays one column");

const narrowPick = pickChartFit({
  steps: 5,
  wide: false,
  fitsAt: (step, layout) => step >= 2 && layout.cols === 1 && layout.cueOwnLine && layout.factMode === "cards",
});
assert(narrowPick.step === 2 && narrowPick.cols === 1 && narrowPick.cueOwnLine === true, "a narrow sheet picks the first one-column step that fits");
const widePick = pickChartFit({
  steps: 5,
  wide: true,
  fitsAt: (step, layout) => layout.cols === 2 && layout.cueOwnLine && layout.factMode === "cards" ? step >= 1 : false,
});
assert(widePick.step === 1 && widePick.cols === 2 && widePick.scroll === false, "two columns keep a larger step on a wide sheet");
const inlinePick = pickChartFit({
  steps: 5,
  wide: false,
  fitsAt: (step, layout) => !layout.cueOwnLine && layout.factMode === "line" && step === 0,
});
assert(inlinePick.step === 0 && inlinePick.cueOwnLine === false && inlinePick.factMode === "line", "inline cues keep full-size type when stacked cues do not fit");
const roomy = pickChartFit({ steps: 5, wide: true, fitsAt: () => true });
assert(roomy.step === 0 && roomy.cols === 1 && roomy.cueOwnLine === true && roomy.factMode === "cards", "a short song stays one column at full size");
const narrowFloor = pickChartFit({ steps: 4, wide: false, fitsAt: () => false });
assert(narrowFloor.step === 3 && narrowFloor.cols === 1 && narrowFloor.scroll === true && narrowFloor.cueOwnLine === false, "past the floor a phone scrolls");
const wideFloor = pickChartFit({ steps: 4, wide: true, fitsAt: () => false });
assert(wideFloor.step === 3 && wideFloor.cols === 2 && wideFloor.scroll === true && wideFloor.factMode === "line", "past the floor a wide sheet still uses two columns");

if (failed) {
  console.error(failed + " assertion(s) failed");
  process.exit(1);
}
console.log("chart popup checks passed");
