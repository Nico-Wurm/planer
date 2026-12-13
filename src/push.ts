// Benachrichtigungen im Browser: Erlaubnis holen, Gerät anmelden, Erinnerungen abgleichen.
// Der öffentliche Schlüssel darf im Code stehen. Der private liegt nur als Secret bei Supabase.
import { supabase } from './supabase'
import { heute, plusTage } from './datum'
import { ladeAlles } from './eintraege'
import { VORAUS_TAGE, berechneErinnerungen, vergleiche } from './erinnerungen'

const OEFFENTLICHER_SCHLUESSEL = 'BLgAYM5Q9OxwDPR_l58H9RNUlJ5eu5JlHy-waaZzQjGn7AB26WgB2q4p2K08Tc0__ToD_Sd4KCgjHOAHgkrQjBs'

export type PushStatus = 'nicht_unterstuetzt' | 'blockiert' | 'aus' | 'an'

export function pushUnterstuetzt(): boolean {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

async function aktuellesAbo(): Promise<PushSubscription | null> {
  const reg = await navigator.serviceWorker.ready
  return reg.pushManager.getSubscription()
}

export async function pushStatus(): Promise<PushStatus> {
  if (!pushUnterstuetzt()) return 'nicht_unterstuetzt'
  if (Notification.permission === 'denied') return 'blockiert'
  if (Notification.permission !== 'granted') return 'aus'
  return (await aktuellesAbo()) ? 'an' : 'aus'
}

function alsBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (base64url.length % 4)) % 4)
  const roh = atob((base64url + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(roh, (z) => z.charCodeAt(0))
}

/** Muss direkt aus einem Antippen heraus aufgerufen werden (Regel von iOS) */
export async function einschalten(): Promise<PushStatus> {
  if (!pushUnterstuetzt()) return 'nicht_unterstuetzt'
  const erlaubnis = await Notification.requestPermission()
  if (erlaubnis !== 'granted') return erlaubnis === 'denied' ? 'blockiert' : 'aus'
  const reg = await navigator.serviceWorker.ready
  const abo =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: alsBytes(OEFFENTLICHER_SCHLUESSEL) }))
  const j = abo.toJSON()
  const { error } = await supabase
    .from('push_geraete')
    .upsert({ endpoint: abo.endpoint, p256dh: j.keys?.p256dh, auth: j.keys?.auth }, { onConflict: 'user_id,endpoint' })
  if (error) throw error
  await gleicheAb()
  return 'an'
}

export async function ausschalten(): Promise<PushStatus> {
  const abo = await aktuellesAbo()
  if (abo) {
    await supabase.from('push_geraete').delete().eq('endpoint', abo.endpoint)
    await abo.unsubscribe()
  }
  await supabase.from('erinnerungen').delete().gte('zeitpunkt', '1970-01-01')
  return pushStatus()
}

let laeuft = false
let nochmal = false

/** Hält die Tabelle "erinnerungen" für die nächsten 14 Tage aktuell (nur wenn eingeschaltet) */
export async function gleicheAb(): Promise<void> {
  if (laeuft) {
    nochmal = true
    return
  }
  laeuft = true
  try {
    if ((await pushStatus()) !== 'an') return
    const h = heute()
    const daten = await ladeAlles(h, plusTage(h, VORAUS_TAGE), h)
    const gewuenscht = berechneErinnerungen(daten.eintraege, daten.serien, new Date(), h)

    const { data, error } = await supabase.from('erinnerungen').select('schluessel, zeitpunkt')
    if (error) throw error
    // Testnachrichten ("test:…") gehören nicht zu Einträgen und bleiben unangetastet
    const vorhanden = (data ?? []).filter((v) => !v.schluessel.startsWith('test:'))
    const { neu, gleich, weg } = vergleiche(gewuenscht, vorhanden)

    // Neue oder verschobene Termine müssen (wieder) melden: gesendet = false
    if (neu.length) {
      const { error: e1 } = await supabase
        .from('erinnerungen')
        .upsert(neu.map((n) => ({ ...n, gesendet: false })), { onConflict: 'user_id,schluessel' })
      if (e1) throw e1
    }
    // Unveränderte: nur Text auffrischen, "gesendet" bleibt, wie es ist
    if (gleich.length) {
      const { error: e2 } = await supabase.from('erinnerungen').upsert(gleich, { onConflict: 'user_id,schluessel' })
      if (e2) throw e2
    }
    if (weg.length) {
      const { error: e3 } = await supabase.from('erinnerungen').delete().in('schluessel', weg)
      if (e3) throw e3
    }
  } finally {
    laeuft = false
    if (nochmal) {
      nochmal = false
      void gleicheAb()
    }
  }
}

/** Test: In etwa einer Minute kommt eine Nachricht */
export async function testNachricht(): Promise<void> {
  const jetzt = Date.now()
  const z = new Date(jetzt + 31 * 60000)
  const uhr = `${String(z.getHours()).padStart(2, '0')}:${String(z.getMinutes()).padStart(2, '0')}`
  const { error } = await supabase.from('erinnerungen').insert({
    schluessel: 'test:' + jetzt,
    zeitpunkt: z.toISOString(),
    melden_ab: new Date(jetzt + 20000).toISOString(),
    uhrzeit: uhr,
    text: 'Test-Erinnerung',
    gesendet: false,
  })
  if (error) throw error
}
