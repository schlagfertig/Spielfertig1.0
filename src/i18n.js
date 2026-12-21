// Lightweight DE/EN copy. User-entered titles, notes, lyrics and names are never passed through translate.

const LANG_KEY = "sf_lang";
const ENCORE_SET = "Zugaben";

const MONTHS = {
  de: ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"],
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
};

const ROWS = [
  ["lang.switch", "Sprache", "Language"],
  ["lang.de", "Deutsch", "German"],
  ["lang.en", "Englisch", "English"],

  ["meta.description", "Setlist & Songdatenbank · SCHLAGFERTIG‽ Live", "Setlists and song database · SCHLAGFERTIG‽ Live"],

  ["crash.title", "Etwas ist schiefgelaufen.", "Something went wrong."],
  ["crash.body", "Deine Daten sind sicher gespeichert. Ein Neuladen sollte helfen.", "Your data is saved. Reloading should fix it."],
  ["crash.reload", "Neu laden", "Reload"],

  ["offline.bar", "Offline – du siehst den zuletzt geladenen Stand", "Offline – you're seeing the last loaded version"],
  ["offline.save", "Keine Verbindung – Änderung nicht gespeichert", "No connection – change was not saved"],

  ["common.back", "← Zurück", "← Back"],
  ["common.cancel", "Abbrechen", "Cancel"],
  ["common.delete", "Löschen", "Delete"],
  ["common.save", "Speichern", "Save"],
  ["common.saving", "Speichere…", "Saving…"],
  ["common.close", "Schließen", "Close"],
  ["common.done", "Fertig", "Done"],
  ["common.loading", "LADEN…", "LOADING…"],
  ["common.failed", "hat nicht geklappt", "That didn't work"],
  ["common.errorPrefix", "Fehler: {detail}", "Error: {detail}"],
  ["common.unknown", "unbekannt", "unknown"],
  ["common.all", "Alle", "All"],
  ["common.none", "Keine", "None"],
  ["common.copy", "Kopieren", "Copy"],
  ["common.songs", "Songs", "Songs"],
  ["common.song", "Song", "Song"],
  ["common.sets", "Sets", "Sets"],
  ["common.display", "Anzeige", "Display"],
  ["common.notes", "Notizen", "Notes"],
  ["common.lyrics", "Lyrics", "Lyrics"],
  ["common.drummer", "Drummer", "Drummer"],
  ["common.theme", "Hell/Dunkel umschalten", "Switch light and dark"],
  ["common.themeShort", "Hell/Dunkel", "Light/Dark"],
  ["common.collapseHeader", "Kopfzeile einklappen", "Collapse header"],
  ["common.expandHeader", "Kopfzeile aufklappen", "Expand header"],
  ["common.confirmDeleteTitle", "Löschen bestätigen", "Confirm delete"],
  ["common.noNote", "Keine Notiz", "No notes"],
  ["common.exampleNotes", "z.B. Count-In\nBD auf 1\nSchluss: Keys", "e.g. count-in\nkick on 1\nending: keys"],
  ["common.collapse", "Einklappen", "Collapse"],
  ["common.expand", "Aufklappen", "Expand"],
  ["common.collapseUp", "Einklappen ▲", "Collapse ▲"],
  ["common.expandDown", "Aufklappen ▼", "Expand ▼"],

  ["set.encore", "Zugaben", "Encore"],
  ["set.encoreMark", "● ZUGABEN", "● ENCORE"],

  ["auth.login", "Anmelden", "Log in"],
  ["auth.register", "Registrieren", "Sign up"],
  ["auth.email", "E-Mail", "Email"],
  ["auth.password", "Passwort", "Password"],
  ["auth.loading", "Lädt…", "Loading…"],
  ["auth.create", "Konto erstellen", "Create account"],
  ["auth.localContinue", "nur auf diesem gerät weiter", "continue on this device only"],
  ["auth.needBoth", "Bitte E-Mail und Passwort eingeben.", "Enter an email and a password."],
  ["auth.badCredentials", "E-Mail oder Passwort stimmt nicht.", "Email or password doesn't match."],
  ["auth.confirmEmail", "Bitte zuerst die Bestätigungs-E-Mail öffnen.", "Open the confirmation email first."],
  ["auth.badKey", "Supabase-API-Key wird abgelehnt.", "The Supabase API key was rejected."],
  ["auth.confirmSent", "Bestätigungs-E-Mail gesendet! Bitte bestätigen, dann einloggen.", "Confirmation email sent. Confirm it, then log in."],
  ["auth.confirmWord", "Bestätigung", "Confirmation"],
  ["auth.unexpected", "Unerwartete Antwort vom Server. {detail}", "Unexpected response from the server. {detail}"],
  ["auth.empty", "leer", "empty"],
  ["auth.timeout", "Dauert zu lang — einmal neu laden und nochmal anmelden.", "That took too long — reload once and sign in again."],
  ["auth.expired", "deine anmeldung ist abgelaufen – bitte neu anmelden.", "Your session expired – please sign in again."],
  ["auth.notSignedIn", "nicht angemeldet", "not signed in"],
  ["auth.localStay", "daten bleiben auf diesem gerät.", "Your data stays on this device."],
  ["auth.accountDeleted", "dein konto ist gelöscht.", "Your account has been deleted."],

  ["load.fail", "Ladefehler: {error}", "Couldn't load: {error}"],

  ["takeover.title", "daten von diesem gerät in dein konto übernehmen?", "Move the data on this device into your account?"],
  ["takeover.here", "hier liegen {bits}.", "On this device: {bits}."],
  ["takeover.hereEmpty", "hier liegen ein paar sachen.", "There's a bit of data on this device."],
  ["takeover.copy", "alles wird neu in deinem konto angelegt. auf dem gerät bleibt eine kopie.", "Everything is created again in your account. A copy stays on the device."],
  ["takeover.later", "später", "Later"],
  ["takeover.working", "übernehme…", "Moving…"],
  ["takeover.go", "übernehmen", "Move it"],
  ["takeover.done", "liegt jetzt in deinem konto. auf dem gerät bleibt eine kopie.", "It's in your account now. A copy stays on the device."],
  ["takeover.partial", "hat nicht geklappt. ein teil liegt vielleicht noch im konto.", "That didn't work. Part of it may already be in the account."],
  ["takeover.none", "hat nicht geklappt. es wurde nichts halb gespeichert.", "That didn't work. Nothing was saved halfway."],

  ["bands.kicker", "Bands", "Bands"],
  ["bands.which", "Welche Band spielst du?", "Which band are you playing with?"],
  ["bands.reorder", "Reihenfolge ändern", "Change order"],
  ["bands.orderLocal", "Reihenfolge nur auf diesem Gerät gespeichert.", "Order saved on this device only."],
  ["bands.songsSetlist", "Songs & Setlist", "Songs & setlist"],
  ["bands.songCount", "{n} Songs", "{n} songs"],
  ["bands.moveUp", "{name} nach oben", "Move {name} up"],
  ["bands.moveDown", "{name} nach unten", "Move {name} down"],
  ["bands.gigFallback", "Gig", "Gig"],
  ["bands.add", "Neue Band anlegen", "Add a band"],
  ["bands.account", "Konto", "Account"],
  ["bands.today", "Heute", "Today"],
  ["bands.tomorrow", "Morgen", "Tomorrow"],
  ["bands.inDays", "in {n} Tagen", "in {n} days"],

  ["band.new", "Neue Band", "New band"],
  ["band.name", "Band-Name", "Band name"],
  ["band.color", "Farbe", "Color"],
  ["band.emoji", "Emoji", "Emoji"],
  ["band.drummers", "Drummer", "Drummers"],
  ["band.drummerHint", "z.B. Tom, Tobi", "e.g. Tom, Toby"],
  ["band.create", "Band erstellen", "Create band"],
  ["band.created", "Band erstellt!", "Band created!"],
  ["band.deleted", "Band gelöscht.", "Band deleted."],
  ["band.deleteAsk", "Band wirklich löschen?", "Delete this band?"],
  ["band.deleteBody", "Alle Songs, Gigs und Setlists werden gelöscht.", "All songs, gigs and setlists will be deleted."],
  ["band.deleteForever", "Endgültig löschen", "Delete for good"],
  ["color.teal", "Teal", "Teal"],
  ["color.red", "Rot", "Red"],
  ["color.gold", "Gold", "Gold"],
  ["color.violet", "Violett", "Violet"],
  ["color.blue", "Blau", "Blue"],
  ["color.green", "Grün", "Green"],

  ["account.signedIn", "Angemeldet als", "Signed in as"],
  ["account.localName", "Lokal", "On this device"],
  ["account.backup", "Backup sichern", "Save a backup"],
  ["account.import", "Backup importieren", "Import a backup"],
  ["account.localBody", "nur auf diesem gerät. songs und setlists bleiben hier. sichere sie über backup, oder melde dich mit dem konto an.", "On this device only. Songs and setlists stay here. Save a backup, or sign in with an account."],
  ["account.signIn", "mit konto anmelden", "Sign in with an account"],
  ["account.changePw", "Passwort ändern", "Change password"],
  ["account.newPw", "Neues Passwort…", "New password…"],
  ["account.confirmPw", "Passwort bestätigen…", "Confirm password…"],
  ["account.savePw", "Passwort speichern", "Save password"],
  ["account.pwChanged", "Passwort geändert!", "Password changed!"],
  ["account.pwShort", "Mindestens 6 Zeichen.", "At least 6 characters."],
  ["account.pwMismatch", "Passwörter stimmen nicht überein.", "Passwords don't match."],
  ["account.deleteBody", "konto löschen nimmt deine bands mit songs und setlists mit. in bands von anderen bist du danach nicht mehr dabei.", "Deleting the account removes your bands, songs and setlists. You also leave bands that belong to other people."],
  ["account.delete", "konto löschen", "Delete account"],
  ["account.logout", "Abmelden", "Log out"],
  ["account.localLogout", "Lokal", "On this device"],
  ["account.deleteAsk", "konto löschen?", "Delete the account?"],
  ["account.deleteFinal", "wirklich endgültig?", "Delete it for good?"],
  ["account.deleteWarn", "deine bands, songs und setlists werden gelöscht. in bands von anderen bist du nicht mehr dabei. das geht nicht zurück.", "Your bands, songs and setlists will be deleted. You'll leave bands that belong to other people. This can't be undone."],
  ["account.deleteGone", "danach ist das konto weg. anmelden geht damit nicht mehr.", "After this the account is gone. You won't be able to sign in with it."],
  ["account.deleting", "lösche…", "Deleting…"],
  ["account.deleteForever", "endgültig löschen", "Delete for good"],
  ["account.continue", "weiter", "Continue"],
  ["account.deleteFailed", "hat nicht geklappt. dein konto ist noch da.", "That didn't work. Your account is still there."],
  ["account.deleteRpc", "löschen fehlgeschlagen", "Couldn't delete the account"],

  ["backup.pickTitle", "Backup – Bands wählen", "Backup – choose bands"],
  ["backup.pickBody", "Wähle die Bands, die in die Datei sollen.", "Choose which bands go into the file."],
  ["backup.noneYet", "Noch keine Band.", "No band yet."],
  ["backup.saveCount", "Datei speichern ({n})", "Save file ({n})"],
  ["backup.noneSelected", "Keine Band ausgewählt.", "No band selected."],
  ["backup.savedCount", "Backup-Datei gespeichert ({n}).", "Backup file saved ({n})."],
  ["backup.saveFailed", "Datei konnte nicht gespeichert werden.", "The file couldn't be saved."],
  ["backup.exportError", "Export-Fehler: {detail}", "Export error: {detail}"],
  ["backup.readyTitle", "Backup – Daten sichern", "Backup – save your data"],
  ["backup.readyBody", "Die Datei sollte gerade heruntergeladen worden sein. Sonst hier nochmal speichern oder den Text kopieren.", "The file should have downloaded. If not, save it again here or copy the text."],
  ["backup.saveFile", "Datei speichern", "Save file"],
  ["backup.saved", "Datei gespeichert.", "File saved."],
  ["backup.copyManual", "Bitte manuell kopieren", "Copy it by hand"],
  ["backup.copied", "Backup kopiert!", "Backup copied!"],
  ["backup.importTitle", "Backup importieren", "Import a backup"],
  ["backup.importAccount", "datei ins konto laden. das legt alles noch einmal an. auf dem gerät wird nichts gelöscht.", "Load the file into the account. Everything is created again. Nothing on the device is deleted."],
  ["backup.importLocal", "Füge das gesicherte JSON ein oder wähle die Datei. Vorhandene Daten auf diesem Gerät werden ersetzt.", "Paste the saved JSON or choose the file. Existing data on this device will be replaced."],
  ["backup.paste", "JSON hier einfügen…", "Paste JSON here…"],
  ["backup.importing", "Importiere…", "Importing…"],
  ["backup.importGo", "Importieren", "Import"],
  ["backup.inAccount", "liegt jetzt in deinem konto.", "It's in your account now."],
  ["backup.imported", "Import fertig: {bands} Bands, {songs} Songs.", "Import finished: {bands} bands, {songs} songs."],
  ["backup.unreadable", "die datei konnte nicht gelesen werden", "The file couldn't be read"],
  ["backup.invalid", "Import-Fehler: {detail}", "Import error: {detail}"],
  ["backup.invalidFallback", "ungültiges Backup", "invalid backup"],
  ["import.empty", "die datei ist leer", "The file is empty"],

  ["nav.songs", "🎶 Songs", "🎶 Songs"],
  ["nav.setlist", "📋 Setlist", "📋 Setlist"],
  ["nav.team", "👥 Team", "👥 Team"],

  ["songs.countLabel", "Songs", "Songs"],
  ["songs.select", "☑ Auswählen", "☑ Select"],
  ["songs.selectDone", "✕ Auswahl beenden", "✕ Done selecting"],
  ["songs.chosen", "{n} gewählt", "{n} selected"],
  ["songs.toBand", "⎘ In Band", "⎘ To band"],
  ["songs.delete", "🗑 Löschen", "🗑 Delete"],
  ["songs.search", "Suchen…", "Search…"],
  ["songs.sortDefault", "Standard", "Default"],
  ["songs.sortTitle", "A–Z Titel", "A–Z title"],
  ["songs.sortArtist", "A–Z Interpret", "A–Z artist"],
  ["songs.new", "+ Neuer Song", "+ New song"],
  ["songs.titleReq", "Titel *", "Title *"],
  ["songs.artistReq", "Artist *", "Artist *"],
  ["songs.bpmReq", "BPM *", "BPM *"],
  ["songs.duration", "Dauer 3:45", "Length 3:45"],
  ["songs.importForm", "Ablauf aus Schlagfertig einfügen", "Paste a form from Schlagfertig"],
  ["songs.add", "Song hinzufügen", "Add song"],
  ["songs.added", "Song hinzugefügt!", "Song added!"],
  ["songs.saved", "Song gespeichert!", "Song saved!"],
  ["songs.saveFailed", "song konnte nicht gespeichert werden.", "The song couldn't be saved."],
  ["songs.deleted", "Song gelöscht.", "Song deleted."],
  ["songs.deletedMany", "{n} Songs gelöscht.", "{n} songs deleted."],
  ["songs.copiedMany", "{n} Songs kopiert.", "{n} songs copied."],
  ["songs.empty", "Keine Songs", "No songs"],
  ["songs.addToSetlist", "Zur Setlist hinzufügen", "Add to setlist"],
  ["songs.pickGig", "— Gig wählen —", "— Choose a gig —"],
  ["songs.pickPlaylist", "— Playlist wählen —", "— Choose a playlist —"],
  ["songs.alreadyIn", "Song ist bereits in dieser Playlist!", "That song is already in this playlist!"],
  ["songs.addedCheck", "Song hinzugefügt ✓", "Song added ✓"],
  ["songs.addCheck", "Hinzufügen ✓", "Add ✓"],
  ["songs.edit", "Song bearbeiten", "Edit song"],
  ["songs.title", "Titel", "Title"],
  ["songs.artist", "Artist", "Artist"],
  ["songs.bpm", "BPM", "BPM"],
  ["songs.lyricsPh", "Songtext hier einfügen…", "Paste lyrics here…"],
  ["songs.deleteAsk", "„{name}\" wirklich löschen?", "Really delete “{name}”?"],
  ["songs.deleteManyAsk", "{n} Songs wirklich löschen? Das kann nicht rückgängig gemacht werden.", "Really delete {n} songs? This can't be undone."],
  ["songs.copyTitle", "{n} Songs in andere Band kopieren", "Copy {n} songs to another band"],
  ["songs.copyBody", "Die markierten Songs werden als Kopie in der Ziel-Band angelegt. Das Original bleibt erhalten.", "The selected songs are copied into the target band. The originals stay put."],
  ["songs.targetBand", "Ziel-Band", "Target band"],
  ["songs.pickBand", "— Band wählen —", "— Choose a band —"],
  ["songs.copyGo", "Kopieren ✓", "Copy ✓"],

  ["chart.meter", "Metrum", "Meter"],
  ["chart.feel", "Feel", "Feel"],
  ["chart.countIn", "Count-In", "Count-in"],
  ["chart.countInPh", "2T Click, Sticks…", "2-bar click, sticks…"],
  ["chart.opening", "Opening", "Opening"],
  ["chart.form", "Form", "Form"],
  ["chart.empty", "Blöcke antippen — z.B. I8 V16 C8 Out4", "Tap blocks — e.g. I8 V16 C8 Out4"],
  ["chart.cue", "Cue…", "Cue…"],
  ["chart.ending", "Ende", "Ending"],
  ["chart.endingPh", "Hit auf 1, Rit., Fermate…", "Hit on 1, rit., fermata…"],
  ["chart.endPrefix", "Ende: {text}", "End: {text}"],
  ["chart.popupOpen", "Songablauf", "Song form"],
  ["chart.popupMark", "Ablauf", "Form"],
  ["chart.popupClose", "Songablauf schließen", "Close song form"],
  ["chart.popupAria", "Songablauf · {title}", "Song form · {title}"],
  ["chart.durationOpen", "Dauer offen", "Length unknown"],

  ["share.title", "Ablauf einfügen", "Paste a form"],
  ["share.help", "In der Schlagfertig-App: „Teilen“ → „Link kopieren“, dann hier einfügen.", "In the Schlagfertig app: Share → Copy link, then paste it here."],
  ["share.paste", "Einfügen", "Paste"],
  ["share.clipFail", "Zwischenablage nicht lesbar. Link bitte von Hand einsetzen.", "Couldn't read the clipboard. Paste the link by hand."],
  ["share.replaceWarn", "Der Song hat schon einen Ablauf. Er wird ersetzt.", "This song already has a form. It will be replaced."],
  ["share.fromLink", "Aus dem Link", "From the link"],
  ["share.noTitle", "Ohne Titel", "Untitled"],
  ["share.noArtist", "Ohne Interpret", "No artist"],
  ["share.takeNames", "Titel/Interpret übernehmen", "Use title and artist"],
  ["share.namesAuto", "Titel und Interpret werden übernommen.", "Title and artist will be used."],
  ["share.namesStay", "Nur zur Kontrolle. Titel und Artist dieses Songs bleiben unverändert.", "Just to check. This song's title and artist stay as they are."],
  ["share.takeBpmNew", "BPM übernehmen: {bpm}", "Use BPM: {bpm}"],
  ["share.takeBpm", "BPM übernehmen: {from} → {to}", "Use BPM: {from} → {to}"],
  ["share.replace", "Ersetzen", "Replace"],
  ["share.apply", "Übernehmen", "Apply"],
  ["share.bad", "Das ist kein gültiger Songablauf-Link.", "That isn't a valid song-form link."],
  ["share.newer", "Dieser Link stammt aus einer neueren Schlagfertig-Version", "This link comes from a newer version of Schlagfertig"],
  ["share.support", "Dieser komprimierte Link lässt sich in diesem Browser nicht lesen. Bitte in Schlagfertig erneut „Link kopieren“.", "This browser can't read this compressed link. In Schlagfertig, copy the link again."],

  ["liveImport.title", "Songablauf aus Schlagfertig", "Song form from Schlagfertig"],
  ["liveImport.lead", "Schlagfertig hat diesen Ablauf geschickt.", "Schlagfertig sent this form."],
  ["liveImport.band", "Band", "Band"],
  ["liveImport.bpm", "{bpm} BPM", "{bpm} BPM"],
  ["liveImport.parts", "{n} Teile", "{n} parts"],
  ["liveImport.create", "Als neuen Song anlegen", "Create as new song"],
  ["liveImport.assign", "Bestehendem Song zuordnen", "Assign to existing song"],
  ["liveImport.search", "Song suchen…", "Search songs…"],
  ["liveImport.suggested", "Vorschlag", "Suggested"],
  ["liveImport.noSongs", "In dieser Band sind noch keine Songs.", "This band has no songs yet."],
  ["liveImport.noMatch", "Kein Song passt zur Suche.", "No song matches that search."],
  ["liveImport.pickBand", "Band wählen", "Choose a band"],
  ["liveImport.noBands", "Lege zuerst eine Band an. Danach kannst du den Ablauf übernehmen.", "Create a band first. Then you can keep this form."],
  ["liveImport.overwrite", "„{name}“ hat schon einen Songablauf. Er wird ersetzt. Titel und Interpret bleiben.", "“{name}” already has a song form. It will be replaced. Title and artist stay."],
  ["liveImport.replace", "Ablauf ersetzen", "Replace form"],
  ["liveImport.assignGo", "Diesem Song zuordnen", "Assign to this song"],
  ["liveImport.created", "Songablauf als neuer Song angelegt.", "Song form saved as a new song."],
  ["liveImport.assigned", "Songablauf zugeordnet.", "Song form assigned."],
  ["liveImport.readOnly", "In dieser Band kannst du Songs nicht ändern.", "You can't edit songs in this band."],
  ["liveImport.errorTitle", "Songablauf nicht lesbar", "Couldn't read this song form"],

  ["row.moveTo", "Verschieben nach", "Move to"],
  ["row.set", "SET", "SET"],
  ["row.slot", "PLATZ", "SLOT"],
  ["row.drag", "Ziehen zum Verschieben", "Drag to move"],
  ["row.remove", "Song entfernen", "Remove song"],
  ["row.editAria", "{title} bearbeiten", "Edit {title}"],
  ["row.notes", "Notizen", "Notes"],
  ["row.clickStop", "Stop", "Stop"],
  ["row.clickStart", "Start", "Start"],

  ["prefs.notes", "📝 Notizen", "📝 Notes"],
  ["prefs.lyrics", "📓 Lyrics", "📓 Lyrics"],
  ["prefs.click", "⏱ Click", "⏱ Click"],
  ["prefs.drummer", "🥁 Drummer", "🥁 Drummer"],
  ["prefs.chart", "▦ Chart", "▦ Chart"],
  ["prefs.chartPopup", "▣ Pop-up", "▣ Pop-up"],
  ["prefs.chartPopupTitle", "Songablauf als Pop-up — die Setlist bleibt kompakt", "Song form as a pop-up — the setlist stays compact"],

  ["setlists.title", "Setlists", "Setlists"],
  ["setlists.new", "+ Neue Setlist", "+ New setlist"],
  ["setlists.gigName", "Gig-Name (Venue / Anlass)", "Gig name (venue / occasion)"],
  ["setlists.date", "Datum", "Date"],
  ["setlists.firstHint", "Erste Playlist kommt automatisch — gleich zum Bearbeiten.", "The first playlist is created for you — you can edit it right away."],
  ["setlists.creating", "Lege an…", "Creating…"],
  ["setlists.create", "Setlist anlegen", "Create setlist"],
  ["setlists.empty", "Noch keine Gigs — leg die erste Setlist an.", "No gigs yet — create the first setlist."],
  ["setlists.playlistCount", "{n} Playlists", "{n} playlists"],
  ["setlists.gigFail", "Gig konnte nicht erstellt werden.", "The gig couldn't be created."],
  ["setlists.created", "Setlist angelegt!", "Setlist created!"],
  ["setlists.gigOnly", "Gig erstellt — Playlist bitte manuell anlegen.", "Gig created — add the playlist by hand."],
  ["setlists.backGigs", "← Gigs", "← Gigs"],
  ["setlists.another", "+ Weitere Playlist", "+ Another playlist"],
  ["setlists.namePh", "z. B. Probe, Alternative…", "e.g. rehearsal, alternate…"],
  ["setlists.createPl", "Erstellen", "Create"],
  ["setlists.plCreated", "Playlist erstellt!", "Playlist created!"],
  ["setlists.plFail", "Playlist konnte nicht erstellt werden.", "The playlist couldn't be created."],
  ["setlists.noPl", "Noch keine Playlists — leg die erste an.", "No playlists yet — create the first one."],
  ["setlists.songCount", "{n} Songs", "{n} songs"],
  ["setlists.open", "Öffnen →", "Open →"],
  ["setlists.templateTitle", "Als Vorlage: {name}", "Use as a template: {name}"],
  ["setlists.templateBody", "Alle Songs werden in die neue Playlist kopiert.", "Every song is copied into the new playlist."],
  ["setlists.templateName", "Name der neuen Playlist", "Name of the new playlist"],
  ["setlists.targetGig", "Ziel-Gig", "Target gig"],
  ["setlists.copying", "Kopiere…", "Copying…"],
  ["setlists.copyGo", "Playlist erstellen ✓", "Create playlist ✓"],
  ["setlists.copyFail", "Kopieren fehlgeschlagen.", "Copy failed."],
  ["setlists.copied", "Playlist kopiert!", "Playlist copied!"],
  ["setlists.rename", "Playlist umbenennen", "Rename playlist"],
  ["setlists.renamePh", "Neuer Name…", "New name…"],
  ["setlists.renameGo", "Umbenennen ✓", "Rename ✓"],
  ["setlists.renamed", "Playlist umbenannt!", "Playlist renamed!"],
  ["setlists.deletePl", "\"{name}\" löschen?", "Delete \"{name}\"?"],
  ["setlists.deletedPl", "Playlist gelöscht.", "Playlist deleted."],
  ["setlists.deleteGig", "Gig „{name}\" löschen?", "Delete gig “{name}”?"],
  ["setlists.deletedGig", "Gig gelöscht.", "Gig deleted."],

  ["editor.back", "← Zurück", "← Back"],
  ["editor.songCount", "{n} Songs", "{n} songs"],
  ["editor.dragHint", " · am Griff ziehen", " · drag the handle"],
  ["editor.orderOn", " · Reihenfolge an", " · reorder on"],
  ["editor.order", "Folge", "Order"],
  ["editor.import", "Import", "Import"],
  ["editor.pdf", "PDF", "PDF"],
  ["editor.share", "Teilen", "Share"],
  ["editor.link", "Link", "Link"],
  ["editor.overview", "Übersicht", "Overview"],
  ["editor.gig", "Gig", "Gig"],
  ["editor.search", "In der Playlist suchen…", "Search this playlist…"],
  ["editor.pool", "Songpool", "Song pool"],
  ["editor.free", "({n} frei)", "({n} free)"],
  ["editor.poolWide", "Am Griff ziehen und im Set ablegen. Tippen sammelt — ＋ legt in {set}.", "Drag the handle and drop it on a set. Tap to collect — ＋ adds it to {set}."],
  ["editor.poolDrag", "Ziehen und auf ein Set legen — oder antippen zum Sammeln.", "Drag onto a set — or tap to collect."],
  ["editor.poolTap", "Tippe Songs an — Reihenfolge wie du tippst. Dann ein Set wählen.", "Tap songs — the order is the order you tap. Then choose a set."],
  ["editor.poolSearch", "Pool durchsuchen…", "Search the pool…"],
  ["editor.poolEmptySearch", "Keine freien Songs für diese Suche.", "No free songs match this search."],
  ["editor.poolEmpty", "Keine freien Songs — alle sind schon in der Playlist.", "No free songs — they're all already in the playlist."],
  ["editor.poolNone", "Keine freien Songs.", "No free songs."],
  ["editor.picked", "{n} gewählt · Tipp-Reihenfolge", "{n} selected · tap order"],
  ["editor.clear", "Leeren", "Clear"],
  ["editor.addList", "+ Liste", "+ List"],
  ["editor.closeList", "✕ Schließen", "✕ Close"],
  ["editor.songOne", "{n} Song", "{n} song"],
  ["editor.songMany", "{n} Songs", "{n} songs"],
  ["editor.drummerFor", "Drummer für {set}", "Drummer for {set}"],
  ["editor.drummerTitle", "Drummer für dieses Set. Leer heißt: wie am Song.", "Drummer for this set. Empty means: same as the song."],
  ["editor.asSong", "wie Song", "Same as song"],
  ["editor.drummerFail", "Drummer konnte nicht gespeichert werden.", "The drummer couldn't be saved."],
  ["editor.takeCount", "{n} in {set} übernehmen", "Add {n} to {set}"],
  ["editor.dropHere", "Hier ablegen", "Drop here"],
  ["editor.emptySet", "Leeres Set", "Empty set"],
  ["editor.dragHere", "Hierher ziehen", "Drag here"],
  ["editor.toEnd", "Ans Ende", "To the end"],
  ["editor.emptyPool", "Leeres Set — aus dem Pool herziehen", "Empty set — drag songs in from the pool"],
  ["editor.addedMany", "{n} Songs in {set}", "{n} songs in {set}"],
  ["editor.linkCopied", "Link kopiert! An Putzerfische senden 🐟", "Link copied! Send it to the crew 🐟"],
  ["editor.copied", "Setlist kopiert", "Setlist copied"],
  ["editor.shareFail", "Teilen hat nicht geklappt", "Couldn't share"],
  ["editor.shareDialog", "Setlist teilen", "Share setlist"],
  ["editor.printTitle", "Setlist drucken", "Print setlist"],
  ["editor.printBody", "Punkte abwählen = größere Schrift für die Boden-Setlist. Drummer-Farben gibt es auf dem Ausdruck nicht.", "Turn items off for larger type on a floor setlist. Drummer colors don't print."],
  ["editor.printSize", "Punkte abwählen = größere Schrift für die Boden-Setlist.", "Turn items off for larger type on a floor setlist."],
  ["editor.printNoColors", "Drummer-Farben gibt es auf dem Ausdruck nicht.", "Drummer colors don't print."],
  ["editor.print", "Drucken", "Print"],
  ["editor.importTitle", "Setlist importieren", "Import a setlist"],
  ["editor.importBody", "Text einfügen. SET 1 / SET 2 / SET 3 / ZUGABEN werden erkannt.", "Paste text. SET 1 / SET 2 / SET 3 / ENCORE (and ZUGABEN) are recognized."],
  ["editor.importPh", "SET 1\n1. Titel – Artist", "SET 1\n1. Title – Artist"],
  ["editor.importClear", "Bestehende Songs vorher leeren", "Clear existing songs first"],
  ["editor.importStats", "{hit} erkannt · {miss} ohne Treffer", "{hit} matched · {miss} not found"],
  ["editor.notFound", "nicht gefunden", "not found"],
  ["editor.importing", "Importiere…", "Importing…"],
  ["editor.importGo", "{n} Songs übernehmen", "Add {n} songs"],
  ["editor.imported", "{n} Songs importiert", "{n} songs imported"],

  ["pdf.view", "Ansicht", "View"],
  ["pdf.notes", "Notizen", "Notes"],
  ["pdf.lyrics", "Lyrics", "Lyrics"],
  ["pdf.click", "Click / BPM", "Click / BPM"],
  ["pdf.drummer", "Drummer", "Drummer"],
  ["pdf.chart", "Chart", "Chart"],
  ["pdf.print", "Drucken", "Print"],
  ["pdf.close", "Schließen", "Close"],
  ["pdf.songs", "{n} Songs", "{n} songs"],
  ["pdf.footer", "ZEIT FÜR GUTEN SOUND", "TIME FOR GOOD SOUND"],

  ["overview.view", "Ansicht", "View"],
  ["overview.overview", "Übersicht", "Overview"],
  ["overview.live", "Live", "Live"],
  ["overview.sets", "Sets", "Sets"],
  ["overview.total", "Gesamt {time}", "Total {time}"],
  ["overview.songOne", "{n} Song", "{n} song"],
  ["overview.songMany", "{n} Songs", "{n} songs"],
  ["overview.drums", "Drums: {name}", "Drums: {name}"],
  ["overview.title", "Titel", "Title"],
  ["overview.artist", "Artist", "Artist"],
  ["overview.time", "Zeit", "Time"],
  ["overview.empty", "Noch keine Songs.", "No songs yet."],
  ["overview.noteAria", "{title} Notiz", "{title} note"],
  ["overview.songFallback", "Song", "Song"],
  ["overview.myNote", "Meine Notiz", "My note"],
  ["overview.deviceOnly", "Nur auf diesem Gerät", "Only on this device"],
  ["overview.notePh", "z. B. Snare lauter", "e.g. snare louder"],
  ["overview.noteStays", "Die Notiz bleibt nur auf diesem Gerät.", "This note stays only on this device."],
  ["overview.deviceHint", "nur auf diesem Gerät", "only on this device"],
  ["overview.delete", "Löschen", "Delete"],
  ["overview.tapHint", "Song antippen für eine eigene Notiz. Nur auf diesem Gerät.", "Tap a song to add your own note. Only on this device."],
  ["overview.durationOpen", "Dauer offen", "Length unknown"],

  ["team.title", "Team", "Team"],
  ["team.inviteHead", "+ einladen", "+ invite"],
  ["team.email", "e-mail", "email"],
  ["team.invite", "einladen", "invite"],
  ["team.inviteThese", "In diesen Bands einladen", "Invite to these bands"],
  ["team.inviteHint", "die person meldet sich mit dieser e-mail an und ist dann dabei. die rolle kannst du später noch ändern.", "They sign in with this email and they're in. You can change the role later."],
  ["team.inviteSent", "einladung ist raus.", "Invite sent."],
  ["team.rlsCheck", "offene einladungen lassen sich nicht prüfen, die freigabe lässt das nicht zu.", "Open invites can't be checked — sharing doesn't allow it."],
  ["team.checkFail", "offene einladungen konnten nicht geprüft werden.", "Open invites couldn't be checked."],
  ["team.inviteGone", "einladung ist weg.", "Invite removed."],
  ["team.removed", "ist raus.", "Removed."],
  ["team.youLeft", "du bist raus.", "You've left."],
  ["team.you", "du", "you"],
  ["team.owner", "besitzer", "owner"],
  ["team.member", "mitglied", "member"],
  ["team.pending", "noch nicht dabei", "not in yet"],
  ["team.empty", "noch niemand sonst im team.", "Nobody else on the team yet."],
  ["team.leave", "aus der band gehen", "Leave this band"],
  ["team.loadError", "ladefehler: {detail}", "Couldn't load: {detail}"],
  ["role.viewer", "nur lesen", "view only"],
  ["role.editor", "bearbeiten", "edit"],
  ["role.manager", "verwalten", "manage"],
  ["role.owner", "besitzer", "owner"],
  ["invite.buttonOne", "in {n} Band einladen", "Invite to {n} band"],
  ["invite.buttonMany", "in {n} Bands einladen", "Invite to {n} bands"],
  ["invite.invitedOne", "in {n} Band eingeladen", "invited to {n} band"],
  ["invite.invitedMany", "in {n} Bands eingeladen", "invited to {n} bands"],
  ["invite.already", "bei {names} schon dabei", "already in {names}"],
  ["invite.rls", "bei {names} hat's nicht geklappt, die freigabe lässt das nicht zu", "didn't work for {names}, sharing doesn't allow it"],
  ["invite.other", "bei {names} hat's nicht geklappt", "didn't work for {names}"],
  ["invite.failed", "hat nicht geklappt", "That didn't work"],
  ["invite.and", "und", "and"],

  ["gig.close", "Gig-Mode schließen", "Close gig mode"],
  ["gig.screenOn", "Bildschirm bleibt an", "Screen stays on"],
  ["gig.swipeHint", "Tipp: Song nach links wischen = aus, nach rechts = als Nächstes", "Tip: swipe a song left to cut it, right to play it next"],
  ["gig.queued", "nächster", "next"],
  ["gig.cut", "gestrichen", "cut"],
  ["gig.noteClose", "Notiz schließen", "Close note"],
  ["gig.noteOpen", "Notiz hinterlegt", "Note saved"],
  ["gig.editNotes", "Notizen bearbeiten", "Edit notes"],
  ["gig.notesTitle", "Notizen · {title}", "Notes · {title}"],
  ["gig.on", "An", "On"],
  ["gig.off", "Aus", "Off"],
  ["gig.undo", "Rückgängig", "Undo"],
  ["gig.playNext", "Als Nächstes", "Play next"],
  ["gig.skipTitle", "Song streichen", "Cut this song"],
  ["gig.restore", "Wieder aktivieren", "Bring it back"],
  ["gig.out", "AUS", "CUT"],
  ["gig.in", "AN", "ON"],
  ["gig.now", "Now", "Now"],
  ["gig.next", "Next", "Next"],
  ["gig.last", "Letzter Song", "Last song"],
  ["gig.start", "Start", "Start"],
  ["gig.clickOff", "Click aus", "Click off"],
  ["gig.clickOn", "Click an", "Click on"],
  ["gig.tap", "Tempo klopfen", "Tap the tempo"],
  ["gig.meter", "Taktart", "Time signature"],
  ["gig.pedal", "Fußpedal: Leertaste oder Pfeile — vor / zurück, nicht beim Tippen.", "Foot pedal: space or arrow keys — forward / back, ignored while typing."],

  ["shared.loading", "SETLIST LÄDT…", "LOADING SETLIST…"],
  ["shared.missing", "Setlist nicht gefunden oder nicht freigegeben.", "Setlist not found, or it isn't shared."],
  ["shared.loadFail", "Fehler beim Laden.", "Couldn't load."],
  ["shared.viewOnly", "NUR ANSICHT", "VIEW ONLY"],
  ["shared.empty", "Keine Songs in diesem Set", "No songs in this set"],

  ["legal.imprint", "Impressum", "Legal notice"],
  ["legal.privacy", "Datenschutz", "Privacy"],
  ["legal.back", "← Zurück", "← Back"],
  ["legal.country", "Deutschland", "Germany"],
  ["legal.addressPending", "Anschrift wird noch ergänzt (Pflichtangabe nach § 5 DDG).", "Street address still to be added (required under § 5 DDG)."],
  ["legal.contact", "Kontakt", "Contact"],
  ["legal.email", "E-Mail: {email}", "Email: {email}"],
  ["legal.updated", "Stand: September 2026", "Updated: September 2026"],

  ["legal.im.h1", "Angaben gemäß § 5 DDG", "Information under § 5 DDG"],
  ["legal.im.h2", "Verantwortlich für den Inhalt", "Responsible for content"],
  ["legal.im.h3", "Angebot", "What this is"],
  ["legal.im.p3", "{brand} ist eine Web-App zur Verwaltung von Songs, Notizen, Charts und Setlists für Bands. Betreiber ist {name} unter der Marke {studio}.", "{brand} is a web app for managing songs, notes, charts and setlists for bands. It is run by {name} under the {studio} name."],
  ["legal.im.h4", "EU-Streitschlichtung", "EU dispute resolution"],
  ["legal.im.p4", "Die Europäische Kommission stellt eine Plattform zur Online-Streitbeilegung (OS) bereit: ec.europa.eu/consumers/odr. Wir sind nicht verpflichtet und nicht bereit, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.", "The European Commission provides a platform for online dispute resolution (ODR): ec.europa.eu/consumers/odr. We are not obliged to take part in dispute resolution before a consumer arbitration board, and we do not."],
  ["legal.im.h5", "Haftung für Inhalte und Links", "Liability for content and links"],
  ["legal.im.p5", "Die Inhalte dieser App wurden mit Sorgfalt erstellt. Für die Richtigkeit, Vollständigkeit und Aktualität können wir keine Gewähr übernehmen. Externe Links werden zum Zeitpunkt der Verknüpfung geprüft; für spätere Änderungen sind die jeweiligen Betreiber verantwortlich.", "The content of this app was prepared with care. We can't guarantee that it is accurate, complete or up to date. External links are checked when they are added; later changes are the responsibility of the sites they point to."],

  ["legal.pr.h1", "1. Verantwortlicher", "1. Who is responsible"],
  ["legal.pr.h2", "2. Welche Daten wir verarbeiten", "2. What data we process"],
  ["legal.pr.p2a", "Konto: E-Mail-Adresse und Passwort-Hash (Passwort wird bei uns nicht im Klartext gespeichert). Die Anmeldung läuft über unseren Login-Dienst Supabase.", "Account: email address and a password hash (we never store the password in plain text). Sign-in runs through our login service, Supabase."],
  ["legal.pr.p2b", "App-Inhalte: Bands, Songs, BPM, Drummer, Notizen, Lyrics, Charts, Gigs, Playlists und geteilte Setlists, soweit du sie anlegst.", "App content: bands, songs, BPM, drummer, notes, lyrics, charts, gigs, playlists and shared setlists, as far as you create them."],
  ["legal.pr.p2c", "Technik: Beim Aufruf speichern Hosting-Anbieter üblich Server-Logs (IP, Zeitpunkt, User-Agent) für kurze Zeit zur Betriebssicherheit.", "Technical: when you open the app, the host typically stores server logs (IP, time, user agent) for a short time to keep the service secure."],
  ["legal.pr.p2d", "Lokal auf deinem Gerät: Anmelde-Infos, Anzeige-Einstellungen und optional ein Offline-Zwischenspeicher im Browser. Das sind keine Tracking-Cookies.", "On your device: sign-in info, display settings, your language choice, and an optional offline cache in the browser. These are not tracking cookies."],
  ["legal.pr.h3", "3. Zwecke und Rechtsgrundlagen", "3. Why, and the legal basis"],
  ["legal.pr.p3a", "Vertrag bzw. vorvertragliche Nutzung der App (Art. 6 Abs. 1 lit. b DSGVO): Konto, Songs, Setlists.", "Contract, or steps before a contract, to use the app (GDPR Art. 6 (1) (b)): account, songs, setlists."],
  ["legal.pr.p3b", "Berechtigtes Interesse (Art. 6 Abs. 1 lit. f DSGVO): sicherer Betrieb, Missbrauchsabwehr, Anzeige deiner eigenen Inhalte.", "Legitimate interest (GDPR Art. 6 (1) (f)): running the service securely, stopping abuse, and showing you your own content."],
  ["legal.pr.p3c", "Einwilligung (Art. 6 Abs. 1 lit. a DSGVO): nur soweit du Inhalte über einen Freigabe-Link bewusst öffentlich machst.", "Consent (GDPR Art. 6 (1) (a)): only when you deliberately make content public with a share link."],
  ["legal.pr.h4", "4. Teilen von Setlists", "4. Sharing setlists"],
  ["legal.pr.p4", "Wenn du eine Playlist freigibst, kann jede Person mit dem Link Titel, Artist, BPM, Notizen, Chart und Lyrics dieser Setlist sehen — ohne Login. Den Link solltest du nur an Menschen geben, die diese Daten sehen dürfen. Das Freigeben kannst du in der App wieder beenden.", "When you share a playlist, anyone with the link can see that setlist's titles, artists, BPM, notes, chart and lyrics — without logging in. Only give the link to people who are allowed to see that. You can stop sharing from inside the app."],
  ["legal.pr.h5", "5. Empfänger / Auftragsverarbeitung", "5. Who else receives data"],
  ["legal.pr.p5a", "Hosting der Web-App: Vercel Inc., USA. Abruf über {site}.", "Web app hosting: Vercel Inc., USA. The app is served from {site}."],
  ["legal.pr.p5b", "Datenbank, Dateien und Anmeldung: Supabase. Server können in der EU oder außerhalb stehen; Übermittlungen laufen über Standardvertragsklauseln, soweit nötig.", "Database, files and sign-in: Supabase. Servers may be in the EU or outside it; transfers use standard contractual clauses where that is required."],
  ["legal.pr.p5c", "Wir verkaufen keine Daten und schalten keine Werbung.", "We don't sell data and we don't run ads."],
  ["legal.pr.h6", "6. Speicherdauer", "6. How long we keep it"],
  ["legal.pr.p6", "Kontodaten und App-Inhalte bleiben gespeichert, solange das Konto besteht bzw. die Band die Daten behält. Nach Löschung eines Songs, einer Band oder des Kontos entfernen wir die zugehörigen Datensätze, soweit keine gesetzlichen Aufbewahrungspflichten entgegenstehen. Server-Logs werden vom Hoster üblich nach wenigen Tagen bis Wochen gelöscht.", "Account data and app content stay stored while the account exists, or while the band keeps the data. After you delete a song, a band or the account, we remove the related records unless the law requires us to keep them. The host typically deletes server logs after a few days or weeks."],
  ["legal.pr.h7", "7. Deine Rechte", "7. Your rights"],
  ["legal.pr.p7a", "Du hast das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung, Datenübertragbarkeit und Widerspruch gegen Verarbeitungen auf Basis berechtigten Interesses. Dafür reicht eine E-Mail an {email}.", "You can ask for access, correction, deletion, restriction, portability, and you can object to processing based on legitimate interest. An email to {email} is enough."],
  ["legal.pr.p7b", "Das Konto kannst du in der App selbst löschen. Die E-Mail bleibt für die anderen Rechte.", "You can delete the account yourself in the app. The email is there for the other rights."],
  ["legal.pr.p7c", "Außerdem hast du das Recht, dich bei einer Datenschutzaufsichtsbehörde zu beschweren. Zuständig ist in der Regel die Behörde deines Wohnsitzes in Deutschland.", "You can also complain to a data protection authority. That is usually the authority for where you live in Germany."],
  ["legal.pr.h8", "8. Pflichtangaben", "8. What you have to provide"],
  ["legal.pr.p8", "Ohne E-Mail und Passwort ist kein Konto möglich. Song- und Setlist-Inhalte sind freiwillig, ohne sie bleibt die App aber leer.", "An account needs an email and a password. Song and setlist content is optional, but without it the app stays empty."],
  ["legal.pr.h9", "9. Keine Tracking-Cookies", "9. No tracking cookies"],
  ["legal.pr.p9", "Wir setzen kein Google Analytics, kein Meta-Pixel und keine Werbecookies. Ein Cookie-Banner ist deshalb derzeit nicht nötig. Ändert sich das, aktualisieren wir diese Erklärung.", "We don't use Google Analytics, a Meta pixel, or advertising cookies. A cookie banner isn't needed for that right now. If that changes, we'll update this notice."],
];

