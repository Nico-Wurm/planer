import { describe, expect, it } from 'vitest'
import { feiertag, istWerktag, ostersonntag } from './feiertage'
import {
  gewohnheitsTermin,
  naechsterAbErledigung,
  naechsterGewohnheitsTag,
  naechsterPassender,
  plusMonate,
  regelPasst,
  regelText,
  serienTermine,
  wochenStart,
} from './wiederholung'
import type { Eintrag, Gewohnheit, Regel, Serie } from './typen'

// Alle Tage von "von" bis "bis", an denen die Regel passt
function tage(regel: Regel, start: string, von: string, bis: string): string[] {
  const s: Serie = {
    id: 's', text: 't', kategorie: 'privat', uhrzeit: null, wichtig: false, notiz: '',
    regel, zaehlweise: 'fest', start, erstellt_am: '',
  }
  return serienTermine(s, von, bis, []).map((e) => e.datum)
}

function eintrag(teil: Partial<Eintrag>): Eintrag {
  return {
    id: Math.random().toString(), datum: '2026-12-01', uhrzeit: null, text: 'x', kategorie: 'privat',
    erledigt: false, erledigt_am: null, wichtig: false, notiz: '', erstellt_am: '', serie_id: null,
    serien_datum: null, gewohnheit_id: null, ausgelassen: false, ...teil,
  }
}

describe('Feiertage NRW', () => {
  it('Ostersonntag', () => {
    expect(ostersonntag(2026)).toBe('2026-04-05')
    expect(ostersonntag(2027)).toBe('2027-03-28')
    expect(ostersonntag(2028)).toBe('2028-04-16')
  })
  it('bewegliche und feste Feiertage 2027', () => {
    expect(feiertag('2027-03-26')).toBe('Karfreitag')
    expect(feiertag('2027-03-29')).toBe('Ostermontag')
    expect(feiertag('2027-05-06')).toBe('Christi Himmelfahrt')
    expect(feiertag('2027-05-17')).toBe('Pfingstmontag')
    expect(feiertag('2027-05-27')).toBe('Fronleichnam')
    expect(feiertag('2027-11-01')).toBe('Allerheiligen')
    expect(feiertag('2026-12-25')).toBe('1. Weihnachtstag')
    expect(feiertag('2026-12-24')).toBe('')
  })
  it('Werktag = Mo–Fr ohne Feiertag', () => {
    expect(istWerktag('2026-12-09')).toBe(true) // Mittwoch
    expect(istWerktag('2026-12-12')).toBe(false) // Samstag
    expect(istWerktag('2026-12-25')).toBe(false) // Freitag, Weihnachten
  })
})

describe('Regeln (fester Rhythmus)', () => {
  it('täglich und alle 3 Tage', () => {
    expect(tage({ art: 'tage', n: 1 }, '2026-12-07', '2026-12-07', '2026-12-09')).toEqual(['2026-12-07', '2026-12-08', '2026-12-09'])
    expect(tage({ art: 'tage', n: 3 }, '2026-12-07', '2026-12-07', '2026-12-14')).toEqual(['2026-12-07', '2026-12-10', '2026-12-13'])
  })
  it('nur werktags lässt Wochenende und Feiertage aus', () => {
    expect(tage({ art: 'werktags' }, '2026-12-21', '2026-12-21', '2026-12-28')).toEqual([
      '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-28',
    ])
  })
  it('bestimmte Wochentage Di + Do', () => {
    expect(tage({ art: 'wochentage', tage: [2, 4] }, '2026-12-07', '2026-12-07', '2026-12-13')).toEqual(['2026-12-08', '2026-12-10'])
  })
  it('alle 4 Wochen', () => {
    expect(tage({ art: 'wochen', n: 4 }, '2026-12-07', '2026-12-07', '2027-01-31')).toEqual(['2026-12-07', '2027-01-04'])
  })
  it('monatlich am 31. → im Februar am 28.', () => {
    expect(tage({ art: 'monatstag' }, '2027-01-31', '2027-01-01', '2027-04-30')).toEqual(['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30'])
  })
  it('monatlich am 1. Montag', () => {
    expect(tage({ art: 'monats_nter' }, '2026-12-07', '2026-12-01', '2027-02-28')).toEqual(['2026-12-07', '2027-01-04', '2027-02-01'])
  })
  it('jährlich, 29.2. → in anderen Jahren 28.2.', () => {
    expect(tage({ art: 'jaehrlich' }, '2028-02-29', '2028-01-01', '2030-12-31')).toEqual(['2028-02-29', '2029-02-28', '2030-02-28'])
  })
  it('nichts vor dem Start', () => {
    expect(regelPasst({ art: 'tage', n: 1 }, '2026-12-09', '2026-12-08')).toBe(false)
  })
  it('Texte', () => {
    expect(regelText({ art: 'wochentage', tage: [4, 2] }, '2026-12-07')).toBe('Di + Do')
    expect(regelText({ art: 'wochen', n: 4 }, '2026-12-07')).toBe('alle 4 Wochen')
    expect(regelText({ art: 'monats_nter' }, '2026-12-07')).toBe('monatlich: 1. Montag')
  })
  it('nächster passender Termin', () => {
    expect(naechsterPassender({ art: 'wochentage', tage: [2, 4] }, '2026-12-01', '2026-12-08')).toBe('2026-12-10')
  })
})

