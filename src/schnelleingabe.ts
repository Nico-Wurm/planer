// Erkennt eine Uhrzeit im eingetippten Text und nimmt sie heraus.
// Beispiele: "Training 18:30", "Zahnarzt 8.15", "Anruf 14 Uhr", "Treffen um 9"
// Ergebnis: { text: "Training", uhrzeit: "18:30" }  (uhrzeit null = keine erkannt)

const MUSTER = [
  // 18:30, 18.30, 8:15 Uhr, um 9:00
  /(?:^|\s)(?:um\s+)?([01]?\d|2[0-3])[:.]([0-5]\d)(?:\s?uhr)?(?=\s|$)/i,
  // 14 Uhr, 14Uhr, um 9 Uhr
  /(?:^|\s)(?:um\s+)?([01]?\d|2[0-3])()\s?uhr(?=\s|$)/i,
  // um 9
  /(?:^|\s)um\s+([01]?\d|2[0-3])()(?=\s|$)/i,
]

export function erkenneUhrzeit(eingabe: string): { text: string; uhrzeit: string | null } {
  const roh = eingabe.trim()
  for (const muster of MUSTER) {
    const m = roh.match(muster)
    if (!m || m.index === undefined) continue
    const uhrzeit = m[1].padStart(2, '0') + ':' + (m[2] || '00')
    const text = (roh.slice(0, m.index) + ' ' + roh.slice(m.index + m[0].length))
      .replace(/\s+/g, ' ')
      .trim()
    // Nur eine Uhrzeit ohne Text? Dann die Eingabe so lassen, wie sie ist.
    if (!text) return { text: roh, uhrzeit: null }
    return { text, uhrzeit }
  }
  return { text: roh, uhrzeit: null }
}
