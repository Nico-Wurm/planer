import { useState } from 'react'
import { Blatt } from './Blatt'
import { plusTage } from './datum'
import { KATEGORIEN, RHYTHMEN, type Eintrag, type Gewohnheit, type Rhythmus } from './typen'

// ---------- Zählen (Woche = Montag bis Sonntag) ----------

function inWoche(e: Eintrag, montag: string) {
  return e.datum >= montag && e.datum <= plusTage(montag, 6)
}

/** Wie oft wurde die Gewohnheit in der Woche ab "montag" erledigt? */
export function zaehleErledigt(eintraege: Eintrag[], gewohnheitId: string, montag: string): number {
  return eintraege.filter((e) => e.gewohnheit_id === gewohnheitId && e.erledigt && !e.ausgelassen && inWoche(e, montag))
    .length
}

/** Wie oft ist sie in der Woche noch eingeplant (offen)? */
function zaehleGeplant(eintraege: Eintrag[], gewohnheitId: string, montag: string): number {
  return eintraege.filter((e) => e.gewohnheit_id === gewohnheitId && !e.erledigt && !e.ausgelassen && inWoche(e, montag))
    .length
}

const prozent = (wert: number, ziel: number) => Math.min(100, (wert / ziel) * 100) + '%'

// ---------- Leiste oben (nur zum Ablesen) ----------

export function GewohnheitenLeiste(props: {
  gewohnheiten: Gewohnheit[]
  eintraege: Eintrag[]
  virtuelle: Eintrag[]
  montag: string
  heuteS: string
  onAntippen: () => void
}) {
  const alle = [...props.eintraege, ...props.virtuelle]
  return (
    <button className="leiste" onClick={props.onAntippen} aria-label="Wochenrückblick Gewohnheiten öffnen">
      {props.gewohnheiten.map((g) => {
        const erledigt = zaehleErledigt(props.eintraege, g.id, props.montag)
        const geplant = zaehleGeplant(alle, g.id, props.montag)
        const heuteErledigt = props.eintraege.some(
          (e) => e.gewohnheit_id === g.id && e.erledigt && !e.ausgelassen && e.datum === props.heuteS,
        )
        const voll = erledigt >= g.ziel
        return (
          <div key={g.id} className={'gewohnheit' + (heuteErledigt ? ' heute' : '') + (voll ? ' voll' : '')}>
            <div className="name">
              <span>{g.name}</span>
              <span className="zaehler">
                {erledigt}/{g.ziel}
              </span>
            </div>
            <div className="balken">
              <i className="geplant" style={{ width: prozent(erledigt + geplant, g.ziel) }} />
              <i style={{ width: prozent(erledigt, g.ziel) }} />
            </div>
          </div>
        )
      })}
    </button>
  )
}

// ---------- Wochenrückblick (nur zum Ansehen) ----------

export function RueckblickBlatt(props: {
  gewohnheiten: Gewohnheit[]
  eintraege: Eintrag[]
  montag: string
  onSchliessen: () => void
}) {
  const { montag, eintraege } = props
  return (
    <Blatt onSchliessen={props.onSchliessen}>
      <h3>Rückblick Gewohnheiten</h3>
      <p className="grau klein">Nur zum Ansehen. Abhaken geht im Wochenplan.</p>
      {props.gewohnheiten.map((g) => {
        const diese = zaehleErledigt(eintraege, g.id, montag)
        const letzte = zaehleErledigt(eintraege, g.id, plusTage(montag, -7))
        const naechste = zaehleGeplant(eintraege, g.id, plusTage(montag, 7))
        const voll = diese >= g.ziel
        return (
          <div key={g.id} className="rueckblick">
            <div className="kopf">
              <b>{g.name}</b>
              <span className={voll ? 'gruen' : ''}>
                {voll ? '✓ ' : ''}Diese Woche {diese} von {g.ziel}
              </span>
            </div>
            <div className="balken gross">
              <i className={voll ? 'gruen' : ''} style={{ width: prozent(diese, g.ziel) }} />
            </div>
            <div className="grau klein">
              Letzte Woche {letzte} von {g.ziel} {letzte >= g.ziel ? '✓' : '✗'}
              {g.rhythmus === 'selbst' && ` · Für nächste Woche eingeplant: ${naechste} von ${g.ziel}`}
            </div>
          </div>
        )
      })}
      <div className="knopfreihe">
        <button className="knopf haupt" onClick={props.onSchliessen}>
          Schließen
        </button>
      </div>
    </Blatt>
  )
}

