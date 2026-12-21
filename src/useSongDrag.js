import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { dropPosition, gapOnSlot, samePlace } from "./songDrag";
import { hapticTap } from "./haptics";

const EDGE = 64;
const ARM = 6;
const COMMIT = 8;

function scrollStep(distance) {
  const t = Math.min(1, Math.max(0, distance) / EDGE);
  return Math.max(3, Math.ceil(t * 14));
}

function gapsEqual(a, b) {
  if (a === b) return true;
  if (!a || !b) return false;
  return a.set === b.set && a.gap === b.gap;
}

function readGap(x, y) {
  const el = document.elementFromPoint(x, y);
  if (!el || !el.closest) return null;
  const slot = el.closest("[data-song-slot]");
  if (slot) {
    const set = slot.getAttribute("data-song-slot");
    const index = parseInt(slot.getAttribute("data-slot-index"), 10);
    if (!set || Number.isNaN(index)) return null;
    return { set, gap: gapOnSlot(index, y, slot.getBoundingClientRect()) };
  }
  const end = el.closest("[data-drop-end]");
  if (end) {
    const set = end.getAttribute("data-drop-end");
    const len = parseInt(end.getAttribute("data-len"), 10);
    if (!set || Number.isNaN(len)) return null;
    return { set, gap: len };
  }
  if (el.closest("[data-set-head]")) return null;
  const card = el.closest("[data-set-card]");
  if (!card) return null;
  const set = card.getAttribute("data-set-card");
  if (!set) return null;
  const slots = [...card.querySelectorAll("[data-song-slot]")];
  for (const s of slots) {
    const index = parseInt(s.getAttribute("data-slot-index"), 10);
    if (Number.isNaN(index)) continue;
    const rect = s.getBoundingClientRect();
    if (y < rect.top + rect.height / 2) return { set, gap: index };
  }
  if (slots.length) {
    const last = parseInt(slots[slots.length - 1].getAttribute("data-slot-index"), 10);
    if (!Number.isNaN(last)) return { set, gap: last + 1 };
  }
  const endEl = card.querySelector("[data-drop-end]");
  const len = endEl ? parseInt(endEl.getAttribute("data-len"), 10) : 0;
  return { set, gap: Number.isNaN(len) ? 0 : len };
}

function autoScroll(x, y) {
  const vh = window.innerHeight;
  const vw = window.innerWidth;
  const headRaw = getComputedStyle(document.documentElement).getPropertyValue("--sf-head");
  const head = parseFloat(headRaw) || 0;
  const topLimit = Math.max(EDGE, head + 20);
  const probeX = Math.min(vw - 2, Math.max(2, x));
  const probeY = Math.min(vh - 2, Math.max(2, y));
  let node = document.elementFromPoint(probeX, probeY);
  let nested = false;
  while (node && node !== document.body && node !== document.documentElement) {
    if (node.scrollHeight > node.clientHeight + 8) {
      const oy = getComputedStyle(node).overflowY;
      if (oy === "auto" || oy === "scroll" || oy === "overlay") {
        const r = node.getBoundingClientRect();
        if (y < r.top + EDGE && node.scrollTop > 0) {
          node.scrollTop -= scrollStep(r.top + EDGE - y);
          nested = true;
        } else if (y > r.bottom - EDGE && node.scrollTop + node.clientHeight < node.scrollHeight - 1) {
          node.scrollTop += scrollStep(y - (r.bottom - EDGE));
          nested = true;
        }
        break;
      }
    }
    node = node.parentElement;
  }
  if (nested) return;
  if (y < topLimit) window.scrollBy(0, -scrollStep(topLimit - y));
  else if (y > vh - EDGE) window.scrollBy(0, scrollStep(y - (vh - EDGE)));
}

function swallowNextClick() {
  const stop = (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    window.removeEventListener("click", stop, true);
  };
  window.addEventListener("click", stop, true);
  window.setTimeout(() => window.removeEventListener("click", stop, true), 700);
}

/** Pointer drag for mouse and touch. Listeners attach immediately, so a fast
 * finger-up is not lost waiting on a React effect. HTML5 drag is not used.
 */
