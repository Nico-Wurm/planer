// Kleine Helfer rund ums Datum.
// Ein Tag wird als Text "JJJJ-MM-TT" gespeichert (so wie in der Datenbank).

export const WOCHENTAGE = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag']
export const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember']

export function alsSchluessel(d: Date): string {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
}

export function ausSchluessel(s: string): Date {
  const [j, m, t] = s.split('-').map(Number)
  return new Date(j, m - 1, t)
}

export function plusTage(s: string, n: number): string {
  const d = ausSchluessel(s)
  d.setDate(d.getDate() + n)
  return alsSchluessel(d)
}

export function heute(): string {
  return alsSchluessel(new Date())
}

/** Abstand in Tagen von a nach b (b - a) */
export function tageZwischen(a: string, b: string): number {
  return Math.round((ausSchluessel(b).getTime() - ausSchluessel(a).getTime()) / 86400000)
}

/** Überschrift eines Tages: "Heute" / "Morgen" / "Gestern" / Wochentag, dazu das Datum */
export function tagesTitel(tag: string, heuteS: string): { titel: string; datum: string } {
  const d = ausSchluessel(tag)
  const abstand = tageZwischen(heuteS, tag)
  const wochentag = WOCHENTAGE[d.getDay()]
  const datum = `${d.getDate()}. ${MONATE[d.getMonth()]}`
  if (abstand === 0) return { titel: 'Heute', datum: `${wochentag}, ${datum}` }
  if (abstand === 1) return { titel: 'Morgen', datum: `${wochentag}, ${datum}` }
  if (abstand === -1) return { titel: 'Gestern', datum: `${wochentag}, ${datum}` }
  return { titel: wochentag, datum }
}

export function kurzDatum(tag: string): string {
  const d = ausSchluessel(tag)
  return `${d.getDate()}.${d.getMonth() + 1}.`
}
