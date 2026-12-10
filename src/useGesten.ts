import { useEffect, useRef, type RefObject } from 'react'
import {
  LANG_DRUECKEN_MS,
  hinweisStaerke,
  randRichtung,
  richtung,
  wischErgebnis,
  wischVersatz,
  type Richtung,
} from './gesten'

// Fingergesten für einen Eintrag:
//   lange drücken + ziehen = auf einen anderen Tag legen
//   nach rechts wischen    = auf morgen
//   nach links wischen     = löschen
// Antippen und senkrechtes Scrollen bleiben unberührt.

export type GestenAktionen = {
  onVerschieben: (tag: string) => void
  onWischRechts: () => void
  onWischLinks: () => void
}

// Während des Ziehens darf die Seite nicht mitscrollen. Safari entscheidet das beim
// "touchmove"-Ereignis, und dort hilft nur ein Listener, der vorher schon da war.
let ziehtGerade = false
let sperreAktiv = false
function sperreEinrichten() {
  if (sperreAktiv) return
  sperreAktiv = true
  window.addEventListener(
    'touchmove',
    (ev) => {
      if (ziehtGerade && ev.cancelable) ev.preventDefault()
    },
    { passive: false },
  )
}

/**
 * "kasten" ist der Rahmen um den Eintrag. Darin liegt ein Element mit der Klasse
 * ".eintrag" (das wird bewegt) und die Hinweise ".hinweis.rechts" / ".hinweis.links".
 */
