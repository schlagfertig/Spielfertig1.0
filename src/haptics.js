/** Kurzer Tap. In der App Impact Light, auf Android 10 ms, im iPhone-Safari still. */

const HAPTIC_MS = 10;

export function isNativeCapacitor(cap) {
  if (!cap || typeof cap.isNativePlatform !== "function") return false;
  try { return !!cap.isNativePlatform(); }
  catch (_) { return false; }
}

/** capacitor | vibrate | none. The plugin counts only inside the native shell. */
export function hapticKind({ native, plugin, vibrate } = {}) {
  if (native && plugin) return "capacitor";
  if (typeof vibrate === "function") return "vibrate";
  return "none";
}

export async function performHaptic(env = {}) {
  let plugin = false;
  let impact = null;
  if (env.native && typeof env.importHaptics === "function") {
    try {
      const mod = await env.importHaptics();
      const Haptics = mod && mod.Haptics;
      const ImpactStyle = mod && mod.ImpactStyle;
      if (Haptics && typeof Haptics.impact === "function" && ImpactStyle && ImpactStyle.Light) {
        plugin = true;
        impact = () => Haptics.impact({ style: ImpactStyle.Light });
      }
    } catch (_) {}
  }
  const kind = hapticKind({ native: !!env.native, plugin, vibrate: env.vibrate });
  if (kind === "capacitor") {
    try {
      await impact();
      return "capacitor";
    } catch (_) {}
  }
  if (typeof env.vibrate === "function") {
    try {
      env.vibrate(HAPTIC_MS);
      return "vibrate";
    } catch (_) {}
  }
  return "none";
}

function readEnv() {
  const cap = typeof window !== "undefined" ? window.Capacitor : undefined;
  const vibrate = typeof navigator !== "undefined" && typeof navigator.vibrate === "function"
    ? navigator.vibrate.bind(navigator)
    : undefined;
  return {
    native: isNativeCapacitor(cap),
    vibrate,
    importHaptics: () => import("@capacitor/haptics"),
  };
}

export function hapticTap() {
  performHaptic(readEnv()).catch(() => {});
}