function build(rows) {
  const de = {};
  const en = {};
  const seen = new Set();
  rows.forEach((row) => {
    const key = row[0];
    if (seen.has(key)) throw new Error("duplicate i18n key " + key);
    seen.add(key);
    if (row[1] == null || row[1] === "" || row[2] == null || row[2] === "") throw new Error("empty i18n value " + key);
    de[key] = row[1];
    en[key] = row[2];
  });
  return { de, en };
}

const STRINGS = build(ROWS);

function translate(lang, key, vars) {
  const code = lang === "de" ? "de" : "en";
  let value = STRINGS[code][key];
  if (value == null) value = STRINGS.en[key];
  if (value == null) value = STRINGS.de[key];
  if (value == null) return key;
  if (!vars) return value;
  return value.replace(/\{(\w+)\}/g, (_, name) => (vars[name] == null ? "" : String(vars[name])));
}

function baseLang(tag) {
  return String(tag || "").toLowerCase().split("-")[0];
}

function detectLang(options) {
  const storage = options && Object.prototype.hasOwnProperty.call(options, "storage")
    ? options.storage
    : (typeof localStorage !== "undefined" ? localStorage : null);
  const nav = options && Object.prototype.hasOwnProperty.call(options, "navigator")
    ? options.navigator
    : (typeof navigator !== "undefined" ? navigator : null);
  try {
    const saved = storage && typeof storage.getItem === "function" ? storage.getItem(LANG_KEY) : null;
    if (saved === "de" || saved === "en") return saved;
  } catch (_) {}
  const list = [];
  if (nav) {
    const langs = nav.languages;
    if (langs && langs.length) {
      for (let i = 0; i < langs.length; i++) list.push(langs[i]);
    } else if (nav.language) list.push(nav.language);
  }
  for (let i = 0; i < list.length; i++) {
    const base = baseLang(list[i]);
    if (base === "de") return "de";
    if (base === "en") return "en";
  }
  return "en";
}

