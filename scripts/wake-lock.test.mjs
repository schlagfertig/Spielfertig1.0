import { readFileSync } from "node:fs";
import { createSilentWakeVideo, createWakeController, isCapacitorNative } from "../src/wakeSession.js";

let failed = 0;
function assert(cond, msg) {
  if (!cond) {
    failed += 1;
    console.error("FAIL:", msg);
  }
}

function listenMap() {
  const map = new Map();
  return {
    map,
    add(type, fn) {
      if (!map.has(type)) map.set(type, new Set());
      map.get(type).add(fn);
    },
    remove(type, fn) {
      const set = map.get(type);
      if (set) set.delete(fn);
    },
    fire(type) {
      const set = map.get(type);
      if (!set) return;
      [...set].forEach((fn) => fn());
    },
    size(type) {
      const set = map.get(type);
      return set ? set.size : 0;
    },
  };
}

function makeSentinel() {
  const ls = new Set();
  return {
    released: false,
    releaseCount: 0,
    addEventListener(type, fn) { if (type === "release") ls.add(fn); },
    removeEventListener(type, fn) { ls.delete(fn); },
    release() {
      this.releaseCount += 1;
      this.released = true;
      [...ls].forEach((fn) => fn());
      return Promise.resolve();
    },
    fire() {
      this.released = true;
      [...ls].forEach((fn) => fn());
    },
  };
}

function makeVideo(play) {
  return {
    paused: true,
    removed: false,
    src: "",
    playCount: 0,
    style: {},
    setAttribute() {},
    play() {
      this.playCount += 1;
      return play(this);
    },
    pause() { this.paused = true; },
    remove() { this.removed = true; },
  };
}

function harness(extra = {}) {
  const requests = [];
  const sentinels = [];
  const videos = [];
  const docEvents = listenMap();
  const winEvents = listenMap();
  let loads = 0;
  const native = { keep: 0, allow: 0 };
  const doc = {
    visibilityState: "visible",
    body: { appendChild() {} },
    addEventListener: (type, fn) => docEvents.add(type, fn),
    removeEventListener: (type, fn) => docEvents.remove(type, fn),
    dispatch: (type) => docEvents.fire(type),
  };
  const win = {
    addEventListener: (type, fn) => winEvents.add(type, fn),
    removeEventListener: (type, fn) => winEvents.remove(type, fn),
    dispatch: (type) => winEvents.fire(type),
  };
  const nav = {
    wakeLock: {
      request(type) {
        requests.push(type);
        if (extra.request) return extra.request(() => {
          const sentinel = makeSentinel();
          sentinels.push(sentinel);
          return sentinel;
        });
        const sentinel = makeSentinel();
        sentinels.push(sentinel);
        if (extra.rejectApi) return Promise.reject(extra.rejectApi);
        return Promise.resolve(sentinel);
      },
    },
  };
  const ctrl = createWakeController({
    navigator: extra.noApi ? {} : nav,
    document: doc,
    window: win,
    isNative: () => !!extra.native,
    loadKeepAwake: async () => {
      loads += 1;
      if (extra.pluginMissing) return null;
      return {
        isSupported: async () => ({ isSupported: extra.supported !== false }),
        keepAwake: async () => {
          native.keep += 1;
          if (extra.nativeFail) throw new Error("plugin missing");
        },
        allowSleep: async () => { native.allow += 1; },
      };
    },
    createVideo: () => {
      const video = makeVideo(extra.play || ((video) => {
        video.paused = false;
        return Promise.resolve();
      }));
      videos.push(video);
      return video;
    },
    now: extra.now || (() => 10000),
  });
  return { ctrl, requests, sentinels, videos, doc, win, docEvents, winEvents, native, loads: () => loads };
}

async function untilSettled(ctrl) {
  await Promise.resolve();
  await ctrl.idle();
  await Promise.resolve();
  await ctrl.idle();
}

assert(isCapacitorNative(undefined) === false, "no window is not native");
assert(isCapacitorNative({}) === false, "browser without Capacitor is not native");
assert(isCapacitorNative({ Capacitor: { isNativePlatform: () => false } }) === false, "Capacitor web is not native");
assert(isCapacitorNative({ Capacitor: { isNativePlatform: () => true } }) === true, "native shell is detected");
assert(isCapacitorNative({ Capacitor: { getPlatform: () => "ios" } }) === true, "ios platform counts as native");
assert(isCapacitorNative({ Capacitor: { getPlatform: () => "web" } }) === false, "web platform stays on the web path");

