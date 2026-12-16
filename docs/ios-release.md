# iOS: Simulator-Check und TestFlight

Die Hülle liegt unter `ios/`. Anzeigename auf dem Home-Bildschirm: **Schlagfertig‽ Live**. Kennung: `de.schlagfertig.live`. Version im Projekt: 1.0, Build 1. Abhängigkeiten kommen über CocoaPods, das ist die Vorgabe von Capacitor 7.6.

Simulator-Check und TestFlight laufen auf dem Runner `xcode-27` (arm64, macOS 27). Dort ist Xcode 27.1 der Default über `/Applications/Xcode.app`. Der Workflow wählt mit `xcode-select` das neueste installierte Xcode 27 und bricht ab, wenn `xcodebuild -version` nicht mit 27 beginnt. Damit gilt das iOS-27-SDK. Das Deployment Target bleibt **iOS 15.0**: das ist die Untergrenze von Xcode 27, und das Podfile hebt die Capacitor-Pods (Vorlage 14.0) darauf an. Node 22 und CocoaPods 1.17 liegen auf dem Image. Signierung und Secrets sind unverändert.

Der Eintrag in App Store Connect existiert schon: Name „Schlagfertig‽ Live“, Apple-ID 6847477716, SKU `schlagfertig-live`. Keinen zweiten Eintrag anlegen.

## Was von allein läuft

`.github/workflows/ios-build.yml` baut die App für den iOS-Simulator, ohne Signatur und ohne Upload. Der Lauf startet bei einem Pull Request, der `ios/`, `capacitor.config.json`, `package.json` oder `package-lock.json` ändert, und zusätzlich von Hand unter Actions → **iOS Simulator** → Run workflow.

Lokal, nach Änderungen an der Web-App:

```bash
npm run build:ios
```

Das ist `vite build` und danach `npx cap sync ios`. `ios/` nicht noch einmal mit `npx cap add ios` anlegen.

## TestFlight, nur von Hand

`.github/workflows/ios-testflight.yml` startet **nur** über Actions → **iOS TestFlight** → Run workflow. Es gibt keinen Lauf bei Push oder Pull Request. Fehlt ein Secret, bricht der Lauf sofort ab. Dann wird nichts signiert und nichts hochgeladen.

Der Lauf archiviert **ohne** Signatur (`CODE_SIGNING_ALLOWED=NO`). Automatische Signierung schon beim Archiv verlangt ein Development-Profil, und das geht nur mit einem registrierten Gerät. Beim Export signiert `xcodebuild -exportArchive` für den App Store (`method` `app-store-connect`, `signingStyle` `automatic`, `destination` `upload`) und lädt nach TestFlight hoch. Dafür gibt es kein Development-Profil und kein Gerät.

Die Versionsnummer bleibt 1.0. Die Build-Nummer im hochgeladenen Archiv ist die Laufnummer von GitHub Actions, damit ein zweiter Upload nicht an Build 1 hängen bleibt. Im Repository bleibt Build 1 stehen.

Die Kennung `de.schlagfertig.live` legt der Export nur an, wenn der API-Schlüssel das darf. Cloud-Signierung (`-allowProvisioningUpdates`) braucht die Rolle **Admin** oder Account Holder. Ein Schlüssel mit der Rolle **App-Manager** kann einen schon signierten Build hochladen, aber kein App-Store-Profil und kein Distribution-Zertifikat anlegen und die Kennung nicht registrieren. Der hinterlegte Schlüssel ist App-Manager. Der nächste Lauf scheitert am Export, bis der Schlüssel Admin ist oder ein Admin Zertifikat, Kennung und App-Store-Profil schon angelegt hat.

## Secrets

Eintragen unter **GitHub → dieses Repository → Settings → Secrets and variables → Actions → New repository secret**. Repository-Secrets, nicht Environment-Secrets. Dieselben Namen, genau so:

| Secret | Inhalt |
| --- | --- |
| `ASC_KEY_ID` | Key ID des API-Schlüssels, z. B. `AB12CD34EF` |
| `ASC_ISSUER_ID` | Issuer ID, die UUID über der Schlüsselliste |
| `ASC_KEY_P8` | Der komplette Text der Datei `AuthKey_<Key ID>.p8`, inklusive der Zeilen `-----BEGIN PRIVATE KEY-----` und `-----END PRIVATE KEY-----` |
| `APPLE_TEAM_ID` | Team-ID, 10 Zeichen, aus dem Apple-Developer-Konto |

Die `.p8`-Datei gibt es nur einmal beim Anlegen. Apple zeigt sie danach nicht wieder an. Nicht ins Repository legen, nicht committen.

### Wo die Werte bei Apple stehen

1. [App Store Connect](https://appstoreconnect.apple.com) → **Benutzer und Zugriffsrechte** → **Integrationen** → **App Store Connect API**.
2. Team-Schlüssel erzeugen. Für diesen Ablauf muss die Rolle **Admin** sein (oder Account Holder). **App-Manager** reicht nicht: der Export legt Kennung, Distribution-Zertifikat und App-Store-Profil selbst an.
3. Key ID und Issuer ID ablesen. Die `.p8` herunterladen und ihren Text in `ASC_KEY_P8` einfügen.
4. Team-ID: [developer.apple.com/account](https://developer.apple.com/account) → **Membership details** → **Team ID**. Das ist `APPLE_TEAM_ID`.

Kein weiteres Signatur-Secret. Es wird kein `.p12` und kein Provisioning Profile ins Repository gelegt. Die Signierung läuft über den API-Schlüssel und die Team-ID.

## Was dieser Stand nicht tut

Es wird hier nichts signiert und nichts zu Apple geschickt. Der Simulator-Check prüft, dass das Xcode-Projekt baut. Ob die App in TestFlight ankommt, sieht man erst nach dem manuellen Lauf, wenn die vier Secrets gesetzt sind.
