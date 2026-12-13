import { useEffect, useMemo, useState } from 'react'
import { offlineReport } from '../engine/report'
import { SAMPLES } from '../engine/samples'
import { marksFor } from '../engine/signals'
import { Stamp } from './Stamp'

// The hero: a phone that receives a real-looking scam and catches it, on a loop.
// Highlights come from the actual offline engine, not from hand-placed marks.
const LOOP = ['arrest', 'bijli', 'kyc', 'refund']
const STEP_MS = 420

type Phase = 'arrive' | 'scan' | 'mark' | 'stamp' | 'hold'

function reducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

export function DemoPhone() {
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<Phase>(reducedMotion() ? 'hold' : 'arrive')
  const [shown, setShown] = useState(reducedMotion() ? 99 : 0)

  const sample = SAMPLES.find((s) => s.id === LOOP[idx])!
  const report = useMemo(() => offlineReport(sample.text, 'en'), [sample])
  const marks = useMemo(() => marksFor(sample.text, report.flags.map((f, i) => ({ quote: f.quote, n: i + 1 }))), [sample, report])

  useEffect(() => {
    if (reducedMotion()) return
    const timers: number[] = []
    const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms))
    setPhase('arrive')
    setShown(0)
    at(900, () => setPhase('scan'))
    at(2300, () => setPhase('mark'))
    marks.forEach((_, i) => at(2300 + (i + 1) * STEP_MS, () => setShown(i + 1)))
    const stampAt = 2300 + (marks.length + 1) * STEP_MS
    at(stampAt, () => setPhase('stamp'))
    at(stampAt + 3800, () => setIdx((i) => (i + 1) % LOOP.length))
    return () => timers.forEach(clearTimeout)
  }, [idx, marks])

  const parts: React.ReactNode[] = []
  let at = 0
  for (const m of marks) {
    if (m.start > at) parts.push(sample.text.slice(at, m.start))
    parts.push(
      <mark key={m.n} className={`swipe ${m.n <= shown ? 'on' : ''}`}>
        {sample.text.slice(m.start, m.end)}
        <sup>{m.n}</sup>
      </mark>,
    )
    at = m.end
  }
  parts.push(sample.text.slice(at))

  return (
    <div className="demo" aria-label="Example: Jhaansa catching a scam message" role="img">
      <div className="device">
        <div className="status">
          <span>21:47</span>
          <span className="island" />
          <span className="bars" aria-hidden>
            <i />
            <i />
            <i />
            <i />
          </span>
        </div>
        <div className="convo-head">
          <span className="avatar">{(sample.from.match(/[A-Za-z0-9]/)?.[0] ?? '?').toUpperCase()}</span>
          <div>
            <b>{sample.from}</b>
            <small>Text message</small>
          </div>
        </div>
        <div className={`demo-thread phase-${phase}`} key={sample.id}>
          <div className="bubble arrive">
            <p>{parts}</p>
            <time>21:46</time>
            {phase === 'scan' ? <span className="beam" aria-hidden /> : null}
          </div>
          {phase === 'stamp' || phase === 'hold' ? (
            <div className="demo-verdict">
              <Stamp verdict={report.verdict} size="sm" />
              <div>
                <b>{report.flags.length} giveaways found</b>
                <span>Do not pay. Call 1930 if you already did.</span>
              </div>
            </div>
          ) : null}
        </div>
      </div>
      <ol className="demo-dots" aria-hidden>
        {LOOP.map((id, i) => (
          <li key={id} className={i === idx ? 'on' : ''} />
        ))}
      </ol>
    </div>
  )
}