{
  const h = harness();
  const snap = await h.ctrl.acquire();
  assert(snap.mode === "api" && snap.held === true, "wake lock api holds the screen");
  assert(h.requests.join(",") === "screen", "requests a screen lock");
  assert(h.videos.length === 0, "does not start the video when the api works");
  assert(h.loads() === 0, "web path does not load the native plugin");
  h.ctrl.watch();
  h.ctrl.watch();
  assert(h.docEvents.size("visibilitychange") === 1, "visibility is watched once");
  h.doc.dispatch("visibilitychange");
  h.win.dispatch("focus");
  h.win.dispatch("pageshow");
  await untilSettled(h.ctrl);
  assert(h.requests.length === 1 && h.sentinels.length === 1, "a held lock is not requested again");
}

{
  const h = harness();
  const snap = await h.ctrl.acquire({ gesture: true });
  assert(snap.mode === "api" && snap.held === true, "a gesture still prefers the wake lock api");
  assert(h.videos.length === 1 && h.videos[0].paused === true && h.videos[0].removed === true, "the silent video stops once the api holds");
}

{
  const log = [];
  const h = harness({
    request() {
      log.push("request");
      return Promise.reject(new Error("NotAllowedError"));
    },
    play(video) {
      log.push("play");
      video.paused = false;
      return Promise.resolve();
    },
  });
  const pending = h.ctrl.acquire({ gesture: true });
  assert(log.join(",") === "request,play", "a gesture starts the lock and the silent video immediately");
  const snap = await pending;
  assert(snap.mode === "video" && snap.held === true, "a rejected wake lock falls back to the silent video");
  assert(h.videos[0].removed === false && h.videos[0].paused === false, "the fallback video keeps playing");
}

{
  const h = harness({ noApi: true });
  const pending = h.ctrl.acquire({ gesture: true });
  assert(h.videos.length === 1 && h.videos[0].playCount === 1, "without wakeLock the video starts in the gesture");
  const snap = await pending;
  assert(snap.mode === "video" && snap.held === true, "older browsers stay awake with the silent video");
  const done = h.ctrl.release();
  assert(done.mode === "off" && done.held === false && done.want === false, "release clears the fallback");
  assert(h.videos[0].paused === true && h.videos[0].removed === true, "release pauses and removes the video");
}

{
  const h = harness();
  h.ctrl.watch();
  await h.ctrl.acquire();
  h.doc.visibilityState = "hidden";
  h.sentinels[0].fire();
  await untilSettled(h.ctrl);
  assert(h.requests.length === 1 && h.ctrl.status().held === false, "a hidden page does not reacquire");
  h.doc.visibilityState = "visible";
  h.doc.dispatch("visibilitychange");
  await untilSettled(h.ctrl);
  assert(h.requests.length === 2 && h.ctrl.status().mode === "api" && h.ctrl.status().held === true, "visibility reacquires the screen lock");
}

{
  const h = harness();
  h.ctrl.watch();
  await h.ctrl.acquire();
  h.doc.visibilityState = "hidden";
  h.sentinels[0].fire();
  await untilSettled(h.ctrl);
  h.doc.visibilityState = "visible";
  h.win.dispatch("focus");
  await untilSettled(h.ctrl);
  assert(h.requests.length === 2 && h.ctrl.status().held === true, "focus reacquires the screen lock");
  h.doc.visibilityState = "hidden";
  h.sentinels[1].fire();
  await untilSettled(h.ctrl);
  h.doc.visibilityState = "visible";
  h.win.dispatch("pageshow");
  await untilSettled(h.ctrl);
  assert(h.requests.length === 3 && h.ctrl.status().mode === "api", "pageshow reacquires after the standalone app returns");
}

{
  let t = 1000;
  const h = harness({ now: () => t });
  h.ctrl.watch();
  await h.ctrl.acquire();
  t = 5000;
  h.sentinels[0].fire();
  await untilSettled(h.ctrl);
  assert(h.requests.length === 2 && h.ctrl.status().mode === "api" && h.ctrl.status().held === true, "a lock released while visible is requested again");
}

{
  const h = harness();
  h.ctrl.watch();
  await h.ctrl.acquire();
  h.sentinels[0].fire();
  await untilSettled(h.ctrl);
  await untilSettled(h.ctrl);
  assert(h.requests.length === 1, "a lock that drops immediately does not spin");
  assert(h.ctrl.status().mode === "video" && h.ctrl.status().held === true, "an immediate drop falls back to the silent video");
  assert(h.videos.length === 1 && h.videos[0].paused === false, "the fallback video is playing");
}

{
  const h = harness();
  h.ctrl.watch();
  await h.ctrl.acquire();
  const released = h.ctrl.release();
  assert(released.mode === "off" && released.held === false, "release drops the screen lock");
  assert(h.sentinels[0].releaseCount === 1 && h.sentinels[0].released === true, "release calls sentinel.release");
  assert(h.docEvents.size("visibilitychange") === 0 && h.winEvents.size("focus") === 0 && h.winEvents.size("pageshow") === 0, "release removes the reacquire listeners");
  h.doc.dispatch("visibilitychange");
  h.win.dispatch("focus");
  h.win.dispatch("pageshow");
  h.doc.dispatch("pointerdown");
  await untilSettled(h.ctrl);
  assert(h.requests.length === 1 && h.ctrl.status().want === false, "events after leaving gig mode do not reacquire");
}

