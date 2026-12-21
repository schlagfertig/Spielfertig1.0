import { useState, useEffect, useRef } from "react";
import { C, SETS, sb, fmtDuration, setDrummerName } from "./core";
import { multiDrummerUi } from "./native";
import { useIsNarrow, useOffline, useSwipeBack, HeadToggle, Btn, Field, Modal } from "./ui";
import { GigDock } from "./gigDock";
import { GigNowCard } from "./gigNow";
import { SongFold, FoldBtn } from "./songPanels";
import { useViewPrefs, ViewPrefBar, ChartPopupToggle } from "./viewPrefs";
import { hasChart, songChart, songNotes, songDuration, songMeter, packSpecialties, chartSummary } from "./chart";
import { ChartFoldButton, ChartPopup } from "./chartPopup.jsx";
import { chartIdAfterPlayheadChange, chartIdAfterToggle, showChartButton } from "./chartPopup.js";
import { useWakeLock } from "./wakeLock";
import { hapticTap } from "./haptics";
import { isPedalTypingTarget, pedalKeyDecision, pedalNeighbor, pedalShouldSwallow } from "./gigPedal";
import { LangToggle, useI18n } from "./i18n.jsx";
import {
  skipStorageKey, playNextStorageKey,
  parseSkipped, toggleSkipped, parsePlayNext, serializePlayNext, togglePlayNext,
  orderWithPlayNext, classifyDrag, swipeIntent, revealFor, rowGestureAllowed,
} from "./gigQueue";

const REGULAR_SETS = SETS.filter(s => s !== "Zugaben");
const HINT_KEY = "sf_gig_swipe_hint";
const REVEAL_BG = { red: "#9a3030", grey: "#465056", teal: "#1b6b5e" };

function firstNoteLine(text) {
  if (!text) return "";
  return String(text).split(/\r?\n/).map(l => l.trim()).find(Boolean) || "";
}

function readSkipped(playlistId) {
  try { return parseSkipped(sessionStorage.getItem(skipStorageKey(playlistId))); }
  catch (_) { return []; }
}

function readPlayNext(playlistId) {
  try { return parsePlayNext(sessionStorage.getItem(playNextStorageKey(playlistId))); }
  catch (_) { return null; }
}

function menuBtn(on) {
  return {
    background: on ? C.teal : "#1c2226",
    color: on ? "#06211c" : C.white,
    border: "1px solid " + (on ? C.teal : "#3a454b"),
    borderRadius: 6,
    padding: "6px 8px",
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: "0.03em",
    cursor: "pointer",
    fontFamily: "inherit",
    whiteSpace: "nowrap",
  };
}

