import { useEffect, useState } from "react";
import { createWakeController } from "./wakeSession";

/**
 * Gemeinsame Session für Gig, Übersicht und Share.
 * Der Zähler übersteht React StrictMode: der erste Cleanup gibt das
 * Lock erst im nächsten Tick frei, der zweite Mount behält es.
 */
let session = null;
let holds = 0;
let dropTimer = null;
const listeners = new Set();

function ensureSession() {
  if (!session) {
    session = createWakeController({
      onStatus(snap) {
        listeners.forEach((fn) => {
          try { fn(snap); } catch (_) {}
        });
      },
    });
  }
  return session;
}

/** Im Klick auf Gig aufrufen, damit iOS play() und wakeLock in der Geste starten. */
export function primeWakeLock() {
  const ctrl = ensureSession();
  ctrl.watch();
  ctrl.acquire({ gesture: true });
  clearTimeout(dropTimer);
  dropTimer = setTimeout(() => {
    if (holds === 0 && session) {
      session.release();
      session = null;
    }
  }, 5000);
}

/** Hält den Bildschirm an, solange die Ansicht offen ist (Gig + Share). */
export function useWakeLock(active = true) {
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (!active) {
      setHeld(false);
      return undefined;
    }
    const ctrl = ensureSession();
    holds += 1;
    clearTimeout(dropTimer);
    dropTimer = null;
    let alive = true;
    const onStatus = (snap) => {
      if (alive) setHeld(!!(snap && snap.held));
    };
    listeners.add(onStatus);
    ctrl.watch();
    ctrl.acquire({ gesture: false }).then((snap) => {
      if (alive) setHeld(!!(snap && snap.held));
    });
    return () => {
      alive = false;
      listeners.delete(onStatus);
      holds -= 1;
      queueMicrotask(() => {
        if (holds > 0 || !session) return;
        session.release();
        session = null;
      });
    };
  }, [active]);
  return held;
}
