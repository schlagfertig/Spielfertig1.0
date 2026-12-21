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
  AUTH_EXPIRED_HINT, SUPABASE_KEY, acceptLists, isExpiredJwt, jwtExpMs, sb, setDrummerName, tokenExpiresSoon,
} = await import("../src/core.js");
const {
  manageableBands, inviteButtonLabel, partitionInviteTargets, inviteResultMessage,
  isInviteRlsBlock, inviteRowOk, insertInvite, inviteToBands,
} = await import("../src/inviteBands.js");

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
function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function reset() {
  store.clear();
  sb._token = null;
  sb._local = false;
  sb._onAuthLost = null;
  globalThis.fetch = async () => jsonResponse(500, { message: "unexpected fetch" });
}

function seedUser(token, session) {
  sb._token = token;
  localStorage.setItem("sf_token", token);
  localStorage.setItem("sf_user", JSON.stringify({ id: "user-1", email: "tom@example.com" }));
  if (session) localStorage.setItem("sf_session", JSON.stringify(session));
}

const nowSec = () => Math.floor(Date.now() / 1000);

reset();

const soon = fakeJwt(nowSec() + 30);
const later = fakeJwt(nowSec() + 3600);
const past = fakeJwt(nowSec() - 120);
assert(jwtExpMs(later) > Date.now(), "jwt exp is in the future");
assert(tokenExpiresSoon(soon, null) === true, "token inside 60s is soon");
assert(tokenExpiresSoon(later, null) === false, "token an hour out is not soon");
assert(tokenExpiresSoon(past, null) === true, "expired token is soon");
assert(tokenExpiresSoon(later, { expires_at: nowSec() + 10 }) === true, "session expires_at can force a refresh");
assert(isExpiredJwt({ status: 401 }, { code: "PGRST303", message: "JWT expired" }), "PGRST303");
assert(isExpiredJwt({ status: 401 }, { code: "PGRST301", message: "JWT expired" }), "PGRST301");
assert(isExpiredJwt({ status: 401 }, { message: "JWT expired" }), "message JWT expired");
assert(isExpiredJwt({ status: 401 }, { msg: "jwt expired" }), "lowercase jwt expired");
assert(!isExpiredJwt({ status: 401 }, { code: "42501", message: "permission denied" }), "other 401 stays");
assert(!isExpiredJwt({ status: 400 }, { code: "PGRST303", message: "JWT expired" }), "non-401 stays");

const badLoad = acceptLists([[{ id: 1 }], { code: "PGRST303", message: "JWT expired" }, [], [], [], []]);
assert(badLoad.ok === false && badLoad.error === "JWT expired", "error row is not an empty list");
const goodLoad = acceptLists([[{ id: 1 }], [], [], [], [], []]);
assert(goodLoad.ok === true && goodLoad.rows[0][0].id === 1, "real lists pass");
const emptyLoad = acceptLists([[], [], [], [], [], []]);
assert(emptyLoad.ok === true, "a genuine empty account is still empty");

let cache = JSON.stringify({ bands: [{ id: 7, name: "Hardy" }] });
function applyLoad(results) {
  const got = acceptLists(results);
  if (!got.ok) return cache;
  const [_b, _s, _g, _pl, _ps] = got.rows;
  cache = JSON.stringify({ bands: _b, songs: _s, gigs: _g, pls: _pl, ps: _ps });
  return cache;
}
assert(applyLoad([{ message: "JWT expired" }, [], [], [], [], []]).includes('"id":7'), "failed load keeps cache");
assert(!applyLoad([[], [], [], [], [], []]).includes('"id":7'), "real empty load may replace cache");

reset();
localStorage.setItem("sf_local", JSON.stringify({ bands: [{ id: "L1" }] }));
localStorage.setItem("sf_cache", JSON.stringify({ bands: [{ id: 7 }] }));
localStorage.setItem("sf_theme", "dark");
localStorage.setItem("sf_token", past);
localStorage.setItem("sf_user", JSON.stringify({ id: "user-1", email: "tom@example.com" }));
const legacy = sb.bootStoredAuth();
assert(legacy.ok === false && legacy.notice === AUTH_EXPIRED_HINT, "old expired token goes to login");
assert(localStorage.getItem("sf_token") == null, "dead access token is cleared");
assert(localStorage.getItem("sf_user") == null, "dead user is cleared");
assert(localStorage.getItem("sf_session") == null, "no leftover session");
assert(localStorage.getItem("sf_local").includes("L1"), "sf_local stays");
assert(localStorage.getItem("sf_cache").includes('"id":7'), "sf_cache stays");
assert(localStorage.getItem("sf_theme") === "dark", "theme stays");

