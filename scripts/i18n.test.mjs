import { register } from "node:module";

register(new URL("./ext-loader.mjs", import.meta.url));

const { AUTH_EXPIRED_HINT, OFFLINE_SAVE_HINT } = await import("../src/core.js");
const {
  STRINGS,
  detectLang,
  translate,
  setLabel,
  setChip,
  formatLongDate,
  presentNotice,
  missingKeyReport,
  ENCORE_SET,
} = await import("../src/i18n.js");
const { formatSetlistText } = await import("../src/setlistText.js");
const { inviteButtonLabel } = await import("../src/inviteBands.js");

let failed = 0;
function assert(cond, msg) {
  if (!cond) {
    failed += 1;
    console.error("FAIL:", msg);
  }
}

const report = missingKeyReport();
assert(report.missingInEn.length === 0, "English is missing " + report.missingInEn.join(", "));
assert(report.missingInDe.length === 0, "German is missing " + report.missingInDe.join(", "));
assert(Object.keys(STRINGS.de).length === Object.keys(STRINGS.en).length, "DE and EN have the same number of keys");
Object.keys(STRINGS.de).forEach((key) => {
  assert(typeof STRINGS.de[key] === "string" && STRINGS.de[key] !== "", "empty German " + key);
  assert(typeof STRINGS.en[key] === "string" && STRINGS.en[key] !== "", "empty English " + key);
});

assert(STRINGS.de["auth.expired"] === AUTH_EXPIRED_HINT, "German session hint matches the stored notice");
assert(STRINGS.de["offline.save"] === OFFLINE_SAVE_HINT, "German offline save hint matches the stored notice");
assert(presentNotice("en", AUTH_EXPIRED_HINT) === STRINGS.en["auth.expired"], "expired notice switches to English");
assert(presentNotice("de", OFFLINE_SAVE_HINT) === OFFLINE_SAVE_HINT, "German offline notice stays German");
assert(presentNotice("en", "Africa") === "Africa", "song titles are not translated");

assert(detectLang({ storage: { getItem: () => "en" }, navigator: { language: "de-DE" } }) === "en", "saved choice wins");
assert(detectLang({ storage: { getItem: () => "de" }, navigator: { language: "en-US" } }) === "de", "saved German wins");
assert(detectLang({ storage: { getItem: () => "fr" }, navigator: { languages: ["de-AT", "en"] } }) === "de", "de-AT is German");
assert(detectLang({ storage: { getItem: () => null }, navigator: { languages: ["de"] } }) === "de", "navigator.languages de");
assert(detectLang({ storage: { getItem: () => null }, navigator: { language: "de-CH" } }) === "de", "navigator.language de-CH");
assert(detectLang({ storage: { getItem: () => null }, navigator: { languages: ["en-US", "de"] } }) === "en", "English preference comes first");
assert(detectLang({ storage: { getItem: () => null }, navigator: { languages: ["fr-FR", "de-DE"] } }) === "de", "unsupported locale falls through to German");
assert(detectLang({ storage: { getItem: () => null }, navigator: { languages: ["fr-FR"] } }) === "en", "non-German locale defaults to English");
assert(detectLang({ storage: { getItem: () => null }, navigator: null }) === "en", "no navigator defaults to English");
assert(detectLang({ storage: { getItem: () => { throw new Error("blocked"); } }, navigator: { language: "de" } }) === "de", "storage failure still detects German");

assert(translate("en", "set.encore") === "Encore", "encore label in English");
assert(translate("de", "set.encore") === "Zugaben", "encore label in German");
assert(translate("en", "no.such.key") === "no.such.key", "unknown key is returned");
assert(translate("en", "bands.inDays", { n: 3 }) === "in 3 days", "interpolation");
assert(setLabel(ENCORE_SET, "en") === "Encore", "UI name for the generated encore set");
assert(setLabel(ENCORE_SET, "de") === "Zugaben", "German encore set name");
assert(setLabel("Set 1", "en") === "Set 1", "numbered sets stay numbered");
assert(setLabel("Mein Abend", "en") === "Mein Abend", "custom set names stay untouched");
assert(setLabel("Zugaben extra", "en") === "Zugaben extra", "a user name that only starts like the encore set stays untouched");
assert(setChip("Set 2", "en") === "S2", "short set chip");
assert(setChip("Zugaben", "en") === "Encore", "encore chip uses the English label");
assert(setChip("Zugaben", "de") === "Zugaben", "German encore chip stays Zugaben");

assert(formatLongDate("2026-08-15", "de") === "15. August 2026", "German long date");
assert(formatLongDate("2026-08-15", "en") === "August 15, 2026", "English long date");
assert(formatLongDate("nope", "en") === "", "bad date is empty");

const shared = formatSetlistText({
  playlist: { id: 7, name: "Probe" },
  gig: { name: "Probe", date: "2026-08-15" },
  allSongs: [{ id: 1, title: "Rosanna", artist: "Toto" }],
  playlistSongs: [{ playlist_id: 7, song_id: 1, set_name: "Zugaben", position: 1 }],
  lang: "en",
});
assert(shared.includes("Encore"), "English share text labels the generated encore set");
assert(shared.includes("August 15, 2026"), "English share text uses an English date");
assert(shared.includes("Rosanna"), "share text keeps the song title");
assert(!shared.includes("Zugaben"), "English share text does not keep the German encore heading");

const german = formatSetlistText({
  playlist: { id: 7, name: "Probe" },
  gig: { name: "Probe", date: "2026-08-15" },
  allSongs: [{ id: 1, title: "Rosanna", artist: "Toto" }],
  playlistSongs: [{ playlist_id: 7, song_id: 1, set_name: "Zugaben", position: 1 }],
});
assert(german.includes("Zugaben"), "share text stays German when no language is passed");
assert(german.includes("15. August 2026"), "default share date stays German");

assert(inviteButtonLabel(1) === "in 1 Band einladen", "invite button stays German by default");
assert(inviteButtonLabel(1, "en") === "Invite to 1 band", "invite button in English");
assert(inviteButtonLabel(3, "de") === "in 3 Bands einladen", "explicit German invite button");

if (failed) {
  console.error(failed + " assertion(s) failed");
  process.exit(1);
}
console.log("i18n checks passed");
