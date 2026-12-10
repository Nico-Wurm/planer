// Rechenteil für den Export: aus den Daten werden Dateiinhalte. Hier wird nur gerechnet.
import type { Eintrag, Gewohnheit, Serie } from './typen'

export type Sicherung = {
  version: 1
  erstellt: string // Zeitpunkt, ISO
  eintraege: Eintrag[]
  serien: Serie[]
  gewohnheiten: Gewohnheit[]
}

/** Alles in eine JSON-Datei, vollständig und zum Wiederherstellen geeignet */
export function alsJson(
  daten: { eintraege: Eintrag[]; serien: Serie[]; gewohnheiten: Gewohnheit[] },
  jetzt: Date,
): string {
  const s: Sicherung = {
    version: 1,
    erstellt: jetzt.toISOString(),
    eintraege: daten.eintraege.map(ohneVirtuell),
    serien: daten.serien,
    gewohnheiten: daten.gewohnheiten,
  }
  return JSON.stringify(s, null, 2)
}

function ohneVirtuell(e: Eintrag): Eintrag {
  const kopie = { ...e }
  delete kopie.virtuell
  return kopie
}

/** Ein Feld für CSV: Anführungszeichen, wenn nötig; Formeln (=, +, -, @) werden entschärft */
export function csvFeld(wert: string | number | boolean | null | undefined): string {
  let t = wert === null || wert === undefined ? '' : String(wert)
  if (/^[=+\-@\t\r]/.test(t)) t = "'" + t
  if (/[";\n\r]/.test(t)) t = '"' + t.replace(/"/g, '""') + '"'
  return t
}

const KOPF = ['Datum', 'Uhrzeit', 'Text', 'Kategorie', 'Erledigt', 'Erledigt am', 'Wichtig', 'Notiz', 'Wiederholung', 'Gewohnheit']

/** Einträge als Tabelle für Excel/Numbers (Semikolon, damit es im deutschen Excel in Spalten landet) */
export function alsCsv(eintraege: Eintrag[], serien: Serie[], gewohnheiten: Gewohnheit[]): string {
  const serieName = new Map(serien.map((s) => [s.id, s.text]))
  const gewName = new Map(gewohnheiten.map((g) => [g.id, g.name]))
  const zeilen = [...eintraege]
    .filter((e) => !e.ausgelassen && !e.virtuell)
    .sort((a, b) => a.datum.localeCompare(b.datum) || (a.uhrzeit ?? '').localeCompare(b.uhrzeit ?? ''))
    .map((e) =>
      [
        e.datum,
        e.uhrzeit,
        e.text,
        e.kategorie,
        e.erledigt ? 'ja' : 'nein',
        e.erledigt_am,
        e.wichtig ? 'ja' : 'nein',
        e.notiz,
        e.serie_id ? (serieName.get(e.serie_id) ?? 'ja') : '',
        e.gewohnheit_id ? (gewName.get(e.gewohnheit_id) ?? '') : '',
      ]
        .map(csvFeld)
        .join(';'),
    )
  // BOM vorn, damit Excel Umlaute richtig liest
  return '﻿' + [KOPF.join(';'), ...zeilen].join('\r\n') + '\r\n'
}

/** Dateiname mit Datum, z. B. planer-2026-12-11 */
export function dateiBasis(jetzt: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `planer-${jetzt.getFullYear()}-${p(jetzt.getMonth() + 1)}-${p(jetzt.getDate())}`
}
