import { useEffect, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { istEingerichtet, supabase } from './supabase'

// Die ganze App für Schritt 1:
// nicht angemeldet -> Login-Seite, angemeldet -> Test-Seite.
export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [laedt, setLaedt] = useState(true)

  useEffect(() => {
    // Beim Start nachsehen, ob schon jemand angemeldet ist
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLaedt(false)
    })
    // Bei An- und Abmelden Bescheid bekommen
    const { data } = supabase.auth.onAuthStateChange((_event, neueSession) => {
      setSession(neueSession)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  if (!istEingerichtet)
    return (
      <div className="seite mitte">
        <p className="fehler">
          Supabase ist noch nicht eingetragen (Datei src/supabase.ts).
        </p>
      </div>
    )
  if (laedt) return <div className="seite mitte">Lädt …</div>
  return session ? <TestSeite session={session} /> : <LoginSeite />
}

function LoginSeite() {
  const [email, setEmail] = useState('')
  const [passwort, setPasswort] = useState('')
  const [fehler, setFehler] = useState('')
  const [sendet, setSendet] = useState(false)

  async function anmelden(e: FormEvent) {
    e.preventDefault()
    setFehler('')
    setSendet(true)
    const { error } = await supabase.auth.signInWithPassword({ email, password: passwort })
    setSendet(false)
    if (error) {
      setFehler(
        error.message === 'Invalid login credentials'
          ? 'E-Mail oder Passwort stimmt nicht.'
          : 'Anmelden hat nicht geklappt: ' + error.message,
      )
    }
  }

  return (
    <div className="seite mitte">
      <form className="karte login" onSubmit={anmelden}>
        <h1>Mein Planer</h1>
        <label>
          E-Mail
          <input
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <label>
          Passwort
          <input
            type="password"
            autoComplete="current-password"
            value={passwort}
            onChange={(e) => setPasswort(e.target.value)}
            required
          />
        </label>
        {fehler && <p className="fehler">{fehler}</p>}
        <button type="submit" disabled={sendet}>
          {sendet ? 'Melde an …' : 'Anmelden'}
        </button>
      </form>
    </div>
  )
}

type TestEintrag = { id: number; text: string; erstellt_am: string }

function TestSeite({ session }: { session: Session }) {
  const [eintraege, setEintraege] = useState<TestEintrag[]>([])
  const [text, setText] = useState('')
  const [fehler, setFehler] = useState('')

  async function laden() {
    const { data, error } = await supabase
      .from('test_eintraege')
      .select('id, text, erstellt_am')
      .order('erstellt_am', { ascending: false })
    if (error) setFehler('Laden hat nicht geklappt: ' + error.message)
    else setEintraege(data)
  }

  useEffect(() => {
    laden()
  }, [])

  async function speichern(e: FormEvent) {
    e.preventDefault()
    const neu = text.trim()
    if (!neu) return
    setFehler('')
    const { error } = await supabase.from('test_eintraege').insert({ text: neu })
    if (error) {
      setFehler('Speichern hat nicht geklappt: ' + error.message)
      return
    }
    setText('')
    laden()
  }

  return (
    <div className="seite">
      <header className="kopf">
        <h1>Mein Planer</h1>
        <button className="klein" onClick={() => supabase.auth.signOut()}>
          Abmelden
        </button>
      </header>
      <p className="hinweis">
        Angemeldet als {session.user.email}. Das ist die Testseite aus Schritt 1.
      </p>

      <form className="eingabe" onSubmit={speichern}>
        <input
          placeholder="Test-Eintrag …"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button type="submit">Speichern</button>
      </form>
      {fehler && <p className="fehler">{fehler}</p>}

      <ul className="liste">
        {eintraege.map((e) => (
          <li key={e.id} className="karte">
            <span>{e.text}</span>
            <small>{new Date(e.erstellt_am).toLocaleString('de-DE')}</small>
          </li>
        ))}
        {eintraege.length === 0 && !fehler && <li className="leer">Noch keine Einträge.</li>}
      </ul>
      <button className="klein" onClick={laden}>
        Neu laden
      </button>
    </div>
  )
}
