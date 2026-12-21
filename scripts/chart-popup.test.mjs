import { register } from "node:module";

register(new URL("./ext-loader.mjs", import.meta.url));

const { translate } = await import("../src/i18n.js");
const {
  showChartInline,
  showChartButton,
  chartIdAfterToggle,
  chartIdAfterPlayheadChange,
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

if (failed) {
  console.error(failed + " assertion(s) failed");
  process.exit(1);
}
console.log("chart popup checks passed");
