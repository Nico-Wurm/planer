import { describe, expect, it } from 'vitest'
import { berechneErinnerungen, schluesselVon, vergleiche } from './erinnerungen'
import type { Eintrag, Serie } from './typen'

const e = (teil: Partial<Eintrag>): Eintrag => ({
  id: 'x', datum: '2026-12-14', uhrzeit: '14:30', text: 'Zahnarzt', kategorie: 'privat', erledigt: false,
  erledigt_am: null, wichtig: false, notiz: '', erstellt_am: '', serie_id: null, serien_datum: null,
  gewohnheit_id: null, ausgelassen: false, ...teil,
})
const serie = (teil: Partial<Serie>): Serie => ({
  id: 's1', text: 'Gardetraining', kategorie: 'verein', uhrzeit: '20:00', wichtig: false, notiz: '',
  regel: { art: 'wochentage', tage: [2, 4] }, zaehlweise: 'fest', start: '2026-12-01', erstellt_am: '', ...teil,
})
const jetzt = new Date('2026-12-13T10:00:00') // Sonntag
const heute = '2026-12-13'

describe('berechneErinnerungen', () => {
  it('nur Einträge mit Uhrzeit, nicht erledigt, nicht vorbei', () => {
    const liste = berechneErinnerungen(
      [
        e({ id: 'a' }),
        e({ id: 'b', uhrzeit: null }),
        e({ id: 'c', erledigt: true }),
        e({ id: 'd', datum: '2026-12-13', uhrzeit: '09:00' }), // heute, schon vorbei
        e({ id: 'f', ausgelassen: true }),
      ],
      [],
      jetzt,
      heute,
    )
    expect(liste.map((x) => x.schluessel)).toEqual(['e:a'])
    expect(liste[0].uhrzeit).toBe('14:30')
    expect(new Date(liste[0].zeitpunkt).getTime() - new Date(liste[0].melden_ab).getTime()).toBe(30 * 60000)
  })
  it('Termine aus Wiederholungen werden dazugerechnet, 14 Tage weit', () => {
    const liste = berechneErinnerungen([], [serie({})], jetzt, heute)
    expect(liste.map((x) => x.schluessel.split(':')[2])).toEqual(['2026-12-15', '2026-12-17', '2026-12-22', '2026-12-24'])
  })
  it('ein abgehakter oder ausgelassener Serientermin meldet nicht mehr', () => {
    const erledigt = e({ id: 'r', datum: '2026-12-15', uhrzeit: '20:00', serie_id: 's1', serien_datum: '2026-12-15', erledigt: true })
    const liste = berechneErinnerungen([erledigt], [serie({})], jetzt, heute)
    expect(liste.map((x) => x.schluessel)).not.toContain('s:s1:2026-12-15')
    expect(liste.map((x) => x.schluessel)).toContain('s:s1:2026-12-17')
  })
  it('ein festgehaltener Serientermin behält seinen Schlüssel (auch verschoben)', () => {
    const fest = e({ id: 'r', datum: '2026-12-16', uhrzeit: '19:00', serie_id: 's1', serien_datum: '2026-12-15' })
    expect(schluesselVon(fest)).toBe('s:s1:2026-12-15')
    const liste = berechneErinnerungen([fest], [serie({})], jetzt, heute)
    const treffer = liste.filter((x) => x.schluessel === 's:s1:2026-12-15')
    expect(treffer).toHaveLength(1)
    expect(treffer[0].uhrzeit).toBe('19:00')
  })
  it('weiter als 14 Tage voraus kommt nicht vor', () => {
    expect(berechneErinnerungen([e({ datum: '2027-01-20' })], [], jetzt, heute)).toEqual([])
  })
})

describe('vergleiche', () => {
  const g = (k: string, z: string) => ({ schluessel: k, zeitpunkt: new Date(z).toISOString(), melden_ab: '', uhrzeit: '', text: '' })
  it('unverändert = gleich, verschoben oder neu = neu, nicht mehr nötig = weg', () => {
    const r = vergleiche(
      [g('a', '2026-12-14T10:00:00Z'), g('b', '2026-12-14T11:00:00Z'), g('c', '2026-12-14T12:00:00Z')],
      [
        { schluessel: 'a', zeitpunkt: '2026-12-14T10:00:00Z' },
        { schluessel: 'b', zeitpunkt: '2026-12-14T09:00:00Z' },
        { schluessel: 'z', zeitpunkt: '2026-12-14T08:00:00Z' },
      ],
    )
    expect(r.gleich.map((x) => x.schluessel)).toEqual(['a'])
    expect(r.neu.map((x) => x.schluessel)).toEqual(['b', 'c'])
    expect(r.weg).toEqual(['z'])
  })
})
