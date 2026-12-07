import { useEffect, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { istEingerichtet, supabase } from './supabase'
import { Woche } from './Woche'

// Nicht angemeldet -> Login-Seite, angemeldet -> Wochenansicht.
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
        <p className="fehler">Supabase ist noch nicht eingetragen (Datei src/supabase.ts).</p>
      </div>
    )
  if (laedt) return <div className="seite mitte">Lädt …</div>
  return session ? <Woche session={session} /> : <LoginSeite />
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
          <input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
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
