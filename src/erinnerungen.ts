// Rechenteil für Erinnerungen: Welche Einträge mit Uhrzeit sollen 30 Minuten vorher melden?
// Hier wird nur gerechnet. Das Abgleichen mit der Datenbank steht in push.ts.

import { plusTage } from './datum'
import type { Eintrag, Serie } from './typen'
import { serienTermine } from './wiederholung'

/** So viele Minuten vor dem Termin kommt die Nachricht */
export const VORLAUF_MIN = 30
/** So viele Tage im Voraus legt die App die Erinnerungen an */
export const VORAUS_TAGE = 14

export type Erinnerung = {
  schluessel: string // bleibt für denselben Termin gleich, auch wenn er verschoben wird
  zeitpunkt: string // Termin, ISO-Zeit
  melden_ab: string // Termin minus 30 Minuten, ISO-Zeit
  uhrzeit: string // "14:30", so wie sie in der Nachricht steht
  text: string
}

/** Lokale Zeit (Gerät) "JJJJ-MM-TT" + "HH:MM" als Date */
function zeitpunktVon(datum: string, uhrzeit: string): Date {
  return new Date(`${datum}T${uhrzeit.slice(0, 5)}:00`)
}

export function schluesselVon(e: Eintrag): string {
  // Termine aus Wiederholungen behalten ihren Schlüssel, auch wenn sie abgehakt oder verschoben werden
  return e.serie_id && e.serien_datum ? `s:${e.serie_id}:${e.serien_datum}` : `e:${e.id}`
}

/**
 * Alle Erinnerungen der nächsten Tage. "eintraege" sind die gespeicherten Einträge,
 * Termine aus Wiederholungen werden dazugerechnet.
 */
export function berechneErinnerungen(
  eintraege: Eintrag[],
  serien: Serie[],
  jetzt: Date,
  heuteS: string,
): Erinnerung[] {
  const bis = plusTage(heuteS, VORAUS_TAGE)
  const kandidaten: Eintrag[] = eintraege.filter((e) => !e.virtuell)
  for (const s of serien) {
    const echte = kandidaten.filter((e) => e.serie_id === s.id)
    kandidaten.push(...serienTermine(s, heuteS, bis, echte))
  }

  const ergebnis = new Map<string, Erinnerung>()
  for (const e of kandidaten) {
    if (!e.uhrzeit || e.erledigt || e.ausgelassen) continue
    if (e.datum < heuteS || e.datum > bis) continue
    const z = zeitpunktVon(e.datum, e.uhrzeit)
    if (z.getTime() <= jetzt.getTime()) continue // vorbei
    const k = schluesselVon(e)
    ergebnis.set(k, {
      schluessel: k,
      zeitpunkt: z.toISOString(),
      melden_ab: new Date(z.getTime() - VORLAUF_MIN * 60000).toISOString(),
      uhrzeit: e.uhrzeit.slice(0, 5),
      text: e.text,
    })
  }
  return [...ergebnis.values()].sort((a, b) => a.zeitpunkt.localeCompare(b.zeitpunkt))
}

type Vorhandene = { schluessel: string; zeitpunkt: string }

/**
 * Vergleicht das Gewünschte mit dem, was schon in der Datenbank steht.
 * neu = muss (wieder) gemeldet werden (neuer oder verschobener Termin),
 * gleich = nur den Text auffrischen (die Meldung darf nicht erneut kommen),
 * weg = Schlüssel, die nicht mehr gebraucht werden.
 */
export function vergleiche(
  gewuenscht: Erinnerung[],
  vorhanden: Vorhandene[],
): { neu: Erinnerung[]; gleich: Erinnerung[]; weg: string[] } {
  const bekannt = new Map(vorhanden.map((v) => [v.schluessel, new Date(v.zeitpunkt).getTime()]))
  const neu: Erinnerung[] = []
  const gleich: Erinnerung[] = []
  for (const g of gewuenscht) {
    const alt = bekannt.get(g.schluessel)
    if (alt !== undefined && alt === new Date(g.zeitpunkt).getTime()) gleich.push(g)
    else neu.push(g)
  }
  const gebraucht = new Set(gewuenscht.map((g) => g.schluessel))
  const weg = vorhanden.filter((v) => !gebraucht.has(v.schluessel)).map((v) => v.schluessel)
  return { neu, gleich, weg }
}
