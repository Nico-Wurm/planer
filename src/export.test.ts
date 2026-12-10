import { describe, expect, it } from 'vitest'
import { alsCsv, alsJson, csvFeld, dateiBasis } from './export'
import type { Eintrag, Gewohnheit, Serie } from './typen'

const e = (teil: Partial<Eintrag>): Eintrag => ({
  id: 'x', datum: '2026-12-10', uhrzeit: null, text: 'Test', kategorie: 'privat', erledigt: false,
  erledigt_am: null, wichtig: false, notiz: '', erstellt_am: '', serie_id: null, serien_datum: null,
  gewohnheit_id: null, ausgelassen: false, ...teil,
})

describe('csvFeld', () => {
  it('einfacher Text bleibt', () => expect(csvFeld('Hallo')).toBe('Hallo'))
  it('leer bei null', () => expect(csvFeld(null)).toBe(''))
  it('Semikolon, Anführungszeichen und Zeilenumbruch werden umschlossen', () => {
    expect(csvFeld('a;b')).toBe('"a;b"')
    expect(csvFeld('sag "hi"')).toBe('"sag ""hi"""')
    expect(csvFeld('a\nb')).toBe('"a\nb"')
  })
  it('Formeln werden entschärft', () => {
    expect(csvFeld('=1+1')).toBe("'=1+1")
    expect(csvFeld('@x')).toBe("'@x")
  })
})

describe('alsCsv', () => {
  const serien = [{ id: 's1', text: 'Gardetraining' } as Serie]
  const gew = [{ id: 'g1', name: 'Gym' } as Gewohnheit]
  it('sortiert, überspringt Ausgelassene und Virtuelle, zeigt Serie und Gewohnheit', () => {
    const csv = alsCsv(
      [
        e({ id: '2', datum: '2026-12-12', text: 'Später', serie_id: 's1' }),
        e({ id: '1', datum: '2026-12-10', uhrzeit: '09:00', text: 'Früh', erledigt: true, gewohnheit_id: 'g1' }),
        e({ id: '3', ausgelassen: true, text: 'weg' }),
        e({ id: '4', virtuell: true, text: 'nurRechnung' }),
      ],
      serien,
      gew,
    )
    const zeilen = csv.replace('﻿', '').trim().split('\r\n')
    expect(zeilen).toHaveLength(3)
    expect(zeilen[1]).toBe('2026-12-10;09:00;Früh;privat;ja;;nein;;;Gym')
    expect(zeilen[2]).toContain('Gardetraining')
    expect(csv.startsWith('﻿')).toBe(true)
  })
})

describe('alsJson', () => {
  it('enthält alles, ohne das Feld virtuell, und lässt sich wieder lesen', () => {
    const j = JSON.parse(alsJson({ eintraege: [e({ virtuell: true })], serien: [], gewohnheiten: [] }, new Date('2026-12-11T03:00:00Z')))
    expect(j.version).toBe(1)
    expect(j.erstellt).toBe('2026-12-11T03:00:00.000Z')
    expect(j.eintraege[0]).not.toHaveProperty('virtuell')
    expect(j.eintraege[0].text).toBe('Test')
  })
})

describe('dateiBasis', () => {
  it('Datum im Namen', () => expect(dateiBasis(new Date(2026, 11, 5))).toBe('planer-2026-12-05'))
})