describe('Serien', () => {
  const serie: Serie = {
    id: 's1', text: 'Gardetraining', kategorie: 'verein', uhrzeit: '18:30', wichtig: false, notiz: '',
    regel: { art: 'wochentage', tage: [2, 4] }, zaehlweise: 'fest', start: '2026-12-01', erstellt_am: '',
  }
  it('gespeicherte Termine (erledigt, verschoben, ausgelassen) nicht doppelt', () => {
    const echte = [
      eintrag({ serie_id: 's1', serien_datum: '2026-12-08', datum: '2026-12-08', erledigt: true }),
      eintrag({ serie_id: 's1', serien_datum: '2026-12-10', datum: '2026-12-11' }),
    ]
    expect(serienTermine(serie, '2026-12-07', '2026-12-17', echte).map((e) => e.datum)).toEqual(['2026-12-15', '2026-12-17'])
  })

  const bett: Serie = { ...serie, id: 'b', text: 'Bettwäsche', regel: { art: 'wochen', n: 4 }, zaehlweise: 'ab_erledigung', start: '2026-12-01' }
  it('ab Erledigung: zuerst am Starttag', () => {
    expect(serienTermine(bett, '2026-11-20', '2026-12-31', []).map((e) => e.datum)).toEqual(['2026-12-01'])
  })
  it('ab Erledigung: 4 Wochen ab dem tatsächlichen Erledigungs-Tag', () => {
    const echte = [eintrag({ serie_id: 'b', serien_datum: '2026-12-01', datum: '2026-12-05', erledigt: true })]
    expect(serienTermine(bett, '2026-12-01', '2027-01-31', echte).map((e) => e.datum)).toEqual(['2027-01-02'])
    expect(naechsterAbErledigung({ art: 'tage', n: 10 }, '2026-12-01', '2026-12-05')).toBe('2026-12-15')
  })
  it('ab Erledigung: kein zweiter, solange einer offen ist', () => {
    const echte = [eintrag({ serie_id: 'b', serien_datum: '2026-12-01', datum: '2026-12-03' })]
    expect(serienTermine(bett, '2026-12-01', '2027-01-31', echte)).toEqual([])
  })
})