{
  let finish = null;
  const h = harness({
    request(make) {
      return new Promise((resolve) => { finish = () => resolve(make()); });
    },
  });
  const pending = h.ctrl.acquire();
  h.ctrl.release();
  finish();
  const snap = await pending;
  assert(snap.mode === "off" && snap.held === false, "leaving before the lock arrives does not keep it");
  assert(h.sentinels.length === 1 && h.sentinels[0].released === true, "a late sentinel is released");
}

{
  let allowPlay = false;
  const h = harness({
    noApi: true,
    play(video) {
      if (!allowPlay) return Promise.reject(new Error("NotAllowedError"));
      video.paused = false;
      return Promise.resolve();
    },
  });
  h.ctrl.watch();
  const first = await h.ctrl.acquire({ gesture: true });
  assert(first.held === false && first.mode === "off", "a blocked video does not pretend the screen stays on");
  allowPlay = true;
  h.doc.dispatch("pointerdown");
  await untilSettled(h.ctrl);
  assert(h.ctrl.status().mode === "video" && h.ctrl.status().held === true, "the next tap starts the silent video");
  assert(h.videos[0].playCount >= 2, "play() runs again from the tap");
}

{
  const h = harness({ native: true });
  const snap = await h.ctrl.acquire({ gesture: true });
  assert(snap.mode === "native" && snap.held === true, "native keep-awake holds the screen");
  assert(h.loads() === 1 && h.native.keep === 1, "native path calls keepAwake");
  assert(h.requests.length === 0 && h.videos.length === 0, "native path skips the web lock and the video");
  h.ctrl.watch();
  h.win.dispatch("focus");
  await untilSettled(h.ctrl);
  assert(h.native.keep === 2 && h.requests.length === 0, "returning to the app refreshes keepAwake");
  const done = h.ctrl.release();
  assert(done.mode === "off" && h.native.allow === 1, "leaving gig mode allows sleep again");
  h.ctrl.release();
  assert(h.native.allow === 1, "a second release does not call allowSleep again");
}

{
  const h = harness({ native: true, supported: false });
  const snap = await h.ctrl.acquire();
  assert(snap.mode === "api" && snap.held === true, "an unsupported plugin falls back to the wake lock api");
  assert(h.native.keep === 0 && h.requests.length === 1, "unsupported plugin does not call keepAwake");
}

{
  const h = harness({ native: true, nativeFail: true });
  const snap = await h.ctrl.acquire();
  assert(snap.mode === "api" && h.requests.length === 1, "a failing plugin falls back to the web lock");
}

{
  const h = harness({ native: true, pluginMissing: true, noApi: true });
  const snap = await h.ctrl.acquire({ gesture: true });
  assert(snap.mode === "video" && snap.held === true, "without the plugin or the api the silent video is used");
}

{
  const attrs = {};
  const style = {};
  let appended = false;
  const video = {
    style,
    setAttribute(name, value) { attrs[name] = value; },
  };
  const doc = {
    createElement() { return video; },
    body: { appendChild(node) { appended = node === video; } },
  };
  const el = createSilentWakeVideo(doc);
  assert(el === video && appended, "the fallback video is in the document");
  assert(attrs.muted === "" && video.muted === true && video.volume === 0, "the fallback video is muted");
  assert(attrs.playsinline === "" && attrs["webkit-playsinline"] === "" && video.playsInline === true, "the fallback video plays inline");
  assert(video.loop === true && attrs.loop === "", "the fallback video loops");
  assert(style.opacity === "0.01" && style.pointerEvents === "none" && style.width === "2px" && style.height === "2px", "the fallback video is not visible");
  assert(typeof video.src === "string" && (video.src.startsWith("blob:") || video.src.startsWith("data:video/mp4")), "the fallback video is a silent mp4");
}

const gigSrc = readFileSync(new URL("../src/gigMode.jsx", import.meta.url), "utf8");
const editorSrc = readFileSync(new URL("../src/playlistEditor.jsx", import.meta.url), "utf8");
const appSrc = readFileSync(new URL("../src/App.jsx", import.meta.url), "utf8");
assert(gigSrc.includes("useWakeLock(true)") && gigSrc.includes("Bildschirm bleibt an"), "gig mode keeps the screen on and shows a small mark");
assert(editorSrc.includes("primeWakeLock()"), "the gig button arms the lock inside the tap");
assert(appSrc.includes("primeWakeLock()"), "opening the next gig arms the lock inside the tap");

if (failed) {
  console.error(failed + " assertion(s) failed");
  process.exit(1);
}
console.log("wake lock checks passed");
