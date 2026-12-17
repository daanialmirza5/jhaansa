import { useEffect, useRef, useState } from 'react'
import { SAMPLES } from './engine/samples'
import { Checker, type Incoming, type ModelInfo } from './components/Checker'
import { ConMoves, Facts, Footer, Gallery, Hero, TwoChecks } from './components/Sections'

interface InstallPrompt extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

/** A message shared in from WhatsApp or SMS arrives as /?text=...&url=... (see manifest share_target). */
function sharedMessage(): string {
  const p = new URLSearchParams(window.location.search)
  const parts = [p.get('text'), p.get('url')].map((s) => (s ?? '').trim()).filter(Boolean)
  // some apps put the message in "title" and leave "text" empty
  return (parts.length ? parts.join('\n') : (p.get('title') ?? '')).trim()
}

export default function App() {
  const [info, setInfo] = useState<ModelInfo | null>(null)
  const [incoming, setIncoming] = useState<Incoming | null>(null)
  const [install, setInstall] = useState<InstallPrompt | null>(null)
  const [online, setOnline] = useState(() => navigator.onLine)
  const sharedDone = useRef(false)

  useEffect(() => {
    fetch('/api/check')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: ModelInfo | null) => setInfo(d ?? { ready: false, model: null, vision: false }))
      .catch(() => setInfo({ ready: false, model: null, vision: false }))
  }, [])

  // Shared from another app: check it as soon as we know whether the AI check is available.
  useEffect(() => {
    if (!info || sharedDone.current) return
    sharedDone.current = true
    const text = sharedMessage()
    if (!text) return
    window.history.replaceState(null, '', window.location.pathname + window.location.hash)
    setIncoming({ text, from: '', nonce: Date.now(), shared: true })
    window.setTimeout(() => document.getElementById('check')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60)
  }, [info])

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault()
      setInstall(e as InstallPrompt)
    }
    const onInstalled = () => setInstall(null)
    const up = () => setOnline(true)
    const down = () => setOnline(false)
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    window.addEventListener('online', up)
    window.addEventListener('offline', down)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
      window.removeEventListener('online', up)
      window.removeEventListener('offline', down)
    }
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

  async function installApp() {
    if (!install) return
    await install.prompt()
    await install.userChoice.catch(() => null)
    setInstall(null)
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
        {install ? (
          <button className="install" onClick={installApp}>
            Install app
          </button>
        ) : null}
        <a className="sos" href="tel:1930">
          <span className="sos-dot" aria-hidden />
          Already paid? Call 1930
        </a>
      </header>
      {!online ? (
        <p className="offline-bar" role="status">
          No internet. The on-device check still works: paste a message and press Check.
        </p>
      ) : null}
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
