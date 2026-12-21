import { drummerPatch, isNativeShell, multiDrummerUi } from "../src/native.js";

let failed = 0;
function assert(cond, msg) {
  if (!cond) {
    failed += 1;
    console.error("FAIL:", msg);
  }
}

assert(isNativeShell(undefined) === false, "no window is not the native shell");
assert(isNativeShell({}) === false, "a browser without Capacitor keeps the web app");
assert(multiDrummerUi({}) === true, "the web app keeps Multi-Drummer");
assert(multiDrummerUi({ Capacitor: { isNativePlatform: () => false } }) === true, "Capacitor web keeps Multi-Drummer");
assert(isNativeShell({ Capacitor: { isNativePlatform: () => true } }) === true, "native shell is detected");
assert(multiDrummerUi({ Capacitor: { isNativePlatform: () => true } }) === false, "the native shell hides Multi-Drummer");
assert(isNativeShell({ Capacitor: { getPlatform: () => "ios" } }) === true, "ios platform counts as native");
assert(multiDrummerUi({ Capacitor: { getPlatform: () => "web" } }) === true, "web platform stays on the web path");
assert(isNativeShell({ Capacitor: { isNativePlatform: () => { throw new Error("no"); } } }) === false, "a throwing bridge stays on the web path");

assert(drummerPatch("Ron").drummer === "Ron", "an existing drummer is written back");
assert(drummerPatch("Tom").drummer === "Tom", "Tom is written back");
assert(!("drummer" in drummerPatch("")), "a blank drummer is left off the payload");
assert(!("drummer" in drummerPatch("   ")), "whitespace does not wipe the column");
assert(!("drummer" in drummerPatch(null)), "null does not wipe the column");
assert(!("drummer" in drummerPatch(undefined)), "a missing drummer is left off the payload");

if (failed) {
  console.error(failed + " failed");
  process.exit(1);
}
console.log("native-shell ok");
