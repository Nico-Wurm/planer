import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'
import { heute, kurzDatum, plusTage, tagesTitel, tageZwischen } from './datum'
import { erkenneUhrzeit } from './schnelleingabe'
import {
  KATEGORIEN,
  aendere,
  ladeEintraege,
  loesche,
  sortiereTag,
  speichereNeu,
  type Eintrag,
  type Kategorie,
} from './eintraege'
import { DetailBlatt } from './DetailBlatt'
import { Blatt } from './Blatt'

type Hinweis = { text: string; aktion?: { name: string; tun: () => void }; dauer: number }

// Unerledigtes so viele Tage zurück zählt für den roten Hinweisbalken
const RUECKBLICK_TAGE = 14

export function Woche({ session }: { session: Session }) {
  const [heuteS, setHeuteS] = useState(heute())
  const [start, setStart] = useState(heuteS) // erster angezeigter Tag
  const [eintraege, setEintraege] = useState<Eintrag[]>([])
  const [geladen, setGeladen] = useState(false)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [einstellungen, setEinstellungen] = useState(false)
  const [hinweis, setHinweis] = useState<Hinweis | null>(null)
  const [kategorie, setKategorieState] = useState<Kategorie>(
    () => (localStorage.getItem('letzteKategorie') as Kategorie) || 'privat',
  )
  const ladeNummer = useRef(0)
  // Zählt jede eigene Änderung. Kommt eine Lade-Antwort an, nachdem du
  // inzwischen etwas geändert hast, ist sie veraltet und wird verworfen.
  const aenderungen = useRef(0)
  const offeneSpeicherungen = useRef(0)
  const nachholen = useRef(false) // eine Lade-Antwort wurde verworfen -> später neu laden
  const ladenRef = useRef<() => void>(() => {})

  /** Schickt eine Änderung an die Datenbank und merkt sich, dass sie unterwegs ist */
  function speichere(arbeit: Promise<void>) {
    aenderungen.current++
    offeneSpeicherungen.current++
    arbeit
      .catch(fehlerBeimSpeichern)
      .finally(() => {
        offeneSpeicherungen.current--
        if (offeneSpeicherungen.current === 0 && nachholen.current) {
          nachholen.current = false
          ladenRef.current()
        }
      })
  }

  function setKategorie(k: Kategorie) {
    setKategorieState(k)
    localStorage.setItem('letzteKategorie', k)
  }

  const tage = Array.from({ length: 7 }, (_, i) => plusTage(start, i))
  const von = start < plusTage(heuteS, -RUECKBLICK_TAGE) ? start : plusTage(heuteS, -RUECKBLICK_TAGE)
  const bis = plusTage(start, 6)

  const laden = useCallback(async () => {
    const nummer = ++ladeNummer.current
    const stand = aenderungen.current
    const warUnterwegs = offeneSpeicherungen.current > 0
    try {
      const daten = await ladeEintraege(von, bis)
      // Nur die neueste Antwort zählt (falls schnell geblättert wurde)
      if (nummer !== ladeNummer.current) return
      // Wurde währenddessen etwas geändert oder gespeichert, ist die Antwort veraltet
      if (warUnterwegs || stand !== aenderungen.current || offeneSpeicherungen.current > 0) {
        if (offeneSpeicherungen.current > 0) nachholen.current = true
        else ladenRef.current()
        return
      }
      setEintraege(daten)
      setGeladen(true)
    } catch {
      if (nummer === ladeNummer.current) zeige('Laden hat nicht geklappt. Internet prüfen.')
    }
  }, [von, bis])
  ladenRef.current = laden

  useEffect(() => {
    laden()
  }, [laden])

  // Beim Zurückkehren in die App: Datum prüfen und neuesten Stand holen
  useEffect(() => {
    function wiederDa() {
      if (document.visibilityState !== 'visible') return
      const jetzt = heute()
      if (jetzt !== heuteS) {
        // Über Mitternacht: Ansicht rückt mit, wenn sie auf "heute" stand
        if (start === heuteS) setStart(jetzt)
        setHeuteS(jetzt)
      } else {
        laden()
      }
    }
    document.addEventListener('visibilitychange', wiederDa)
    window.addEventListener('focus', wiederDa)
    return () => {
      document.removeEventListener('visibilitychange', wiederDa)
      window.removeEventListener('focus', wiederDa)
    }
  }, [heuteS, start, laden])

  // ---------- Hinweis unten (Toast) ----------
  const hinweisTimer = useRef<number | undefined>(undefined)
  function zeige(text: string, aktion?: Hinweis['aktion'], dauer = 2200) {
    window.clearTimeout(hinweisTimer.current)
    setHinweis({ text, aktion, dauer })
    hinweisTimer.current = window.setTimeout(() => setHinweis(null), dauer)
  }

  function fehlerBeimSpeichern() {
    zeige('Nicht gespeichert. Internet prüfen.', undefined, 3500)
    ladenRef.current()
  }

  // ---------- Ändern ----------
  function neuerEintrag(tag: string, eingabe: string) {
    const { text, uhrzeit } = erkenneUhrzeit(eingabe)
    if (!text) return
    const e: Eintrag = {
      id: crypto.randomUUID(),
      datum: tag,
      uhrzeit,
      text,
      kategorie,
      erledigt: false,
      erledigt_am: null,
      wichtig: false,
      notiz: '',
      erstellt_am: new Date().toISOString(),
    }
    setEintraege((alt) => [...alt, e])
    zeige(uhrzeit ? `Eingetragen um ${uhrzeit}, automatisch einsortiert` : 'Eingetragen')
    speichere(speichereNeu(e))
  }

  function umschalten(e: Eintrag) {
    const felder = { erledigt: !e.erledigt, erledigt_am: e.erledigt ? null : new Date().toISOString() }
    setEintraege((alt) => alt.map((x) => (x.id === e.id ? { ...x, ...felder } : x)))
    speichere(aendere(e.id, felder))
  }

  function detailsSpeichern(e: Eintrag, felder: Partial<Eintrag>) {
    setDetailId(null)
    setEintraege((alt) => alt.map((x) => (x.id === e.id ? { ...x, ...felder } : x)))
    if (felder.datum && felder.datum !== e.datum) zeige(`Verschoben auf ${tagesTitel(felder.datum, heuteS).titel}, ${kurzDatum(felder.datum)}`)
    speichere(aendere(e.id, felder))
  }

  function loeschen(e: Eintrag) {
    setDetailId(null)
    setEintraege((alt) => alt.filter((x) => x.id !== e.id))
    speichere(loesche(e.id))
    zeige(
      'Gelöscht',
      {
        name: 'Rückgängig',
        tun: () => {
          setHinweis(null)
          setEintraege((alt) => [...alt, e])
          speichere(speichereNeu(e))
        },
      },
      2000,
    )
  }

  // ---------- Unerledigtes ----------
  const ueberfaellig = eintraege.filter(
    (e) => !e.erledigt && e.datum < heuteS && e.datum >= plusTage(heuteS, -RUECKBLICK_TAGE),
  )
  const fruehestes = ueberfaellig.map((e) => e.datum).sort()[0]

  const detail = eintraege.find((e) => e.id === detailId) || null

  return (
    <div className="woche">
      <header className="kopfleiste">
        <div className="zeile">
          <h1>Woche</h1>
          <button className="symbol" onClick={() => setEinstellungen(true)} aria-label="Einstellungen">
            ⚙
          </button>
        </div>
        <div className="zeile blaettern">
          <button className="symbol" onClick={() => setStart(plusTage(start, -7))} aria-label="Woche zurück">
            ‹
          </button>
          <button className="symbol" onClick={() => setStart(heuteS)}>
            Heute
          </button>
          <span className="zeitraum">
            {kurzDatum(start)} – {kurzDatum(bis)}
          </span>
          <button className="symbol" onClick={() => setStart(plusTage(start, 7))} aria-label="Woche vor">
            ›
          </button>
        </div>
        {ueberfaellig.length > 0 && start >= heuteS && (
          <button className="ueberfaellig" onClick={() => setStart(fruehestes)}>
            ⚠ {ueberfaellig.length} {ueberfaellig.length === 1 ? 'unerledigter Eintrag' : 'unerledigte Einträge'} aus
            den letzten Tagen, antippen zum Anzeigen
          </button>
        )}
      </header>

      <main className="tage">
        {tage.map((tag) => (
          <Tag
            key={tag}
            tag={tag}
            heuteS={heuteS}
            eintraege={sortiereTag(eintraege.filter((e) => e.datum === tag))}
            geladen={geladen}
            kategorie={kategorie}
            setKategorie={setKategorie}
            onNeu={(eingabe) => neuerEintrag(tag, eingabe)}
            onUmschalten={umschalten}
            onOeffnen={(e) => setDetailId(e.id)}
          />
        ))}
      </main>

      {detail && (
        <DetailBlatt
          eintrag={detail}
          onSchliessen={() => setDetailId(null)}
          onSpeichern={(felder) => detailsSpeichern(detail, felder)}
          onLoeschen={() => loeschen(detail)}
        />
      )}

      {einstellungen && (
        <Blatt onSchliessen={() => setEinstellungen(false)}>
          <h3>Einstellungen</h3>
          <p className="grau">Angemeldet als {session.user.email}</p>
          <div className="knopfreihe">
            <button className="knopf loeschen" onClick={() => supabase.auth.signOut()}>
              Abmelden
            </button>
            <button className="knopf haupt" onClick={() => setEinstellungen(false)}>
              Fertig
            </button>
          </div>
        </Blatt>
      )}

      {hinweis && (
        <div className="toast">
          {hinweis.text}
          {hinweis.aktion && (
            <button className="rueckgaengig" onClick={hinweis.aktion.tun}>
              {hinweis.aktion.name}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

function Tag(props: {
  tag: string
  heuteS: string
  eintraege: Eintrag[]
  geladen: boolean
  kategorie: Kategorie
  setKategorie: (k: Kategorie) => void
  onNeu: (eingabe: string) => void
  onUmschalten: (e: Eintrag) => void
  onOeffnen: (e: Eintrag) => void
}) {
  const { tag, heuteS } = props
  const { titel, datum } = tagesTitel(tag, heuteS)
  const istHeute = tag === heuteS
  const abstand = tageZwischen(heuteS, tag)

  return (
    <section className={'tag' + (istHeute ? ' heute' : '')}>
      <div className="tagkopf">
        <b>{titel}</b>
        <span>{datum}</span>
        {istHeute && <span className="marke">HEUTE</span>}
      </div>
      {props.eintraege.map((e) => (
        <EintragZeile
          key={e.id}
          e={e}
          ueberfaellig={!e.erledigt && abstand < 0}
          onUmschalten={() => props.onUmschalten(e)}
          onOeffnen={() => props.onOeffnen(e)}
        />
      ))}
      <Schnelleingabe kategorie={props.kategorie} setKategorie={props.setKategorie} onNeu={props.onNeu} />
    </section>
  )
}

function EintragZeile(props: { e: Eintrag; ueberfaellig: boolean; onUmschalten: () => void; onOeffnen: () => void }) {
  const { e } = props
  return (
    <div
      className={`eintrag ${e.kategorie}${e.erledigt ? ' erledigt' : ''}${props.ueberfaellig ? ' ueber' : ''}`}
      onClick={props.onOeffnen}
    >
      <button
        className="kreis"
        aria-label={e.erledigt ? 'Als offen markieren' : 'Als erledigt markieren'}
        onClick={(ev) => {
          ev.stopPropagation()
          props.onUmschalten()
        }}
      />
      <div className="inhalt">
        {e.uhrzeit && <span className="zeit">{e.uhrzeit}</span>}
        {e.text}
        {e.notiz && <div className="meta">📝 {e.notiz}</div>}
      </div>
      {e.wichtig && <span className="wichtig">!</span>}
    </div>
  )
}

function Schnelleingabe(props: { kategorie: Kategorie; setKategorie: (k: Kategorie) => void; onNeu: (eingabe: string) => void }) {
  const [wert, setWert] = useState('')

  function absenden(ev: FormEvent) {
    ev.preventDefault()
    if (!wert.trim()) return
    props.onNeu(wert)
    setWert('') // Feld bleibt aktiv, damit man gleich weiter tippen kann
  }

  return (
    <form className="schnell" onSubmit={absenden}>
      <input
        value={wert}
        onChange={(ev) => setWert(ev.target.value)}
        placeholder="＋ Neuer Eintrag…"
        enterKeyHint="done"
        autoComplete="off"
      />
      <div className="punkte">
        {KATEGORIEN.map((k) => (
          <i
            key={k.wert}
            title={k.name}
            className={k.wert + (k.wert === props.kategorie ? ' an' : '')}
            // pointerdown + preventDefault: das Eingabefeld behält den Fokus
            onPointerDown={(ev) => {
              ev.preventDefault()
              props.setKategorie(k.wert)
            }}
          />
        ))}
      </div>
    </form>
  )
}
