// Nächtliche Sicherung: meldet sich wie die App an, liest alle Tabellen und schreibt eine JSON-Datei.
// Läuft bei GitHub (siehe .github/workflows/sicherung.yml). Zugangsdaten kommen aus den Secrets,
// NICHT aus dem Code. URL und Publishable key sind öffentlich (stehen auch in der App).
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'

const URL = 'https://dtiystdndbqtamyozkbv.supabase.co'
const KEY = 'sb_publishable_n4f9Qm6R64dt2xJqm9Ej2Q_qLp-T2WI'
const BEHALTEN_TAGE = 30
const TABELLEN = ['eintraege', 'serien', 'gewohnheiten']

const email = process.env.SUPABASE_EMAIL
const passwort = process.env.SUPABASE_PASSWORD
if (!email || !passwort) throw new Error('SUPABASE_EMAIL / SUPABASE_PASSWORD fehlen (Secrets)')

// 1. Anmelden
const login = await fetch(`${URL}/auth/v1/token?grant_type=password`, {
  method: 'POST',
  headers: { apikey: KEY, 'Content-Type': 'application/json' },
  body: JSON.stringify({ email, password: passwort }),
})
if (!login.ok) throw new Error(`Anmeldung fehlgeschlagen (${login.status}). Passwort geändert?`)
const token = (await login.json()).access_token
if (!token) throw new Error('Kein Zugangs-Token erhalten')

// 2. Jede Tabelle seitenweise lesen (höchstens 1000 Zeilen pro Anfrage)
async function lese(tabelle) {
  const zeilen = []
  for (let von = 0; ; von += 1000) {
    const antwort = await fetch(`${URL}/rest/v1/${tabelle}?select=*&order=id`, {
      headers: { apikey: KEY, Authorization: `Bearer ${token}`, Range: `${von}-${von + 999}`, 'Range-Unit': 'items' },
    })
    if (!antwort.ok) throw new Error(`${tabelle}: Lesen fehlgeschlagen (${antwort.status})`)
    const teil = await antwort.json()
    zeilen.push(...teil)
    if (teil.length < 1000) return zeilen
  }
}

const daten = {}
for (const t of TABELLEN) daten[t] = await lese(t)

// Sicherheitsnetz: eine Sicherung ohne jeden Eintrag ist verdächtig (z. B. Login ohne Rechte)
if (daten.eintraege.length === 0) throw new Error('0 Einträge gelesen. Das ist nicht plausibel, Sicherung abgebrochen.')

// 3. Schreiben (ein Datum pro Tag, Zeitpunkt steht in der Datei)
const heute = new Date().toISOString().slice(0, 10)
mkdirSync('sicherungen', { recursive: true })
const datei = { version: 1, erstellt: new Date().toISOString(), ...daten }
writeFileSync(`sicherungen/${heute}.json`, JSON.stringify(datei, null, 2))

// 4. Alte aufräumen: die letzten 30 Tage bleiben
const grenze = new Date(Date.now() - BEHALTEN_TAGE * 86400000).toISOString().slice(0, 10)
for (const name of readdirSync('sicherungen')) {
  if (/^\d{4}-\d{2}-\d{2}\.json$/.test(name) && name.slice(0, 10) < grenze) rmSync(`sicherungen/${name}`)
}

console.log(
  `Gesichert: ${daten.eintraege.length} Einträge, ${daten.serien.length} Serien, ${daten.gewohnheiten.length} Gewohnheiten`,
)
