import { readFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";
import {
  DEFAULT_PRINT_JOB,
  deliverPrintHtml,
  isNativeIos,
  isPrintCancel,
  printErrorMessage,
  printHtmlNative,
} from "../src/nativePrint.js";

let failed = 0;
function assert(cond, msg) {
  if (!cond) {
    failed += 1;
    console.error("FAIL:", msg);
  }
}

assert(isNativeIos(undefined) === false, "no bridge is not native iOS");
assert(isNativeIos({ isNativePlatform: () => true, getPlatform: () => "ios" }) === true, "Capacitor iOS is native iOS");
assert(isNativeIos({ isNativePlatform: () => true, getPlatform: () => "android" }) === false, "Android stays off the iOS print path");
assert(isNativeIos({ isNativePlatform: () => false, getPlatform: () => "web" }) === false, "the browser is not native iOS");
assert(isNativeIos({ isNativePlatform: () => { throw new Error("no"); }, getPlatform: () => "ios" }) === false, "a throwing bridge stays off native print");
assert(isPrintCancel({ completed: false, cancelled: true }) === true, "cancel is detected");
assert(isPrintCancel({ completed: true }) === false, "a finished job is not a cancel");
assert(printErrorMessage(new Error("Print host view is unavailable")) === "Print host view is unavailable", "plugin errors keep their reason");
assert(printErrorMessage({ errorMessage: "Could not present the print sheet" }) === "Could not present the print sheet", "Capacitor errorMessage is readable");

const calls = [];
const plugin = {
  printHtml: async (opts) => {
    calls.push(opts);
    return { completed: true };
  },
};

const nativeResult = await printHtmlNative({
  html: "<!DOCTYPE html><html><body>Setlist</body></html>",
  jobName: "Kultursommer",
  plugin,
});
assert(nativeResult.completed === true && nativeResult.cancelled === false, "a finished native job resolves completed");
assert(calls.length === 1 && calls[0].html.includes("Setlist") && calls[0].jobName === "Kultursommer", "native print sends html and jobName");

let cancelledThrow = false;
let cancelResult = null;
try {
  cancelResult = await printHtmlNative({
    html: "<html></html>",
    plugin: { printHtml: async () => ({ completed: false, cancelled: true }) },
  });
} catch (_) {
  cancelledThrow = true;
}
assert(cancelledThrow === false, "user cancellation does not throw");
assert(cancelResult && cancelResult.cancelled === true && cancelResult.completed === false, "user cancellation resolves cleanly");

let emptyThrew = false;
try {
  await printHtmlNative({ html: "   ", plugin });
} catch (_) {
  emptyThrew = true;
}
assert(emptyThrew === true, "empty html is rejected before the plugin");

let pluginError = null;
try {
  await printHtmlNative({
    html: "<html>fail</html>",
    plugin: { printHtml: async () => { throw new Error("PDF has no pages"); } },
  });
} catch (err) {
  pluginError = err;
}
assert(pluginError && pluginError.message === "PDF has no pages", "native print surfaces plugin errors");

let webOpened = 0;
let nativeCalls = 0;
const web = await deliverPrintHtml({
  html: "<html>web</html>",
  jobName: "Web",
  cap: { isNativePlatform: () => false, getPlatform: () => "web" },
  plugin: { printHtml: async () => { nativeCalls += 1; return { completed: true }; } },
  openWebPrint: () => { webOpened += 1; },
});
assert(web.web === true && webOpened === 1 && nativeCalls === 0, "web platform uses the existing web print opener");

webOpened = 0;
nativeCalls = 0;
let windowPrint = 0;
const ios = await deliverPrintHtml({
  html: "<html>ios</html>",
  jobName: "iOS Set",
  cap: { isNativePlatform: () => true, getPlatform: () => "ios" },
  plugin: {
    printHtml: async (opts) => {
      nativeCalls += 1;
      calls.push(opts);
      return { completed: true };
    },
  },
  openWebPrint: () => { webOpened += 1; windowPrint += 1; },
});
assert(ios.completed === true && nativeCalls === 1 && webOpened === 0 && windowPrint === 0, "native iOS calls the plugin and does not open web print");

const outfile = join(mkdtempSync(join(tmpdir(), "sf-print-")), "songPdf.mjs");
await build({
  entryPoints: [new URL("../src/songPdf.js", import.meta.url).pathname],
  bundle: true,
  format: "esm",
  outfile,
  jsx: "automatic",
  platform: "node",
  logLevel: "silent",
});
const songPdf = await import(pathToFileURL(outfile).href);

const playlist = { id: 7, name: "Kultursommer Kaufering" };
const songs = [
  { id: 1, title: "Africa", artist: "Toto", bpm: 92, notes: "", lyrics: "I hear the drums", specialties: "" },
  { id: 2, title: "Billie Jean", artist: "Michael Jackson", bpm: 117, specialties: "" },
];
const rows = [
  { playlist_id: 7, song_id: 1, set_name: "Set 1", position: 1 },
  { playlist_id: 7, song_id: 2, set_name: "Set 1", position: 2 },
];

const webHtml = songPdf.buildPrintHtml(playlist, songs, rows, "Die Band", { notes: true }, [], { lang: "de", showDrummer: true });
assert(webHtml.startsWith("<!DOCTYPE html>"), "web print HTML is a full document");
assert(webHtml.includes("<style>") && webHtml.includes("@media print"), "web print HTML keeps inline print CSS");
assert(webHtml.includes("onclick='window.print()'"), "web print HTML still uses window.print()");
assert(webHtml.includes("Africa") && webHtml.includes("Billie Jean"), "web print HTML lists the songs");
assert(webHtml.includes("src='/logo-schlagfertig.png'"), "web print HTML keeps the existing logo path");
assert(webHtml.includes("fonts.googleapis.com"), "web print HTML still loads the Google Fonts");

const nativeHtml = songPdf.buildPrintHtml(playlist, songs, rows, "Die Band", { notes: true, lyrics: true }, [], {
  lang: "en",
  showDrummer: false,
  native: true,
  logo: "data:image/png;base64,AAA",
  bandLogo: null,
});
assert(nativeHtml.startsWith("<!DOCTYPE html>"), "native print HTML is a full document");
assert(nativeHtml.includes("<style>") && nativeHtml.includes(".row{"), "native print HTML carries inline styles");
assert(!nativeHtml.includes("onclick='window.print()'"), "native print HTML does not depend on window.print()");
assert(!nativeHtml.includes("src='/") && !nativeHtml.includes('src="/'), "native print HTML has no relative asset paths");
assert(nativeHtml.includes("src='data:image/png;base64,AAA'"), "native print HTML inlines the logo");
assert(nativeHtml.includes("Africa") && nativeHtml.includes("on-notes") && nativeHtml.includes("on-lyrics"), "native print HTML bakes notes, lyrics and song titles");
assert(nativeHtml.includes("Africa") && (nativeHtml.includes("Set 1") || nativeHtml.includes("SET 1")), "native print HTML keeps the setlist layout");
assert(!/<script[\s>]/.test(nativeHtml), "native print HTML does not need the preview script");
assert(!nativeHtml.includes("fonts.googleapis.com") && !nativeHtml.includes("<link "), "native print HTML strips external font links");
assert(nativeHtml.includes("-apple-system"), "native print HTML falls back to system fonts");
assert(nativeHtml.includes("@page{size:A4"), "native print HTML keeps A4 page CSS");

const opened = [];
const prints = [];
globalThis.window = {
  Capacitor: { isNativePlatform: () => false, getPlatform: () => "web" },
  open: () => {
    const doc = {
      html: "",
      write(chunk) { this.html += chunk; },
      close() {},
    };
    const fake = { document: doc, print() { prints.push("web"); } };
    opened.push(fake);
    return fake;
  },
  print() { prints.push("window"); },
};

songPdf.exportPDF(playlist, songs, rows, "Die Band", { notes: false }, [], { lang: "de" });
assert(opened.length === 1, "web exportPDF opens the print window");
assert(opened[0].document.html.includes("window.print()"), "web exportPDF writes the existing print document");
assert(opened[0].document.html.includes("fonts.googleapis.com"), "web exportPDF keeps the existing Google Fonts link");
assert(prints.length === 0, "web exportPDF does not call window.print() itself");

opened.length = 0;
prints.length = 0;
const nativePluginCalls = [];
window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios" };
window.print = () => { prints.push("window"); };
globalThis.btoa = (s) => Buffer.from(s, "binary").toString("base64");
globalThis.fetch = async () => ({
  ok: true,
  headers: { get: () => "image/png" },
  arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer,
});

await songPdf.exportPDF(playlist, songs, rows, "Die Band", { notes: true }, [], {
  lang: "de",
  plugin: {
    printHtml: async (opts) => {
      nativePluginCalls.push(opts);
      return { completed: true };
    },
  },
});
assert(opened.length === 0, "native iOS exportPDF does not open a print window");
assert(prints.length === 0, "native iOS exportPDF does not call window.print()");
assert(nativePluginCalls.length === 1, "native iOS exportPDF calls NativePrint.printHtml");
assert(nativePluginCalls[0].jobName === "Kultursommer Kaufering", "native iOS exportPDF passes the playlist name as jobName");
assert(nativePluginCalls[0].html.startsWith("<!DOCTYPE html>"), "native iOS exportPDF sends a full HTML document");
assert(nativePluginCalls[0].html.includes("Africa"), "native iOS exportPDF sends the generated setlist HTML");
assert(!nativePluginCalls[0].html.includes("src='/"), "native iOS exportPDF inlines relative logos");
assert(!nativePluginCalls[0].html.includes("fonts.googleapis.com"), "native iOS exportPDF strips external font links");

let exportCancelThrew = false;
let exportCancelResult = null;
try {
  exportCancelResult = await songPdf.exportPDF(playlist, songs, rows, "Die Band", {}, [], {
    plugin: { printHtml: async () => ({ completed: false, cancelled: true }) },
  });
} catch (_) {
  exportCancelThrew = true;
}
assert(exportCancelThrew === false, "cancelling AirPrint from exportPDF does not throw");
assert(exportCancelResult && exportCancelResult.cancelled === true, "cancelling AirPrint from exportPDF resolves cleanly");

let exportError = null;
try {
  await songPdf.exportPDF(playlist, songs, rows, "Die Band", {}, [], {
    plugin: { printHtml: async () => { throw new Error("Print host view is unavailable"); } },
  });
} catch (err) {
  exportError = err;
}
assert(exportError && String(exportError.message).includes("Print host view is unavailable"), "native exportPDF surfaces real errors instead of swallowing them");

const editor = readFileSync(new URL("../src/playlistEditor.jsx", import.meta.url), "utf8");
assert(editor.includes('import { exportPDF } from "./songPdf"'), "the setlist print dialog still goes through exportPDF");
assert(editor.includes("await exportPDF(playlist, allSongs, playlistSongs, bandName"), "the Print button awaits exportPDF");
assert(editor.includes("printBusy"), "the Print button shows a busy state");
assert(editor.includes("editor.printFail"), "a failed print stays visible in the dialog");
assert(editor.includes("printErrorMessage"), "the dialog shows the actual print error reason");
assert(!editor.includes("setPrintOpen(false); }}>{t(\"editor.print\")}"), "the dialog no longer closes before exportPDF finishes");

const pdfSrc = readFileSync(new URL("../src/songPdf.js", import.meta.url), "utf8");
assert(pdfSrc.includes("deliverPrintHtml"), "song PDF print routes through the shared helper");
assert(pdfSrc.includes("isNativeIos"), "song PDF print detects native iOS");
assert(pdfSrc.includes('from "@capacitor/core"'), "song PDF imports Capacitor from @capacitor/core");
assert(!pdfSrc.includes(".catch(() => {})"), "native exportPDF does not swallow errors");
assert(pdfSrc.includes("native ? \"\" : \"<link href='https://fonts.googleapis.com"), "native HTML omits the Google Fonts link");

const pluginSrc = readFileSync(new URL("../ios/App/App/NativePrintPlugin.swift", import.meta.url), "utf8");
assert(pluginSrc.includes("CAPBridgedPlugin") && pluginSrc.includes('jsName = "NativePrint"'), "the Swift plugin is a Capacitor 7 bridged plugin");
assert(pluginSrc.includes("WKWebView") && pluginSrc.includes("viewPrintFormatter"), "the Swift plugin renders print HTML in WKWebView");
assert(pluginSrc.includes("UIPrintPageRenderer") && pluginSrc.includes("UIGraphicsPDFRenderer"), "the Swift plugin writes a real A4 PDF");
assert(pluginSrc.includes("printingItem"), "AirPrint receives the generated PDF file");
assert(!pluginSrc.includes("func printInteractionControllerParentViewController"), "iPhone uses the standard modal print sheet without a parent view controller");
assert(pluginSrc.includes("printInteractionControllerDidPresentPrinterOptions"), "the plugin tracks when the print sheet actually appears");
assert(pluginSrc.includes("didPresentPrintSheet"), "iPhone print presentation is tracked");
assert(pluginSrc.includes("printPresentTimeout") && pluginSrc.includes("1.5"), "iPhone print presentation has a 1.5s watchdog");
assert(pluginSrc.includes("schedulePrintWatchdog") && pluginSrc.includes("cancelPrintWatchdog"), "the iPhone print watchdog is scheduled and cancelled");
assert(pluginSrc.includes("UIActivityViewController"), "a failed print sheet falls back to the share sheet");
assert(pluginSrc.includes("UIPrintInteractionController"), "the Swift plugin uses AirPrint");
assert(!pluginSrc.includes("UIMarkupTextPrintFormatter"), "the Swift plugin no longer uses the legacy markup formatter");
assert(pluginSrc.includes("userInterfaceIdiom == .pad"), "iPad presents the print sheet from a rect");
assert(pluginSrc.includes('cancelled": true') || pluginSrc.includes("cancelled\": true"), "cancel resolves instead of rejecting");
assert(pluginSrc.includes("temporaryDirectory"), "the PDF is written to the temporary directory");
assert(pluginSrc.includes("didFinish"), "the renderer waits for WKWebView to finish loading");

const bridgeSrc = readFileSync(new URL("../ios/App/App/AppBridgeViewController.swift", import.meta.url), "utf8");
assert(bridgeSrc.includes("registerPluginInstance(NativePrintPlugin())"), "the bridge registers NativePrint");

const scene = readFileSync(new URL("../ios/App/App/SceneDelegate.swift", import.meta.url), "utf8");
assert(scene.includes("AppBridgeViewController()"), "SceneDelegate uses the bridge subclass");

const story = readFileSync(new URL("../ios/App/App/Base.lproj/Main.storyboard", import.meta.url), "utf8");
assert(story.includes('customClass="AppBridgeViewController"') && story.includes('customModule="App"'), "Main.storyboard uses the bridge subclass");

const pbx = readFileSync(new URL("../ios/App/App.xcodeproj/project.pbxproj", import.meta.url), "utf8");
assert(pbx.includes("NativePrintPlugin.swift in Sources") && pbx.includes("AppBridgeViewController.swift in Sources"), "Xcode compiles the new Swift files");
assert(DEFAULT_PRINT_JOB === "Schlagfertig Live", "the default AirPrint job name is the app name");

if (failed) {
  console.error(failed + " failed");
  process.exit(1);
}
console.log("native-print ok");
