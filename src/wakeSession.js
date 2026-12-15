/**
 * Hält den Bildschirm an.
 *
 * Reihenfolge:
 * 1. Capacitor KeepAwake, wenn die App in der nativen Hülle läuft.
 * 2. Screen Wake Lock API. iOS gibt das Lock ab, sobald die App in den
 *    Hintergrund geht, der Bildschirm sperrt oder der Tab wechselt.
 *    Deshalb bei visibilitychange, focus und pageshow neu anfordern.
 * 3. Sonst ein stummes, unsichtbares, gelooptes Video (NoSleep).
 *    play() muss aus einer Nutzer-Geste kommen, z. B. Tippen auf Gig.
 *
 * Low Power Mode auf dem iPhone kann beides ignorieren.
 */

const FAST_RELEASE_MS = 1000;
const SILENT_MP4 = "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ZWFkPTEwIHJjPWNyZiBtYnRyZWU9MSBjcmY9MjMuMCBxY29tcD0wLjYwIHFwbWluPTAgcXBtYXg9NjkgcXBzdGVwPTQgaXBfcmF0aW89MS40MCBhcT0xOjEuMjAAgAAAAAxliIQEs5yYoAA4o4ABGCAHARggBwEYIAcBGCAHARggBwAAAAdBmjgJZzqAARggBwEYIAcBGCAHARggBwAAAAdBmlQCWc6gARggBwEYIAcBGCAHARggBwAAAAZBmmASznUBGCAHARggBwEYIAcBGCAHARggBwAAAAZBmoASznUBGCAHARggBwEYIAcBGCAHAAAABkGaoBLOdQEYIAcBGCAHARggBwEYIAcAAAAGQZrAEs51ARggBwEYIAcBGCAHARggBwEYIAcAAAAGQZrgEs51ARggBwEYIAcBGCAHARggBwAAAAZBmwASznUBGCAHARggBwEYIAcBGCAHAAAABkGbIBLOdQEYIAcBGCAHARggBwEYIAcBGCAHAAAAD2WIggFc5///w9FAAFC34AEYIAcBGCAHARggBwEYIAcAAAAHQZo4CWc6gAEYIAcBGCAHARggBwEYIAcAAAAHQZpUAlnOoAEYIAcBGCAHARggBwEYIAcAAAAGQZpgEs51ARggBwEYIAcBGCAHARggBwEYIAcAAAAGQZqAEs51ARggBwEYIAcBGCAHARggBwAAAAZBmqASznUBGCAHARggBwEYIAcBGCAHAAAABkGawBLOdQEYIAcBGCAHARggBwEYIAcBGCAHAAAABkGa4BLOdQEYIAcBGCAHARggBwEYIAcAAAAGQZsAEc51ARggBwEYIAcBGCAHARggBwAAAAZBmyAQznUBGCAHARggBwEYIAcBGCAH";

let silentUrl = "";

function silentWakeUrl() {
  if (silentUrl) return silentUrl;
  const dataUrl = "data:video/mp4;base64," + SILENT_MP4;
  try {
    if (typeof atob !== "function" || typeof Blob === "undefined" || typeof URL === "undefined" || typeof URL.createObjectURL !== "function") {
      silentUrl = dataUrl;
      return silentUrl;
    }
    const bin = atob(SILENT_MP4);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    silentUrl = URL.createObjectURL(new Blob([bytes], { type: "video/mp4" }));
    return silentUrl;
  } catch (_) {
    silentUrl = dataUrl;
    return silentUrl;
  }
}

export function isCapacitorNative(win) {
  const target = win || (typeof window !== "undefined" ? window : undefined);
  const cap = target && target.Capacitor;
  if (!cap) return false;
  try {
    if (typeof cap.isNativePlatform === "function") return !!cap.isNativePlatform();
    if (typeof cap.getPlatform === "function") return cap.getPlatform() !== "web";
  } catch (_) {
    return false;
  }
  return false;
}

async function loadKeepAwakePlugin() {
  try {
    const mod = await import("@capacitor-community/keep-awake");
    return mod && mod.KeepAwake ? mod.KeepAwake : null;
  } catch (_) {
    return null;
  }
}

