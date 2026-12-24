import { Capacitor } from "@capacitor/core";
import { getBandLogo, getLogo, setDrummerName } from "./core";
import { chartPrintText, hasChart, songChart, songNotes } from "./chart";
import { formatLongDate, setLabel, translate } from "./i18n.js";
import { DEFAULT_PRINT_JOB, deliverPrintHtml, isNativeIos } from "./nativePrint.js";

function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "\u0026amp;")
    .replace(/</g, "\u0026lt;")
    .replace(/>/g, "\u0026gt;")
    .replace(/"/g, "\u0026quot;");
}
function nl(s) {
  return esc(s).replace(/\n/g, "<br>");
}

function extrasCount(state, showDrummer) {
  return (state.notes ? 1 : 0) + (state.lyrics ? 1 : 0) + (showDrummer && state.drummer ? 1 : 0) + (state.chart ? 1 : 0);
}

function pageFontVars(count, extras) {
  const n = count || 12;
  const base = n <= 11 ? 28 : n <= 13 ? 25 : n <= 15 ? 22 : n <= 17 ? 19 : 17;
  const t = Math.max(15, base - extras * 3);
  return "--title:" + t + "px;--artist:" + Math.max(11, t - 11) + "px;--num:" + Math.max(14, t - 4) + "px";
}

function seedState(seedPrefs, showDrummer) {
  const state = { notes: false, lyrics: false, click: false, drummer: false, chart: false };
  if (seedPrefs && typeof seedPrefs === "object") {
    state.notes = !!seedPrefs.notes;
    state.lyrics = !!seedPrefs.lyrics;
    state.click = !!seedPrefs.click;
    state.drummer = showDrummer && !!seedPrefs.drummer;
    state.chart = !!seedPrefs.chart;
  }
  return state;
}

function bodyClass(state, showDrummer) {
  return [
    state.notes ? "on-notes" : "",
    state.lyrics ? "on-lyrics" : "",
    state.click ? "on-click" : "",
    showDrummer && state.drummer ? "on-drummer" : "",
    state.chart ? "on-chart" : "",
    extrasCount(state, showDrummer) > 0 ? "busy" : "",
  ].filter(Boolean).join(" ");
}

