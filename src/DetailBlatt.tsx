import { useState } from 'react'
import { Blatt } from './Blatt'
import { KATEGORIEN, type Eintrag, type Kategorie } from './eintraege'

// Details eines Eintrags: Text, Datum, Uhrzeit, Kategorie, Wichtig, Notiz, Löschen
export function DetailBlatt(props: {
  eintrag: Eintrag
  onSchliessen: () => void
  onSpeichern: (felder: Partial<Eintrag>) => void
  onLoeschen: () => void
}) {
  const e = props.eintrag
  const [text, setText] = useState(e.text)
  const [datum, setDatum] = useState(e.datum)
  const [uhrzeit, setUhrzeit] = useState(e.uhrzeit || '')
  const [kategorie, setKategorie] = useState<Kategorie>(e.kategorie)
  const [wichtig, setWichtig] = useState(e.wichtig)
  const [notiz, setNotiz] = useState(e.notiz)

  function fertig() {
    props.onSpeichern({
      text: text.trim() || e.text,
      datum: datum || e.datum,
      uhrzeit: uhrzeit || null,
      kategorie,
      wichtig,
      notiz: notiz.trim(),
    })
  }

  return (
    <Blatt onSchliessen={props.onSchliessen}>
      <div className="feld">
        <label>Eintrag</label>
        <input value={text} onChange={(ev) => setText(ev.target.value)} />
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
      <div className="feld">
        <label>Wichtig</label>
        <div className="chips">
          <button className={'chip' + (wichtig ? ' an' : '')} onClick={() => setWichtig(!wichtig)}>
            {wichtig ? '❗ Wichtig' : 'Als wichtig markieren'}
          </button>
        </div>
      </div>
      <div className="feld">
        <label>Notiz</label>
        <textarea value={notiz} onChange={(ev) => setNotiz(ev.target.value)} placeholder="Längere Beschreibung…" />
      </div>
      <div className="knopfreihe">
        <button className="knopf loeschen" onClick={props.onLoeschen}>
          Löschen
        </button>
        <button className="knopf haupt" onClick={fertig}>
          Fertig
        </button>
      </div>
    </Blatt>
  )
}