export function useGesten(kasten: RefObject<HTMLDivElement | null>, aktionen: GestenAktionen) {
  // Immer die neuesten Funktionen benutzen, ohne die Gesten neu aufzubauen
  const neueste = useRef(aktionen)
  neueste.current = aktionen

  useEffect(() => {
    const box = kasten.current
    if (!box) return
    const eintrag = box.querySelector<HTMLElement>('.eintrag')
    const hinweisRechts = box.querySelector<HTMLElement>('.hinweis.rechts')
    const hinweisLinks = box.querySelector<HTMLElement>('.hinweis.links')
    if (!eintrag) return
    sperreEinrichten()

    let id = -1
    let startX = 0
    let startY = 0
    let dx = 0
    let letzteX = 0
    let letzteY = 0
    let phase: 'ruhe' | 'warten' | 'wischen' | 'scrollen' | 'ziehen' = 'ruhe'
    let timer: number | undefined
    let geist: HTMLElement | null = null
    let zone: HTMLElement | null = null
    let animation = 0
    let klickSperre = false
    let klickTimer: number | undefined

    // ---------- Ziehen ----------
    function zoneAktualisieren() {
      const unter = document.elementFromPoint(letzteX, letzteY)
      const neu = unter ? unter.closest<HTMLElement>('[data-tag]') : null
      if (neu === zone) return
      zone?.classList.remove('dropzone')
      neu?.classList.add('dropzone')
      zone = neu
    }

    function mitscrollen() {
      if (phase !== 'ziehen') return
      const haupt = document.querySelector<HTMLElement>('.tage.einzeln')
      if (haupt) {
        // Ein Tag pro Bildschirm: am linken/rechten Rand zum Nachbartag blättern
        const r = haupt.getBoundingClientRect()
        haupt.scrollLeft += randRichtung(letzteX, r.left, r.right) * 10
      } else {
        // Liste: am oberen/unteren Rand die Seite scrollen (unter der festen Kopfleiste)
        const kopf = document.querySelector('.kopfleiste')
        const oben = kopf ? kopf.getBoundingClientRect().bottom : 0
        window.scrollBy(0, randRichtung(letzteY, oben, window.innerHeight) * 12)
      }
      zoneAktualisieren()
      animation = requestAnimationFrame(mitscrollen)
    }

    function ziehenStarten() {
      if (phase !== 'warten') return
      phase = 'ziehen'
      ziehtGerade = true
      document.body.classList.add('zieht-gerade')
      const r = eintrag!.getBoundingClientRect()
      geist = eintrag!.cloneNode(true) as HTMLElement
      geist.classList.add('geist')
      geist.style.width = r.width + 'px'
      geist.style.left = r.left + 'px'
      geist.style.top = r.top + 'px'
      document.body.appendChild(geist)
      eintrag!.classList.add('zieht')
      zoneAktualisieren()
      animation = requestAnimationFrame(mitscrollen)
    }

    // ---------- Aufräumen ----------
    function zuruecksetzen(mitAnimation: boolean) {
      window.clearTimeout(timer)
      cancelAnimationFrame(animation)
      ziehtGerade = false
      document.body.classList.remove('zieht-gerade')
      geist?.remove()
      geist = null
      zone?.classList.remove('dropzone')
      zone = null
      eintrag!.classList.remove('zieht')
      eintrag!.classList.toggle('zurueck', mitAnimation)
      eintrag!.style.transform = ''
      if (hinweisRechts) hinweisRechts.style.opacity = '0'
      if (hinweisLinks) hinweisLinks.style.opacity = '0'
      phase = 'ruhe'
      dx = 0
    }

    function klickUnterdruecken() {
      // Nach einer Geste soll das anschließende "Klick" nicht auch noch Details öffnen
      klickSperre = true
      window.clearTimeout(klickTimer)
      klickTimer = window.setTimeout(() => (klickSperre = false), 400)
    }

    // ---------- Ereignisse ----------
    function runter(ev: PointerEvent) {
      if (phase !== 'ruhe') return
      if (ev.pointerType === 'mouse' && ev.button !== 0) return
      id = ev.pointerId
      startX = letzteX = ev.clientX
      startY = letzteY = ev.clientY
      dx = 0
      klickSperre = false
      eintrag!.classList.remove('zurueck')
      phase = 'warten'
      try {
        eintrag!.setPointerCapture(id)
      } catch {
        /* nicht schlimm */
      }
      timer = window.setTimeout(ziehenStarten, LANG_DRUECKEN_MS)
    }

    function bewegen(ev: PointerEvent) {
      if (ev.pointerId !== id || phase === 'ruhe') return
      letzteX = ev.clientX
      letzteY = ev.clientY
      const mx = letzteX - startX
      const my = letzteY - startY

      if (phase === 'ziehen') {
        if (geist) geist.style.transform = `translate(${mx}px, ${my}px) rotate(-2deg)`
        zoneAktualisieren()
        return
      }
      if (phase === 'warten') {
        const r: Richtung | null = richtung(mx, my)
        if (!r) return // noch zu klein
        window.clearTimeout(timer)
        phase = r === 'waagrecht' ? 'wischen' : 'scrollen'
      }
      if (phase === 'wischen') {
        dx = mx
        eintrag!.style.transform = `translateX(${wischVersatz(mx)}px)`
        const stark = hinweisStaerke(mx)
        if (hinweisRechts) hinweisRechts.style.opacity = mx > 0 ? String(stark) : '0'
        if (hinweisLinks) hinweisLinks.style.opacity = mx < 0 ? String(stark) : '0'
      }
    }

    function hoch(ev: PointerEvent) {
      if (ev.pointerId !== id || phase === 'ruhe') return
      const war = phase
      const ergebnis = wischErgebnis(dx)
      const zielKarte = zone
      const ziel = zone?.dataset.tag
      zuruecksetzen(war === 'wischen')
      if (war === 'ziehen') {
        klickUnterdruecken()
        if (ziel) neueste.current.onVerschieben(ziel)
        // Ein Tag pro Bildschirm: nach dem Loslassen den Zieltag in die Mitte holen
        if (zielKarte && document.querySelector('.tage.einzeln')) {
          zielKarte.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
        }
      } else if (war === 'wischen') {
        klickUnterdruecken()
        if (ergebnis === 'morgen') neueste.current.onWischRechts()
        else if (ergebnis === 'loeschen') neueste.current.onWischLinks()
      }
    }

    function abbruch(ev: PointerEvent) {
      // Safari bricht ab, wenn es doch selbst scrollen will: dann gilt nichts
      if (ev.pointerId !== id || phase === 'ruhe') return
      zuruecksetzen(phase === 'wischen')
    }

    function klick(ev: MouseEvent) {
      if (!klickSperre) return
      ev.stopPropagation()
      ev.preventDefault()
    }

    function menue(ev: Event) {
      // Langes Drücken soll kein Kontextmenü öffnen
      ev.preventDefault()
    }

    eintrag.addEventListener('pointerdown', runter)
    eintrag.addEventListener('pointermove', bewegen)
    eintrag.addEventListener('pointerup', hoch)
    eintrag.addEventListener('pointercancel', abbruch)
    eintrag.addEventListener('contextmenu', menue)
    box.addEventListener('click', klick, true)
    return () => {
      zuruecksetzen(false)
      window.clearTimeout(klickTimer)
      eintrag.removeEventListener('pointerdown', runter)
      eintrag.removeEventListener('pointermove', bewegen)
      eintrag.removeEventListener('pointerup', hoch)
      eintrag.removeEventListener('pointercancel', abbruch)
      eintrag.removeEventListener('contextmenu', menue)
      box.removeEventListener('click', klick, true)
    }
  }, [kasten])
}