function SwipeSongRow({ label, skipped, queued, opacity, onSkip, onQueue, onPress, shellStyle, children }) {
  const { t } = useI18n();
  const rootRef = useRef(null);
  const skipRef = useRef(onSkip);
  const queueRef = useRef(onQueue);
  const pressRef = useRef(onPress);
  skipRef.current = onSkip;
  queueRef.current = onQueue;
  pressRef.current = onPress;
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [menu, setMenu] = useState(false);
  const suppress = useRef(false);
  const reveal = revealFor(offset, skipped, queued, {
    on: t("gig.on"),
    off: t("gig.off"),
    undo: t("gig.undo"),
    next: t("gig.playNext"),
  });

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const g = { id: null, x: 0, y: 0, dx: 0, locked: "", buzzed: false, timer: null };
    const clearTimer = () => {
      if (g.timer) { clearTimeout(g.timer); g.timer = null; }
    };
    const buzz = () => { hapticTap(); };
    const down = (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      const node = e.target && e.target.nodeType === 3 ? e.target.parentElement : e.target;
      const tag = node && node.closest ? node.closest("button, a, input, textarea") : null;
      if (tag) return;
      if (!rowGestureAllowed(e.clientX)) return;
      g.id = e.pointerId;
      g.x = e.clientX;
      g.y = e.clientY;
      g.dx = 0;
      g.locked = "";
      g.buzzed = false;
      clearTimer();
      setMenu(false);
      g.timer = setTimeout(() => {
        if (g.id == null || g.locked) return;
        suppress.current = true;
        setTimeout(() => { suppress.current = false; }, 450);
        setMenu(true);
        buzz();
      }, 520);
    };
    const move = (e) => {
      if (g.id !== e.pointerId) return;
      const dx = e.clientX - g.x;
      const dy = e.clientY - g.y;
      if (!g.locked) {
        const kind = classifyDrag(dx, dy);
        if (!kind) return;
        g.locked = kind;
        clearTimer();
        if (kind !== "horizontal") return;
        setMenu(false);
        try { root.setPointerCapture(e.pointerId); } catch (_) {}
        setDragging(true);
      }
      if (g.locked !== "horizontal") return;
      if (e.cancelable) e.preventDefault();
      g.dx = dx;
      setOffset(dx);
      const intent = swipeIntent(dx, root.offsetWidth || 0);
      if (intent && !g.buzzed) { g.buzzed = true; buzz(); }
      else if (!intent) g.buzzed = false;
    };
    const up = (e) => {
      if (g.id !== e.pointerId) return;
      clearTimer();
      const locked = g.locked;
      const dx = g.dx;
      const width = root.offsetWidth || 0;
      g.id = null;
      g.locked = "";
      g.dx = 0;
      if (locked) {
        suppress.current = true;
        setTimeout(() => { suppress.current = false; }, 450);
      }
      setDragging(false);
      setOffset(0);
      if (locked === "horizontal") {
        const intent = swipeIntent(dx, width);
        if (intent === "skip") skipRef.current();
        else if (intent === "next") queueRef.current();
      }
    };
    const onClickCapture = (e) => {
      if (!suppress.current) return;
      suppress.current = false;
      e.preventDefault();
      e.stopPropagation();
    };
    const touchMove = (e) => {
      if (g.locked === "horizontal" && e.cancelable) e.preventDefault();
    };
    root.addEventListener("pointerdown", down);
    root.addEventListener("pointermove", move, { passive: false });
    root.addEventListener("pointerup", up);
    root.addEventListener("pointercancel", up);
    root.addEventListener("touchmove", touchMove, { passive: false });
    root.addEventListener("click", onClickCapture, true);
    return () => {
      clearTimer();
      root.removeEventListener("pointerdown", down);
      root.removeEventListener("pointermove", move);
      root.removeEventListener("pointerup", up);
      root.removeEventListener("pointercancel", up);
      root.removeEventListener("touchmove", touchMove);
      root.removeEventListener("click", onClickCapture, true);
    };
  }, []);

  return (
    <div
      ref={rootRef}
      data-gig-row={label || ""}
      data-skipped={skipped ? "1" : "0"}
      data-queued={queued ? "1" : "0"}
      data-reveal={reveal ? reveal.label : ""}
      style={{
        position: "relative", overflow: "hidden",
        borderRadius: shellStyle.borderRadius || 7,
        touchAction: "pan-y",
        userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none",
      }}
    >
      <div aria-hidden="true" style={{
        position: "absolute", inset: 0, display: "flex", alignItems: "center",
        justifyContent: reveal && reveal.tone === "teal" ? "flex-start" : "flex-end",
        padding: "0 16px",
        background: reveal ? REVEAL_BG[reveal.tone] : "transparent",
        color: "#f4f7f6", fontWeight: 800, fontSize: 14, letterSpacing: "0.04em",
        pointerEvents: "none", whiteSpace: "nowrap",
      }}>{reveal ? reveal.label : ""}</div>
      <div
        onClick={() => { if (menu) { setMenu(false); return; } pressRef.current(); }}
        style={{
          ...shellStyle,
          position: "relative",
          transform: "translate3d(" + offset + "px,0,0)",
          transition: dragging ? "none" : "transform .18s ease",
          touchAction: "pan-y",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0, opacity }}>
          {children}
        </div>
        {menu && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            style={{ position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)", display: "flex", gap: 6, zIndex: 4 }}
          >
            <button type="button" onClick={() => { setMenu(false); skipRef.current(); }} style={menuBtn(skipped)}>
              {skipped ? t("gig.on") : t("gig.off")}
            </button>
            <button type="button" onClick={() => { setMenu(false); queueRef.current(); }} style={menuBtn(queued)}>
              {queued ? t("gig.undo") : t("gig.playNext")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function GigMode({ playlist, songsInSet, setCounts, setDurations, setDrummers, activeSet, onSetChange, theme, toggleTheme, onClose, canEdit, onRefresh }) {
  const { t, lang } = useI18n();
  useSwipeBack(onClose);
  const [currentSongId, setCurrentSongId] = useState(null);
  const [gigLyricsId, setGigLyricsId] = useState(null);
  const [gigNotesId, setGigNotesId] = useState(null);
  const [chartSongId, setChartSongId] = useState(null);
  const [prefs, togglePref] = useViewPrefs();
  const narrow = useIsNarrow();
  const [headOpen, setHeadOpen] = useState(false);
  const showExtra = !narrow || headOpen;
  const [skipped, setSkipped] = useState(() => readSkipped(playlist?.id));
  const [playNextId, setPlayNextId] = useState(() => readPlayNext(playlist?.id));
  const [showHint, setShowHint] = useState(() => {
    try { return localStorage.getItem(HINT_KEY) !== "1"; }
    catch (_) { return true; }
  });
  const [editSong, setEditSong] = useState(null);
  const [editNotes, setEditNotes] = useState("");
  const [editSaving, setEditSaving] = useState(false);
  const [bpmOverride, setBpmOverride] = useState({});
  const [meterOverride, setMeterOverride] = useState({});
  const listRef = useRef(null);
  const nowRef = useRef(null);
  const pedalRef = useRef({ nextSong: null, prevSong: null, selectSong: () => {} });
  const screenOn = useWakeLock(true);
  const offline = useOffline();
  const multiDrummer = multiDrummerUi();

  useEffect(() => {
    try { sessionStorage.setItem(skipStorageKey(playlist.id), JSON.stringify(skipped)); } catch (_) {}
  }, [skipped, playlist.id]);

  useEffect(() => {
    try {
      const key = playNextStorageKey(playlist.id);
      const raw = serializePlayNext(playNextId);
      if (!raw) sessionStorage.removeItem(key);
      else sessionStorage.setItem(key, raw);
    } catch (_) {}
  }, [playNextId, playlist.id]);

  useEffect(() => {
    if (playNextId == null || currentSongId == null) return;
    if (String(playNextId) === String(currentSongId)) setPlayNextId(null);
  }, [playNextId, currentSongId]);

  const playheadKey = String(activeSet || "") + "\0" + String(currentSongId || "");
  const playheadRef = useRef(playheadKey);
  useEffect(() => {
    const prev = playheadRef.current;
    playheadRef.current = playheadKey;
    setChartSongId(cur => chartIdAfterPlayheadChange(cur, prev, playheadKey));
  }, [playheadKey]);

  useEffect(() => {
    if (!currentSongId) return;
    const list = listRef.current;
    const el = nowRef.current;
    if (!list || !el) return;
    const pin = () => {
      const top = list.getBoundingClientRect().top;
      const y = el.getBoundingClientRect().top;
      list.scrollTo({ top: list.scrollTop + (y - top) - 6, behavior: "smooth" });
    };
    const id = requestAnimationFrame(() => requestAnimationFrame(pin));
    return () => cancelAnimationFrame(id);
  }, [currentSongId]);

  useEffect(() => {
    let lastAt = Number.NEGATIVE_INFINITY;
    const clock = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
    const onKeyDown = (e) => {
      const decision = pedalKeyDecision({
        key: e.key,
        code: e.code,
        repeat: !!e.repeat,
        typing: isPedalTypingTarget(e.target),
        altKey: !!e.altKey,
        ctrlKey: !!e.ctrlKey,
        metaKey: !!e.metaKey,
        now: clock(),
        lastAt,
      });
      if (!decision.prevent) return;
      if (e.cancelable) e.preventDefault();
      e.stopPropagation();
      if (!decision.step) return;
      lastAt = decision.lastAt;
      const song = decision.direction === "back" ? pedalRef.current.prevSong : pedalRef.current.nextSong;
      pedalRef.current.selectSong(song);
    };
    const onKeyUp = (e) => {
      if (!pedalShouldSwallow({
        key: e.key,
        code: e.code,
        typing: isPedalTypingTarget(e.target),
        altKey: !!e.altKey,
        ctrlKey: !!e.ctrlKey,
        metaKey: !!e.metaKey,
      })) return;
      if (e.cancelable) e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp, true);
    };
  }, []);

  const skipSet = new Set(skipped);
  const isSkipped = (song) => skipSet.has(song.ps_id);
  const toggleSkip = (song, e) => {
    if (e) e.stopPropagation();
    const id = song.ps_id;
    setSkipped(list => toggleSkipped(list, id));
    if (currentSongId === id) setCurrentSongId(null);
  };
  const toggleQueue = (song) => {
    setPlayNextId(curr => togglePlayNext(curr, song.ps_id));
  };
  const dismissHint = () => {
    setShowHint(false);
    try { localStorage.setItem(HINT_KEY, "1"); } catch (_) {}
  };

  const lastRegular = [...REGULAR_SETS].reverse().find(s => (setCounts[s] || 0) > 0) || "Set 1";
  const encoreCount = setCounts["Zugaben"] || 0;
  const viewSet = activeSet === "Zugaben" ? lastRegular : activeSet;
  const gigTabs = REGULAR_SETS.filter(s => (setCounts[s] || 0) > 0 || s === "Set 1");

  const pickSong = (song) => {
    if (isSkipped(song)) return;
    const isCurrent = currentSongId === song.ps_id;
    if (isCurrent) {
      setCurrentSongId(null);
      return;
    }
    setCurrentSongId(song.ps_id);
  };

  const selectSong = (song) => {
    if (!song || isSkipped(song)) return;
    hapticTap();
    setCurrentSongId(song.ps_id);
  };

  const switchSet = (set) => {
    onSetChange(set);
    setCurrentSongId(null);
  };

  const openNotesEdit = (song, e) => {
    if (e) e.stopPropagation();
    setChartSongId(null);
    setEditSong(song);
    setEditNotes(songNotes(song));
  };
  const toggleChart = (song) => {
    if (!song) return;
    setChartSongId(cur => chartIdAfterToggle(cur, song.ps_id));
  };
  const toggleDisplay = (key) => {
    if (key === "chart" || key === "chartPopup") setChartSongId(null);
    togglePref(key);
  };

  const saveNotes = async () => {
    if (!editSong) return;
    setEditSaving(true);
    try {
      await sb.update("songs", { specialties: packSpecialties(editNotes, songChart(editSong)) }, "id=eq." + editSong.id);
      if (onRefresh) await onRefresh();
      setEditSong(null);
    } catch (_) {}
    setEditSaving(false);
  };

  const orderedSongs = orderWithPlayNext(songsInSet, currentSongId, playNextId, skipped);
  const live = orderedSongs.filter(s => !skipSet.has(s.ps_id));
  const current = live.find(s => s.ps_id === currentSongId) || null;
  const currentLiveIdx = current ? live.findIndex(s => s.ps_id === current.ps_id) : -1;
  const nextSong = pedalNeighbor(live, currentSongId, "forward");
  const prevSong = pedalNeighbor(live, currentSongId, "back");
  pedalRef.current.nextSong = nextSong;
  pedalRef.current.prevSong = prevSong;
  pedalRef.current.selectSong = selectSong;
  const nextChart = nextSong ? songChart(nextSong) : null;
  const nextChartText = nextChart && hasChart(nextChart) ? chartSummary(nextChart) : "";
  const bpmNow = current && current.bpm > 0 ? current.bpm : 0;
  const bpmNext = nextSong && nextSong.bpm > 0 ? nextSong.bpm : 0;
  const bpmDelta = bpmNow && bpmNext && bpmNow !== bpmNext ? bpmNext - bpmNow : 0;

  const showDock = !!(current || nextSong);
  const showClickDock = !!(current && prefs.click && current.bpm > 0);

  let encoreStarted = false;

  return (
    <div style={{ position: "fixed", inset: 0, background: C.bg, zIndex: 200, display: "flex", flexDirection: "column", overflow: "hidden", paddingTop: offline ? 34 : 0, boxSizing: "border-box" }}>
      <div style={{ background: C.bgCard, flexShrink: 0 }}>
        <div style={{ padding: narrow ? "8px 12px" : "10px 16px", display: "flex", alignItems: "center", gap: 8 }}>
          <button onClick={onClose} title={t("gig.close")} style={{ background: "transparent", border: "1px solid " + C.tealBorder, borderRadius: 8, color: C.teal, cursor: "pointer", fontSize: 26, lineHeight: 1, padding: "6px 14px", flexShrink: 0 }}>✕</button>
          <LangToggle/>
          {showExtra && (
            <button onClick={toggleTheme} title={t("common.themeShort")} style={{ background: "transparent", border: "1px solid " + C.tealBorder, borderRadius: "50%", color: C.teal, cursor: "pointer", fontSize: 18, width: 40, height: 40, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>{theme === "dark" ? "☀️" : "🌙"}</button>
          )}
          <div style={{ flex: 1, minWidth: 0, color: C.white, fontWeight: 400, fontSize: narrow ? 18 : 24, fontFamily: "'Bebas Neue',cursive", letterSpacing: "0.05em", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{playlist.name}</div>
          {screenOn && (
            <span title={t("gig.screenOn")} aria-label={t("gig.screenOn")} style={{ width: 7, height: 7, borderRadius: "50%", background: C.teal, flexShrink: 0 }} />
          )}
          {narrow && <HeadToggle open={headOpen} onClick={() => setHeadOpen(o => !o)} />}
        </div>
        <div style={{
          background: "#161a1d",
          borderTop: "1px solid " + C.tealBorder,
          borderBottom: "1px solid " + C.tealBorder,
          padding: narrow ? "8px 12px" : "8px 16px",
          display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center"
        }}>
          <div style={{ color: C.teal, fontSize: 9, fontWeight: 800, letterSpacing: "0.16em", textTransform: "uppercase", marginRight: 4 }}>{t("common.sets")}</div>
          {gigTabs.map(set => {
            const n = setCounts[set] || 0;
            const isLast = set === lastRegular && encoreCount > 0;
            const dur = setDurations && setDurations[set] ? " · " + fmtDuration(setDurations[set]) : "";
            const drum = multiDrummer ? setDrummerName(setDrummers, playlist.id, set) : "";
            const head = drum ? `${set} · ${drum}` : set;
            const label = isLast ? `${head} (${n}+${encoreCount}${dur})` : `${head} (${n}${dur})`;
            return (
              <button key={set} onClick={() => switchSet(set)} style={{
                background: viewSet === set ? C.teal : "transparent",
                color: viewSet === set ? "#000" : C.gray,
                border: "1px solid " + (viewSet === set ? C.teal : C.grayDim),
                borderRadius: 4, padding: "6px 14px", fontSize: 12, fontWeight: 700,
                letterSpacing: "0.06em", textTransform: "uppercase", cursor: "pointer", fontFamily: "inherit"
              }}>{label}</button>
            );
          })}
          {!showExtra && <ChartPopupToggle dock on={!!prefs.chartPopup} onClick={() => toggleDisplay("chartPopup")} />}
        </div>
        {showExtra && (
          <div style={{ padding: narrow ? "8px 12px 10px" : "8px 16px 10px", background: "#161a1d", borderBottom: "1px solid #151515" }}>
            <div style={{ color: C.grayDim, fontSize: 9, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", marginBottom: 6 }}>{t("common.display")}</div>
            <ViewPrefBar prefs={prefs} toggle={toggleDisplay} showDrummer={multiDrummer} showChartPopup />
          </div>
        )}
      </div>
      <div ref={listRef} style={{ flex: 1, overflowY: "auto", padding: "10px 14px", display: "flex", flexDirection: "column", gap: 5, paddingBottom: showDock ? (showClickDock ? 180 : 140) : 10 }}>
        {showHint && (
          <button type="button" onClick={dismissHint} style={{
            background: C.tealDim, border: "1px solid " + C.tealBorder, color: C.teal,
            borderRadius: 8, padding: "8px 10px", fontSize: 12, fontWeight: 700,
            textAlign: "left", cursor: "pointer", fontFamily: "inherit", lineHeight: 1.35,
          }}>{t("gig.swipeHint")}</button>
        )}
        {orderedSongs.map((song, i) => {
          const skippedRow = isSkipped(song);
          const isEncore = song.set_name === "Zugaben" || song.isEncore;
          const showEncoreHead = isEncore && !encoreStarted;
          if (isEncore) encoreStarted = true;
          const isCurrent = !skippedRow && currentSongId === song.ps_id;
          const currentLiveIdxRow = live.findIndex(s => s.ps_id === currentSongId);
          const thisLiveIdx = live.findIndex(s => s.ps_id === song.ps_id);
          const isNext = !skippedRow && currentSongId && !isCurrent && thisLiveIdx === currentLiveIdxRow + 1;
          const isQueued = playNextId != null && String(playNextId) === String(song.ps_id);
          const opacity = skippedRow ? 0.38 : !currentSongId ? 1 : isCurrent ? 1 : isNext ? 0.75 : 0.35;
          const notes = songNotes(song);
          const chart = songChart(song);
          const chartBtn = !skippedRow && showChartButton(prefs, hasChart(chart));
          const chartOpen = chartBtn && chartSongId != null && String(chartSongId) === String(song.ps_id);
          const notesOpen = !skippedRow && prefs.notes && gigNotesId === song.ps_id;
          const lyricsOpen = !skippedRow && prefs.lyrics && gigLyricsId === song.ps_id;
          const foldOpen = (notesOpen && notes) || (lyricsOpen && song.lyrics);
          const preview = (prefs.notes && !notesOpen && notes) ? firstNoteLine(notes) : "";
          const origAt = songsInSet.findIndex(s => s.ps_id === song.ps_id);
          const at = origAt >= 0 ? origAt : i;
          const encoreIdx = songsInSet.slice(0, at + 1).filter(s => s.set_name === "Zugaben" || s.isEncore).length;
          const setNum = songsInSet.slice(0, at + 1).filter(s => s.set_name !== "Zugaben" && !s.isEncore).length;
          const shellStyle = {
            background: skippedRow ? "#161a1d" : isNext ? C.bgNext : C.bg,
            border: "2px solid " + (skippedRow ? "#3a454b" : isNext ? C.borderNext : C.borderSong),
            borderRadius: foldOpen ? "7px 7px 0 0" : 7,
            padding: narrow ? "8px 10px" : "9px 12px",
            cursor: skippedRow ? "default" : "pointer",
          };
          return (
            <div key={song.ps_id || song.id} ref={isCurrent ? nowRef : null} style={{ display: "flex", flexDirection: "column" }}>
              {showEncoreHead && (
                <div style={{
                  margin: "10px 4px 6px",
                  padding: "8px 4px 6px",
                  borderTop: "2px solid " + C.tealBorder,
                  color: C.teal,
                  fontFamily: "'Bebas Neue',cursive",
                  fontSize: 18,
                  letterSpacing: "0.14em",
                  textAlign: "center"
                }}>{t("set.encoreMark")}{multiDrummer && setDrummerName(setDrummers, playlist.id, "Zugaben") ? " · " + setDrummerName(setDrummers, playlist.id, "Zugaben") : ""} ●</div>
              )}
              {isCurrent ? (
                <GigNowCard
                  song={song}
                  notes={notes}
                  chart={chart}
                  prefs={prefs}
                  narrow={narrow}
                  lyricsOpen={lyricsOpen}
                  canEdit={canEdit}
                  onPick={() => pickSong(song)}
                  onLyrics={() => setGigLyricsId(id => id === song.ps_id ? null : song.ps_id)}
                  onEdit={(e) => openNotesEdit(song, e)}
                  onSkip={(e) => toggleSkip(song, e)}
                  chartOpen={chartOpen}
                  onChart={() => toggleChart(song)}
                />
              ) : (
                <SwipeSongRow
                  label={song.title}
                  skipped={skippedRow}
                  queued={isQueued}
                  opacity={opacity}
                  onSkip={() => toggleSkip(song)}
                  onQueue={() => toggleQueue(song)}
                  onPress={() => pickSong(song)}
                  shellStyle={shellStyle}
                >
                  <div style={{ width: 26, textAlign: "center", flexShrink: 0 }}>
                    {skippedRow
                      ? <div style={{ color: C.grayDim, fontSize: 11, letterSpacing: ".04em" }}>⊘</div>
                      : isNext && !isQueued
                        ? <div style={{ color: C.textMute, fontSize: 10, letterSpacing: ".04em" }}>NEXT</div>
                        : <div style={{ color: C.grayDim, fontSize: 13, fontFamily: "'Space Mono',monospace" }}>{isEncore ? encoreIdx : setNum}</div>}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{
                      color: skippedRow ? C.grayDim : C.textDim,
                      fontFamily: "'Raleway',sans-serif", fontWeight: 700,
                      fontSize: narrow ? 17 : (isNext ? 19 : 21),
                      lineHeight: 1.2,
                      display: "-webkit-box",
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: "vertical",
                      overflow: "hidden",
                      wordBreak: "break-word",
                      textDecoration: skippedRow ? "line-through" : "none"
                    }}>{song.title}</div>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 2, minWidth: 0 }}>
                      {isQueued && (
                        <span style={{
                          flexShrink: 0, color: C.teal, background: C.tealDim,
                          border: "1px solid " + C.tealBorder, borderRadius: 4,
                          padding: "1px 5px", fontSize: 10, fontWeight: 800,
                          letterSpacing: "0.04em",
                        }}>{t("gig.queued")}</span>
                      )}
                      <div style={{ color: C.textMute, fontSize: 11, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", minWidth: 0 }}>
                        {skippedRow ? t("gig.cut") : song.artist}
                      </div>
                    </div>
                    {preview && !skippedRow && (
                      <div style={{ color: C.textMute, fontSize: 12, fontStyle: "italic", marginTop: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {preview}
                      </div>
                    )}
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                    {chartBtn && <ChartFoldButton open={chartOpen} onClick={() => toggleChart(song)} />}
                    {notes && !skippedRow && (
                      <FoldBtn on={notesOpen} title={notesOpen ? t("gig.noteClose") : t("gig.noteOpen")} icon="📝" onClick={() => setGigNotesId(id => id === song.ps_id ? null : song.ps_id)} />
                    )}
                    {prefs.lyrics && song.lyrics && !skippedRow && (
                      <FoldBtn on={lyricsOpen} title={t("common.lyrics")} icon="📓" onClick={() => setGigLyricsId(id => id === song.ps_id ? null : song.ps_id)} />
                    )}
                    {prefs.click && song.bpm > 0 && (
                      <div title={song.bpm + " BPM"} style={{
                        color: C.textMute, fontFamily: "'Space Mono',monospace",
                        fontSize: 12, fontWeight: 700, letterSpacing: "-0.03em", flexShrink: 0,
                      }}>{song.bpm}</div>
                    )}
                    {canEdit && (
                      <button onClick={(e) => openNotesEdit(song, e)} title={t("gig.editNotes")}
                        style={{ background: "transparent", border: "1px solid #333", borderRadius: 4, color: C.gray, cursor: "pointer", padding: "4px 7px", fontSize: 14 }}>✎</button>
                    )}
                  </div>
                </SwipeSongRow>
              )}
              <SongFold
                notes={prefs.notes ? notes : ""}
                lyrics={prefs.lyrics ? song.lyrics : ""}
                notesOpen={notesOpen}
                lyricsOpen={lyricsOpen}
                border={C.borderSong}
                onEditNotes={canEdit ? () => openNotesEdit(song) : undefined}
              />
            </div>
          );
        })}
      </div>
      {showDock && (
        <GigDock
          current={current ? { ...current, bpm: bpmOverride[current.id] || current.bpm, meter: meterOverride[current.id] || songMeter(current) || "4/4" } : current}
          nextSong={nextSong}
          onTapBpm={canEdit ? async (bpm) => {
            if (!current) return;
            const id = current.id;
            const prev = bpmOverride[id];
            setBpmOverride(o => ({ ...o, [id]: bpm }));
            try { await sb.update("songs", { bpm }, "id=eq." + id); if (onRefresh) onRefresh(); }
            catch (_) {
              setBpmOverride(o => {
                const next = { ...o };
                if (prev == null) delete next[id];
                else next[id] = prev;
                return next;
              });
            }
          } : undefined}
          onCycleMeter={canEdit ? async () => {
            if (!current) return;
            const id = current.id;
            const meters = ["4/4", "3/4", "6/8", "2/4", "5/4"];
            const now = meterOverride[id] || songMeter(current) || "4/4";
            const nextMeter = meters[(meters.indexOf(now) + 1) % meters.length];
            const prev = meterOverride[id];
            setMeterOverride(o => ({ ...o, [id]: nextMeter }));
            try {
              const chart = { ...songChart(current), meter: nextMeter };
              await sb.update("songs", { specialties: packSpecialties(songNotes(current), chart, songDuration(current)) }, "id=eq." + id);
              if (onRefresh) onRefresh();
            } catch (_) {
              setMeterOverride(o => {
                const next = { ...o };
                if (prev == null) delete next[id];
                else next[id] = prev;
                return next;
              });
            }
          } : undefined}
          bpmNow={bpmNow}
          bpmNext={bpmNext}
          bpmDelta={bpmDelta}
          nextChartText={prefs.chartPopup ? "" : nextChartText}
          narrow={narrow}
          showClick={showClickDock}
          onMetronome={() => hapticTap()}
          onNext={() => selectSong(nextSong)}
        />
      )}
      {(() => {
        const popupSong = chartSongId == null ? null : orderedSongs.find(s => String(s.ps_id) === String(chartSongId));
        const popupChart = popupSong ? songChart(popupSong) : null;
        if (!popupSong || isSkipped(popupSong) || !showChartButton(prefs, hasChart(popupChart))) return null;
        return <ChartPopup song={popupSong} chart={popupChart} onClose={() => setChartSongId(null)} />;
      })()}
      {editSong && (
        <Modal title={t("gig.notesTitle", { title: editSong.title })} onClose={() => setEditSong(null)}>
          {/* Notizen only. Der Chart-Editor und der Ablauf-Import sitzen im Song-Dialog. */}
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <Field value={editNotes} onChange={setEditNotes} rows={8} placeholder={t("common.exampleNotes")} />
            <Btn full disabled={editSaving} onClick={saveNotes}>{editSaving ? t("common.saving") : t("common.save")}</Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}

export { GigMode };
