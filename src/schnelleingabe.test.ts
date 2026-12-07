import { describe, expect, it } from 'vitest'
import { erkenneUhrzeit } from './schnelleingabe'

describe('erkenneUhrzeit', () => {
  const faelle: [string, string, string | null][] = [
    ['Training 18:30', 'Training', '18:30'],
    ['Zahnarzt 8:15', 'Zahnarzt', '08:15'],
    ['Zahnarzt 8.15', 'Zahnarzt', '08:15'],
    ['18:30 Training', 'Training', '18:30'],
    ['Anruf 14 Uhr', 'Anruf', '14:00'],
    ['Anruf 14Uhr', 'Anruf', '14:00'],
    ['Treffen um 9', 'Treffen', '09:00'],
    ['Treffen um 9 Uhr mit Lea', 'Treffen mit Lea', '09:00'],
    ['Sitzung um 19:30 im Vereinsheim', 'Sitzung im Vereinsheim', '19:30'],
    ['Mitternacht 0:00', 'Mitternacht', '00:00'],
    ['Spät 23:59', 'Spät', '23:59'],
    // Keine Uhrzeit:
    ['Steuer abgeben', 'Steuer abgeben', null],
    ['Geburtstag 3.10.', 'Geburtstag 3.10.', null],
    ['Ungültig 24:00', 'Ungültig 24:00', null],
    ['Ungültig 18:61', 'Ungültig 18:61', null],
    ['3 Äpfel kaufen', '3 Äpfel kaufen', null],
    ['Raum 12', 'Raum 12', null],
    ['18:30', '18:30', null],
  ]

  for (const [eingabe, text, uhrzeit] of faelle) {
    it(`"${eingabe}"`, () => {
      expect(erkenneUhrzeit(eingabe)).toEqual({ text, uhrzeit })
    })
  }
})