reset();
localStorage.setItem("sf_token", later);
localStorage.setItem("sf_user", JSON.stringify({ id: "user-1", email: "tom@example.com" }));
const freshLegacy = sb.bootStoredAuth();
assert(freshLegacy.ok === true && freshLegacy.user.id === "user-1", "valid old token still signs in");
assert(sb._token === later, "valid old token is used");

reset();
localStorage.setItem("sf_token", past);
localStorage.setItem("sf_user", JSON.stringify({ id: "user-1", email: "tom@example.com" }));
localStorage.setItem("sf_session", JSON.stringify({ refresh_token: "rt-old", expires_at: nowSec() - 120 }));
const canRefresh = sb.bootStoredAuth();
assert(canRefresh.ok === true, "expired access token with refresh token still boots");
assert(localStorage.getItem("sf_session").includes("rt-old"), "refresh token kept for the next call");

reset();
const hour = nowSec() + 3600;
const signed = sb.auth.persist({
  access_token: later,
  refresh_token: "rt-1",
  expires_at: hour,
  expires_in: 3600,
  user: { id: "user-1", email: "tom@example.com" },
}, "tom@example.com");
assert(signed && signed.id === "user-1", "persist returns the user");
assert(localStorage.getItem("sf_token") === later, "sf_token kept");
const session = JSON.parse(localStorage.getItem("sf_session"));
assert(session.refresh_token === "rt-1" && session.expires_at === hour, "sf_session stores refresh and expiry");

reset();
const nestedExp = nowSec() + 4000;
sb.auth.persist({
  session: {
    access_token: fakeJwt(nestedExp),
    refresh_token: "rt-nested",
    expires_in: 4000,
  },
  user: { id: "user-2", email: "a@b.c" },
}, "a@b.c");
const nested = JSON.parse(localStorage.getItem("sf_session"));
assert(nested.refresh_token === "rt-nested", "signup session shape is stored");
assert(Math.abs(nested.expires_at - (nowSec() + 4000)) < 5, "expires_in becomes expires_at");