function bytesToBase64(bytes) {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function guessMime(src) {
  const path = String(src || "").split("?")[0].toLowerCase();
  if (path.endsWith(".svg")) return "image/svg+xml";
  if (path.endsWith(".jpg") || path.endsWith(".jpeg")) return "image/jpeg";
  if (path.endsWith(".webp")) return "image/webp";
  if (path.endsWith(".gif")) return "image/gif";
  return "image/png";
}

async function inlineAsset(src) {
  if (!src) return src;
  if (String(src).startsWith("data:")) return src;
  try {
    const res = await fetch(src);
    if (!res.ok) return src;
    const buf = await res.arrayBuffer();
    const mime = (res.headers && res.headers.get("content-type")) || guessMime(src);
    return "data:" + mime.split(";")[0] + ";base64," + bytesToBase64(new Uint8Array(buf));
  } catch (_) {
    return src;
  }
}

function printCss(native) {
  const printLayout = ""
    + ".toolbar{display:none!important}"
    + "body{padding-top:0!important}"
    + ".page{height:277mm;min-height:min-content;padding:2mm 0}"
    + ".wm{display:block;width:240px;max-width:46%;opacity:.05}"
    + ".songs{flex:1 1 auto;height:auto;min-height:min-content}"
    + ".row{display:flex;flex:1 1 0;flex-wrap:nowrap;align-items:center;height:auto;min-height:min-content;padding:0 2px;gap:8px;break-inside:avoid;page-break-inside:avoid}"
    + "body.on-click .click{order:0;width:48px;flex:0 0 48px;max-width:none;padding:0}"
    + "body.on-drummer .drummer{order:0;width:56px;max-width:none;flex:0 0 56px;padding:0}"
    + "body.on-chart .chart{order:0;flex:0 1 28%;width:auto;max-width:30%;padding:0;overflow:visible}"
    + "body.on-notes .notes{order:0;flex:0 1 32%;width:auto;max-width:34%;padding:0;overflow:visible}"
    + "body.on-lyrics .lyrics{order:0;flex:0 1 30%;width:auto;max-width:32%;padding:0;overflow:visible}";

  const bodyFont = native
    ? "-apple-system,BlinkMacSystemFont,'Helvetica Neue',sans-serif"
    : "'Raleway',sans-serif";
  const displayFont = native
    ? "-apple-system,BlinkMacSystemFont,'Helvetica Neue',sans-serif"
    : "'Bebas Neue',cursive";

  return ""
    + "@page{size:A4;margin:8mm 12mm}"
    + "*{box-sizing:border-box;margin:0;padding:0}"
    + "html,body{background:#fff;color:#111;font-family:" + bodyFont + "}"
    + "body{-webkit-print-color-adjust:exact;print-color-adjust:exact;padding-top:var(--bar-h,calc(96px + env(safe-area-inset-top,0px)))}"
    + ".toolbar{position:fixed;top:0;left:0;right:0;z-index:50;background:#111;color:#eee;padding:10px 12px;padding-top:calc(10px + env(safe-area-inset-top,0px));display:flex;flex-wrap:wrap;gap:8px;align-items:center}"
    + ".toolbar .lab{font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:#888;margin-right:4px}"
    + ".chip{border:1px solid #444;background:transparent;color:#aaa;border-radius:4px;padding:6px 10px;font:700 11px Raleway,sans-serif;letter-spacing:.06em;text-transform:uppercase;cursor:pointer}"
    + ".chip.on{background:#1a3d38;color:#5cc8b8;border-color:#5cc8b8}"
    + ".act{margin-left:auto;display:flex;gap:8px}"
    + ".act button{background:#5cc8b8;color:#000;border:0;border-radius:4px;padding:8px 14px;font:800 12px Raleway,sans-serif;letter-spacing:.08em;text-transform:uppercase;cursor:pointer}"
    + ".act .ghost{background:transparent;color:#5cc8b8;border:1px solid #5cc8b8}"
    + ".page{position:relative;height:277mm;min-height:min-content;display:flex;flex-direction:column;justify-content:flex-start;padding:2mm 0}"
    + ".brk{page-break-after:always}"
    + ".wm{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:240px;max-width:46%;height:auto;opacity:.05;pointer-events:none;z-index:0}"
    + ".hdr{display:flex;align-items:center;gap:10px;position:relative;z-index:1;flex-shrink:0}"
    + ".hlogo{height:40px;width:auto;object-fit:contain}"
    + ".hbrand{font-family:" + displayFont + ";font-size:22px;letter-spacing:.06em;line-height:1}"
    + ".hlive{display:block;color:#5cc8b8;font-size:20px;letter-spacing:.08em;line-height:0.9;margin-top:2px}"
    + ".hright{flex:1;text-align:right}"
    + ".hband{font-family:" + displayFont + ";font-size:16px;color:#444}"
    + ".hinfo{font-size:10px;color:#999;margin-top:2px}"
    + ".seal{height:2px;background:linear-gradient(90deg,transparent,#5cc8b8,#5cc8b8,transparent);margin:4px 0 6px;flex-shrink:0}"
    + ".settitle{font-family:" + displayFont + ";font-size:18px;letter-spacing:.12em;color:#5cc8b8;margin-bottom:4px;flex-shrink:0}"
    + ".setcount{font-size:13px;color:#bbb;letter-spacing:0}"
    + ".songs{flex:1;display:flex;flex-direction:column;justify-content:flex-start;min-height:min-content;position:relative;z-index:1}"
    + ".row{flex:1 1 0;display:flex;align-items:center;gap:8px;min-height:min-content;min-width:0;width:100%;border-bottom:1px solid #ddd;padding:0 2px;position:relative;z-index:1;background:#fff;break-inside:avoid;page-break-inside:avoid}"
    + ".num{width:28px;flex-shrink:0;text-align:right;font-weight:800;color:#888;font-size:var(--num,20px);background:#fff;position:relative;z-index:1}"
    + ".main{flex:1;min-width:0;background:#fff;position:relative;z-index:1}"
    + ".stitle{font-weight:800;font-size:var(--title,24px);line-height:1.12;letter-spacing:.01em;overflow-wrap:break-word;word-break:normal}"
    + ".sartist{color:#555;font-size:var(--artist,13px);margin-top:1px;overflow-wrap:break-word;word-break:normal}"
    + ".click,.notes,.lyrics,.drummer,.chart{display:none}"
    + "body.on-click .click{display:block;width:48px;flex-shrink:0;text-align:right;font-weight:700;color:#555;font-size:var(--artist,13px);white-space:nowrap;background:#fff;position:relative;z-index:2}"
    + "body.on-chart .chart{display:block;flex:0 1 28%;max-width:30%;font-size:10px;color:#2a9d8c;font-family:ui-monospace,Menlo,monospace;line-height:1.35;overflow:visible;overflow-wrap:break-word;word-break:normal;white-space:normal;background:#fff;position:relative;z-index:1}"
    + "body.on-notes .notes{display:block;flex:0 1 32%;max-width:34%;font-size:11px;color:#444;font-style:italic;line-height:1.35;overflow:visible;overflow-wrap:break-word;word-break:normal;white-space:normal;background:#fff;position:relative;z-index:1}"
    + "body.on-lyrics .lyrics{display:block;flex:0 1 30%;max-width:32%;font-size:11px;color:#333;line-height:1.35;overflow:visible;overflow-wrap:break-word;word-break:normal;white-space:normal;background:#fff;position:relative;z-index:1}"
    + "body.on-drummer .drummer{display:block;width:56px;flex-shrink:0;text-align:right;font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:#444;white-space:nowrap;background:#fff;position:relative;z-index:2}"
    + "body.busy .stitle{font-size:var(--title,16px)}"
    + ".zusep{flex:0 0 auto;padding:8px 4px 4px;font-family:" + displayFont + ";font-size:16px;letter-spacing:.14em;color:#888;border-bottom:1px solid #ccc}"
    + ".footer{flex-shrink:0;padding-top:4px;font-size:8px;color:#ccc;text-align:center;letter-spacing:.1em;text-transform:uppercase}"
    + (native
      ? printLayout
      : ""
        + "@media screen and (max-width:760px){"
        + ".page{height:auto;min-height:0;padding:8px 12px 16px}"
        + ".songs{flex:0 0 auto;height:auto}"
        + ".wm{display:none}"
        + ".row{flex:0 0 auto;height:auto;flex-wrap:wrap;align-items:center;align-content:flex-start;justify-content:flex-start;padding:8px 0;gap:3px 8px}"
        + ".main{flex:1 1 0;min-width:0}"
        + ".hdr,.hright{min-width:0}"
        + "body.on-click .click{width:auto;flex:0 0 auto}"
        + "body.on-drummer .drummer{order:4;width:auto;max-width:34%;flex:0 0 auto}"
        + "body.on-chart .chart,body.on-notes .notes,body.on-lyrics .lyrics{order:8;flex:1 0 100%;width:100%;max-width:100%;min-width:0;margin:0;padding:2px 0 2px 36px;overflow:visible;white-space:normal;overflow-wrap:break-word;word-break:normal}"
        + "body.on-chart .chart:empty,body.on-notes .notes:empty,body.on-lyrics .lyrics:empty{display:none!important}"
        + "}"
        + "@media print{"
        + printLayout
        + "}");
}

function buildPrintHtml(playlist, allSongs, playlistSongs, bandName, seedPrefs, setDrummers, options) {
  const lang = options && typeof options.lang === "string" ? options.lang : "de";
  const code = lang === "en" ? "en" : "de";
  const tr = (key, vars) => translate(code, key, vars);
  const showDrummer = !(options && options.showDrummer === false);
  const native = !!(options && options.native);
  const ps = playlistSongs.filter(p => p.playlist_id === playlist.id);
  const regularSets = ["Set 1", "Set 2", "Set 3"].filter(s => ps.some(p => p.set_name === s));
  const zugaben = ps.filter(p => p.set_name === "Zugaben").sort((a, b) => a.position - b.position);
  const teal = "#5cc8b8";
  const now = new Date();
  const todayIso = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");
  const date = formatLongDate(todayIso, code);
  const logo = (options && options.logo) || (native ? getLogo("full") : getLogo());
  const bandLogo = (options && Object.prototype.hasOwnProperty.call(options, "bandLogo"))
    ? options.bandLogo
    : getBandLogo(bandName);
  const state = seedState(seedPrefs, showDrummer);
  const extras = extrasCount(state, showDrummer);

  function songRow(p, i) {
    const s = allSongs.find(x => x.id === p.song_id);
    if (!s) return "";
    const notes = songNotes(s);
    const chart = songChart(s);
    return "<div class='row'>"
      + "<div class='num'>" + (i + 1) + "</div>"
      + "<div class='main'><div class='stitle'>" + esc(s.title) + "</div>"
      + "<div class='sartist'>" + esc(s.artist || "") + "</div></div>"
      + "<div class='click'>" + (s.bpm ? s.bpm : "") + "</div>"
      + "<div class='chart'>" + (hasChart(chart) ? esc(chartPrintText(chart, code)) : "") + "</div>"
      + "<div class='notes'>" + (notes ? nl(notes) : "") + "</div>"
      + "<div class='lyrics'>" + (s.lyrics ? nl(s.lyrics) : "") + "</div>"
      + (showDrummer ? "<div class='drummer'>" + esc(setDrummerName(setDrummers, playlist.id, p.set_name) || s.drummer || "") + "</div>" : "")
      + "</div>";
  }

  let pages = "";
  regularSets.forEach((set, si) => {
    const items = ps.filter(p => p.set_name === set).sort((a, b) => a.position - b.position);
    const setDrum = setDrummerName(setDrummers, playlist.id, set);
    const isLast = si === regularSets.length - 1;
    const zugDrum = setDrummerName(setDrummers, playlist.id, "Zugaben");
    const extra = (isLast && zugaben.length)
      ? "<div class='zusep'>" + tr("set.encoreMark") + (showDrummer && zugDrum ? " · " + esc(zugDrum) : "") + " ●</div>" + zugaben.map((p, i) => songRow(p, i)).join("")
      : "";
    const n = items.length + (isLast ? zugaben.length : 0);
    pages += "<section class='page" + (isLast ? "" : " brk") + "' data-count='" + n + "'"
      + (native ? " style='" + pageFontVars(n, extras) + "'" : "")
      + ">"
      + "<img class='wm' src='" + logo + "' alt=''/>"
      + "<header class='hdr'>"
      +   "<img class='hlogo' src='" + logo + "' alt=''/>"
      +   "<div class='hbrand'>SCHLAGFERTIG<span style='color:" + teal + "'>‽</span><span class='hlive'>LIVE</span></div>"
      +   "<div class='hright'>"
      +   (bandLogo
        ? "<img src='" + bandLogo + "' alt='' style='height:42px;max-width:200px;object-fit:contain;display:block;margin-left:auto'>"
        : "<div class='hband'>" + esc(bandName) + "</div>")
      +   "<div class='hinfo'>" + esc(playlist.name) + " · " + date + "</div></div>"
      + "</header>"
      + "<div class='seal'></div>"
      + "<div class='settitle'>" + esc(setLabel(set, code)) + (showDrummer && setDrum ? " · " + esc(setDrum) : "") + " <span class='setcount'>" + esc(tr("pdf.songs", { n: items.length })) + "</span></div>"
      + "<div class='songs'>"
      + items.map((p, i) => songRow(p, i)).join("")
      + extra
      + "</div>"
      + "<footer class='footer'>SCHLAGFERTIG‽ · Thomas Schuster · " + esc(tr("pdf.footer")) + "</footer>"
      + "</section>";
  });

  const toolbar = native ? "" : ""
    + "<div class='toolbar'>"
    +   "<span class='lab'>" + esc(tr("pdf.view")) + "</span>"
    +   "<button class='chip' data-k='notes'>" + esc(tr("pdf.notes")) + "</button>"
    +   "<button class='chip' data-k='lyrics'>" + esc(tr("pdf.lyrics")) + "</button>"
    +   "<button class='chip' data-k='click'>" + esc(tr("pdf.click")) + "</button>"
    +   (showDrummer ? "<button class='chip' data-k='drummer'>" + esc(tr("pdf.drummer")) + "</button>" : "") + "<button class='chip' data-k='chart'>" + esc(tr("pdf.chart")) + "</button>"
    +   "<div class='act'><button onclick='window.print()'>" + esc(tr("pdf.print")) + "</button>"
    +   "<button class='ghost' onclick='window.close()'>" + esc(tr("pdf.close")) + "</button></div>"
    + "</div>";

  const script = native ? "" : ""
    + "<script>"
    + "(function(){"
    + "var KEY='sf_print_prefs';"
    + "var state={notes:false,lyrics:false,click:false,drummer:false,chart:false};"
    + "try{var raw=localStorage.getItem(KEY);if(raw) Object.assign(state,JSON.parse(raw));}catch(e){}"
    + (seedPrefs && typeof seedPrefs === "object"
        ? "try{Object.assign(state," + JSON.stringify({
            notes: !!seedPrefs.notes,
            lyrics: !!seedPrefs.lyrics,
            click: !!seedPrefs.click,
            drummer: showDrummer && !!seedPrefs.drummer,
            chart: !!seedPrefs.chart,
          }) + ");}catch(e){}"
        : "")
    + "function save(){try{localStorage.setItem(KEY,JSON.stringify(state));}catch(e){}}"
    + "function extras(){return (state.notes?1:0)+(state.lyrics?1:0)+(state.drummer?1:0)+(state.chart?1:0);}"
    + "function layout(){"
    + "  document.body.classList.toggle('on-notes', !!state.notes);"
    + "  document.body.classList.toggle('on-lyrics', !!state.lyrics);"
    + "  document.body.classList.toggle('on-click', !!state.click);"
    + "  document.body.classList.toggle('on-drummer', !!state.drummer);"
    + "  document.body.classList.toggle('on-chart', !!state.chart);"
    + "  document.body.classList.toggle('busy', extras()>0);"
    + "  document.querySelectorAll('.chip').forEach(function(b){b.classList.toggle('on', !!state[b.getAttribute('data-k')]);});"
    + "  document.querySelectorAll('.page').forEach(function(p){"
    + "    var n=parseInt(p.getAttribute('data-count'),10)||12;"
    + "    var base=n<=11?28:n<=13?25:n<=15?22:n<=17?19:17;"
    + "    var t=Math.max(15, base-extras()*3);"
    + "    p.style.setProperty('--title', t+'px');"
    + "    p.style.setProperty('--artist', Math.max(11,t-11)+'px');"
    + "    p.style.setProperty('--num', Math.max(14,t-4)+'px');"
    + "  });"
    + "}"
    + "function fitBar(){"
    + "  var bar=document.querySelector('.toolbar');"
    + "  if(!bar) return;"
    + "  var h=Math.ceil(bar.getBoundingClientRect().height);"
    + "  if(h>0) document.documentElement.style.setProperty('--bar-h', h+'px');"
    + "}"
    + "document.querySelectorAll('.chip').forEach(function(b){"
    + "  b.addEventListener('click', function(){ var k=b.getAttribute('data-k'); state[k]=!state[k]; save(); layout(); });"
    + "});"
    + "layout();"
    + "fitBar();"
    + "window.addEventListener('resize', fitBar);"
    + "if(window.ResizeObserver){ var barEl=document.querySelector('.toolbar'); if(barEl) new ResizeObserver(fitBar).observe(barEl); }"
    + "if(document.fonts&&document.fonts.ready) document.fonts.ready.then(fitBar);"
    + "})();"
    + "</script>";

  const bodyAttrs = native && bodyClass(state, showDrummer) ? " class='" + bodyClass(state, showDrummer) + "'" : "";

  return "<!DOCTYPE html><html><head><meta charset='utf-8'>"
    + "<title>" + esc(playlist.name) + "</title>"
    + "<meta name='viewport' content='width=device-width,initial-scale=1,viewport-fit=cover'>"
    + (native ? "" : "<link href='https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Raleway:wght@400;600;700;800;900&display=swap' rel='stylesheet'>")
    + "<style>"
    + printCss(native)
    + "</style></head><body" + bodyAttrs + ">"
    + toolbar
    + pages
    + script
    + "</body></html>";
}

function openWebPrint(html) {
  const w = window.open("", "_blank");
  if (!w) return;
  w.document.write(html);
  w.document.close();
}

function readCap(options) {
  if (options && options.cap) return options.cap;
  try {
    if (Capacitor && typeof Capacitor.isNativePlatform === "function" && Capacitor.isNativePlatform()) {
      return Capacitor;
    }
  } catch (_) {}
  if (typeof window !== "undefined" && window.Capacitor) return window.Capacitor;
  try {
    return Capacitor;
  } catch (_) {
    return undefined;
  }
}

async function exportNativePDF(playlist, allSongs, playlistSongs, bandName, seedPrefs, setDrummers, options) {
  const logo = await inlineAsset(getLogo("full") || getLogo());
  const rawBand = getBandLogo(bandName);
  const bandLogo = rawBand ? await inlineAsset(rawBand) : rawBand;
  const html = buildPrintHtml(playlist, allSongs, playlistSongs, bandName, seedPrefs, setDrummers, {
    ...(options || {}),
    native: true,
    logo,
    bandLogo,
  });
  const jobName = (playlist && playlist.name) || DEFAULT_PRINT_JOB;
  return deliverPrintHtml({
    html,
    jobName,
    cap: readCap(options),
    plugin: options && options.plugin,
  });
}

function exportPDF(playlist, allSongs, playlistSongs, bandName, seedPrefs, setDrummers, options) {
  if (isNativeIos(readCap(options))) {
    return exportNativePDF(playlist, allSongs, playlistSongs, bandName, seedPrefs, setDrummers, options);
  }
  const html = buildPrintHtml(playlist, allSongs, playlistSongs, bandName, seedPrefs, setDrummers, options);
  openWebPrint(html);
}

export { exportPDF, buildPrintHtml };