function persistLang(lang) {
  const code = lang === "de" ? "de" : "en";
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(LANG_KEY, code);
  } catch (_) {}
  return code;
}

function applyDocumentLang(lang) {
  const code = lang === "de" ? "de" : "en";
  if (typeof document === "undefined" || !document.documentElement) return code;
  document.documentElement.lang = code;
  const meta = document.querySelector('meta[name="description"]');
  if (meta) meta.setAttribute("content", translate(code, "meta.description"));
  return code;
}

function setLabel(name, lang) {
  if (name === ENCORE_SET) return translate(lang, "set.encore");
  return name == null ? "" : String(name);
}

function setChip(name, lang) {
  const match = /^Set (\d+)$/.exec(name || "");
  if (match) return "S" + match[1];
  return setLabel(name, lang);
}

function formatLongDate(iso, lang) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ""));
  if (!match) return "";
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(year, month - 1, day);
  if (dt.getFullYear() !== year || dt.getMonth() !== month - 1 || dt.getDate() !== day) return "";
  const code = lang === "en" ? "en" : "de";
  const name = MONTHS[code][month - 1];
  if (code === "en") return name + " " + day + ", " + year;
  return String(day).padStart(2, "0") + ". " + name + " " + year;
}

const NOTICE_KEYS = ["auth.expired", "offline.save", "import.empty", "auth.notSignedIn", "account.deleteRpc"];

function presentNotice(lang, msg) {
  if (msg == null || msg === "") return "";
  const text = String(msg);
  for (let i = 0; i < NOTICE_KEYS.length; i++) {
    const key = NOTICE_KEYS[i];
    if (text === STRINGS.de[key]) return translate(lang, key);
  }
  return text;
}

function missingKeyReport() {
  const deKeys = Object.keys(STRINGS.de);
  const enKeys = Object.keys(STRINGS.en);
  return {
    missingInEn: deKeys.filter((key) => !Object.prototype.hasOwnProperty.call(STRINGS.en, key)),
    missingInDe: enKeys.filter((key) => !Object.prototype.hasOwnProperty.call(STRINGS.de, key)),
  };
}

export {
  LANG_KEY,
  ENCORE_SET,
  STRINGS,
  ROWS,
  translate,
  detectLang,
  persistLang,
  applyDocumentLang,
  setLabel,
  setChip,
  formatLongDate,
  presentNotice,
  missingKeyReport,
};
