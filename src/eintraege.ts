import { supabase } from './supabase'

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
}

const SPALTEN = 'id, datum, uhrzeit, text, kategorie, erledigt, erledigt_am, wichtig, notiz, erstellt_am'

// Die Datenbank liefert Uhrzeiten als "18:30:00", wir brauchen "18:30"
function aufbereiten(e: Eintrag): Eintrag {
  return { ...e, uhrzeit: e.uhrzeit ? e.uhrzeit.slice(0, 5) : null }
}

/** Alle Einträge von Tag "von" bis Tag "bis" (jeweils einschließlich) */
export async function ladeEintraege(von: string, bis: string): Promise<Eintrag[]> {
  const { data, error } = await supabase
    .from('eintraege')
    .select(SPALTEN)
    .gte('datum', von)
    .lte('datum', bis)
  if (error) throw error
  return (data as Eintrag[]).map(aufbereiten)
}

export async function speichereNeu(e: Eintrag): Promise<void> {
  const { error } = await supabase.from('eintraege').insert({
    id: e.id,
    datum: e.datum,
    uhrzeit: e.uhrzeit,
    text: e.text,
    kategorie: e.kategorie,
    erledigt: e.erledigt,
    erledigt_am: e.erledigt_am,
    wichtig: e.wichtig,
    notiz: e.notiz,
    erstellt_am: e.erstellt_am,
  })
  if (error) throw error
}

export async function aendere(id: string, felder: Partial<Omit<Eintrag, 'id'>>): Promise<void> {
  const { error } = await supabase.from('eintraege').update(felder).eq('id', id)
  if (error) throw error
}

export async function loesche(id: string): Promise<void> {
  const { error } = await supabase.from('eintraege').delete().eq('id', id)
  if (error) throw error
}

/** Sortierung im Tag: mit Uhrzeit zuerst (nach Zeit), danach ohne Uhrzeit (in Eingabe-Reihenfolge) */
export function sortiereTag(liste: Eintrag[]): Eintrag[] {
  return [...liste].sort((a, b) => {
    if (a.uhrzeit && b.uhrzeit) return a.uhrzeit.localeCompare(b.uhrzeit) || a.erstellt_am.localeCompare(b.erstellt_am)
    if (a.uhrzeit) return -1
    if (b.uhrzeit) return 1
    return a.erstellt_am.localeCompare(b.erstellt_am)
  })
}