describe('Gewohnheiten', () => {
  const englisch: Gewohnheit = {
    id: 'g1', name: 'Englisch 15 Min', ziel: 5, rhythmus: 'werktags', kategorie: 'privat',
    pausiert: false, fortgesetzt_am: null, geloescht: false, erstellt_am: '',
  }
  const claude: Gewohnheit = { ...englisch, id: 'g2', name: 'Claude üben', ziel: 3, rhythmus: 'alle_2_tage' }

  it('Englisch: nächster Werktag, Feiertage übersprungen', () => {
    expect(naechsterGewohnheitsTag(englisch, '2026-12-09', '2026-12-09')).toBe('2026-12-10')
    expect(naechsterGewohnheitsTag(englisch, '2026-12-11', '2026-12-11')).toBe('2026-12-14') // Fr -> Mo
    expect(naechsterGewohnheitsTag(englisch, '2026-12-24', '2026-12-24')).toBe('2026-12-28') // Weihnachten
  })
  it('Englisch ohne Verlauf: heute, am Wochenende ab Montag', () => {
    expect(naechsterGewohnheitsTag(englisch, null, '2026-12-09')).toBe('2026-12-09')
    expect(naechsterGewohnheitsTag(englisch, null, '2026-12-12')).toBe('2026-12-14')
  })
  it('Claude üben: alle 2 Tage, auch am Wochenende', () => {
    expect(naechsterGewohnheitsTag(claude, '2026-12-11', '2026-12-11')).toBe('2026-12-13')
  })
  it('nach Pause nicht rückwirkend', () => {
    expect(naechsterGewohnheitsTag({ ...englisch, fortgesetzt_am: '2026-12-09' }, '2026-11-20', '2026-12-09')).toBe('2026-12-09')
  })
  it('nur ein offener Eintrag', () => {
    const offen = [eintrag({ gewohnheit_id: 'g1', datum: '2026-12-08' })]
    expect(gewohnheitsTermin(englisch, offen, '2026-12-09')).toBeNull()
    const erledigt = [eintrag({ gewohnheit_id: 'g1', datum: '2026-12-08', erledigt: true })]
    expect(gewohnheitsTermin(englisch, erledigt, '2026-12-10')?.datum).toBe('2026-12-09')
  })
  it('pausiert, gelöscht oder selbst geplant: nichts automatisch', () => {
    expect(gewohnheitsTermin({ ...englisch, pausiert: true }, [], '2026-12-09')).toBeNull()
    expect(gewohnheitsTermin({ ...englisch, geloescht: true }, [], '2026-12-09')).toBeNull()
    expect(gewohnheitsTermin({ ...englisch, rhythmus: 'selbst' }, [], '2026-12-09')).toBeNull()
  })
  it('Woche beginnt Montag', () => {
    expect(wochenStart('2026-12-09')).toBe('2026-12-07')
    expect(wochenStart('2026-12-13')).toBe('2026-12-07')
    expect(wochenStart('2026-12-14')).toBe('2026-12-14')
  })
})

describe('alle X Monate', () => {
  it('alle 3 Monate, über den Jahreswechsel', () => {
    expect(tage({ art: 'monate', n: 3 }, '2026-11-15', '2026-11-01', '2027-06-30')).toEqual(['2026-11-15', '2027-02-15', '2027-05-15'])
  })
  it('der 31. fällt in kürzeren Monaten auf den Monatsletzten', () => {
    expect(tage({ art: 'monate', n: 1 }, '2026-12-31', '2026-12-01', '2027-03-31')).toEqual(['2026-12-31', '2027-01-31', '2027-02-28', '2027-03-31'])
  })
  it('alle 6 Monate, nichts vor dem Start', () => {
    expect(tage({ art: 'monate', n: 6 }, '2026-12-10', '2026-06-01', '2027-12-31')).toEqual(['2026-12-10', '2027-06-10', '2027-12-10'])
  })
  it('plusMonate rechnet vom Abhak-Tag aus', () => {
    expect(plusMonate('2026-12-10', 3)).toBe('2027-03-10')
    expect(plusMonate('2026-11-30', 3)).toBe('2027-02-28')
    expect(plusMonate('2026-01-31', 1)).toBe('2026-02-28')
    expect(naechsterAbErledigung({ art: 'monate', n: 6 }, '2026-01-01', '2026-12-20')).toBe('2027-06-20')
  })
  it('Text', () => {
    expect(regelText({ art: 'monate', n: 3 }, '2026-12-10')).toBe('alle 3 Monate (am 10.)')
    expect(regelText({ art: 'monate', n: 1 }, '2026-12-10')).toBe('jeden Monat am 10.')
  })
})
