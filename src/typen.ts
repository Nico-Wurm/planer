// Die Daten der App, so wie sie in der Datenbank stehen.

export type Kategorie = 'privat' | 'verein' | 'beruf'

export const KATEGORIEN: { wert: Kategorie; name: string }[] = [
  { wert: 'privat', name: 'Privat' },
  { wert: 'verein', name: 'Verein' },
  { wert: 'beruf', name: 'Beruf' },
]

export type Eintrag = {
  id: string
  datum: string // "JJJJ-MM-TT"
  uhrzeit: string | null // "HH:MM" oder null
  text: string
  kategorie: Kategorie
  erledigt: boolean
  erledigt_am: string | null
  wichtig: boolean
  notiz: string
  erstellt_am: string
  serie_id: string | null // gehört zu einer Wiederholung
  serien_datum: string | null // ursprünglich geplanter Tag in der Serie
  gewohnheit_id: string | null // zählt für eine Gewohnheit
  ausgelassen: boolean // Serientermin "nur diesen gelöscht"
  /** true = nur ausgerechnet, noch nicht in der Datenbank gespeichert */
  virtuell?: boolean
}

/** Wiederholungsregel. Bezugspunkt ist immer der Starttag der Serie. */
export type Regel =
  | { art: 'tage'; n: number } // alle n Tage (1 = täglich)
  | { art: 'werktags' } // Mo–Fr ohne Feiertag
  | { art: 'wochentage'; tage: number[] } // 0 = So, 1 = Mo, … 6 = Sa
  | { art: 'wochen'; n: number } // alle n Wochen am Wochentag des Starts
  | { art: 'monate'; n: number } // alle n Monate am Tag des Starts (sonst am Monatsletzten)
  | { art: 'monatstag' } // monatlich am gleichen Tag (sonst am Monatsletzten)
  | { art: 'monats_nter' } // monatlich z. B. am 1. Montag
  | { art: 'jaehrlich' }

export type Zaehlweise = 'fest' | 'ab_erledigung'

export type Serie = {
  id: string
  text: string
  kategorie: Kategorie
  uhrzeit: string | null
  wichtig: boolean
  notiz: string
  regel: Regel
  zaehlweise: Zaehlweise
  start: string
  erstellt_am: string
}

export type Rhythmus = 'selbst' | 'werktags' | 'alle_2_tage'

export const RHYTHMEN: { wert: Rhythmus; name: string }[] = [
  { wert: 'selbst', name: 'selbst planen' },
  { wert: 'werktags', name: 'werktags' },
  { wert: 'alle_2_tage', name: 'alle 2 Tage' },
]

export type Gewohnheit = {
  id: string
  name: string
  ziel: number // pro Woche (Mo–So)
  rhythmus: Rhythmus
  kategorie: Kategorie
  pausiert: boolean
  fortgesetzt_am: string | null
  geloescht: boolean
  erstellt_am: string
}
