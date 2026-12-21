import { readFileSync } from "node:fs";
import { register } from "node:module";

register(new URL("./ext-loader.mjs", import.meta.url));

const store = new Map();
globalThis.localStorage = {
  getItem(k) { return store.has(k) ? store.get(k) : null; },
  setItem(k, v) { store.set(k, String(v)); },
  removeItem(k) { store.delete(k); },
};

const {
  AUTH_EXPIRED_HINT, OFFLINE_SAVE_HINT, isAuthRejection, sb,
} = await import("../src/core.js");

let failed = 0;
function assert(cond, msg) {
  if (!cond) {
    failed += 1;
    console.error("FAIL:", msg);
  }
}

function b64url(obj) {
  return Buffer.from(JSON.stringify(obj)).toString("base64url");
}
function fakeJwt(expSec) {
  return b64url({ alg: "none", typ: "JWT" }) + "." + b64url({ exp: expSec, sub: "user-1" }) + ".sig";
}
function jsonResponse(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
const nowSec = () => Math.floor(Date.now() / 1000);

function setOnLine(on) {
  Object.defineProperty(globalThis.navigator, "onLine", {
    configurable: true,
    enumerable: true,
    writable: true,
    value: on,
  });
}

function reset() {
  store.clear();
  sb._token = null;
  sb._local = false;
  sb._onAuthLost = null;
  sb._onOfflineSave = null;
  setOnLine(true);
  globalThis.fetch = async () => jsonResponse(500, { message: "unexpected fetch" });
}

function seedUser(token, session) {
  sb._token = token;
  localStorage.setItem("sf_token", token);
  localStorage.setItem("sf_user", JSON.stringify({ id: "user-1", email: "tom@example.com" }));
  if (session) localStorage.setItem("sf_session", JSON.stringify(session));
}

function sessionKept(token) {
  assert(sb._token === token, "memory token stays");
  assert(localStorage.getItem("sf_token") === token, "sf_token stays");
  assert(localStorage.getItem("sf_user") != null, "sf_user stays");
  assert(localStorage.getItem("sf_session") != null, "sf_session stays");
  assert(localStorage.getItem("sf_cache").includes('"id":7'), "sf_cache stays");
}

function seedCache() {
  localStorage.setItem("sf_cache", JSON.stringify({
    bands: [{ id: 7, name: "Demo" }],
    songs: [{ id: 1, specialties: "@@SFCHART@@{\"meter\":\"4/4\"}@@/SFCHART@@" }],
    pls: [{ id: 3 }],
    ps: [{ id: 9, playlist_id: 3, position: 1, set_name: "Set 1" }],
    drums: [{ playlist_id: 3, set_name: "Set 1", drummer: "Ron" }],
  }));
}

reset();
assert(isAuthRejection({ status: 400 }, { error: "invalid_grant", error_description: "Invalid Refresh Token" }), "400 invalid_grant is an auth rejection");
assert(isAuthRejection({ status: 401 }, { error_code: "refresh_token_not_found", msg: "Invalid Refresh Token" }), "401 refresh_token_not_found is an auth rejection");
assert(!isAuthRejection({ status: 401 }, { code: "42501", message: "permission denied" }), "other 401 is not an auth rejection");
assert(!isAuthRejection({ status: 500 }, { error: "invalid_grant" }), "500 is not an auth rejection");
assert(!isAuthRejection({ status: 400 }, { error: "invalid_request" }), "other 400 is not an auth rejection");

async function run() {
  const soon = fakeJwt(nowSec() + 30);
  const fresh = fakeJwt(nowSec() + 7200);
  const cacheNote = "network failure must not sign out";

  reset();
  seedCache();
  seedUser(soon, { refresh_token: "rt-1", expires_at: nowSec() + 30 });
  let lost = 0;
  sb._onAuthLost = () => { lost += 1; };
  globalThis.fetch = async (url) => {
    if (String(url).includes("grant_type=refresh_token")) throw new TypeError("Failed to fetch");
    return jsonResponse(200, [{ id: 4, name: "Still there" }]);
  };
  const rows = await sb.query("bands", { select: "*" });
  assert(Array.isArray(rows) && rows[0].id === 4, "near-expiry token still loads when refresh cannot reach the network");
  assert(lost === 0, cacheNote + " (typeerror)");
  sessionKept(soon);

  reset();
  seedCache();
  seedUser(soon, { refresh_token: "rt-1", expires_at: nowSec() + 20 });
  lost = 0;
  sb._onAuthLost = () => { lost += 1; };
  globalThis.fetch = async () => {
    const err = new Error("timeout");
    err.name = "AbortError";
    throw err;
  };
  let timedOut = false;
  try { await sb.auth.refresh(); }
  catch (e) { timedOut = e && e.name === "AbortError"; }
  assert(timedOut, "timeout surfaces as AbortError");
  assert(lost === 0, cacheNote + " (timeout)");
  sessionKept(soon);

  reset();
  seedCache();
  seedUser(soon, { refresh_token: "rt-1", expires_at: nowSec() + 15 });
  lost = 0;
  let calls = 0;
  sb._onAuthLost = () => { lost += 1; };
  setOnLine(false);
  globalThis.fetch = async () => {
    calls += 1;
    return jsonResponse(400, { error: "invalid_grant", error_description: "Invalid Refresh Token" });
  };
  let offlineErr = false;
  try { await sb.query("songs", { select: "*" }); }
  catch (e) { offlineErr = !!(e && (e.offline || e.name === "TypeError")); }
  assert(offlineErr && calls === 0, "navigator.onLine === false does not call the network");
  assert(lost === 0, cacheNote + " (offline flag)");
  sessionKept(soon);

  reset();
  seedCache();
  seedUser(soon, { refresh_token: "rt-dead", expires_at: nowSec() - 5 });
  lost = 0;
  let hint = "";
  sb._onAuthLost = (msg) => { lost += 1; hint = msg; };
  globalThis.fetch = async () => jsonResponse(400, { error: "invalid_grant", error_description: "Invalid Refresh Token: Already Used" });
  let rejected = false;
  try { await sb.auth.refresh(); }
  catch (e) { rejected = e && e.message === AUTH_EXPIRED_HINT; }
  assert(rejected && lost === 1 && hint === AUTH_EXPIRED_HINT, "invalid_grant signs the user out");
  assert(localStorage.getItem("sf_token") == null, "invalid_grant clears the token");
  assert(localStorage.getItem("sf_session") == null, "invalid_grant clears the session");
  assert(localStorage.getItem("sf_cache").includes('"id":7'), "invalid_grant keeps sf_cache");

  reset();
  seedCache();
  seedUser(soon, { refresh_token: "rt-missing", expires_at: nowSec() - 5 });
  lost = 0;
  sb._onAuthLost = () => { lost += 1; };
  globalThis.fetch = async () => jsonResponse(401, { error_code: "refresh_token_not_found", msg: "Invalid Refresh Token: Refresh Token Not Found" });
  rejected = false;
  try { await sb.auth.refresh(); }
  catch (e) { rejected = e && e.message === AUTH_EXPIRED_HINT; }
  assert(rejected && lost === 1, "refresh_token_not_found signs the user out");
  assert(localStorage.getItem("sf_token") == null, "refresh_token_not_found clears the token");
  assert(localStorage.getItem("sf_cache").includes("Ron"), "auth rejection keeps the cached set drummer");

  reset();
  seedCache();
  seedUser(soon, { refresh_token: "rt-1", expires_at: nowSec() + 10 });
  lost = 0;
  sb._onAuthLost = () => { lost += 1; };
  globalThis.fetch = async () => jsonResponse(500, { message: "bad gateway" });
  let keptError = false;
  try { await sb.auth.refresh(); }
  catch (e) { keptError = !!(e && e.offline); }
  assert(keptError && lost === 0, "HTTP 500 keeps the session");
  sessionKept(soon);

  reset();
  seedCache();
  seedUser(soon, { refresh_token: "rt-1", expires_at: nowSec() + 10 });
  lost = 0;
  sb._onAuthLost = () => { lost += 1; };
  globalThis.fetch = async () => jsonResponse(400, { error: "invalid_request", error_description: "bad body" });
  keptError = false;
  try { await sb.auth.refresh(); }
  catch (e) { keptError = e && e.message !== AUTH_EXPIRED_HINT; }
  assert(keptError && lost === 0, "unrelated 400 keeps the session");
  sessionKept(soon);

  reset();
  seedCache();
  seedUser(soon, { refresh_token: "rt-1", expires_at: nowSec() + 10 });
  lost = 0;
  let refreshes = 0;
  sb._onAuthLost = () => { lost += 1; };
  globalThis.fetch = async (url) => {
    if (!String(url).includes("grant_type=refresh_token")) return jsonResponse(200, []);
    refreshes += 1;
    if (refreshes === 1) throw new TypeError("Failed to fetch");
    return jsonResponse(200, {
      access_token: fresh,
      refresh_token: "rt-2",
      expires_in: 3600,
      expires_at: nowSec() + 3600,
    });
  };
  try { await sb.auth.refresh(); } catch (_) {}
  assert(lost === 0 && localStorage.getItem("sf_session").includes("rt-1"), "failed refresh keeps the old refresh token");
  const renewed = await sb.auth.refresh();
  assert(renewed === fresh && lost === 0, "when the network returns, refresh works again");
  assert(JSON.parse(localStorage.getItem("sf_session")).refresh_token === "rt-2", "rotated refresh token is stored");
  assert(localStorage.getItem("sf_cache").includes('"id":7'), "a later refresh still keeps sf_cache");

  reset();
  seedCache();
  const valid = fakeJwt(nowSec() + 3600);
  seedUser(valid, { refresh_token: "rt-1", expires_at: nowSec() + 3600 });
  lost = 0;
  let saved = "";
  sb._onAuthLost = () => { lost += 1; };
  sb._onOfflineSave = (msg) => { saved = msg; };
  setOnLine(false);
  let saveThrew = false;
  try { await sb.insert("songs", { title: "Neu" }); }
  catch (e) { saveThrew = e && e.offline && e.message === OFFLINE_SAVE_HINT; }
  assert(saveThrew && saved === OFFLINE_SAVE_HINT, "offline save tells the user in German");
  assert(lost === 0, "offline save does not sign out");
  sessionKept(valid);
  assert(!localStorage.getItem("sf_cache").includes("Neu"), "offline save does not write the unsaved edit into sf_cache");

  const appSrc = readFileSync(new URL("../src/App.jsx", import.meta.url), "utf8");
  const editorSrc = readFileSync(new URL("../src/playlistEditor.jsx", import.meta.url), "utf8");
  const swSrc = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");
  assert(appSrc.includes('t("offline.bar")'), "offline hint is translated");
  assert(appSrc.includes('addEventListener("online"') && appSrc.includes('addEventListener("offline"'), "hint follows online and offline events");
  assert(appSrc.includes("playlist_set_drummers"), "loadAll fetches drummers per set");
  assert(appSrc.includes("drums:_drums"), "cache stores drummers per set");
  assert(appSrc.includes("songs:_s"), "cache stores songs, including charts and specialties");
  assert(appSrc.includes("pls:_pl") && appSrc.includes("ps:_ps"), "cache stores setlists and set order");
  assert(!appSrc.includes('removeItem("sf_cache")'), "a failed load does not delete the cache");
  assert(editorSrc.includes("cachedSetDrummers"), "stage mode can read cached set drummers");
  assert(swSrc.includes("spielfertig-v106"), "service worker cache is v106");
  assert(!swSrc.includes("spielfertig-v105"), "service worker does not reuse v105");
  assert(!swSrc.includes("spielfertig-v104"), "service worker does not reuse v104");
  assert(!swSrc.includes("spielfertig-v103"), "service worker does not reuse v103");
  assert(!swSrc.includes("spielfertig-v102"), "service worker does not reuse v102");
  assert(!swSrc.includes("spielfertig-v101"), "service worker does not reuse v101");
  assert(!swSrc.includes("spielfertig-v100"), "service worker does not reuse v100");
  assert(!swSrc.includes("spielfertig-v99"), "service worker does not reuse v99");
  assert(swSrc.includes("/index.html") && swSrc.includes("/assets/"), "service worker keeps the app shell and hashed assets");

  setOnLine(true);

  if (failed) {
    console.error(failed + " assertion(s) failed");
    process.exit(1);
  }
  console.log("offline session checks passed");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
