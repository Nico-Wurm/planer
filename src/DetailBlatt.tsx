import { useState } from 'react'
import { Blatt } from './Blatt'
import { ausSchluessel, WOCHENTAGE } from './datum'
import { KATEGORIEN, type Eintrag, type Gewohnheit, type Kategorie, type Regel, type Serie, type Zaehlweise } from './typen'
import { istRollend, regelText } from './wiederholung'

export type DetailFormular = {
  text: string
  datum: string
  uhrzeit: string | null
  kategorie: Kategorie
  wichtig: boolean
  notiz: string
  gewohnheit_id: string | null
  regel: Regel | null
  zaehlweise: Zaehlweise
}

type Art = '' | Regel['art']

const ARTEN: [Art, string][] = [
  ['', 'keine Wiederholung'],
  ['tage', 'alle X Tage (1 = täglich)'],
  ['werktags', 'nur werktags'],
  ['wochentage', 'bestimmte Wochentage'],
  ['wochen', 'alle X Wochen (1 = jede Woche)'],
  ['monate', 'alle X Monate (1 = jeden Monat)'],
  ['monatstag', 'monatlich am gleichen Tag'],
  ['monats_nter', 'monatlich: z. B. erster Montag'],
  ['jaehrlich', 'jährlich'],
]

// Mo zuerst
const WOCHENTAG_REIHE = [1, 2, 3, 4, 5, 6, 0]

