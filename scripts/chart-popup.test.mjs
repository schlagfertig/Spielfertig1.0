import { register } from "node:module";

register(new URL("./ext-loader.mjs", import.meta.url));

const { translate } = await import("../src/i18n.js");
const {
  showChartInline,
  showChartButton,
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

const ready = true;
assert(showChartInline({ chart: true }, ready) === true, "chart on, pop-up off stays inline");
assert(showChartButton({ chart: true }, ready) === false, "pop-up defaults off so there is no chart button");
assert(showChartInline({ chart: true, chartPopup: false }, ready) === true, "explicit pop-up off stays inline");
assert(showChartInline({ chart: true, chartPopup: true }, ready) === false, "pop-up on hides the inline strip");
assert(showChartButton({ chart: true, chartPopup: true }, ready) === true, "pop-up on shows the chart button");
assert(showChartInline({ chart: false, chartPopup: true }, ready) === false, "chart hidden wins over pop-up");
assert(showChartButton({ chart: false, chartPopup: true }, ready) === false, "chart hidden has no button");
assert(showChartInline({ chart: true, chartPopup: true }, false) === false, "a song without a chart stays compact");
assert(showChartButton({ chart: true, chartPopup: true }, false) === false, "a song without a chart has no button");
assert(showChartInline(null, ready) === false && showChartButton(undefined, ready) === false, "missing prefs show nothing");

assert(chartIdAfterToggle(null, "a") === "a", "the chart button opens that song");
assert(chartIdAfterToggle("a", "a") === null, "the same button closes the pop-up");
assert(chartIdAfterToggle("a", "b") === "b", "another song's button switches the pop-up");
assert(chartIdAfterToggle("a", "") === "a", "an empty id does not dismiss");
assert(chartIdAfterToggle(null, null) === null, "nothing open stays closed");

assert(chartIdAfterPlayheadChange("a", "set\0s1", "set\0s1") === "a", "the pop-up stays while the playhead is still");
assert(chartIdAfterPlayheadChange("a", "set\0s1", "set\0s2") === null, "the next pedal closes the pop-up");
assert(chartIdAfterPlayheadChange("a", "set\0s1", "other\0s1") === null, "changing set closes the pop-up");
assert(chartIdAfterPlayheadChange(null, "set\0s1", "set\0s2") === null, "a closed pop-up stays closed when the song changes");

assert(translate("de", "prefs.chartPopup") === "▣ Pop-up", "German pop-up toggle");
assert(translate("en", "prefs.chartPopup") === "▣ Pop-up", "English pop-up toggle");
assert(translate("de", "chart.popupOpen") === "Songablauf", "German chart name");
assert(translate("en", "chart.popupOpen") === "Song form", "English chart name");
assert(translate("de", "chart.popupMark") === "Ablauf", "German chart button");
assert(translate("en", "chart.popupMark") === "Form", "English chart button");
assert(translate("de", "chart.popupClose") === "Songablauf schließen", "German close label");
assert(translate("en", "chart.popupClose") === "Close song form", "English close label");
assert(translate("de", "chart.popupAria", { title: "Africa" }) === "Songablauf · Africa", "German dialog name keeps the title");
assert(translate("en", "chart.popupAria", { title: "Africa" }) === "Song form · Africa", "English dialog name keeps the title");
assert(translate("de", "prefs.chartPopupTitle").includes("Setlist"), "German toggle explains the compact setlist");
assert(translate("en", "prefs.chartPopupTitle").includes("setlist"), "English toggle explains the compact setlist");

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
