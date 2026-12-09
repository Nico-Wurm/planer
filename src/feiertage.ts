import { alsSchluessel, ausSchluessel, plusTage } from './datum'

// Gesetzliche Feiertage in Nordrhein-Westfalen.
// Die beweglichen Feiertage hängen am Ostersonntag.

/** Ostersonntag nach der Gaußschen Osterformel (Gregorianischer Kalender) */
export function ostersonntag(jahr: number): string {
  const a = jahr % 19
  const b = Math.floor(jahr / 100)
  const c = jahr % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const monat = Math.floor((h + l - 7 * m + 114) / 31)
  const tag = ((h + l - 7 * m + 114) % 31) + 1
  return alsSchluessel(new Date(jahr, monat - 1, tag))
}

const zwischenspeicher = new Map<number, Map<string, string>>()

/** Alle NRW-Feiertage eines Jahres: Tag -> Name */
export function feiertageNRW(jahr: number): Map<string, string> {
  const fertig = zwischenspeicher.get(jahr)
  if (fertig) return fertig
  const o = ostersonntag(jahr)
  const fest = (monat: number, tag: number) => alsSchluessel(new Date(jahr, monat - 1, tag))
  const liste = new Map<string, string>([
    [fest(1, 1), 'Neujahr'],
    [plusTage(o, -2), 'Karfreitag'],
    [plusTage(o, 1), 'Ostermontag'],
    [fest(5, 1), 'Tag der Arbeit'],
    [plusTage(o, 39), 'Christi Himmelfahrt'],
    [plusTage(o, 50), 'Pfingstmontag'],
    [plusTage(o, 60), 'Fronleichnam'],
    [fest(10, 3), 'Tag der Deutschen Einheit'],
    [fest(11, 1), 'Allerheiligen'],
    [fest(12, 25), '1. Weihnachtstag'],
    [fest(12, 26), '2. Weihnachtstag'],
  ])
  zwischenspeicher.set(jahr, liste)
  return liste
}

/** Name des Feiertags oder "" */
export function feiertag(tag: string): string {
  return feiertageNRW(Number(tag.slice(0, 4))).get(tag) || ''
}

/** Werktag = Montag bis Freitag und kein Feiertag in NRW */
export function istWerktag(tag: string): boolean {
  const wt = ausSchluessel(tag).getDay()
  return wt >= 1 && wt <= 5 && !feiertag(tag)
}
