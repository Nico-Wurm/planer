// Rechenteil für Wiederholungen und Gewohnheiten.
// Hier wird nichts gespeichert, nur ausgerechnet: Welche Termine sind wann dran?

import { alsSchluessel, ausSchluessel, plusTage, tageZwischen } from './datum'
import { istWerktag } from './feiertage'
import type { Eintrag, Gewohnheit, Regel, Serie } from './typen'

const KURZ = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa']
const LANG = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag']

function letzterTagImMonat(j: number, m: number): number {
  return new Date(j, m + 1, 0).getDate()
}

/** Passt die Regel (Serie beginnt an "start") auf diesen Tag? */
export function regelPasst(regel: Regel, start: string, tag: string): boolean {
  const abstand = tageZwischen(start, tag)
  if (abstand < 0) return false
  const d = ausSchluessel(tag)
  const s = ausSchluessel(start)
  switch (regel.art) {
    case 'tage':
      return abstand % Math.max(1, regel.n) === 0
    case 'werktags':
      return istWerktag(tag)
    case 'wochentage':
      return regel.tage.includes(d.getDay())
    case 'wochen':
      return abstand % (7 * Math.max(1, regel.n)) === 0
    case 'monate': {
      const monate = (d.getFullYear() - s.getFullYear()) * 12 + d.getMonth() - s.getMonth()
      return (
        monate >= 0 &&
        monate % Math.max(1, regel.n) === 0 &&
        d.getDate() === Math.min(s.getDate(), letzterTagImMonat(d.getFullYear(), d.getMonth()))
      )
    }
    case 'monatstag':
      // Gibt es den Tag im Monat nicht (z. B. 31.), dann am Monatsletzten
      return d.getDate() === Math.min(s.getDate(), letzterTagImMonat(d.getFullYear(), d.getMonth()))
    case 'monats_nter':
      return d.getDay() === s.getDay() && Math.ceil(d.getDate() / 7) === Math.ceil(s.getDate() / 7)
    case 'jaehrlich':
      return (
        d.getMonth() === s.getMonth() &&
        d.getDate() === Math.min(s.getDate(), letzterTagImMonat(d.getFullYear(), d.getMonth()))
      )
  }
}

/** Nächster passender Tag nach "nach" (fester Rhythmus) */
export function naechsterPassender(regel: Regel, start: string, nach: string): string | null {
  let tag = nach < start ? plusTage(start, -1) : nach
  for (let i = 0; i < 1500; i++) {
    tag = plusTage(tag, 1)
    if (regelPasst(regel, start, tag)) return tag
  }
  return null
}

/** Nächster Termin, wenn ab dem Erledigungs-Tag neu gezählt wird */
export function naechsterAbErledigung(regel: Regel, start: string, erledigtAm: string): string | null {
  if (regel.art === 'tage') return plusTage(erledigtAm, Math.max(1, regel.n))
  if (regel.art === 'wochen') return plusTage(erledigtAm, 7 * Math.max(1, regel.n))
  if (regel.art === 'monate') return plusMonate(erledigtAm, Math.max(1, regel.n))
  return naechsterPassender(regel, start, erledigtAm)
}

/** n Monate weiter, am gleichen Tag (gibt es ihn nicht, am Monatsletzten) */
export function plusMonate(tag: string, n: number): string {
  const d = ausSchluessel(tag)
  const ziel = new Date(d.getFullYear(), d.getMonth() + n, 1)
  ziel.setDate(Math.min(d.getDate(), letzterTagImMonat(ziel.getFullYear(), ziel.getMonth())))
  return alsSchluessel(ziel)
}

/** Kurzer Text zur Regel, z. B. "Di + Do" oder "alle 4 Wochen" */
export function regelText(regel: Regel, start: string): string {
  const s = ausSchluessel(start)
  switch (regel.art) {
    case 'tage':
      return regel.n === 1 ? 'täglich' : `alle ${regel.n} Tage`
    case 'werktags':
      return 'werktags'
    case 'wochentage':
      return [...regel.tage]
        .sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7))
        .map((t) => KURZ[t])
        .join(' + ')
    case 'wochen':
      return regel.n === 1 ? `jede Woche (${KURZ[s.getDay()]})` : `alle ${regel.n} Wochen`
    case 'monate':
      return regel.n === 1 ? `jeden Monat am ${s.getDate()}.` : `alle ${regel.n} Monate (am ${s.getDate()}.)`
    case 'monatstag':
      return `monatlich am ${s.getDate()}.`
    case 'monats_nter':
      return `monatlich: ${Math.ceil(s.getDate() / 7)}. ${LANG[s.getDay()]}`
    case 'jaehrlich':
      return 'jährlich'
  }
}

