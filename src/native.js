/** True inside the Capacitor iOS/iPad (or Android) shell. The browser stays false. */
export function isNativeShell(win) {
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

/** Multi-Drummer stays in the Web App. The native shell hides that UI. */
export function multiDrummerUi(win) {
  return !isNativeShell(win);
}

/**
 * Drummer column for a song write.
 * A blank value is left off the payload so a hidden picker cannot wipe the stored name.
 */
export function drummerPatch(drummer) {
  if (drummer == null) return {};
  const name = String(drummer);
  if (!name.trim()) return {};
  return { drummer: name };
}

/** Statusleiste nur in der Store-Hülle. Im Browser passiert nichts. */
export async function initNative() {
  if (!isNativeShell()) return;
  try {
    const { StatusBar, Style } = await import("@capacitor/status-bar");
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: "#161a1d" });
  } catch {
    /* Browser oder Plugin fehlt */
  }
}
