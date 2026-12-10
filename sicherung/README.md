# planer-sicherung (privat)

Hier liegen die nächtlichen Sicherungen der Planer-App als `sicherungen/JJJJ-MM-TT.json`
(die letzten 30 Tage). Das Programm `sichern.mjs` läuft über
`.github/workflows/sicherung.yml`. Die Zugangsdaten stehen nur in den Secrets
(`SUPABASE_EMAIL`, `SUPABASE_PASSWORD`), nie im Code. Wiederherstellen: Claude Code bitten,
aus der JSON-Datei die Daten zurückzuschreiben.