export function createSilentWakeVideo(doc) {
  const video = doc.createElement("video");
  video.setAttribute("playsinline", "");
  video.setAttribute("webkit-playsinline", "");
  video.setAttribute("muted", "");
  video.setAttribute("loop", "");
  video.setAttribute("aria-hidden", "true");
  video.muted = true;
  video.defaultMuted = true;
  video.volume = 0;
  video.loop = true;
  video.playsInline = true;
  video.controls = false;
  video.preload = "auto";
  try { video.disableRemotePlayback = true; } catch (_) {}
  video.tabIndex = -1;
  const style = video.style;
  style.position = "fixed";
  style.top = "0";
  style.left = "0";
  style.width = "2px";
  style.height = "2px";
  style.opacity = "0.01";
  style.pointerEvents = "none";
  style.zIndex = "250";
  const parent = doc.body || doc.documentElement;
  if (parent && typeof parent.appendChild === "function") parent.appendChild(video);
  video.src = silentWakeUrl();
  return video;
}

function browserEnv() {
  return {
    navigator: typeof navigator !== "undefined" ? navigator : undefined,
    document: typeof document !== "undefined" ? document : undefined,
    window: typeof window !== "undefined" ? window : undefined,
  };
}

export function createWakeController(overrides = {}) {
  const base = browserEnv();
  const deps = {
    navigator: overrides.navigator !== undefined ? overrides.navigator : base.navigator,
    document: overrides.document !== undefined ? overrides.document : base.document,
    window: overrides.window !== undefined ? overrides.window : base.window,
    isNative: overrides.isNative || (() => isCapacitorNative(overrides.window !== undefined ? overrides.window : base.window)),
    loadKeepAwake: overrides.loadKeepAwake || loadKeepAwakePlugin,
    createVideo: overrides.createVideo || createSilentWakeVideo,
    now: overrides.now || (() => Date.now()),
    defer: overrides.defer || ((fn) => {
      if (typeof queueMicrotask === "function") queueMicrotask(fn);
      else setTimeout(fn, 0);
    }),
    onStatus: overrides.onStatus || (() => {}),
  };

  const state = {
    want: false,
    releasing: false,
    mode: "off",
    sentinel: null,
    apiPromise: null,
    plugin: null,
    nativeFailed: false,
    video: null,
    videoPromise: null,
    videoFailed: false,
    forceVideo: false,
    gesture: false,
    apiAt: 0,
    watching: false,
    cleaners: [],
    settlePromise: null,
  };

  function isHidden() {
    const doc = deps.document;
    return !!(doc && doc.visibilityState && doc.visibilityState !== "visible");
  }

  function canUseApi() {
    const nav = deps.navigator;
    return !!(nav && nav.wakeLock && typeof nav.wakeLock.request === "function");
  }

  function nativeWanted() {
    try { return !!deps.isNative(); } catch (_) { return false; }
  }

  function isHeld() {
    if (state.mode === "native" && state.plugin) return true;
    if (state.mode === "api" && state.sentinel && !state.sentinel.released) return true;
    if (state.mode === "video" && state.video && state.video.paused === false) return true;
    return false;
  }

  function status() {
    return { want: state.want, held: isHeld(), mode: state.mode };
  }

  function emit() {
    try { deps.onStatus(status()); } catch (_) {}
  }

  function destroyVideo(video) {
    if (!video) return;
    try { video.pause(); } catch (_) {}
    try {
      if (typeof video.remove === "function") video.remove();
      else if (video.parentNode && typeof video.parentNode.removeChild === "function") video.parentNode.removeChild(video);
    } catch (_) {}
    try { video.src = ""; } catch (_) {}
  }

  function stopVideo() {
    const pending = state.videoPromise;
    state.videoPromise = null;
    const video = state.video;
    state.video = null;
    if (pending && typeof pending.catch === "function") pending.catch(() => {});
    destroyVideo(video);
  }

  function releaseSentinel(sentinel) {
    if (!sentinel || typeof sentinel.release !== "function") return;
    try {
      const result = sentinel.release();
      if (result && typeof result.catch === "function") result.catch(() => {});
    } catch (_) {}
  }

  function dropWeb() {
    const sentinel = state.sentinel;
    state.sentinel = null;
    if (state.mode === "api") state.mode = "off";
    releaseSentinel(sentinel);
    stopVideo();
  }

  function startApi() {
    if (state.forceVideo || !canUseApi() || isHidden()) return;
    if (state.apiPromise || (state.sentinel && !state.sentinel.released)) return;
    let pending = null;
    try {
      pending = deps.navigator.wakeLock.request("screen");
    } catch (_) {
      pending = null;
    }
    if (pending && typeof pending.then === "function") {
      state.apiPromise = pending.then((value) => value || null).catch(() => null);
    } else {
      state.apiPromise = Promise.resolve(pending || null);
    }
  }

  function startVideo() {
    if (isHidden()) return;
    if (state.video && state.video.paused === false) return;
    if (!state.video) {
      const doc = deps.document;
      if (!doc || typeof deps.createVideo !== "function") return;
      try { state.video = deps.createVideo(doc); } catch (_) { state.video = null; }
    }
    const video = state.video;
    if (!video || typeof video.play !== "function") return;
    try {
      const result = video.play();
      if (result && typeof result.then === "function") {
        state.videoPromise = result.then(() => "ok").catch(() => "failed");
      } else {
        state.videoPromise = Promise.resolve("ok");
      }
    } catch (_) {
      state.videoPromise = Promise.resolve("failed");
    }
  }

  function kick(opts) {
    if (!state.want || isHidden()) return;
    const gesture = !!(opts && opts.gesture) || state.gesture;
    const forceVideo = !!(opts && opts.forceVideo) || state.forceVideo;
    const preferNative = nativeWanted() && !state.nativeFailed && !(opts && opts.allowWeb);
    if (gesture) state.gesture = true;
    if (preferNative) return;
    if (!forceVideo) startApi();
    const needVideo = forceVideo || gesture || !canUseApi() || state.mode === "video";
    if (needVideo) startVideo();
  }

  async function consumeApi() {
    const pending = state.apiPromise;
    state.apiPromise = null;
    if (!pending || typeof pending.then !== "function") return null;
    try { return await pending; } catch (_) { return null; }
  }

  async function drainExtraApi() {
    const extra = await consumeApi();
    if (extra) releaseSentinel(extra);
  }

  function adopt(sentinel) {
    state.sentinel = sentinel;
    state.apiAt = deps.now();
    if (!sentinel || typeof sentinel.addEventListener !== "function") return;
    const onRelease = () => {
      if (state.sentinel === sentinel) state.sentinel = null;
      if (state.mode === "api") state.mode = "off";
      if (state.releasing || !state.want || isHidden()) {
        emit();
        return;
      }
      if (deps.now() - state.apiAt < FAST_RELEASE_MS) state.forceVideo = true;
      deps.defer(() => {
        if (state.releasing || !state.want || isHeld() || isHidden()) return;
        if (state.forceVideo && state.videoFailed) return;
        acquire({ forceVideo: !!state.forceVideo });
      });
    };
    try { sentinel.addEventListener("release", onRelease); } catch (_) {}
  }

  async function tryNative() {
    if (!nativeWanted() || state.nativeFailed) return false;
    let plugin = state.plugin;
    if (!plugin) {
      try { plugin = await deps.loadKeepAwake(); } catch (_) { plugin = null; }
    }
    if (!plugin || typeof plugin.keepAwake !== "function") {
      state.nativeFailed = true;
      kick({ allowWeb: true, gesture: state.gesture });
      return false;
    }
    try {
      if (typeof plugin.isSupported === "function") {
        const support = await plugin.isSupported();
        if (support && support.isSupported === false) {
          state.nativeFailed = true;
          kick({ allowWeb: true, gesture: state.gesture });
          return false;
        }
      }
      await plugin.keepAwake();
      if (!state.want) {
        try {
          if (typeof plugin.allowSleep === "function") await plugin.allowSleep();
        } catch (_) {}
        return false;
      }
      state.plugin = plugin;
      return true;
    } catch (_) {
      state.nativeFailed = true;
      kick({ allowWeb: true, gesture: state.gesture });
      return false;
    }
  }

  function abandon(sentinel) {
    if (sentinel && sentinel !== state.sentinel) releaseSentinel(sentinel);
    dropWeb();
    state.mode = "off";
    return status();
  }

  async function waitVideo() {
    const pending = state.videoPromise;
    state.videoPromise = null;
    if (!pending || typeof pending.then !== "function") return;
    let outcome = "ok";
    try { outcome = await pending; } catch (_) { outcome = "failed"; }
    if (outcome === "failed") state.videoFailed = true;
  }

  async function doSettle() {
    if (!state.want) return abandon();
    const nativeOk = await tryNative();
    if (!state.want) return abandon();
    if (nativeOk) {
      dropWeb();
      state.mode = "native";
      await drainExtraApi();
      return status();
    }
    const sentinel = await consumeApi();
    if (!state.want) return abandon(sentinel);
    if (sentinel && !sentinel.released) {
      adopt(sentinel);
      stopVideo();
      state.mode = "api";
      state.videoFailed = false;
      await drainExtraApi();
      return status();
    }
    if (sentinel) releaseSentinel(sentinel);
    if (!isHidden() && !state.video) startVideo();
    await waitVideo();
    if (!state.want) return abandon();
    if (state.video && state.video.paused === false) {
      state.mode = "video";
      state.videoFailed = false;
      await drainExtraApi();
      return status();
    }
    state.videoFailed = true;
    state.mode = "off";
    return status();
  }

  function refreshNative() {
    if (!state.plugin || typeof state.plugin.keepAwake !== "function") return;
    try {
      const result = state.plugin.keepAwake();
      if (result && typeof result.catch === "function") result.catch(() => {});
    } catch (_) {}
  }

  function acquire(opts = {}) {
    state.want = true;
    state.releasing = false;
    if (opts.gesture) {
      state.gesture = true;
      state.forceVideo = false;
      state.videoFailed = false;
    }
    if (opts.forceVideo) state.forceVideo = true;
    if (isHeld()) {
      if (state.mode === "native") refreshNative();
      emit();
      return Promise.resolve(status());
    }
    if (state.settlePromise) {
      if (opts.gesture || opts.forceVideo || opts.allowWeb) kick(opts);
      return state.settlePromise;
    }
    kick(opts);
    const run = doSettle().catch(() => status()).finally(() => {
      state.settlePromise = null;
      emit();
    });
    state.settlePromise = run;
    return run;
  }

  function detach() {
    const cleaners = state.cleaners;
    state.cleaners = [];
    state.watching = false;
    cleaners.forEach((fn) => { try { fn(); } catch (_) {} });
  }

  function listen(target, type, fn) {
    if (!target || typeof target.addEventListener !== "function") return;
    target.addEventListener(type, fn);
    state.cleaners.push(() => {
      if (typeof target.removeEventListener === "function") target.removeEventListener(type, fn);
    });
  }

  function onShow() {
    if (!state.want || isHidden()) return;
    state.forceVideo = false;
    state.videoFailed = false;
    acquire({ gesture: false });
  }

  function onGesture() {
    if (!state.want) return;
    acquire({ gesture: true });
  }

  function watch() {
    if (state.watching) return;
    state.watching = true;
    listen(deps.document, "visibilitychange", onShow);
    listen(deps.window, "focus", onShow);
    listen(deps.window, "pageshow", onShow);
    listen(deps.document, "pointerdown", onGesture);
  }

  function release() {
    state.want = false;
    state.releasing = true;
    state.forceVideo = false;
    state.gesture = false;
    state.videoFailed = false;
    detach();
    const sentinel = state.sentinel;
    state.sentinel = null;
    const plugin = state.plugin;
    state.plugin = null;
    const pendingApi = state.apiPromise;
    state.apiPromise = null;
    state.mode = "off";
    releaseSentinel(sentinel);
    if (pendingApi && typeof pendingApi.then === "function") {
      pendingApi.then((extra) => { if (extra) releaseSentinel(extra); }).catch(() => {});
    }
    stopVideo();
    if (plugin && typeof plugin.allowSleep === "function") {
      try {
        const result = plugin.allowSleep();
        if (result && typeof result.catch === "function") result.catch(() => {});
      } catch (_) {}
    }
    emit();
    return status();
  }

  function idle() {
    const pending = state.settlePromise;
    if (!pending) return Promise.resolve(status());
    return pending.then(() => status());
  }

  return { acquire, release, watch, idle, status };
}
