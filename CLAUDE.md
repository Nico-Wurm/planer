# Mein Planungstool – Hinweise für Claude

## Wer ich bin und wie wir zusammenarbeiten
- Nico ist **Anfänger im Programmieren**. Immer **Deutsch** sprechen und **einfach erklären**
  (Fachwörter kurz übersetzen).
- **Erst den Plan zeigen**, in einfachen Worten, dann bauen.
- Wenn Nico selbst etwas tun muss (Programme installieren, Schlüssel aus Supabase kopieren,
  Einstellungen bei GitHub): **Schritt für Schritt** erklären, mit genauen Menü-Namen.
- Jeder Bauplan-Schritt endet mit: **Nico testet am iPhone**, sagt was stört, Claude bessert
  nach. Erst dann der nächste Schritt.
- Passwörter tippt Nico immer selbst ein.

## Wo die Planung liegt
`C:\Users\User\iCloudDrive\Nicos_Daten\Claude AI\Mein Planungstool`
- `anforderungen.md` – was die App können soll
- `entwurf.md` + `entwurf.html` – abgenommener, klickbarer Entwurf (so soll es aussehen;
  Farben und Schrift von dort übernehmen)
- `technik.md` – Technik-Entscheidungen und Bauplan (Schritte 0–8)
- `pruefbericht.md` – Prüfung Entwurf gegen Anforderungen

Bei Unklarheiten zuerst dort nachlesen, nicht raten.

## Technik (entschieden)
- App: Vite + React + TypeScript, PWA (`vite-plugin-pwa`)
- Datenbank + Login: Supabase, Projekt „planer“, Region Frankfurt
- Login: E-Mail + Passwort, Registrierung in Supabase **abgeschaltet**
- Code: GitHub, Benutzer `Nico-Wurm`, Repository `planer` (**öffentlich**)
- Hosting: GitHub Pages, `https://nico-wurm.github.io/planer/`, Veröffentlichung
  automatisch über `.github/workflows/deploy.yml`
- Später (Schritt 5): nächtliche Sicherung in ein **zweites, privates** Repository

## Wichtige Regeln
- Das Repository ist öffentlich: **niemals** den Supabase „secret key“ / „service_role key“,
  Passwörter oder persönliche Daten in den Code oder in Git.
  Project URL und „Publishable key“ dürfen im Code stehen (`src/supabase.ts`), das ist so
  vorgesehen; geschützt wird über Row Level Security.
- Jede Tabelle bekommt Row Level Security: Zeilen gehören einer Person (`user_id`),
  nur sie darf lesen/schreiben.
- Datenbank-Änderungen als SQL in `supabase/` ablegen; Nico führt sie im SQL-Editor aus.

## Befehle
- `npm install` – Abhängigkeiten installieren
- `npm run dev` – App lokal starten
- `npm run build` – App bauen (prüft auch TypeScript)
- `npm test` – automatische Tests (z. B. Uhrzeit-Erkennung)

## Aufbau des Codes
- `src/Woche.tsx` – Wochenansicht; alle Änderungen laufen über `speichere()`, damit eine
  veraltete Lade-Antwort frische Änderungen nicht überschreibt
- `src/DetailBlatt.tsx`, `src/Blatt.tsx` – Fenster von unten
- `src/eintraege.ts` – Datenbank-Zugriff, `src/datum.ts` – Datums-Helfer
- `src/schnelleingabe.ts` – Uhrzeit aus Text erkennen (mit Tests)
- `src/typen.ts` – Datentypen (Eintrag, Serie, Regel, Gewohnheit)
- `src/wiederholung.ts` – Rechenteil: Regeln, Serientermine, rollende Gewohnheiten (mit Tests)
- `src/feiertage.ts` – Feiertage NRW, „werktags“ = Mo–Fr ohne Feiertag (mit Tests)
- `src/Gewohnheiten.tsx` – Leiste oben, Wochenrückblick, Gewohnheiten verwalten
- `src/export.ts` – Export-Rechnung (JSON, CSV; mit Tests); Knopf in den Einstellungen (⚙).
  `sicherung/` – Vorlage für das **private** Repository `planer-sicherung` (nächtliche Sicherung,
  `sichern.mjs` + Workflow); Zugangsdaten nur als Secrets dort, nie hier.
- `src/erinnerungen.ts` – Rechenteil: welche Einträge mit Uhrzeit 30 Min. vorher melden (mit Tests);
  `src/push.ts` – Erlaubnis, Gerät anmelden, Tabelle `erinnerungen` für 14 Tage abgleichen;
  `public/push.js` – zeigt die Nachricht (lautlos); `supabase/functions/erinnern/` – Edge Function,
  die jede Minute (pg_cron, `05_erinnern_zeitplan.sql`) fällige Erinnerungen per Web Push sendet.
  VAPID-Schlüssel: privat nur als Supabase-Secret, lokal in `geheim/` (von Git ignoriert).
- `src/gesten.ts` – Rechenteil für Fingergesten (Schwellen, Richtung; mit Tests),
  `src/useGesten.ts` – Ziehen (lange drücken), Wischen rechts/links am Eintrag. Touch-Besonderheiten:
  `touch-action: pan-y` am Eintrag, `touchmove` mit `preventDefault` nur während des Ziehens,
  Klick nach einer Geste wird unterdrückt.