export function useSongDrag({ enabled, onDrop }) {
  const [drag, setDrag] = useState(null);
  const [over, setOver] = useState(null);
  const ghostRef = useRef(null);
  const session = useRef(null);
  const onDropRef = useRef(onDrop);
  const enabledRef = useRef(enabled);
  onDropRef.current = onDrop;
  enabledRef.current = enabled;

  const placeGhost = (x, y) => {
    const node = ghostRef.current;
    if (!node) return;
    node.style.transform = "translate3d(" + Math.round(x) + "px, " + Math.round(y) + "px, 0) translate(-50%, calc(-100% - 22px))";
  };

  const publishGap = (x, y) => {
    const s = session.current;
    if (!s) return;
    const next = readGap(x, y);
    if (gapsEqual(s.over, next)) return;
    s.over = next;
    setOver(next);
  };

  const closeSession = (commit) => {
    const s = session.current;
    if (!s) return;
    session.current = null;
    if (s.raf) cancelAnimationFrame(s.raf);
    if (s.cleanup) s.cleanup();
    const target = s.over;
    setDrag(null);
    setOver(null);
    swallowNextClick();
    if (!commit || !target) return;
    const fromIndex = s.fromSet === target.set ? s.fromIndex : -1;
    if (samePlace(target.gap, fromIndex)) return;
    onDropRef.current(s.payload, target.set, dropPosition(target.gap, fromIndex));
  };

  const loop = () => {
    const s = session.current;
    if (!s) return;
    autoScroll(s.x, s.y);
    placeGhost(s.x, s.y);
    publishGap(s.x, s.y);
    s.raf = requestAnimationFrame(loop);
  };

  const openSession = (payload, fromIndex, e) => {
    if (session.current || !enabledRef.current) return;
    if (e.cancelable) e.preventDefault();
    const pointerId = e.pointerId;
    const song = payload.song || {};
    const prevUserSelect = document.body.style.userSelect;
    document.body.style.userSelect = "none";
    const current = {
      pointerId,
      payload,
      fromSet: payload.kind === "set" ? song.set_name : null,
      fromIndex: payload.kind === "set" ? fromIndex : -1,
      originX: e.clientX,
      originY: e.clientY,
      x: e.clientX,
      y: e.clientY,
      over: null,
      raf: 0,
      cleanup: null,
    };
    session.current = current;
    const move = (ev) => {
      if (ev.pointerId !== pointerId || session.current !== current) return;
      if (ev.cancelable) ev.preventDefault();
      current.x = ev.clientX;
      current.y = ev.clientY;
      placeGhost(ev.clientX, ev.clientY);
      publishGap(ev.clientX, ev.clientY);
    };
    const up = (ev) => {
      if (ev.pointerId !== pointerId || session.current !== current) return;
      current.x = ev.clientX;
      current.y = ev.clientY;
      publishGap(ev.clientX, ev.clientY);
      const moved = Math.hypot(current.x - current.originX, current.y - current.originY) >= COMMIT;
      closeSession(moved);
    };
    const cancel = (ev) => {
      if (ev.pointerId !== pointerId || session.current !== current) return;
      closeSession(false);
    };
    window.addEventListener("pointermove", move, { passive: false });
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    current.cleanup = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      document.body.style.userSelect = prevUserSelect;
    };
    setDrag({
      id: payload.kind === "pool" ? "pool-" + song.id : song.ps_id,
      title: song.title || "",
      artist: song.artist || "",
    });
    setOver(null);
    current.raf = requestAnimationFrame(loop);
    hapticTap();
  };

  const startHandle = (payload, fromIndex) => (e) => {
    if (!enabledRef.current || session.current) return;
    if (e.button != null && e.button !== 0) return;
    e.stopPropagation();
    openSession(payload, fromIndex, e);
  };

  const startMouse = (payload, fromIndex) => (e) => {
    if (!enabledRef.current || session.current) return;
    if (e.pointerType && e.pointerType !== "mouse") return;
    if (e.button !== 0) return;
    const target = e.target;
    if (target && target.closest && target.closest("button, a, input, select, textarea, label, [data-drag-handle], [data-nodrag]")) return;
    const pointerId = e.pointerId;
    const originX = e.clientX;
    const originY = e.clientY;
    const move = (ev) => {
      if (ev.pointerId !== pointerId) return;
      if (session.current) return;
      if (Math.hypot(ev.clientX - originX, ev.clientY - originY) < ARM) return;
      detach();
      openSession(payload, fromIndex, ev);
    };
    const up = (ev) => {
      if (ev.pointerId !== pointerId) return;
      detach();
    };
    const detach = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  useLayoutEffect(() => {
    const s = session.current;
    if (!s) return;
    placeGhost(s.x, s.y);
  });

  useEffect(() => () => {
    const s = session.current;
    if (!s) return;
    if (s.raf) cancelAnimationFrame(s.raf);
    if (s.cleanup) s.cleanup();
    session.current = null;
  }, []);

  return { drag, over, ghostRef, startHandle, startMouse };
}