// ---------- Gewohnheiten verwalten ----------

export function GewohnheitenBlatt(props: {
  gewohnheiten: Gewohnheit[]
  onNeu: () => void
  onAendern: (g: Gewohnheit, felder: Partial<Gewohnheit>) => void
  onSchliessen: () => void
}) {
  return (
    <Blatt onSchliessen={props.onSchliessen}>
      <h3>Gewohnheiten</h3>
      <p className="grau klein">
        Name · Ziel pro Woche · Rhythmus · Farbe. Pausierte und gelöschte behalten ihren Verlauf.
      </p>
      {props.gewohnheiten.length === 0 && <p className="grau">Noch keine Gewohnheiten.</p>}
      {props.gewohnheiten.map((g) => (
        <GewohnheitZeile key={g.id} g={g} onAendern={(felder) => props.onAendern(g, felder)} />
      ))}
      <div className="knopfreihe oben">
        <button className="knopf zweit" onClick={props.onNeu}>
          ＋ Neue Gewohnheit
        </button>
        <button className="knopf haupt" onClick={props.onSchliessen}>
          Fertig
        </button>
      </div>
    </Blatt>
  )
}

function GewohnheitZeile({ g, onAendern }: { g: Gewohnheit; onAendern: (felder: Partial<Gewohnheit>) => void }) {
  const [name, setName] = useState(g.name)
  const [ziel, setZiel] = useState(String(g.ziel))

  // Gespeichert wird sofort beim Tippen (so geht nichts verloren, wenn man direkt "Fertig" tippt)
  function nameAendern(wert: string) {
    setName(wert)
    const neu = wert.trim()
    if (neu && neu !== g.name) onAendern({ name: neu })
  }
  function nameFertig() {
    if (!name.trim()) setName(g.name)
  }
  function zielAendern(wert: string) {
    setZiel(wert)
    const zahl = Math.round(Number(wert))
    if (zahl >= 1 && zahl <= 7 && zahl !== g.ziel) onAendern({ ziel: zahl })
  }
  function zielFertig() {
    setZiel(String(g.ziel))
  }
  function naechsteFarbe() {
    const i = KATEGORIEN.findIndex((k) => k.wert === g.kategorie)
    onAendern({ kategorie: KATEGORIEN[(i + 1) % KATEGORIEN.length].wert })
  }
  function loeschen() {
    if (window.confirm(`Gewohnheit „${g.name}“ löschen? Der Verlauf bleibt gespeichert.`)) onAendern({ geloescht: true })
  }

  return (
    <div className={'gzeile' + (g.pausiert ? ' pausiert' : '')}>
      <input className="gname" value={name} onChange={(ev) => nameAendern(ev.target.value)} onBlur={nameFertig} />
      <input
        className="gziel"
        type="number"
        inputMode="numeric"
        min={1}
        max={7}
        value={ziel}
        onChange={(ev) => zielAendern(ev.target.value)}
        onBlur={zielFertig}
        aria-label="Ziel pro Woche"
      />
      <select
        className="mini"
        value={g.rhythmus}
        onChange={(ev) => onAendern({ rhythmus: ev.target.value as Rhythmus })}
        aria-label="Rhythmus"
      >
        {RHYTHMEN.map((r) => (
          <option key={r.wert} value={r.wert}>
            {r.name}
          </option>
        ))}
      </select>
      <button className="mini" onClick={naechsteFarbe} aria-label="Farbe wechseln" title="Farbe wechseln">
        <i className={'punkt ' + g.kategorie} />
      </button>
      <button className="mini" onClick={() => onAendern({ pausiert: !g.pausiert })} aria-label={g.pausiert ? 'Fortsetzen' : 'Pausieren'}>
        {g.pausiert ? '▶' : '⏸'}
      </button>
      <button className="mini" onClick={loeschen} aria-label="Löschen">
        🗑
      </button>
    </div>
  )
}
