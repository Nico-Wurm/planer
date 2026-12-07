import type { ReactNode } from 'react'

// Ein Fenster, das sich von unten hereinschiebt (wie bei iOS).
// Tippen auf den dunklen Hintergrund schließt es.
export function Blatt({ children, onSchliessen }: { children: ReactNode; onSchliessen: () => void }) {
  return (
    <>
      <div className="abdunkeln" onClick={onSchliessen} />
      <div className="blatt" role="dialog">
        <div className="griff" />
        {children}
      </div>
    </>
  )
}