async function run() {
  reset();
  const renewed = fakeJwt(nowSec() + 7200);
  let refreshCalls = 0;
  const seen = [];
  globalThis.fetch = async (url, opts) => {
    const href = String(url);
    seen.push(href);
    if (href.includes("grant_type=refresh_token")) {
      refreshCalls += 1;
      assert(opts.headers.apikey === SUPABASE_KEY, "refresh uses the anon key");
      assert(opts.headers.Authorization === "Bearer " + SUPABASE_KEY, "refresh bearer is the anon key");
      assert(JSON.parse(opts.body).refresh_token === "rt-1", "refresh body");
      await delay(30);
      return jsonResponse(200, {
        access_token: renewed,
        refresh_token: "rt-2",
        expires_in: 3600,
        expires_at: nowSec() + 3600,
      });
    }
    return jsonResponse(200, [{ id: 3 }]);
  };
  seedUser(past, { refresh_token: "rt-1", expires_at: nowSec() - 120 });
  const [a, b] = await Promise.all([
    sb.query("bands", { select: "*" }),
    sb.query("songs", { select: "*" }),
  ]);
  assert(refreshCalls === 1, "concurrent refreshes share one request, got " + refreshCalls);
  assert(Array.isArray(a) && a[0].id === 3 && b[0].id === 3, "both queries got rows");
  assert(seen[0].includes("grant_type=refresh_token"), "expired token refreshes before REST");
  assert(sb._token === renewed, "memory token updated");
  assert(JSON.parse(localStorage.getItem("sf_session")).refresh_token === "rt-2", "rotated refresh token stored");
  assert(JSON.parse(localStorage.getItem("sf_user")).email === "tom@example.com", "user kept when refresh has no user");

  reset();
  refreshCalls = 0;
  const headers = [];
  const fresh = fakeJwt(nowSec() + 7200);
  globalThis.fetch = async (url, opts) => {
    const href = String(url);
    if (href.includes("grant_type=refresh_token")) {
      refreshCalls += 1;
      await delay(20);
      return jsonResponse(200, { access_token: fresh, refresh_token: "rt-2", expires_at: nowSec() + 3600, expires_in: 3600 });
    }
    headers.push(opts.headers.Authorization);
    if (headers.length === 1) return jsonResponse(401, { code: "PGRST303", message: "JWT expired" });
    return jsonResponse(200, [{ id: 9, name: "Band" }]);
  };
  seedUser(later, { refresh_token: "rt-1", expires_at: nowSec() + 3600 });
  const row = await sb.insert("bands", { name: "Band" });
  assert(row && row.id === 9, "insert retries once after JWT expired, got " + JSON.stringify(row));
  assert(refreshCalls === 1, "401 refreshes once");
  assert(headers.length === 2, "request retried once, got " + headers.length);
  assert(headers[1] === "Bearer " + fresh, "retry uses the new access token");

  reset();
  refreshCalls = 0;
  let restCalls = 0;
  globalThis.fetch = async (url) => {
    const href = String(url);
    if (href.includes("grant_type=refresh_token")) {
      refreshCalls += 1;
      await delay(25);
      return jsonResponse(200, { access_token: fresh, refresh_token: "rt-2", expires_at: nowSec() + 3600, expires_in: 3600 });
    }
    restCalls += 1;
    await delay(15);
    if (restCalls <= 2) return jsonResponse(401, { code: "PGRST301", message: "JWT expired" });
    return jsonResponse(200, []);
  };
  seedUser(later, { refresh_token: "rt-1", expires_at: nowSec() + 3600 });
  await Promise.all([sb.query("bands", { select: "*" }), sb.query("songs", { select: "*" })]);
  assert(refreshCalls === 1, "two 401s share one refresh, got " + refreshCalls);
  assert(restCalls === 4, "each 401 retries once, got " + restCalls);

  reset();
  refreshCalls = 0;
  globalThis.fetch = async (url) => {
    if (String(url).includes("grant_type=refresh_token")) {
      refreshCalls += 1;
      return jsonResponse(200, { access_token: fresh, refresh_token: "rt-2", expires_at: nowSec() + 3600 });
    }
    return jsonResponse(401, { code: "42501", message: "permission denied" });
  };
  seedUser(later, { refresh_token: "rt-1", expires_at: nowSec() + 3600 });
  const denied = await sb.query("bands", { select: "*" });
  assert(refreshCalls === 0 && denied && denied.code === "42501", "unrelated 401 is not refreshed");

  reset();
  localStorage.setItem("sf_local", JSON.stringify({ bands: [{ id: "L1" }] }));
  localStorage.setItem("sf_cache", JSON.stringify({ bands: [{ id: 7 }] }));
  localStorage.setItem("sf_theme", "dark");
  let hint = "";
  sb._onAuthLost = (msg) => { hint = msg; };
  globalThis.fetch = async () => jsonResponse(400, { error: "invalid_grant", error_description: "Invalid Refresh Token" });
  seedUser(past, { refresh_token: "rt-dead", expires_at: nowSec() - 10 });
  let threw = false;
  try { await sb.query("bands", { select: "*" }); }
  catch (e) { threw = e.message === AUTH_EXPIRED_HINT; }
  assert(threw, "failed refresh rejects the query");
  assert(hint === AUTH_EXPIRED_HINT, "login hint");
  assert(localStorage.getItem("sf_token") == null, "token cleared");
  assert(localStorage.getItem("sf_user") == null, "user cleared");
  assert(localStorage.getItem("sf_session") == null, "session cleared");
  assert(localStorage.getItem("sf_local").includes("L1"), "failed refresh keeps sf_local");
  assert(localStorage.getItem("sf_cache").includes('"id":7'), "failed refresh keeps sf_cache");
  assert(localStorage.getItem("sf_theme") === "dark", "failed refresh keeps theme");

  reset();
  seedUser(past, { refresh_token: "rt-1", expires_at: nowSec() - 10 });
  localStorage.setItem("sf_local", "{\"bands\":[1]}");
  let lost = 0;
  sb._onAuthLost = () => { lost += 1; };
  globalThis.fetch = async () => { throw new TypeError("offline"); };
  let offline = false;
  try { await sb.auth.refresh(); }
  catch (e) { offline = e && e.name === "TypeError"; }
  assert(offline && lost === 0, "offline refresh does not sign out");
  assert(localStorage.getItem("sf_token") === past, "offline keeps the access token");
  assert(localStorage.getItem("sf_local").includes("bands"), "offline keeps sf_local");

  reset();
  seedUser(later, { refresh_token: "rt-1", expires_at: nowSec() + 3600 });
  localStorage.setItem("sf_local", "{\"ok\":true}");
  globalThis.fetch = async (url) => {
    if (String(url).includes("/logout")) return jsonResponse(204, {});
    return jsonResponse(500, {});
  };
  await sb.auth.signOut();
  assert(localStorage.getItem("sf_token") == null && localStorage.getItem("sf_session") == null, "signOut clears the session");
  assert(localStorage.getItem("sf_local").includes("ok"), "signOut keeps sf_local");

  reset();
  refreshCalls = 0;
  globalThis.fetch = async (url, opts) => {
    if (String(url).includes("grant_type=refresh_token")) refreshCalls += 1;
    assert(opts.headers.Authorization === "Bearer " + SUPABASE_KEY, "anon query stays on the anon key");
    return jsonResponse(200, [{ id: 1 }]);
  };
  seedUser(past, { refresh_token: "rt-1", expires_at: nowSec() - 10 });
  const shared = await sb.query("playlists", { select: "*", anon: true });
  assert(refreshCalls === 0 && shared[0].id === 1, "shared anon reads do not refresh");

  reset();
  globalThis.document = { visibilityState: "visible" };
  refreshCalls = 0;
  const again = fakeJwt(nowSec() + 5000);
  globalThis.fetch = async (url) => {
    if (String(url).includes("grant_type=refresh_token")) {
      refreshCalls += 1;
      return jsonResponse(200, { access_token: again, refresh_token: "rt-fg", expires_at: nowSec() + 3600, expires_in: 3600 });
    }
    return jsonResponse(500, {});
  };
  seedUser(later, { refresh_token: "rt-1", expires_at: nowSec() + 3600 });
  await sb.auth.refreshOnForeground();
  assert(refreshCalls === 1 && sb._token === again, "foreground refresh runs even when the access token is still valid");

  globalThis.document = { visibilityState: "hidden" };
  await sb.auth.refreshOnForeground();
  assert(refreshCalls === 1, "hidden app does not refresh");

  reset();
  seedUser(later, null);
  globalThis.document = { visibilityState: "visible" };
  let kept = 0;
  sb._onAuthLost = () => { kept += 1; };
  await sb.auth.refreshOnForeground();
  assert(kept === 0 && sb._token === later, "a still-valid old token stays logged in on wake");

  reset();
  seedUser(past, null);
  localStorage.setItem("sf_local", "{\"bands\":[1]}");
  localStorage.setItem("sf_cache", "{\"bands\":[9]}");
  let legacyHint = "";
  sb._onAuthLost = (msg) => { legacyHint = msg; };
  globalThis.document = { visibilityState: "visible" };
  await sb.auth.refreshOnForeground();
  assert(legacyHint === AUTH_EXPIRED_HINT, "expired old token on wake opens the login");
  assert(localStorage.getItem("sf_token") == null, "expired old token is cleared on wake");
  assert(localStorage.getItem("sf_local").includes("bands"), "wake keeps sf_local");
  assert(localStorage.getItem("sf_cache").includes("9"), "wake keeps sf_cache");

  const appSrc = readFileSync(new URL("../src/App.jsx", import.meta.url), "utf8");
  const authSrc = readFileSync(new URL("../src/auth.jsx", import.meta.url), "utf8");
  const swSrc = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");
  assert(appSrc.includes("acceptLists("), "loadAll uses acceptLists");
  assert(!appSrc.includes("Array.isArray(b)?b:[]"), "loadAll no longer turns errors into empty lists");
  assert(appSrc.includes("visibilitychange"), "app refreshes when it becomes visible");
  assert(authSrc.includes("sb.auth.persist"), "login stores the session through persist");
  assert(!authSrc.includes('setItem("sf_token"'), "login does not write the access token on its own");
  assert(swSrc.includes("spielfertig-v106"), "service worker cache bumped to v106");
  assert(!swSrc.includes("spielfertig-v105"), "does not reuse the previous cache name");
  assert(!swSrc.includes("spielfertig-v104"), "does not reuse the previous cache name");
  assert(!swSrc.includes("spielfertig-v103"), "does not reuse the previous cache name");
  assert(!swSrc.includes("spielfertig-v102"), "does not reuse the previous cache name");
  assert(!swSrc.includes("spielfertig-v101"), "does not reuse the previous cache name");
  assert(!swSrc.includes("spielfertig-v100"), "does not reuse the previous cache name");
  assert(!swSrc.includes("spielfertig-v99"), "does not reuse the previous cache name");
  assert(!swSrc.includes("spielfertig-v98"), "does not reuse the previous cache name");
  assert(!swSrc.includes("spielfertig-v97"), "does not reuse the previous cache name");
  assert(!swSrc.includes("spielfertig-v96"), "does not reuse the previous cache name");
  assert(!swSrc.includes("spielfertig-v95"), "does not reuse the previous cache name");
  assert(!swSrc.includes("spielfertig-v94"), "does not reuse the previous cache name");
  assert(!swSrc.includes("spielfertig-v93"), "does not reuse the previous cache name");
  assert(!swSrc.includes("spielfertig-v92"), "does not reuse the previous cache name");
  assert(!swSrc.includes("spielfertig-v91"), "does not reuse the previous cache name");
  assert(!swSrc.includes("spielfertig-v90"), "does not reuse the previous cache name");
  assert(!swSrc.includes("spielfertig-v89"), "does not reuse the previous cache name");
  assert(!swSrc.includes("spielfertig-v88"), "does not reuse the previous cache name");
  assert(!swSrc.includes("spielfertig-v87"), "does not reuse the older cache name");
  assert(!swSrc.includes("spielfertig-v86"), "does not reuse the older cache name");
  assert(!swSrc.includes("spielfertig-v84"), "does not reuse the open logo PR cache name");

  const overviewSrc = readFileSync(new URL("../src/overview.jsx", import.meta.url), "utf8");
  const rowSrc = readFileSync(new URL("../src/songRow.jsx", import.meta.url), "utf8");
  const sharedSrc = readFileSync(new URL("../src/shared.jsx", import.meta.url), "utf8");
  const editorSrc = readFileSync(new URL("../src/playlistEditor.jsx", import.meta.url), "utf8");
  assert(overviewSrc.includes("localStorage"), "personal notes stay in localStorage");
  assert(!overviewSrc.includes("sb."), "overview does not touch the database client");
  assert(overviewSrc.includes('t("overview.myNote")'), "personal note is labeled");
  assert(overviewSrc.includes('t("overview.noteStays")'), "device-only hint is present");
  assert(sharedSrc.includes('useState("overview")'), "shared setlist opens on the overview");
  assert(editorSrc.includes('t("editor.overview")'), "editor has an overview button");
  assert(rowSrc.includes("fmtDuration(songDuration(song))"), "editor row shows the duration");
  assert(!rowSrc.includes("formatDuration("), "editor row does not print the duration twice");

  assert(setDrummerName([{ playlist_id: 4, set_name: "Set 1", drummer: " Ron " }], 4, "Set 1") === "Ron", "set drummer name is trimmed");
  assert(setDrummerName([{ playlist_id: 4, set_name: "Set 1", drummer: "   " }], 4, "Set 1") === "", "blank set drummer counts as unset");
  assert(setDrummerName([], 4, "Set 2") === "", "missing set drummer counts as unset");
  localStorage.setItem("sf_local", JSON.stringify({
    bands: [], songs: [], gigs: [], playlists: [], playlist_songs: [],
    playlist_set_drummers: [], invites: [], band_members: [],
  }));
  sb.enableLocal();
  const inserted = await sb.insert("playlist_set_drummers", { playlist_id: 7, set_name: "Set 1", drummer: "Ron" });
  assert(inserted && inserted.drummer === "Ron", "local insert keeps the set drummer");
  const listed = await sb.query("playlist_set_drummers", { select: "*", filter: "playlist_id=eq.7" });
  assert(Array.isArray(listed) && listed.length === 1 && listed[0].set_name === "Set 1", "local query finds the set drummer");
  await sb.update("playlist_set_drummers", { drummer: "" }, "playlist_id=eq.7&set_name=eq." + encodeURIComponent("Set 1"));
  const cleared = await sb.query("playlist_set_drummers", { select: "*", filter: "playlist_id=eq.7&set_name=eq." + encodeURIComponent("Set 1") });
  assert(setDrummerName(cleared, 7, "Set 1") === "", "cleared set drummer reads as unset");

  const membersSrc = readFileSync(new URL("../src/members.jsx", import.meta.url), "utf8");
  const detailSrc = readFileSync(new URL("../src/bandDetail.jsx", import.meta.url), "utf8");
  assert(membersSrc.includes("LegalLinks"), "team area shows impressum and datenschutz");
  assert(membersSrc.includes('returnTab="members"'), "legal links from the team remember the band");
  const gigSrc = readFileSync(new URL("../src/gigMode.jsx", import.meta.url), "utf8");
  assert(!gigSrc.includes("LegalLinks") && !gigSrc.includes("?legal="), "gig mode has no legal links");
  assert(membersSrc.includes('t("team.inviteThese")'), "team invite lists manageable bands");
  assert(membersSrc.includes('t("team.inviteHint")'), "invite hint stays");
  assert(membersSrc.includes('t("team.inviteSent")'), "one band still uses the old confirmation");
  assert(detailSrc.includes("bands={allBands}"), "team tab sees the loaded bands");
  assert(!membersSrc.includes("songs") && !membersSrc.includes("setlist"), "invite change stays off songs and setlists");

  const tom = { id: "u1", email: "tom@example.com" };
  const bandRows = [
    { id: 1, name: "Hardy's", user_id: "u1" },
    { id: 2, name: "Combo", user_id: "other" },
    { id: 3, name: "Trio", user_id: "other" },
    { id: 4, name: "Gäste", user_id: "other" },
    { id: 5, name: "Fremd", user_id: "other" },
  ];
  const memberRows = [
    { band_id: 2, user_id: "u1", role: "manager", email: "tom@example.com" },
    { band_id: 3, user_id: "u1", role: "editor", email: "tom@example.com" },
    { band_id: 4, user_id: "u1", role: "viewer", email: "tom@example.com" },
    { band_id: 2, user_id: "ada", role: "editor", email: "ada@example.com" },
  ];
  const canInvite = manageableBands(bandRows, tom, memberRows, bandRows[1]);
  assert(canInvite.map(b => b.id).join(",") === "2,1", "owner and manager, current band first");
  assert(manageableBands([bandRows[0]], tom, [], bandRows[0]).length === 1, "a single managed band stays one");
  assert(inviteButtonLabel(3) === "in 3 Bands einladen", "button names the count");
  assert(inviteButtonLabel(1) === "in 1 Band einladen", "one checked band stays singular");
  assert(inviteButtonLabel(0) === "in 0 Bands einladen", "zero checked bands stays plural");

  const split = partitionInviteTargets(
    [{ id: 1, name: "Hardy's" }, { id: 2, name: "Combo" }, { id: 9, name: "Neu" }],
    "Ada@Example.com",
    memberRows,
    [{ band_id: 9, email: "ada@example.com" }],
  );
  assert(split.fresh.map(b => b.name).join(",") === "Hardy's", "fresh band is invited");
  assert(split.skipped.map(b => b.name).join(",") === "Combo,Neu", "member and open invite are skipped");
  assert(
    inviteResultMessage({ invited: ["A", "B"], skipped: ["Hardy's"], failed: [] }) === "in 2 Bands eingeladen, bei Hardy's schon dabei",
    "skip notice names the band",
  );
  assert(
    inviteResultMessage({
      invited: ["A"],
      skipped: ["Hardy's", "Combo"],
      failed: [{ name: "Trio", rls: true }, { name: "Gäste", rls: false }],
    }) === "in 1 Band eingeladen, bei Hardy's und Combo schon dabei, bei Trio hat's nicht geklappt, die freigabe lässt das nicht zu, bei Gäste hat's nicht geklappt",
    "partial failure stays in one German sentence",
  );
  assert(inviteResultMessage({ invited: [], skipped: [], failed: [] }) === "hat nicht geklappt", "empty result still says it failed");
  assert(isInviteRlsBlock({ code: "42501", message: "new row violates row-level security policy" }), "rls insert is recognized");
  assert(!isInviteRlsBlock({ code: "PGRST204", message: "column role missing" }), "missing role column is not a freigabe block");
  assert(inviteRowOk({ id: 4 }) === true && inviteRowOk({ code: "42501" }) === false, "only a stored row counts as invited");

  reset();
  localStorage.setItem("sf_local", JSON.stringify({
    bands: [], songs: [], gigs: [], playlists: [], playlist_songs: [],
    playlist_set_drummers: [], invites: [{ id: "old", band_id: 2, email: "ada@example.com", role: "editor" }], band_members: memberRows,
  }));
  sb.enableLocal();
  const many = await inviteToBands(sb, {
    targets: [bandRows[0], bandRows[1], { id: 8, name: "Neu" }],
    addr: "ada@example.com",
    role: "manager",
    members: memberRows,
    invites: await sb.query("invites", { select: "band_id,email" }),
  });
  assert(many.message === "in 2 Bands eingeladen, bei Combo schon dabei", "local invites skip the band that already has the person");
  assert(many.failed.length === 0 && many.invited.join(",") === "Hardy's,Neu", "the other bands are invited");
  const storedInvites = await sb.query("invites", { select: "*" });
  const adaInvites = storedInvites.filter(row => row.email === "ada@example.com");
  assert(adaInvites.length === 3, "open invite is kept and two new rows are stored");
  assert(adaInvites.filter(row => row.role === "manager").length === 2, "new invites keep the chosen role");
  assert(adaInvites.some(row => String(row.band_id) === "2" && row.role === "editor"), "the existing invite is not replaced");

  reset();
  const roleToken = fakeJwt(nowSec() + 3600);
  seedUser(roleToken, { refresh_token: "rt-invite", expires_at: nowSec() + 3600 });
  const inviteBodies = [];
  globalThis.fetch = async (url, opts) => {
    if (String(url).includes("/rest/v1/invites")) {
      const body = JSON.parse(opts.body);
      inviteBodies.push(body);
      if (body.role) return jsonResponse(400, { code: "PGRST204", message: "role column missing" });
      return jsonResponse(201, [{ id: 42, band_id: body.band_id, email: body.email }]);
    }
    return jsonResponse(500, { message: "unexpected fetch" });
  };
  const fallback = await insertInvite(sb, 7, "neu@example.com", "viewer");
  assert(inviteRowOk(fallback) && fallback.id === 42, "missing role column falls back to an invite without role");
  assert(inviteBodies.length === 2 && inviteBodies[0].role === "viewer" && inviteBodies[1].role == null, "fallback insert drops only the role");

  reset();
  seedUser(fakeJwt(nowSec() + 3600), { refresh_token: "rt-rls", expires_at: nowSec() + 3600 });
  globalThis.fetch = async (url, opts) => {
    if (String(url).includes("/rest/v1/invites")) {
      const body = JSON.parse(opts.body);
      if (body.band_id === 8) return jsonResponse(403, { code: "42501", message: "new row violates row-level security policy for table \"invites\"" });
      return jsonResponse(201, [{ id: 11, band_id: body.band_id, email: body.email, role: body.role }]);
    }
    return jsonResponse(500, { message: "unexpected fetch" });
  };
  const partial = await inviteToBands(sb, {
    targets: [{ id: 1, name: "Hardy's" }, { id: 8, name: "Combo" }],
    addr: "neu@example.com",
    role: "editor",
    members: [],
    invites: [],
  });
  assert(partial.invited.join(",") === "Hardy's" && partial.failed.length === 1 && partial.failed[0].rls === true, "one band can succeed when another is blocked");
  assert(partial.message === "in 1 Band eingeladen, bei Combo hat's nicht geklappt, die freigabe lässt das nicht zu", "a blocked band is named instead of retried");

  const landingSrc = readFileSync(new URL("../src/landing.jsx", import.meta.url), "utf8");
  assert(landingSrc.includes('t("bands.reorder")'), "band list can start a reorder");
  assert(landingSrc.includes('t("common.done")'), "reorder ends with Fertig");
  assert(landingSrc.includes('t("bands.orderLocal")'), "failed sync keeps a local-only hint");
  assert(landingSrc.includes("saveBandOrder"), "fertig saves through the auth helper");
  assert(landingSrc.includes("if (!orderEdit) onSelect"), "a band does not open while reordering");

  reset();
  seedUser(fakeJwt(nowSec() + 3600), { refresh_token: "rt-order", expires_at: nowSec() + 3600 });
  const orderKey = "sf_band_order:user-1";
  localStorage.setItem(orderKey, JSON.stringify(["stale"]));
  let orderPuts = [];
  globalThis.fetch = async (url, opts) => {
    const method = (opts && opts.method) || "GET";
    if (String(url).includes("/auth/v1/user") && method === "GET") {
      return jsonResponse(200, { id: "user-1", user_metadata: { display_name: "Tom", theme: "dark", band_order: ["from-account"] } });
    }
    return jsonResponse(500, { message: "unexpected fetch" });
  };
  const preferred = await sb.auth.loadBandOrder();
  assert(preferred.join(",") === "from-account", "user_metadata band_order wins over the cache");
  assert(JSON.parse(localStorage.getItem(orderKey)).join(",") === "from-account", "account order refreshes the cache");

  globalThis.fetch = async (url, opts) => {
    const method = (opts && opts.method) || "GET";
    if (String(url).includes("/auth/v1/user") && method === "GET") {
      return jsonResponse(200, { id: "user-1", user_metadata: { display_name: "Tom", theme: "dark", band_order: ["old"] } });
    }
    if (String(url).includes("/auth/v1/user") && method === "PUT") {
      orderPuts.push(JSON.parse(opts.body));
      return jsonResponse(200, { id: "user-1" });
    }
    return jsonResponse(500, { message: "unexpected fetch" });
  };
  const saved = await sb.auth.saveBandOrder(["b2", "b1"]);
  assert(saved.ok === true && saved.remote === true, "band order is saved to the account");
  assert(orderPuts.length === 1 && orderPuts[0].data.band_order.join(",") === "b2,b1", "PUT sends band_order");
  assert(orderPuts[0].data.display_name === "Tom" && orderPuts[0].data.theme === "dark", "other user_metadata keys stay");
  assert(!("password" in orderPuts[0]), "band order update does not send a password");
  assert(JSON.parse(localStorage.getItem(orderKey)).join(",") === "b2,b1", "saved order is cached");

  globalThis.fetch = async (url, opts) => {
    const method = (opts && opts.method) || "GET";
    if (String(url).includes("/auth/v1/user") && method === "GET") {
      return jsonResponse(200, { id: "user-1", user_metadata: { display_name: "Tom" } });
    }
    if (String(url).includes("/auth/v1/user") && method === "PUT") {
      return jsonResponse(500, { message: "netz weg" });
    }
    return jsonResponse(500, { message: "unexpected fetch" });
  };
  const failedSave = await sb.auth.saveBandOrder(["kept"]);
  assert(failedSave.ok === false, "a failed sync is reported");
  assert(JSON.parse(localStorage.getItem(orderKey)).join(",") === "kept", "failed sync keeps the local order");

  localStorage.setItem(orderKey, JSON.stringify(["offline-cache"]));
  globalThis.fetch = async () => jsonResponse(500, { message: "offline" });
  const offlineOrder = await sb.auth.loadBandOrder();
  assert(offlineOrder.join(",") === "offline-cache", "offline load keeps the cached order");

  let heldGet = 0;
  let loadStarted;
  const loadEntered = new Promise(resolve => { loadStarted = resolve; });
  let releaseHeld;
  const held = new Promise(resolve => { releaseHeld = resolve; });
  globalThis.fetch = async (url, opts) => {
    const method = (opts && opts.method) || "GET";
    if (String(url).includes("/auth/v1/user") && method === "GET") {
      heldGet += 1;
      if (heldGet === 1) {
        loadStarted();
        await held;
      }
      return jsonResponse(200, { id: "user-1", user_metadata: { display_name: "Tom", band_order: ["old"] } });
    }
    if (String(url).includes("/auth/v1/user") && method === "PUT") {
      const body = JSON.parse(opts.body);
      assert(body.data.display_name === "Tom" && body.data.band_order.join(",") === "new", "save merges onto the latest metadata");
      return jsonResponse(200, { id: "user-1" });
    }
    return jsonResponse(500, { message: "unexpected fetch" });
  };
  const staleLoad = sb.auth.loadBandOrder();
  await loadEntered;
  const duringLoad = await sb.auth.saveBandOrder(["new"]);
  releaseHeld();
  const afterStale = await staleLoad;
  assert(duringLoad.ok === true, "save during a load still reaches the account");
  assert(afterStale.join(",") === "new", "a late account read does not roll back the new order");
  assert(JSON.parse(localStorage.getItem(orderKey)).join(",") === "new", "cache stays on the saved order");

  reset();
  sb.enableLocal();
  let localFetches = 0;
  globalThis.fetch = async () => { localFetches += 1; return jsonResponse(500, { message: "should not fetch" }); };
  const localSaved = await sb.auth.saveBandOrder(["L2", "L1"]);
  assert(localSaved.ok === true && localSaved.remote === false, "local mode saves without an account");
  assert(localFetches === 0, "local mode does not call auth");
  assert(JSON.parse(localStorage.getItem("sf_band_order:local")).join(",") === "L2,L1", "local mode uses its own cache");
  const localLoaded = await sb.auth.loadBandOrder();
  assert(localLoaded.join(",") === "L2,L1" && localFetches === 0, "local mode reads only localStorage");

  if (failed) {
    console.error(failed + " assertion(s) failed");
    process.exit(1);
  }
  console.log("auth session checks passed");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
