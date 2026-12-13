// Supabase Edge Function "erinnern": läuft jede Minute (siehe 05_erinnern_zeitplan.sql)
// und schickt fällige Erinnerungen als Push-Nachricht aufs iPhone.
// Die Schlüssel (VAPID, service role) stehen NICHT hier, sondern in den Secrets von Supabase.
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

Deno.serve(async () => {
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  webpush.setVapidDetails(
    Deno.env.get('VAPID_SUBJECT')!,
    Deno.env.get('VAPID_PUBLIC_KEY')!,
    Deno.env.get('VAPID_PRIVATE_KEY')!,
  )

  const jetzt = new Date()
  const jetztIso = jetzt.toISOString()

  // 1. Was schon vorbei ist, wird nicht mehr gemeldet
  await db.from('erinnerungen').update({ gesendet: true }).eq('gesendet', false).lte('zeitpunkt', jetztIso)

  // 2. Fälliges holen und gleichzeitig als gesendet markieren (so kommt nichts doppelt)
  const { data: faellig, error } = await db
    .from('erinnerungen')
    .update({ gesendet: true })
    .eq('gesendet', false)
    .lte('melden_ab', jetztIso)
    .gt('zeitpunkt', jetztIso)
    .select()
  if (error) return new Response(JSON.stringify({ fehler: error.message }), { status: 500 })
  if (!faellig || faellig.length === 0) return new Response(JSON.stringify({ gesendet: 0 }))

  let gesendet = 0
  for (const e of faellig) {
    const { data: geraete } = await db.from('push_geraete').select('*').eq('user_id', e.user_id)
    const minuten = Math.max(1, Math.round((new Date(e.zeitpunkt).getTime() - jetzt.getTime()) / 60000))
    const nachricht = JSON.stringify({
      title: e.text,
      body: `${e.uhrzeit} Uhr, in ${minuten} Min.`,
      tag: e.schluessel,
    })

    let angekommen = 0
    let vorlaeufigerFehler = false
    for (const g of geraete ?? []) {
      try {
        await webpush.sendNotification({ endpoint: g.endpoint, keys: { p256dh: g.p256dh, auth: g.auth } }, nachricht, {
          TTL: 60 * 30,
        })
        angekommen++
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode
        if (status === 404 || status === 410) {
          // Gerät hat sich abgemeldet: aus der Liste nehmen
          await db.from('push_geraete').delete().eq('id', g.id)
        } else {
          vorlaeufigerFehler = true
          console.error('Senden fehlgeschlagen', status)
        }
      }
    }
    if (angekommen > 0) gesendet++
    // Technischer Fehler und nichts angekommen: in der nächsten Minute nochmal versuchen
    else if (vorlaeufigerFehler) await db.from('erinnerungen').update({ gesendet: false }).eq('id', e.id)
  }
  return new Response(JSON.stringify({ gesendet }))
})
