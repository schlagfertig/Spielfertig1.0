// Incoming schlagfertiglive:// links from the Schlagfertig app.
// The web address bar stays on consumeAddressBarShare() and never auto-imports.
//
// Cold start: SceneDelegate forwards the URL to ApplicationDelegateProxy, which
// stores lastURL and posts capacitorOpenURL. @capacitor/app then emits
// appUrlOpen (retained until JS listens) and getLaunchUrl() reads lastURL.
// Both can describe the same open, so a short gate keeps a single dialog.
// Warm start only comes through appUrlOpen.

import { isNativeShell } from "./native.js";
import {
  ShareImportError,
  createLiveImportGate,
  decodePayload,
  readLiveImportUrl,
} from "./songShareImport.js";

const gate = createLiveImportGate();

export async function handleLiveImportUrl(url, onResult, accept, now) {
  if (typeof onResult !== "function") return;
  const allow = typeof accept === "function" ? accept : gate;
  if (!allow(url, now)) return;
  const parsed = readLiveImportUrl(url);
  if (!parsed || parsed.kind === "ignore") return;
  if (parsed.kind !== "import" || !parsed.payload) {
    onResult({ ok: false, error: new ShareImportError("bad") });
    return;
  }
  try {
    const song = await decodePayload(parsed.payload);
    onResult({ ok: true, song });
  } catch (e) {
    onResult({ ok: false, error: e instanceof ShareImportError ? e : new ShareImportError("bad") });
  }
}

export async function startLiveSongImportListener(onResult) {
  if (typeof onResult !== "function" || !isNativeShell()) return () => {};
  let alive = true;
  let remove = () => {};
  try {
    const { App } = await import("@capacitor/app");
    const handle = await App.addListener("appUrlOpen", (event) => {
      if (!alive) return;
      handleLiveImportUrl(event && event.url, onResult);
    });
    remove = () => {
      try {
        if (handle && typeof handle.remove === "function") handle.remove();
      } catch (_) {}
    };
    try {
      const launch = await App.getLaunchUrl();
      if (alive && launch && launch.url) await handleLiveImportUrl(launch.url, onResult);
    } catch (_) {}
  } catch (_) {}
  return () => {
    alive = false;
    remove();
  };
}
