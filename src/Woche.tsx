import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'
import { heute, kurzDatum, plusTage, tagesTitel, tageZwischen, WOCHENTAGE } from './datum'
import { feiertag } from './feiertage'
import { erkenneUhrzeit } from './schnelleingabe'
import {
  KATEGORIEN,
  aendere,
  aendereOffeneDerSerie,
  gewohnheitAendern,
  gewohnheitNeu,
  ladeAlles,
  loesche,
  loescheOffeneDerGewohnheit,
  loescheOffeneDerSerie,
  ladeAlleZumExport,
  loeseOffeneVonGewohnheit,
  serieAendern,
  serieLoeschen,
  serieNeu,
  sortiereTag,
  speichereNeu,
} from './eintraege'
import type { Eintrag, Gewohnheit, Kategorie, Serie } from './typen'
import {
  gewohnheitsTermin,
  istRollend,
  naechsterAbErledigung,
  naechsterPassender,
  serienTermine,
  wochenStart,
} from './wiederholung'
import { DetailBlatt, type DetailFormular } from './DetailBlatt'
import { Blatt } from './Blatt'
import { GewohnheitenBlatt, GewohnheitenLeiste, RueckblickBlatt, zaehleErledigt } from './Gewohnheiten'
import { useGesten } from './useGesten'
import { alsCsv, alsJson, dateiBasis } from './export'
import { ausschalten, einschalten, gleicheAb, pushStatus, testNachricht, type PushStatus } from './push'

type Hinweis = { text: string; aktion?: { name: string; tun: () => void } }

// Unerledigtes so viele Tage zurück zählt für den roten Hinweisbalken
const RUECKBLICK_TAGE = 14
// So lange steht "Rückgängig" unten (entschieden: 2 Sekunden)
const RUECKGAENGIG_MS = 2000

const kleinster = (...t: string[]) => t.sort()[0]
const groesster = (...t: string[]) => t.sort()[t.length - 1]
const kurzTag = (tag: string) => WOCHENTAGE[new Date(tag + 'T12:00').getDay()].slice(0, 2) + ', ' + kurzDatum(tag)

