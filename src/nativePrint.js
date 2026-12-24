/** Native iOS AirPrint. Browser and Android keep the existing web print path. */

export const DEFAULT_PRINT_JOB = "Schlagfertig Live";

export function isNativeIos(cap) {
  if (!cap) return false;
  try {
    const native = typeof cap.isNativePlatform === "function" ? !!cap.isNativePlatform() : false;
    const platform = typeof cap.getPlatform === "function" ? cap.getPlatform() : "";
    return native && platform === "ios";
  } catch (_) {
    return false;
  }
}

export function isPrintCancel(result) {
  return !!(result && (result.cancelled === true || result.completed === false));
}

export function printErrorMessage(err) {
  if (!err) return "";
  if (typeof err === "string") return err.trim();
  const text = err.message || err.errorMessage || err.localizedDescription || "";
  return String(text).trim();
}

async function loadNativePrintPlugin() {
  const { registerPlugin } = await import("@capacitor/core");
  return registerPlugin("NativePrint");
}

/**
 * Open the iOS print sheet with a complete HTML document.
 * Cancel resolves `{ completed: false, cancelled: true }` and does not throw.
 */
export async function printHtmlNative({ html, jobName, plugin } = {}) {
  const markup = String(html == null ? "" : html);
  if (!markup.trim()) throw new Error("html is required");
  const NativePrint = plugin || await loadNativePrintPlugin();
  if (!NativePrint || typeof NativePrint.printHtml !== "function") {
    throw new Error("NativePrint is unavailable");
  }
  const result = await NativePrint.printHtml({
    html: markup,
    jobName: jobName || DEFAULT_PRINT_JOB,
  });
  if (isPrintCancel(result)) return { completed: false, cancelled: true };
  return { completed: true, cancelled: false };
}

/**
 * Native iOS → AirPrint. Every other platform → the caller's web print opener.
 * `window.print()` is never used on native iOS.
 */
export async function deliverPrintHtml({ html, jobName, cap, plugin, openWebPrint } = {}) {
  if (isNativeIos(cap)) {
    return printHtmlNative({ html, jobName, plugin });
  }
  if (typeof openWebPrint === "function") openWebPrint(html);
  return { web: true };
}
