// Rechenteil für Fingergesten. Hier wird nur gerechnet, nichts angefasst:
// Ist eine Bewegung ein Wischen, ein Scrollen oder (noch) nichts?

/** So viele Pixel darf der Finger zittern, ohne dass es eine Bewegung ist */
export const BEWEGUNG_AB = 8
/** So weit muss man wischen, damit es gilt */
export const WISCHEN_AB = 90
/** So weit rutscht der Eintrag höchstens mit */
export const WISCHEN_MAX = 140
/** So lange drücken, bis das Ziehen beginnt (in Millisekunden) */
export const LANG_DRUECKEN_MS = 450
/** Streifen am Rand des Bildschirms, in dem beim Ziehen mitgescrollt wird */
export const RAND_BREITE = 44

export type Richtung = 'waagrecht' | 'senkrecht'

/**
 * Wohin geht die Bewegung? null = noch zu klein, um es zu sagen.
 * Die Entscheidung gilt dann für die ganze Bewegung: wer senkrecht anfängt, scrollt nur.
 */
export function richtung(dx: number, dy: number): Richtung | null {
  if (Math.abs(dx) <= BEWEGUNG_AB && Math.abs(dy) <= BEWEGUNG_AB) return null
  return Math.abs(dx) > Math.abs(dy) ? 'waagrecht' : 'senkrecht'
}

export type WischErgebnis = 'morgen' | 'loeschen' | 'zurueck'

/** Was passiert, wenn der Finger nach einem Wisch von dx Pixeln losgelassen wird? */
export function wischErgebnis(dx: number): WischErgebnis {
  if (dx >= WISCHEN_AB) return 'morgen'
  if (dx <= -WISCHEN_AB) return 'loeschen'
  return 'zurueck'
}

/** Wie weit der Eintrag mitrutscht (nie weiter als WISCHEN_MAX) */
export function wischVersatz(dx: number): number {
  return Math.max(-WISCHEN_MAX, Math.min(WISCHEN_MAX, dx))
}

/** Wie deutlich der Hinweis ("→ morgen" / "löschen") dahinter erscheint: 0 bis 1 */
export function hinweisStaerke(dx: number): number {
  return Math.min(1, Math.abs(dx) / WISCHEN_AB)
}

/** Beim Ziehen: in welche Richtung soll mitgescrollt werden? -1 = zurück, 1 = vor, 0 = gar nicht */
export function randRichtung(position: number, von: number, bis: number): -1 | 0 | 1 {
  if (position < von + RAND_BREITE) return -1
  if (position > bis - RAND_BREITE) return 1
  return 0
}
