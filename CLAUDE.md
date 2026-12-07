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
- Beim Testen mit echten Daten: Einträge mit „TEST“ beginnen lassen und danach löschen

## Stand im Bauplan
- [x] Schritt 0: Konten (GitHub, Supabase)
- [x] Schritt 1: Grundgerüst (Login, Test-Eintrag, aufs iPhone) – fertig und am iPhone getestet (7.12.2026)
- [ ] Schritt 2: Wochenansicht – gebaut und im Browser getestet, **iPhone-Test durch Nico steht aus**.
  Tabelle `eintraege` (`supabase/02_eintraege.sql`). Schnelleingabe versteht bewusst
  **keine** Wochentage (Nico, 7.12.2026).

## Gut zu wissen
- Lokal testen: `npm run dev`, dann http://localhost:5173/planer/ (eigene Anmeldung, gleiche Datenbank)
- Hochladen zu GitHub (`git push`) veröffentlicht die App automatisch neu.
- In Claudes eigener PowerShell fehlen Node/Git manchmal im PATH; dann PATH aus der
  Registry neu laden. `git push` braucht beim ersten Mal ein Terminal-Fenster für die Anmeldung.
- [ ] Schritt 3–8: siehe `technik.md`