- Wiederholungen werden **nicht im Voraus gespeichert**: `serienTermine()` rechnet sie aus
  („virtuell“). Erst beim Abhaken/Ändern/Löschen wird ein Termin als Zeile in `eintraege`
  gespeichert (`festhalten()`), mit `serie_id` + `serien_datum`; „nur diesen löschen“ =
  `ausgelassen = true`. Gleiches Prinzip für den einen offenen Eintrag rollender Gewohnheiten.
- Gewohnheiten werden nie hart gelöscht (`geloescht = true`), damit der Verlauf bleibt.
- Beim Testen mit echten Daten: Einträge, Serien und Gewohnheiten mit „TEST“ beginnen lassen
  und danach löschen

## Stand im Bauplan
- [x] Schritt 0: Konten (GitHub, Supabase)
- [x] Schritt 1: Grundgerüst (Login, Test-Eintrag, aufs iPhone) – fertig und am iPhone getestet (7.12.2026)
- [x] Schritt 2: Wochenansicht – fertig und am iPhone getestet (9.12.2026). Ab jetzt parallel
  zu Tweek nutzbar. Tabelle `eintraege` (`supabase/02_eintraege.sql`). Schnelleingabe
  versteht bewusst **keine** Wochentage (Nico, 7.12.2026).
- [x] Schritt 3: Wiederholungen, Gewohnheiten, Feiertage NRW – fertig und am iPhone getestet
  (9.12.2026); danach ↻ auf Nicos Wunsch größer (17px). `supabase/03_serien_gewohnheiten.sql`.
  Abweichungen vom Entwurf: „monatlich am 31.“ fällt in kürzeren Monaten auf den Monatsletzten;
  Wiederholungs-Symbol ist ein gelbes ↻ (Emoji 🔁 lässt sich nicht gelb färben); Gewohnheiten
  haben eine Farbe (Kategorie). Nico legt seine Gewohnheiten selbst an.
- [x] Schritt 4: Bedienung am Finger – fertig und am iPhone getestet (10.12.2026). Lange drücken +
  ziehen, Wischen rechts = einen Tag weiter, links = löschen (2 s Rückgängig), Umschalter
  Liste | Tag (merkt sich die Wahl). Wischen löscht keine rollenden Gewohnheiten (nur Hinweis).
  Dunkelmodus: Nico hat **„nur dunkel“** entschieden (kein Hell-Aussehen, kein Schalter).
- [x] Schritt 5: Sicherheit – fertig und am iPhone getestet (10.12.2026). Export-Knopf in ⚙
  (JSON vollständig, CSV für Excel). Nächtliche Sicherung (ca. 3:17 Uhr) im **privaten**
  Repository `Nico-Wurm/planer-sicherung` (Ordner `sicherungen/`, 30 Tage), Anmeldung über die
  Secrets `SUPABASE_EMAIL` / `SUPABASE_PASSWORD` dort. **Ändert Nico sein Passwort, muss es auch dort
  geändert werden.** Lokale Kopie: `C:\Users\User\Projekte\planer-sicherung`. Wiederherstellen:
  Claude Code schreibt die Daten aus der JSON-Datei zurück (nicht in der App).
- Nach Schritt 5 (10.12.2026, auf Nicos Wunsch, am iPhone getestet): Wiederholung „alle X Monate“ (`art: 'monate'`),
  Tastatur bleibt beim Wählen der Kategorie in der Schnelleingabe offen (`touchend` + `preventDefault`).
  Schritt 6 (Umzug von Tweek/Erinnerungen) macht Nico von Hand, ohne Import.
- [x] Schritt 7: Benachrichtigungen – fertig und am iPhone getestet (13.12.2026). Nur Push 30 Min. vor
  Einträgen mit Uhrzeit, lautlos (Töne zusätzlich in iOS aus), **keine** Morgenübersicht, **kein**
  Widget (Nico hat beides gestrichen; Widget ginge nur über Scriptable). Ein-/Ausschalten und
  Testnachricht in ⚙. Bei Supabase eingerichtet: SQL 04 (inkl. Rechte für `service_role`),
  Edge Function `erinnern` (ohne JWT-Prüfung), Secrets VAPID_*, Erweiterungen pg_cron + pg_net
  (müssen über Database → Extensions an sein), SQL 05 (Zeitplan jede Minute).
  Die App hält `erinnerungen` für 14 Tage aktuell: Wiederholungen melden nur, wenn die App
  innerhalb von 14 Tagen geöffnet wird.
- [ ] Schritt 8: Extras (Monatsansicht, Offline) – siehe `technik.md`. **Zurückgestellt**: Nico (13.12.2026): „Reicht so“. Schritt 6 macht Nico von Hand.

## Gut zu wissen
- Lokal testen: `npm run dev`, dann http://localhost:5173/planer/ (eigene Anmeldung, gleiche Datenbank)
- Hochladen zu GitHub (`git push`) veröffentlicht die App automatisch neu.
- In Claudes eigener PowerShell fehlen Node/Git manchmal im PATH; dann PATH aus der
  Registry neu laden. `git push` braucht beim ersten Mal ein Terminal-Fenster für die Anmeldung.
