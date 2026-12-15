import { readFileSync } from "node:fs";
import { hapticKind, hapticTap, isNativeCapacitor, performHaptic } from "../src/haptics.js";

let failed = 0;
function assert(cond, msg) {
  if (!cond) {
    failed += 1;
    console.error("FAIL:", msg);
  }
}

const vibrate = () => {};
assert(hapticKind({ native: true, plugin: true, vibrate }) === "capacitor", "native shell with the plugin uses Capacitor");
assert(hapticKind({ native: true, plugin: false, vibrate }) === "vibrate", "native shell without the plugin falls back to vibrate");
assert(hapticKind({ native: false, plugin: true, vibrate }) === "vibrate", "a plugin outside the native shell does not win");
assert(hapticKind({ native: false, plugin: false, vibrate }) === "vibrate", "Android vibrate is the browser fallback");
assert(hapticKind({ native: false, plugin: false }) === "none", "iPhone Safari stays silent");
assert(hapticKind({}) === "none", "missing environment stays silent");
assert(hapticKind({ native: false, vibrate: 10 }) === "none", "vibrate must be a function");

assert(isNativeCapacitor(undefined) === false, "no Capacitor bridge is not native");
assert(isNativeCapacitor({}) === false, "bridge without isNativePlatform is not native");
assert(isNativeCapacitor({ isNativePlatform: () => true }) === true, "native bridge is native");
assert(isNativeCapacitor({ isNativePlatform: () => false }) === false, "web Capacitor is not native");
assert(isNativeCapacitor({ isNativePlatform: () => { throw new Error("no"); } }) === false, "a throwing bridge is not native");

const light = { style: "" };
let vibrated = [];
let imported = 0;
const ok = await performHaptic({
  native: true,
  vibrate: (ms) => { vibrated.push(ms); },
  importHaptics: async () => {
    imported += 1;
    return {
      Haptics: { impact: async (opts) => { light.style = opts.style; } },
      ImpactStyle: { Light: "LIGHT" },
    };
  },
});
assert(ok === "capacitor" && light.style === "LIGHT" && vibrated.length === 0 && imported === 1, "native impact is Light and does not also vibrate");

vibrated = [];
imported = 0;
const missing = await performHaptic({
  native: true,
  vibrate: (ms) => { vibrated.push(ms); },
  importHaptics: async () => { imported += 1; throw new Error("missing"); },
});
assert(missing === "vibrate" && vibrated.join(",") === "10" && imported === 1, "a missing plugin falls back to 10ms");

vibrated = [];
const broke = await performHaptic({
  native: true,
  vibrate: (ms) => { vibrated.push(ms); },
  importHaptics: async () => ({
    Haptics: { impact: async () => { throw new Error("unavailable"); } },
    ImpactStyle: { Light: "LIGHT" },
  }),
});
assert(broke === "vibrate" && vibrated.join(",") === "10", "a failed impact falls back to 10ms");

vibrated = [];
imported = 0;
const android = await performHaptic({
  native: false,
  vibrate: (ms) => { vibrated.push(ms); },
  importHaptics: async () => { imported += 1; return {}; },
});
assert(android === "vibrate" && vibrated.join(",") === "10" && imported === 0, "Android does not load the plugin");

let called = false;
const ios = await performHaptic({
  native: false,
  importHaptics: async () => { called = true; return {}; },
});
assert(ios === "none" && called === false, "iPhone Safari does nothing and does not load the plugin");

const blocked = await performHaptic({
  native: false,
  vibrate: () => { throw new Error("blocked"); },
});
assert(blocked === "none", "a blocked vibrate stays silent");

const nativeOnly = await performHaptic({ native: true });
assert(nativeOnly === "none", "native shell without a plugin or vibrate stays silent");

hapticTap();
await new Promise((r) => setTimeout(r, 0));

const gig = readFileSync(new URL("../src/gigMode.jsx", import.meta.url), "utf8");
assert(gig.includes('import { hapticTap } from "./haptics"'), "gig mode uses the helper");
assert(gig.includes("const buzz = () => { hapticTap(); }"), "a swipe tap uses the helper");
const selectAt = gig.indexOf("const selectSong");
const selectBody = gig.slice(selectAt, selectAt + 200);
assert(selectBody.includes("hapticTap()") && selectBody.includes("setCurrentSongId(song.ps_id)"), "moving to the next song taps");
assert(gig.includes("onMetronome={() => hapticTap()}"), "metronome start and stop taps");
assert(!gig.includes("navigator.vibrate"), "gig mode does not vibrate on its own");

for (const file of ["shared.jsx", "songs.jsx", "songRow.jsx", "setlist.jsx"]) {
  const src = readFileSync(new URL("../src/" + file, import.meta.url), "utf8");
  assert(!src.includes("hapticTap") && !src.includes("./haptics"), file + " is left alone");
}

if (failed) {
  console.error(failed + " assertion(s) failed");
  process.exit(1);
}
console.log("haptic checks passed");