function serienEintrag(serie: Serie, tag: string): Eintrag {
  return {
    id: `v-s-${serie.id}-${tag}`,
    datum: tag,
    uhrzeit: serie.uhrzeit,
    text: serie.text,
    kategorie: serie.kategorie,
    erledigt: false,
    erledigt_am: null,
    wichtig: serie.wichtig,
    notiz: serie.notiz,
    erstellt_am: serie.erstellt_am,
    serie_id: serie.id,
    serien_datum: tag,
    gewohnheit_id: null,
    ausgelassen: false,
    virtuell: true,
  }
}

/**
 * Die ausgerechneten (noch nicht gespeicherten) Termine einer Serie zwischen "von" und "bis".
 * "echte" = alle gespeicherten Einträge dieser Serie.
 */
export function serienTermine(serie: Serie, von: string, bis: string, echte: Eintrag[]): Eintrag[] {
  if (serie.zaehlweise === 'fest') {
    // Termine, die schon gespeichert sind (erledigt, verschoben, ausgelassen), nicht doppelt zeigen
    const belegt = new Set(echte.map((e) => e.serien_datum))
    const ergebnis: Eintrag[] = []
    for (let tag = von < serie.start ? serie.start : von; tag <= bis; tag = plusTage(tag, 1)) {
      if (regelPasst(serie.regel, serie.start, tag) && !belegt.has(tag)) ergebnis.push(serienEintrag(serie, tag))
    }
    return ergebnis
  }

  // Ab Erledigung: immer nur EIN offener Termin
  if (echte.some((e) => !e.erledigt && !e.ausgelassen)) return []
  const letzte = echte
    .filter((e) => e.erledigt && !e.ausgelassen)
    .map((e) => e.datum)
    .sort()
    .pop()
  const tag =
    letzte && letzte >= serie.start ? naechsterAbErledigung(serie.regel, serie.start, letzte) : serie.start
  if (!tag || tag < von || tag > bis) return []
  return [serienEintrag(serie, tag)]
}

// ---------- Gewohnheiten ----------

export function istRollend(g: Gewohnheit): boolean {
  return g.rhythmus !== 'selbst'
}

function naechsterWerktag(tag: string): string {
  while (!istWerktag(tag)) tag = plusTage(tag, 1)
  return tag
}

/** Wann ist eine rollende Gewohnheit (werktags / alle 2 Tage) als Nächstes dran? */
export function naechsterGewohnheitsTag(g: Gewohnheit, letzterErledigt: string | null, heute: string): string {
  let tag = letzterErledigt ? plusTage(letzterErledigt, g.rhythmus === 'alle_2_tage' ? 2 : 1) : heute
  // Nach einer Pause nichts rückwirkend
  if (g.fortgesetzt_am && tag < g.fortgesetzt_am) tag = g.fortgesetzt_am
  if (g.rhythmus === 'werktags') tag = naechsterWerktag(tag)
  return tag
}

/**
 * Der eine offene Eintrag einer rollenden Gewohnheit (oder null).
 * "echte" = gespeicherte Einträge dieser Gewohnheit.
 */
export function gewohnheitsTermin(g: Gewohnheit, echte: Eintrag[], heute: string): Eintrag | null {
  if (!istRollend(g) || g.pausiert || g.geloescht) return null
  if (echte.some((e) => !e.erledigt && !e.ausgelassen)) return null
  const letzte =
    echte
      .filter((e) => e.erledigt && !e.ausgelassen)
      .map((e) => e.datum)
      .sort()
      .pop() || null
  const tag = naechsterGewohnheitsTag(g, letzte, heute)
  return {
    id: `v-g-${g.id}-${tag}`,
    datum: tag,
    uhrzeit: null,
    text: g.name,
    kategorie: g.kategorie,
    erledigt: false,
    erledigt_am: null,
    wichtig: false,
    notiz: '',
    erstellt_am: g.erstellt_am,
    serie_id: null,
    serien_datum: null,
    gewohnheit_id: g.id,
    ausgelassen: false,
    virtuell: true,
  }
}

/** Montag der Woche, in der "tag" liegt */
export function wochenStart(tag: string): string {
  const wt = ausSchluessel(tag).getDay()
  return plusTage(tag, -((wt + 6) % 7))
}
