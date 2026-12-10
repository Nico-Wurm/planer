// Alles, was mit der Datenbank spricht.
import { supabase } from './supabase'
import { plusTage } from './datum'
import type { Eintrag, Gewohnheit, Serie } from './typen'

export { KATEGORIEN } from './typen'
export type { Eintrag, Kategorie } from './typen'

const SPALTEN =
  'id, datum, uhrzeit, text, kategorie, erledigt, erledigt_am, wichtig, notiz, erstellt_am, serie_id, serien_datum, gewohnheit_id, ausgelassen'

// Die Datenbank liefert Uhrzeiten als "18:30:00", wir brauchen "18:30"
const kurzeZeit = (z: string | null) => (z ? z.slice(0, 5) : null)

function pruefe<T>(antwort: { data: T | null; error: unknown }): T {
  if (antwort.error) throw antwort.error
  return antwort.data as T
}

export type Daten = { eintraege: Eintrag[]; serien: Serie[]; gewohnheiten: Gewohnheit[] }

/**
 * Lädt alles für die Ansicht: Einträge von "von" bis "bis", alle Serien und Gewohnheiten,
 * dazu den Verlauf, den "ab Erledigung"-Serien und rollende Gewohnheiten zum Rechnen brauchen.
 */
export async function ladeAlles(von: string, bis: string, heute: string): Promise<Daten> {
  const [eintraege, serien, gewohnheiten] = await Promise.all([
    supabase.from('eintraege').select(SPALTEN).gte('datum', von).lte('datum', bis).then(pruefe),
    supabase.from('serien').select('*').then(pruefe),
    supabase.from('gewohnheiten').select('*').order('erstellt_am').then(pruefe),
  ])
  const alle = new Map<string, Eintrag>()
  for (const e of eintraege as Eintrag[]) alle.set(e.id, e)

  const abIds = (serien as Serie[]).filter((s) => s.zaehlweise === 'ab_erledigung').map((s) => s.id)
  const rollendIds = (gewohnheiten as Gewohnheit[])
    .filter((g) => g.rhythmus !== 'selbst' && !g.geloescht)
    .map((g) => g.id)
  const extra = await Promise.all([
    abIds.length ? supabase.from('eintraege').select(SPALTEN).in('serie_id', abIds).then(pruefe) : [],
    rollendIds.length
      ? supabase
          .from('eintraege')
          .select(SPALTEN)
          .in('gewohnheit_id', rollendIds)
          .gte('datum', plusTage(heute, -60))
          .then(pruefe)
      : [],
  ])
  for (const liste of extra) for (const e of liste as Eintrag[]) alle.set(e.id, e)

  return {
    eintraege: [...alle.values()].map((e) => ({ ...e, uhrzeit: kurzeZeit(e.uhrzeit) })),
    serien: (serien as Serie[]).map((s) => ({ ...s, uhrzeit: kurzeZeit(s.uhrzeit) })),
    gewohnheiten: gewohnheiten as Gewohnheit[],
  }
}

// ---------- Einträge ----------

/** Für die Datenbank: das Feld "virtuell" gibt es dort nicht */
function ohneVirtuell(e: Eintrag) {
  const { virtuell: _weg, ...rest } = e
  void _weg
  return rest
}

export async function speichereNeu(e: Eintrag): Promise<void> {
  pruefe(await supabase.from('eintraege').insert(ohneVirtuell(e)))
}

export async function aendere(id: string, felder: Partial<Eintrag>): Promise<void> {
  pruefe(await supabase.from('eintraege').update(felder).eq('id', id))
}

export async function loesche(id: string): Promise<void> {
  pruefe(await supabase.from('eintraege').delete().eq('id', id))
}

/** Offene (nicht erledigte) Einträge einer Serie löschen, optional einen ausgenommen */
export async function loescheOffeneDerSerie(serieId: string, ausser?: string): Promise<void> {
  let abfrage = supabase.from('eintraege').delete().eq('serie_id', serieId).eq('erledigt', false)
  if (ausser) abfrage = abfrage.neq('id', ausser)
  pruefe(await abfrage)
}

/** Offene Einträge einer Serie anpassen (z. B. neuer Text für die ganze Serie) */
export async function aendereOffeneDerSerie(serieId: string, felder: Partial<Eintrag>): Promise<void> {
  pruefe(await supabase.from('eintraege').update(felder).eq('serie_id', serieId).eq('erledigt', false))
}

export async function loescheOffeneDerGewohnheit(gewohnheitId: string): Promise<void> {
  pruefe(await supabase.from('eintraege').delete().eq('gewohnheit_id', gewohnheitId).eq('erledigt', false))
}

/** Offene Einträge von der Gewohnheit lösen (sie bleiben als normale Einträge stehen) */
export async function loeseOffeneVonGewohnheit(gewohnheitId: string): Promise<void> {
  pruefe(
    await supabase.from('eintraege').update({ gewohnheit_id: null }).eq('gewohnheit_id', gewohnheitId).eq('erledigt', false),
  )
}

// ---------- Serien ----------

export async function serieNeu(s: Serie): Promise<void> {
  pruefe(await supabase.from('serien').insert(s))
}

export async function serieAendern(id: string, felder: Partial<Serie>): Promise<void> {
  pruefe(await supabase.from('serien').update(felder).eq('id', id))
}

export async function serieLoeschen(id: string): Promise<void> {
  pruefe(await supabase.from('serien').delete().eq('id', id))
}

// ---------- Gewohnheiten ----------

export async function gewohnheitNeu(g: Gewohnheit): Promise<void> {
  pruefe(await supabase.from('gewohnheiten').insert(g))
}

export async function gewohnheitAendern(id: string, felder: Partial<Gewohnheit>): Promise<void> {
  pruefe(await supabase.from('gewohnheiten').update(felder).eq('id', id))
}

// ---------- Sortierung ----------

/** Im Tag: mit Uhrzeit zuerst (nach Zeit), danach ohne Uhrzeit (in Eingabe-Reihenfolge) */
export function sortiereTag(liste: Eintrag[]): Eintrag[] {
  return [...liste].sort((a, b) => {
    if (a.uhrzeit && b.uhrzeit) return a.uhrzeit.localeCompare(b.uhrzeit) || a.erstellt_am.localeCompare(b.erstellt_am)
    if (a.uhrzeit) return -1
    if (b.uhrzeit) return 1
    return a.erstellt_am.localeCompare(b.erstellt_am)
  })
}

// ---------- Export ----------

/** Wirklich alles (für Export): Seite für Seite, weil die Datenbank pro Anfrage höchstens 1000 Zeilen liefert */
export async function ladeAlleZumExport(): Promise<Daten> {
  const SEITE = 1000
  const eintraege: Eintrag[] = []
  for (let von = 0; ; von += SEITE) {
    const teil = pruefe(
      await supabase
        .from('eintraege')
        .select(SPALTEN)
        .order('datum')
        .order('id')
        .range(von, von + SEITE - 1),
    ) as Eintrag[]
    eintraege.push(...teil)
    if (teil.length < SEITE) break
  }
  const [serien, gewohnheiten] = await Promise.all([
    supabase.from('serien').select('*').then(pruefe),
    supabase.from('gewohnheiten').select('*').order('erstellt_am').then(pruefe),
  ])
  return {
    eintraege: eintraege.map((e) => ({ ...e, uhrzeit: kurzeZeit(e.uhrzeit) })),
    serien: (serien as Serie[]).map((s) => ({ ...s, uhrzeit: kurzeZeit(s.uhrzeit) })),
    gewohnheiten: gewohnheiten as Gewohnheit[],
  }
}