export function Woche({ session }: { session: Session }) {
  const [heuteS, setHeuteS] = useState(heute())
  const [start, setStart] = useState(heuteS) // erster angezeigter Tag
  const [eintraege, setEintraege] = useState<Eintrag[]>([]) // gespeicherte Einträge
  const [serien, setSerien] = useState<Serie[]>([])
  const [gewohnheiten, setGewohnheiten] = useState<Gewohnheit[]>([])
  const [detailId, setDetailId] = useState<string | null>(null)
  const [blatt, setBlatt] = useState<null | 'einstellungen' | 'gewohnheiten' | 'rueckblick'>(null)
  const [hinweis, setHinweis] = useState<Hinweis | null>(null)
  const [kategorie, setKategorieState] = useState<Kategorie>(
    () => (localStorage.getItem('letzteKategorie') as Kategorie) || 'privat',
  )

  function setKategorie(k: Kategorie) {
    setKategorieState(k)
    localStorage.setItem('letzteKategorie', k)
  }

  // ---------- Benachrichtigungen ----------
  const [push, setPush] = useState<PushStatus | null>(null)
  const [pushText, setPushText] = useState('')
  useEffect(() => {
    void pushStatus().then(setPush)
  }, [])
  // Erinnerungen für die nächsten 14 Tage aktuell halten (kurz nach jeder Änderung, nur wenn eingeschaltet)
  useEffect(() => {
    if (push !== 'an') return
    const t = window.setTimeout(() => void gleicheAb().catch(() => {}), 4000)
    return () => window.clearTimeout(t)
  }, [push, eintraege, serien])
  async function pushUmschalten() {
    try {
      setPushText('')
      const neu = push === 'an' ? await ausschalten() : await einschalten()
      setPush(neu)
      if (neu === 'blockiert') setPushText('In den iPhone-Einstellungen blockiert: Einstellungen → Mitteilungen → Planer.')
    } catch {
      setPushText('Hat nicht geklappt. Bitte nochmal versuchen.')
    }
  }
  async function pushTest() {
    try {
      await testNachricht()
      setPushText('Test ist unterwegs, die Nachricht kommt in etwa einer Minute.')
    } catch {
      setPushText('Test hat nicht geklappt.')
    }
  }

  // ---------- Export ----------
  const [exportiert, setExportiert] = useState<string>('')
  async function exportiere(art: 'json' | 'csv') {
    setExportiert('Lade alles …')
    try {
      const daten = await ladeAlleZumExport()
      const jetzt = new Date()
      const inhalt = art === 'json' ? alsJson(daten, jetzt) : alsCsv(daten.eintraege, daten.serien, daten.gewohnheiten)
      const datei = new File([inhalt], dateiBasis(jetzt) + '.' + art, {
        type: art === 'json' ? 'application/json' : 'text/csv;charset=utf-8',
      })
      // Am iPhone öffnet das Teilen-Fenster ("In Dateien sichern"), am PC wird die Datei geladen
      if (navigator.canShare?.({ files: [datei] })) {
        try {
          await navigator.share({ files: [datei] })
        } catch (fehler) {
          if ((fehler as Error).name === 'AbortError') {
            setExportiert('')
            return
          }
          throw fehler
        }
      } else {
        const url = URL.createObjectURL(datei)
        const a = document.createElement('a')
        a.href = url
        a.download = datei.name
        a.click()
        setTimeout(() => URL.revokeObjectURL(url), 10000)
      }
      setExportiert(`${daten.eintraege.length} Einträge, ${daten.serien.length} Serien, ${daten.gewohnheiten.length} Gewohnheiten exportiert`)
    } catch {
      setExportiert('Export hat nicht geklappt. Bitte nochmal versuchen.')
    }
  }

  // Ansicht: Tage untereinander (Liste) oder ein Tag pro Bildschirm (Tag)
  const [einzeln, setEinzelnState] = useState(() => localStorage.getItem('ansicht') === 'tag')
  const hauptRef = useRef<HTMLElement>(null)
  function setEinzeln(wert: boolean) {
    setEinzelnState(wert)
    localStorage.setItem('ansicht', wert ? 'tag' : 'liste')
    window.scrollTo(0, 0)
  }
  function zumAnfang() {
    hauptRef.current?.scrollTo({ left: 0, behavior: 'smooth' })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // ---------- Speichern und Laden ----------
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

  const tage = Array.from({ length: 7 }, (_, i) => plusTage(start, i))
  const montag = wochenStart(heuteS)
  // Geladen wird: die angezeigten Tage, 14 Tage zurück (Unerledigtes),
  // letzte bis nächste Woche (Gewohnheiten-Zähler und Rückblick)
  const von = kleinster(start, plusTage(heuteS, -RUECKBLICK_TAGE), plusTage(montag, -7))
  const bis = groesster(plusTage(start, 6), plusTage(montag, 13))

  const laden = useCallback(async () => {
    const nummer = ++ladeNummer.current
    const stand = aenderungen.current
    const warUnterwegs = offeneSpeicherungen.current > 0
    try {
      const daten = await ladeAlles(von, bis, heuteS)
      // Nur die neueste Antwort zählt (falls schnell geblättert wurde)
      if (nummer !== ladeNummer.current) return
      // Wurde währenddessen etwas geändert oder gespeichert, ist die Antwort veraltet
      if (warUnterwegs || stand !== aenderungen.current || offeneSpeicherungen.current > 0) {
        if (offeneSpeicherungen.current > 0) nachholen.current = true
        else ladenRef.current()
        return
      }
      setEintraege(daten.eintraege)
      setSerien(daten.serien)
      setGewohnheiten(daten.gewohnheiten)
    } catch {
      if (nummer === ladeNummer.current) zeige('Laden hat nicht geklappt. Internet prüfen.')
    }
  }, [von, bis, heuteS])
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
    setHinweis({ text, aktion })
    hinweisTimer.current = window.setTimeout(() => setHinweis(null), dauer)
  }
  function zeigeRueckgaengig(text: string, tun: () => void) {
    zeige(text, { name: 'Rückgängig', tun: () => { setHinweis(null); tun() } }, RUECKGAENGIG_MS)
  }

  function fehlerBeimSpeichern() {
    zeige('Nicht gespeichert. Internet prüfen.', undefined, 3500)
    ladenRef.current()
  }

  // ---------- Was angezeigt wird ----------
  const gewohnheitVon = (e: Eintrag) => gewohnheiten.find((g) => g.id === e.gewohnheit_id)
  const serieVon = (e: Eintrag) => serien.find((s) => s.id === e.serie_id)

  // Ausgerechnete Termine: Wiederholungen und der eine offene Eintrag rollender Gewohnheiten
  const virtuelle: Eintrag[] = [
    ...serien.flatMap((s) => serienTermine(s, von, bis, eintraege.filter((e) => e.serie_id === s.id))),
    ...gewohnheiten.flatMap((g) => {
      const t = gewohnheitsTermin(g, eintraege.filter((e) => e.gewohnheit_id === g.id), heuteS)
      return t ? [t] : []
    }),
  ]
  // Erledigte Einträge von Englisch & Co. verschwinden im Tag (sie zählen oben)
  const versteckt = (e: Eintrag) => {
    if (e.ausgelassen) return true
    const g = gewohnheitVon(e)
    return e.erledigt && !!g && istRollend(g)
  }
  const sichtbar = [...eintraege.filter((e) => !versteckt(e)), ...virtuelle]

  // ---------- Hilfen zum Ändern ----------
  function neueId() {
    return crypto.randomUUID()
  }

  /**
   * Ändert einen Eintrag. Ist er nur ausgerechnet (virtuell), wird er dabei
   * zum ersten Mal gespeichert. Gibt den gespeicherten Eintrag zurück.
   */
  function festhalten(e: Eintrag, felder: Partial<Eintrag>): Eintrag {
    if (e.virtuell) {
      const neu: Eintrag = { ...e, ...felder, id: neueId(), virtuell: undefined }
      delete neu.virtuell
      setEintraege((alt) => [...alt, neu])
      speichere(speichereNeu(neu))
      return neu
    }
    const neu = { ...e, ...felder }
    setEintraege((alt) => alt.map((x) => (x.id === e.id ? neu : x)))
    speichere(aendere(e.id, felder))
    return neu
  }

  /** Macht "festhalten" rückgängig */
  function zuruecksetzen(vorher: Eintrag, nachher: Eintrag) {
    if (vorher.virtuell) {
      setEintraege((alt) => alt.filter((x) => x.id !== nachher.id))
      speichere(loesche(nachher.id))
    } else {
      setEintraege((alt) => alt.map((x) => (x.id === vorher.id ? vorher : x)))
      const { virtuell: _v, id: _i, ...felder } = vorher
      void _v
      void _i
      speichere(aendere(vorher.id, felder))
    }
  }

  // ---------- Neu ----------
  function neuerEintrag(tag: string, eingabe: string) {
    const { text, uhrzeit } = erkenneUhrzeit(eingabe)
    if (!text) return
    const e: Eintrag = {
      id: neueId(),
      datum: tag,
      uhrzeit,
      text,
      kategorie,
      erledigt: false,
      erledigt_am: null,
      wichtig: false,
      notiz: '',
      erstellt_am: new Date().toISOString(),
      serie_id: null,
      serien_datum: null,
      gewohnheit_id: null,
      ausgelassen: false,
    }
    setEintraege((alt) => [...alt, e])
    zeige(uhrzeit ? `Eingetragen um ${uhrzeit}, automatisch einsortiert` : 'Eingetragen')
    speichere(speichereNeu(e))
  }

  // ---------- Abhaken ----------
  function umschalten(e: Eintrag) {
    const g = gewohnheitVon(e)
    const s = serieVon(e)
    const rollend = (!!g && istRollend(g)) || s?.zaehlweise === 'ab_erledigung'

    if (e.erledigt) {
      // Wieder öffnen. Rollende Einträge gehen zurück auf ihren geplanten Tag.
      festhalten(e, {
        erledigt: false,
        erledigt_am: null,
        ...(s?.zaehlweise === 'ab_erledigung' && e.serien_datum ? { datum: e.serien_datum } : {}),
      })
      return
    }

    // Wer später (oder früher) abhakt, dessen Eintrag springt auf den Abhak-Tag
    const felder: Partial<Eintrag> = { erledigt: true, erledigt_am: new Date().toISOString() }
    if (rollend && e.datum !== heuteS) felder.datum = heuteS
    const neu = festhalten(e, felder)

    if (g) {
      const woMontag = wochenStart(neu.datum)
      const anzahl = zaehleErledigt([...eintraege.filter((x) => x.id !== neu.id), neu], g.id, woMontag)
      const text = `${g.name}: ${anzahl} von ${g.ziel} diese Woche`
      if (istRollend(g)) zeigeRueckgaengig(text, () => zuruecksetzen(e, neu))
      else zeige(text)
    } else if (s) {
      const naechster =
        s.zaehlweise === 'ab_erledigung'
          ? naechsterAbErledigung(s.regel, s.start, neu.datum)
          : naechsterPassender(s.regel, s.start, e.serien_datum || e.datum)
      if (naechster) zeige(`Nächster Termin: ${kurzTag(naechster)}`)
    }
  }

  // ---------- Details speichern ----------
  function detailsSpeichern(e: Eintrag, f: DetailFormular) {
    setDetailId(null)
    const basis = {
      text: f.text,
      datum: f.datum,
      uhrzeit: f.uhrzeit,
      kategorie: f.kategorie,
      wichtig: f.wichtig,
      notiz: f.notiz,
    }
    const s = serieVon(e)
    const g = gewohnheitVon(e)

    if (s) {
      if (!f.regel) {
        // Wiederholung entfernen: dieser Termin bleibt als normaler Eintrag, der Rest der Serie geht
        const neu = festhalten(e, { ...basis, serie_id: null, serien_datum: null })
        setEintraege((alt) =>
          alt
            .filter((x) => !(x.serie_id === s.id && !x.erledigt && x.id !== neu.id))
            .map((x) => (x.serie_id === s.id ? { ...x, serie_id: null } : x)),
        )
        setSerien((alt) => alt.filter((x) => x.id !== s.id))
        speichere(
          (async () => {
            await loescheOffeneDerSerie(s.id, neu.id)
            await serieLoeschen(s.id)
          })(),
        )
      } else {
        const regelNeu = JSON.stringify(f.regel) !== JSON.stringify(s.regel) || f.zaehlweise !== s.zaehlweise
        const serienFelder = {
          text: f.text,
          kategorie: f.kategorie,
          uhrzeit: f.uhrzeit,
          wichtig: f.wichtig,
          notiz: f.notiz,
        }
        const serieNeuFelder: Partial<Serie> = regelNeu
          ? { ...serienFelder, regel: f.regel, zaehlweise: f.zaehlweise, start: f.datum }
          : serienFelder
        setSerien((alt) => alt.map((x) => (x.id === s.id ? { ...x, ...serieNeuFelder } : x)))
        speichere(serieAendern(s.id, serieNeuFelder))

        // Dieser Termin: nur speichern, wenn er selbst sich ändert (Datum oder neue Regel)
        let dieserId = e.id
        if (!e.virtuell || f.datum !== e.datum || regelNeu) {
          dieserId = festhalten(e, { ...basis, ...(regelNeu ? { serien_datum: f.datum } : {}) }).id
        }
        // Die anderen offenen gespeicherten Termine der Serie
        if (regelNeu) {
          setEintraege((alt) => alt.filter((x) => !(x.serie_id === s.id && !x.erledigt && x.id !== dieserId)))
          speichere(loescheOffeneDerSerie(s.id, dieserId))
        } else {
          setEintraege((alt) =>
            alt.map((x) => (x.serie_id === s.id && !x.erledigt && x.id !== dieserId ? { ...x, ...serienFelder } : x)),
          )
          speichere(aendereOffeneDerSerie(s.id, serienFelder))
        }
      }
    } else if (g && istRollend(g)) {
      // Englisch & Co.: Name kommt von der Gewohnheit, Rest darf man ändern
      const felder = { datum: f.datum, uhrzeit: f.uhrzeit, wichtig: f.wichtig, notiz: f.notiz }
      if (!e.virtuell || f.datum !== e.datum || f.uhrzeit !== e.uhrzeit || f.wichtig !== e.wichtig || f.notiz !== e.notiz)
        festhalten(e, felder)
    } else if (f.regel && !f.gewohnheit_id) {
      // Normaler Eintrag bekommt eine Wiederholung: neue Serie ab diesem Tag
      const serie: Serie = {
        id: neueId(),
        text: f.text,
        kategorie: f.kategorie,
        uhrzeit: f.uhrzeit,
        wichtig: f.wichtig,
        notiz: f.notiz,
        regel: f.regel,
        zaehlweise: f.zaehlweise,
        start: f.datum,
        erstellt_am: new Date().toISOString(),
      }
      const felder = { ...basis, gewohnheit_id: null, serie_id: serie.id, serien_datum: f.datum }
      setSerien((alt) => [...alt, serie])
      setEintraege((alt) => alt.map((x) => (x.id === e.id ? { ...x, ...felder } : x)))
      speichere(
        (async () => {
          await serieNeu(serie)
          await aendere(e.id, felder)
        })(),
      )
    } else {
      festhalten(e, { ...basis, gewohnheit_id: f.gewohnheit_id })
    }

    if (f.datum !== e.datum) zeige(`Verschoben auf ${tagesTitel(f.datum, heuteS).titel}, ${kurzDatum(f.datum)}`)
  }

  // ---------- Verschieben per Finger ----------
  function verschiebeAuf(e: Eintrag, tag: string, text: string) {
    if (tag === e.datum) return
    const neu = festhalten(e, { datum: tag })
    zeigeRueckgaengig(`${text} ${kurzTag(tag)}`, () => zuruecksetzen(e, neu))
  }

  function wischLoeschen(e: Eintrag) {
    const g = gewohnheitVon(e)
    if (g && istRollend(g)) {
      // Englisch & Co. verschwinden nicht per Wisch, sonst wären sie aus Versehen weg
      zeige('Gewohnheiten pausierst oder löschst du über „＋ Gewohnheit“', undefined, 3200)
      return
    }
    loeschen(e, false)
  }

  // ---------- Löschen ----------
  function loeschen(e: Eintrag, ganzeSerie: boolean) {
    setDetailId(null)
    const s = serieVon(e)

    if (s && (ganzeSerie || s.zaehlweise === 'ab_erledigung')) {
      // Ganze Serie: offene Termine weg, Erledigtes bleibt (ohne 🔁)
      const offene = eintraege.filter((x) => x.serie_id === s.id && !x.erledigt)
      const erledigte = eintraege.filter((x) => x.serie_id === s.id && x.erledigt)
      setSerien((alt) => alt.filter((x) => x.id !== s.id))
      setEintraege((alt) =>
        alt.filter((x) => !(x.serie_id === s.id && !x.erledigt)).map((x) => (x.serie_id === s.id ? { ...x, serie_id: null } : x)),
      )
      speichere(
        (async () => {
          await loescheOffeneDerSerie(s.id)
          await serieLoeschen(s.id)
        })(),
      )
      zeigeRueckgaengig(s.zaehlweise === 'ab_erledigung' ? 'Serie beendet' : 'Ganze Serie gelöscht', () => {
        setSerien((alt) => [...alt, s])
        setEintraege((alt) => [
          ...alt.map((x) => (erledigte.some((d) => d.id === x.id) ? { ...x, serie_id: s.id } : x)),
          ...offene,
        ])
        speichere(
          (async () => {
            await serieNeu(s)
            for (const x of offene) await speichereNeu(x)
            for (const x of erledigte) await aendere(x.id, { serie_id: s.id })
          })(),
        )
      })
      return
    }

    if (s) {
      // Nur diesen Termin: wird als "ausgelassen" gespeichert, damit er nicht wieder auftaucht
      const neu = festhalten(e, { ausgelassen: true })
      zeigeRueckgaengig('Termin gelöscht', () => zuruecksetzen(e, neu))
      return
    }

    setEintraege((alt) => alt.filter((x) => x.id !== e.id))
    speichere(loesche(e.id))
    zeigeRueckgaengig('Gelöscht', () => {
      setEintraege((alt) => [...alt, e])
      speichere(speichereNeu(e))
    })
  }

  // ---------- Gewohnheiten verwalten ----------
  function gewohnheitHinzu() {
    const g: Gewohnheit = {
      id: neueId(),
      name: 'Neue Gewohnheit',
      ziel: 3,
      rhythmus: 'selbst',
      kategorie: 'privat',
      pausiert: false,
      fortgesetzt_am: null,
      geloescht: false,
      erstellt_am: new Date().toISOString(),
    }
    setGewohnheiten((alt) => [...alt, g])
    speichere(gewohnheitNeu(g))
  }

  function gewohnheitSetzen(g: Gewohnheit, felder: Partial<Gewohnheit>) {
    const neu = { ...g, ...felder }
    let aufraeumen: (() => Promise<void>) | null = null

    // Offene Einträge passen nicht mehr? Rollende werden entfernt, selbst geplante bleiben als normale Einträge.
    const offenWeg = () => {
      setEintraege((alt) => alt.filter((x) => !(x.gewohnheit_id === g.id && !x.erledigt)))
      aufraeumen = () => loescheOffeneDerGewohnheit(g.id)
    }
    const offenLoesen = () => {
      setEintraege((alt) => alt.map((x) => (x.gewohnheit_id === g.id && !x.erledigt ? { ...x, gewohnheit_id: null } : x)))
      aufraeumen = () => loeseOffeneVonGewohnheit(g.id)
    }

    if (felder.rhythmus && felder.rhythmus !== g.rhythmus) {
      if (istRollend(g)) offenWeg()
      else offenLoesen()
    }
    if (felder.pausiert === true && istRollend(g)) offenWeg()
    if (felder.pausiert === false) neu.fortgesetzt_am = felder.fortgesetzt_am = heuteS
    if (felder.geloescht) {
      if (istRollend(g)) offenWeg()
      else offenLoesen()
    }

    setGewohnheiten((alt) => alt.map((x) => (x.id === g.id ? neu : x)))
    const danach = aufraeumen as (() => Promise<void>) | null
    speichere(
      (async () => {
        await gewohnheitAendern(g.id, felder)
        if (danach) await danach()
      })(),
    )
    if (felder.geloescht) zeige('Gelöscht (Verlauf bleibt gespeichert)')
  }

  // ---------- Unerledigtes ----------
  const ueberfaellig = sichtbar.filter(
    (e) => !e.erledigt && e.datum < heuteS && e.datum >= plusTage(heuteS, -RUECKBLICK_TAGE),
  )
  const fruehestes = ueberfaellig.map((e) => e.datum).sort()[0]

  const detail = sichtbar.find((e) => e.id === detailId) || null
  const aktive = gewohnheiten.filter((g) => !g.geloescht && !g.pausiert)

  return (
    <div className={'woche' + (einzeln ? ' einzeln' : '')}>
      <header className="kopfleiste">
        <div className="zeile">
          <h1>Woche</h1>
          <span className="luecke" />
          <div className="umschalter" role="group" aria-label="Ansicht">
            <button className={einzeln ? '' : 'an'} onClick={() => setEinzeln(false)} title="Tage untereinander">
              ☰ Liste
            </button>
            <button className={einzeln ? 'an' : ''} onClick={() => setEinzeln(true)} title="Ein Tag pro Bildschirm">
              ▭ Tag
            </button>
          </div>
          <button className="symbol blau" onClick={() => setBlatt('gewohnheiten')}>
            ＋ Gewohnheit
          </button>
          <button className="symbol" onClick={() => setBlatt('einstellungen')} aria-label="Einstellungen">
            ⚙
          </button>
        </div>
        {aktive.length > 0 && (
          <GewohnheitenLeiste
            gewohnheiten={aktive}
            eintraege={eintraege}
            virtuelle={virtuelle}
            montag={montag}
            heuteS={heuteS}
            onAntippen={() => setBlatt('rueckblick')}
          />
        )}
        <div className="zeile blaettern">
          <button className="symbol" onClick={() => setStart(plusTage(start, -7))} aria-label="Woche zurück">
            ‹
          </button>
          <button
            className="symbol"
            onClick={() => {
              setStart(heuteS)
              zumAnfang()
            }}
          >
            Heute
          </button>
          <span className="zeitraum">
            {kurzDatum(start)} – {kurzDatum(plusTage(start, 6))}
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

      <main className={'tage' + (einzeln ? ' einzeln' : '')} ref={hauptRef}>
        {tage.map((tag) => (
          <Tag
            key={tag}
            tag={tag}
            heuteS={heuteS}
            eintraege={sortiereTag(sichtbar.filter((e) => e.datum === tag))}
            gewohnheiten={gewohnheiten}
            kategorie={kategorie}
            setKategorie={setKategorie}
            onNeu={(eingabe) => neuerEintrag(tag, eingabe)}
            onUmschalten={umschalten}
            onOeffnen={(e) => setDetailId(e.id)}
            onVerschieben={(e, ziel) => verschiebeAuf(e, ziel, 'Verschoben auf')}
            onMorgen={(e) => verschiebeAuf(e, plusTage(e.datum, 1), 'Auf morgen verschoben:')}
            onWischLoeschen={wischLoeschen}
          />
        ))}
      </main>

      {detail && (
        <DetailBlatt
          // neu aufbauen, wenn ein anderer Eintrag geöffnet wird
          key={detail.id}
          eintrag={detail}
          serie={serieVon(detail) || null}
          gewohnheit={gewohnheitVon(detail) || null}
          gewohnheiten={gewohnheiten.filter((g) => !g.geloescht && g.rhythmus === 'selbst')}
          onSchliessen={() => setDetailId(null)}
          onSpeichern={(f) => detailsSpeichern(detail, f)}
          onLoeschen={(ganzeSerie) => loeschen(detail, ganzeSerie)}
        />
      )}

      {blatt === 'gewohnheiten' && (
        <GewohnheitenBlatt
          gewohnheiten={gewohnheiten.filter((g) => !g.geloescht)}
          onNeu={gewohnheitHinzu}
          onAendern={gewohnheitSetzen}
          onSchliessen={() => setBlatt(null)}
        />
      )}

      {blatt === 'rueckblick' && (
        <RueckblickBlatt
          gewohnheiten={aktive}
          eintraege={eintraege}
          montag={montag}
          onSchliessen={() => setBlatt(null)}
        />
      )}

      {blatt === 'einstellungen' && (
        <Blatt onSchliessen={() => setBlatt(null)}>
          <h3>Einstellungen</h3>
          <p className="grau">Angemeldet als {session.user.email}</p>
          <div className="feld">
            <label>Erinnerungen aufs iPhone</label>
            {push === 'nicht_unterstuetzt' ? (
              <p className="hinweistext">
                Geht nur in der App vom Home-Bildschirm (Safari: Teilen → „Zum Home-Bildschirm“), ab iOS 16.4.
              </p>
            ) : (
              <>
                <div className="knopfreihe oben">
                  <button className={'knopf ' + (push === 'an' ? 'zweit' : 'haupt')} onClick={pushUmschalten}>
                    {push === 'an' ? 'Ausschalten' : 'Einschalten'}
                  </button>
                  {push === 'an' && (
                    <button className="knopf zweit" onClick={pushTest}>
                      Testnachricht
                    </button>
                  )}
                </div>
                <p className="hinweistext">
                  {pushText ||
                    (push === 'an'
                      ? 'An: 30 Minuten vor Einträgen mit Uhrzeit, lautlos (Töne in den iPhone-Einstellungen aus).'
                      : 'Aus. Nachricht 30 Minuten vor Einträgen mit Uhrzeit.')}
                </p>
              </>
            )}
          </div>
          <div className="feld">
            <label>Alles exportieren</label>
            <div className="knopfreihe oben">
              <button className="knopf zweit" onClick={() => exportiere('json')}>
                JSON (vollständig)
              </button>
              <button className="knopf zweit" onClick={() => exportiere('csv')}>
                CSV (Excel)
              </button>
            </div>
            <p className="hinweistext">
              {exportiert || 'JSON enthält alles zum Wiederherstellen, CSV zeigt die Einträge als Tabelle.'}
            </p>
          </div>
          <div className="knopfreihe">
            <button className="knopf loeschen" onClick={() => supabase.auth.signOut()}>
              Abmelden
            </button>
            <button className="knopf haupt" onClick={() => setBlatt(null)}>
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
  gewohnheiten: Gewohnheit[]
  kategorie: Kategorie
  setKategorie: (k: Kategorie) => void
  onNeu: (eingabe: string) => void
  onUmschalten: (e: Eintrag) => void
  onOeffnen: (e: Eintrag) => void
  onVerschieben: (e: Eintrag, tag: string) => void
  onMorgen: (e: Eintrag) => void
  onWischLoeschen: (e: Eintrag) => void
}) {
  const { tag, heuteS } = props
  const { titel, datum } = tagesTitel(tag, heuteS)
  const istHeute = tag === heuteS
  const abstand = tageZwischen(heuteS, tag)
  const fei = feiertag(tag)

  return (
    <section className={'tag' + (istHeute ? ' heute' : '')} data-tag={tag}>
      <div className="tagkopf">
        <b>{titel}</b>
        <span>{datum}</span>
        {fei && <span className="feiertag">· {fei}</span>}
        {istHeute && <span className="marke">HEUTE</span>}
      </div>
      {props.eintraege.map((e) => (
        <EintragZeile
          key={e.id}
          e={e}
          gewohnheit={props.gewohnheiten.find((g) => g.id === e.gewohnheit_id)}
          ueberfaellig={!e.erledigt && abstand < 0}
          onUmschalten={() => props.onUmschalten(e)}
          onOeffnen={() => props.onOeffnen(e)}
          onVerschieben={(ziel) => props.onVerschieben(e, ziel)}
          onMorgen={() => props.onMorgen(e)}
          onWischLinks={() => props.onWischLoeschen(e)}
        />
      ))}
      <Schnelleingabe kategorie={props.kategorie} setKategorie={props.setKategorie} onNeu={props.onNeu} />
    </section>
  )
}

function EintragZeile(props: {
  e: Eintrag
  gewohnheit?: Gewohnheit
  ueberfaellig: boolean
  onUmschalten: () => void
  onOeffnen: () => void
  onVerschieben: (tag: string) => void
  onMorgen: () => void
  onWischLinks: () => void
}) {
  const { e, gewohnheit } = props
  const kasten = useRef<HTMLDivElement>(null)
  useGesten(kasten, {
    onVerschieben: props.onVerschieben,
    onWischRechts: props.onMorgen,
    onWischLinks: props.onWischLinks,
  })
  return (
    <div className="zeilenbox" ref={kasten}>
      <div className="hinweis rechts">→ morgen</div>
      <div className="hinweis links">🗑 löschen</div>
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
          {gewohnheit && gewohnheit.name !== e.text && <div className="meta">◎ {gewohnheit.name}</div>}
          {e.notiz && <div className="meta">📝 {e.notiz}</div>}
        </div>
        {e.wichtig && <span className="wichtig">!</span>}
        {e.serie_id && (
          <span className="wdh" title="wiederkehrend">
            ↻
          </span>
        )}
      </div>
    </div>
  )
}

function Schnelleingabe(props: { kategorie: Kategorie; setKategorie: (k: Kategorie) => void; onNeu: (eingabe: string) => void }) {
  const [wert, setWert] = useState('')
  const feld = useRef<HTMLInputElement>(null)

  function absenden(ev: FormEvent) {
    ev.preventDefault()
    if (!wert.trim()) return
    props.onNeu(wert)
    setWert('') // Feld bleibt aktiv, damit man gleich weiter tippen kann
  }

  // Kategorie wählen, ohne dass die Tastatur zugeht: Das Feld darf den Cursor nie verlieren.
  // iOS schließt die Tastatur, sobald woanders getippt wird; deshalb wird schon das Berühren
  // abgefangen (touchend/mousedown mit preventDefault) und der Cursor zur Sicherheit zurückgegeben.
  function waehle(k: Kategorie) {
    props.setKategorie(k)
    if (document.activeElement !== feld.current) feld.current?.focus({ preventScroll: true })
  }

  return (
    <form className="schnell" onSubmit={absenden}>
      <input
        ref={feld}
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
            onMouseDown={(ev) => ev.preventDefault()}
            onTouchEnd={(ev) => {
              if (ev.cancelable) ev.preventDefault() // verhindert den Fokuswechsel (und den späteren Klick)
              waehle(k.wert)
            }}
            onClick={() => waehle(k.wert)}
          />
        ))}
      </div>
    </form>
  )
}
