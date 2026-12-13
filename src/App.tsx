import { useEffect, useState } from 'react'
import { SAMPLES } from './engine/samples'
import { Checker, type Incoming, type ModelInfo } from './components/Checker'
import { ConMoves, Facts, Footer, Gallery, Hero, TwoChecks } from './components/Sections'

export default function App() {
  const [info, setInfo] = useState<ModelInfo | null>(null)
  const [incoming, setIncoming] = useState<Incoming | null>(null)

  useEffect(() => {
    fetch('/api/check')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: ModelInfo | null) => setInfo(d ?? { ready: false, model: null, vision: false }))
      .catch(() => setInfo({ ready: false, model: null, vision: false }))
  }, [])

  const toChecker = () => {
    document.getElementById('check')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    window.setTimeout(() => document.querySelector<HTMLTextAreaElement>('.checker textarea')?.focus({ preventScroll: true }), 500)
  }

  const pick = (id: string) => {
    const s = SAMPLES.find((x) => x.id === id)!
    setIncoming({ text: s.text, from: s.from, nonce: Date.now() })
    document.getElementById('check')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <>
      <div className="grain" aria-hidden />
      <header className="bar">
        <a className="brand" href="#top" aria-label="Jhaansa home">
          <span className="word">Jhaansa</span>
          <span className="deva" lang="hi">
            झांसा
          </span>
        </a>
        <nav>
          <a href="#check">Check</a>
          <a href="#how">How scams work</a>
        </nav>
        <a className="sos" href="tel:1930">
          <span className="sos-dot" aria-hidden />
          Already paid? Call 1930
        </a>
      </header>
      <main id="top">
        <Hero onTry={toChecker} />
        <Checker info={info} incoming={incoming} />
        <Gallery onPick={pick} />
        <ConMoves />
        <TwoChecks info={info} />
        <Facts />
      </main>
      <Footer />
    </>
  )
}
