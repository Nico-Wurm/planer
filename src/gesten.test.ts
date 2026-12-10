import { describe, expect, it } from 'vitest'
import { hinweisStaerke, randRichtung, richtung, wischErgebnis, wischVersatz } from './gesten'

describe('richtung', () => {
  it('kleines Zittern ist noch keine Bewegung', () => {
    expect(richtung(0, 0)).toBeNull()
    expect(richtung(5, -6)).toBeNull()
    expect(richtung(8, 8)).toBeNull()
  })
  it('waagrecht = Wischen, senkrecht = Scrollen', () => {
    expect(richtung(30, 4)).toBe('waagrecht')
    expect(richtung(-30, 4)).toBe('waagrecht')
    expect(richtung(4, 30)).toBe('senkrecht')
    expect(richtung(4, -30)).toBe('senkrecht')
  })
  it('schräg: der größere Weg gewinnt, bei Gleichstand wird gescrollt', () => {
    expect(richtung(20, 12)).toBe('waagrecht')
    expect(richtung(12, 20)).toBe('senkrecht')
    expect(richtung(15, 15)).toBe('senkrecht')
  })
})

describe('wischErgebnis', () => {
  it('weit nach rechts = auf morgen', () => {
    expect(wischErgebnis(90)).toBe('morgen')
    expect(wischErgebnis(200)).toBe('morgen')
  })
  it('weit nach links = löschen', () => {
    expect(wischErgebnis(-90)).toBe('loeschen')
    expect(wischErgebnis(-200)).toBe('loeschen')
  })
  it('zu kurz = zurückschnappen', () => {
    expect(wischErgebnis(89)).toBe('zurueck')
    expect(wischErgebnis(-89)).toBe('zurueck')
    expect(wischErgebnis(0)).toBe('zurueck')
  })
})

describe('wischVersatz und hinweisStaerke', () => {
  it('der Eintrag rutscht höchstens 140 Pixel mit', () => {
    expect(wischVersatz(50)).toBe(50)
    expect(wischVersatz(500)).toBe(140)
    expect(wischVersatz(-500)).toBe(-140)
  })
  it('der Hinweis wird bis 90 Pixel immer deutlicher', () => {
    expect(hinweisStaerke(0)).toBe(0)
    expect(hinweisStaerke(45)).toBe(0.5)
    expect(hinweisStaerke(-45)).toBe(0.5)
    expect(hinweisStaerke(300)).toBe(1)
  })
})

describe('randRichtung (Mitscrollen beim Ziehen)', () => {
  it('in der Mitte: nicht scrollen', () => {
    expect(randRichtung(300, 100, 700)).toBe(0)
  })
  it('am Rand: in Richtung des Randes', () => {
    expect(randRichtung(120, 100, 700)).toBe(-1)
    expect(randRichtung(690, 100, 700)).toBe(1)
    expect(randRichtung(50, 100, 700)).toBe(-1) // sogar über den Rand hinaus
  })
})
