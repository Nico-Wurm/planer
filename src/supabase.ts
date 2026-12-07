import { createClient } from '@supabase/supabase-js'

// Verbindung zur Datenbank.
// Diese beiden Werte dürfen öffentlich sein (so ist Supabase gebaut):
// Geschützt sind die Daten durch den Login und Row Level Security.
// NIEMALS hier den "secret key" oder "service_role key" eintragen!
const SUPABASE_URL = 'https://dtiystdndbqtamyozkbv.supabase.co'
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_n4f9Qm6R64dt2xJqm9Ej2Q_qLp-T2WI'

// false, solange oben noch die Platzhalter stehen
export const istEingerichtet = SUPABASE_URL.startsWith('https://')

export const supabase = createClient(
  istEingerichtet ? SUPABASE_URL : 'https://platzhalter.supabase.co',
  SUPABASE_PUBLISHABLE_KEY,
  {
  auth: {
    persistSession: true, // angemeldet bleiben, auch nach Wochen
    autoRefreshToken: true,
  },
  },
)