// Details eines Eintrags: Text, Datum, Uhrzeit, Kategorie, Wichtig, Gewohnheit, Wiederholung, Notiz
export function DetailBlatt(props: {
  eintrag: Eintrag
  serie: Serie | null
  gewohnheit: Gewohnheit | null
  gewohnheiten: Gewohnheit[] // zur Auswahl ("selbst planen")
  onSchliessen: () => void
  onSpeichern: (f: DetailFormular) => void
  onLoeschen: (ganzeSerie: boolean) => void
}) {
  const { eintrag: e, serie } = props
  const rollendeGewohnheit = props.gewohnheit && istRollend(props.gewohnheit) ? props.gewohnheit : null

  const [text, setText] = useState(e.text)
  const [datum, setDatum] = useState(e.datum)
  const [uhrzeit, setUhrzeit] = useState(e.uhrzeit || '')
  const [kategorie, setKategorie] = useState<Kategorie>(e.kategorie)
  const [wichtig, setWichtig] = useState(e.wichtig)
  const [notiz, setNotiz] = useState(e.notiz)
  const [gewohnheitId, setGewohnheitId] = useState(e.gewohnheit_id || '')

  const r = serie?.regel
  const [art, setArt] = useState<Art>(r?.art || '')
  const [n, setN] = useState(r && 'n' in r ? r.n : 1)
  const [tage, setTage] = useState<number[]>(
    r?.art === 'wochentage' ? r.tage : [ausSchluessel(e.datum).getDay()],
  )
  const [zaehlweise, setZaehlweise] = useState<Zaehlweise>(serie?.zaehlweise || 'fest')

  function regel(): Regel | null {
    const zahl = Math.min(99, Math.max(1, Math.round(n) || 1))
    switch (art) {
      case '':
        return null
      case 'tage':
      case 'wochen':
      case 'monate':
        return { art, n: zahl }
      case 'wochentage':
        return { art, tage: tage.length ? [...tage].sort() : [ausSchluessel(datum).getDay()] }
      default:
        return { art }
    }
  }

  function fertig() {
    props.onSpeichern({
      text: text.trim() || e.text,
      datum: datum || e.datum,
      uhrzeit: uhrzeit || null,
      kategorie,
      wichtig,
      notiz: notiz.trim(),
      gewohnheit_id: gewohnheitId || null,
      regel: gewohnheitId ? null : regel(),
      zaehlweise,
    })
  }

  // Auswahl der Gewohnheit nur bei normalen Einträgen (nicht bei Serien und Englisch & Co.)
  const zeigeGewohnheit = !serie && !rollendeGewohnheit && (props.gewohnheiten.length > 0 || !!e.gewohnheit_id)
  const zeigeWiederholung = !rollendeGewohnheit && !gewohnheitId
  const vorschau = regel()

  return (
    <Blatt onSchliessen={props.onSchliessen}>
      <div className="feld">
        <label>Eintrag</label>
        {rollendeGewohnheit ? (
          <p className="nurlesen">◎ {rollendeGewohnheit.name}</p>
        ) : (
          <input value={text} onChange={(ev) => setText(ev.target.value)} />
        )}
      </div>
      <div className="knopfreihe">
        <div className="feld">
          <label>Datum</label>
          <input type="date" value={datum} onChange={(ev) => setDatum(ev.target.value)} />
        </div>
        <div className="feld">
          <label>Uhrzeit</label>
          <div className="mitknopf">
            <input type="time" value={uhrzeit} onChange={(ev) => setUhrzeit(ev.target.value)} />
            {uhrzeit && (
              <button className="weg" onClick={() => setUhrzeit('')} aria-label="Uhrzeit entfernen">
                ✕
              </button>
            )}
          </div>
        </div>
      </div>
      {serie && datum !== e.datum && <p className="hinweistext">Das Datum gilt nur für diesen einen Termin.</p>}

      {!rollendeGewohnheit && (
        <div className="feld">
          <label>Kategorie</label>
          <div className="chips">
            {KATEGORIEN.map((k) => (
              <button key={k.wert} className={'chip' + (k.wert === kategorie ? ' an' : '')} onClick={() => setKategorie(k.wert)}>
                <i className={k.wert} />
                {k.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="feld">
        <label>Wichtig</label>
        <div className="chips">
          <button className={'chip' + (wichtig ? ' an' : '')} onClick={() => setWichtig(!wichtig)}>
            {wichtig ? '❗ Wichtig' : 'Als wichtig markieren'}
          </button>
        </div>
      </div>

      {zeigeGewohnheit && (
        <div className="feld">
          <label>Gehört zu Gewohnheit ◎</label>
          <select value={gewohnheitId} onChange={(ev) => setGewohnheitId(ev.target.value)}>
            <option value="">keine</option>
            {props.gewohnheiten.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
            {e.gewohnheit_id && !props.gewohnheiten.some((g) => g.id === e.gewohnheit_id) && props.gewohnheit && (
              <option value={props.gewohnheit.id}>{props.gewohnheit.name}</option>
            )}
          </select>
        </div>
      )}

      {zeigeWiederholung && (
        <>
          <div className="feld">
            <label>Wiederholung 🔁</label>
            <select value={art} onChange={(ev) => setArt(ev.target.value as Art)}>
              {ARTEN.map(([wert, name]) => (
                <option key={wert} value={wert}>
                  {name}
                </option>
              ))}
            </select>
          </div>
          {(art === 'tage' || art === 'wochen' || art === 'monate') && (
            <div className="feld">
              <label>Wie oft (Zahl)</label>
              <input type="number" inputMode="numeric" min={1} max={99} value={n} onChange={(ev) => setN(Number(ev.target.value))} />
            </div>
          )}
          {art === 'wochentage' && (
            <div className="feld">
              <label>Welche Wochentage</label>
              <div className="chips">
                {WOCHENTAG_REIHE.map((w) => (
                  <button
                    key={w}
                    className={'chip' + (tage.includes(w) ? ' an' : '')}
                    onClick={() => setTage(tage.includes(w) ? tage.filter((x) => x !== w) : [...tage, w])}
                  >
                    {WOCHENTAGE[w].slice(0, 2)}
                  </button>
                ))}
              </div>
            </div>
          )}
          {art && (
            <div className="feld">
              <label>Zählweise</label>
              <div className="chips">
                <button className={'chip' + (zaehlweise === 'fest' ? ' an' : '')} onClick={() => setZaehlweise('fest')}>
                  Fester Rhythmus
                </button>
                <button
                  className={'chip' + (zaehlweise === 'ab_erledigung' ? ' an' : '')}
                  onClick={() => setZaehlweise('ab_erledigung')}
                >
                  Ab Erledigung neu zählen
                </button>
              </div>
              {vorschau && (
                <p className="hinweistext">
                  🔁 {regelText(vorschau, datum)}
                  {zaehlweise === 'ab_erledigung' ? ', gezählt ab dem Tag, an dem du abhakst' : ''}
                </p>
              )}
            </div>
          )}
        </>
      )}

      <div className="feld">
        <label>Notiz</label>
        <textarea value={notiz} onChange={(ev) => setNotiz(ev.target.value)} placeholder="Längere Beschreibung…" />
      </div>

      {rollendeGewohnheit && (
        <p className="hinweistext">Pausieren oder löschen kannst du Gewohnheiten oben über „＋ Gewohnheit“.</p>
      )}
      <div className="knopfreihe">
        {!rollendeGewohnheit && serie?.zaehlweise === 'fest' && (
          <>
            <button className="knopf loeschen" onClick={() => props.onLoeschen(false)}>
              Nur diesen löschen
            </button>
            <button className="knopf loeschen" onClick={() => props.onLoeschen(true)}>
              Ganze Serie
            </button>
          </>
        )}
        {!rollendeGewohnheit && serie?.zaehlweise === 'ab_erledigung' && (
          <button className="knopf loeschen" onClick={() => props.onLoeschen(true)}>
            Serie beenden
          </button>
        )}
        {!rollendeGewohnheit && !serie && (
          <button className="knopf loeschen" onClick={() => props.onLoeschen(false)}>
            Löschen
          </button>
        )}
        <button className="knopf haupt" onClick={fertig}>
          Fertig
        </button>
      </div>
    </Blatt>
  )
}
