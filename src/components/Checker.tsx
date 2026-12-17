import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { STAGES } from '../engine/playbook'
import { coerceReport, hintsFor, LANGS, offlineReport, type Lang, type Report } from '../engine/report'
import { marksFor, SCAM_TYPE_LABEL } from '../engine/signals'
import { shrinkImage } from '../image'
import { ComplaintPack, EvidencePanel, ReadAloud } from './Extras'
import { Leaders } from './Leaders'
import { Stamp, STAMP } from './Stamp'

type Status = 'idle' | 'checking' | 'done'
export interface ModelInfo {
  ready: boolean
  model: string | null
  vision: boolean
}
export interface Incoming {
  text: string
  from: string
  nonce: number
  /** set when the message came in through the phone's share menu */
  shared?: boolean
}

function Annotated({ text, quotes, active, onHover }: { text: string; quotes: { quote: string; n: number }[]; active: number | null; onHover: (n: number | null) => void }) {
  const marks = marksFor(text, quotes)
  const parts: React.ReactNode[] = []
  let at = 0
  for (const m of marks) {
    if (m.start > at) parts.push(text.slice(at, m.start))
    parts.push(
      <mark
        key={m.n}
        data-n={m.n}
        className={`swipe on ${active === m.n ? 'hot' : ''}`}
        onMouseEnter={() => onHover(m.n)}
        onMouseLeave={() => onHover(null)}
      >
        {text.slice(m.start, m.end)}
        <sup>{m.n}</sup>
      </mark>,
    )
    at = m.end
  }
  if (at < text.length) parts.push(text.slice(at))
  return <p className="bubble-text">{parts}</p>
}

function RiskMeter({ risk, verdict }: { risk: number; verdict: Report['verdict'] }) {
  const cells = 24
  const lit = Math.round((risk / 100) * cells)
  return (
    <div className={`risk v-${verdict}`}>
      <div className="risk-cells" aria-hidden>
        {Array.from({ length: cells }, (_, i) => (
          <i key={i} className={i < lit ? 'lit' : ''} style={{ animationDelay: `${i * 22}ms` }} />
        ))}
      </div>
      <span>
        Risk <b>{risk}</b>/100
      </span>
    </div>
  )
}

function Playbook({ report }: { report: Report }) {
  return (
    <div className="playbook" aria-label="Which moves of a con this message makes">
      {STAGES.map((s, i) => {
        const nums = report.flags.map((f, k) => (f.stage === s.id ? k + 1 : 0)).filter(Boolean)
        return (
          <div key={s.id} className={`move ${nums.length ? 'lit' : ''}`}>
            <span className="move-step">{i + 1}</span>
            <b>{s.name}</b>
            <span className="move-hi" lang="hi">
              {s.hi}
            </span>
            <span className="move-refs">{nums.length ? nums.map((n) => <em key={n}>{n}</em>) : 'not used'}</span>
          </div>
        )
      })}
    </div>
  )
}

export function Checker({ info, incoming }: { info: ModelInfo | null; incoming: Incoming | null }) {
  const [text, setText] = useState('')
  const [from, setFrom] = useState('')
  const [image, setImage] = useState<string | null>(null)
  const [lang, setLang] = useState<Lang>('en')
  const [status, setStatus] = useState<Status>('idle')
  const [report, setReport] = useState<Report | null>(null)
  const [notice, setNotice] = useState('')
  const [copied, setCopied] = useState(false)
  const [active, setActive] = useState<number | null>(null)
  const [drag, setDrag] = useState(false)
  const [shared, setShared] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const benchRef = useRef<HTMLDivElement>(null)
  const runId = useRef(0)

  const shownText = report?.extracted && image ? report.extracted : text
  const quotes = useMemo(() => (report ? report.flags.map((f, i) => ({ quote: f.quote, n: i + 1 })) : []), [report])

  const reset = useCallback(() => {
    runId.current++
    setStatus('idle')
    setReport(null)
    setNotice('')
    setCopied(false)
    setActive(null)
  }, [])

  const check = useCallback(
    async (msg = text, img = image) => {
      const id = ++runId.current
      setNotice('')
      setCopied(false)
      const local = msg.trim() ? offlineReport(msg, lang) : null
      setReport(local)
      setStatus('checking')
      const finish = (rep: Report | null, note: string) => {
        if (id !== runId.current) return
        setReport(rep)
        setNotice(note)
        setStatus(rep ? 'done' : 'idle')
      }
      if (!info?.ready) {
        finish(local, img ? 'Reading screenshots needs the AI check, which is not connected right now. Paste the message text instead.' : '')
        return
      }
      try {
        const r = await fetch('/api/check', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ text: msg, image: img, lang, hints: msg ? hintsFor(msg) : [] }),
        })
        const d = (await r.json()) as { report?: unknown; model?: string }
        const rep = r.ok ? coerceReport(d.report, d.model ?? '') : null
        if (rep) finish(rep, '')
        else finish(local, local ? 'The AI check did not answer in time, so this is the on-device check.' : 'The AI check did not answer. Paste the message text to use the on-device check.')
      } catch {
        finish(local, local ? 'You seem to be offline, so this is the on-device check.' : 'You seem to be offline. Paste the message text to use the on-device check.')
      }
    },
    [text, image, lang, info],
  )

  // A sample picked from the gallery: load it and check it straight away.
  useEffect(() => {
    if (!incoming) return
    reset()
    setImage(null)
    setText(incoming.text)
    setFrom(incoming.from)
    setShared(!!incoming.shared)
    check(incoming.text, null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incoming?.nonce])

  async function onFile(f: File | undefined) {
    if (!f) return
    if (!f.type.startsWith('image/')) {
      setNotice('That is not an image. Upload a PNG or JPG screenshot.')
      return
    }
    reset()
    try {
      setImage(await shrinkImage(f))
      setText('')
      setShared(false)
    } catch {
      setNotice('That file could not be opened as an image. Try a PNG or JPG screenshot.')
    }
  }

  async function copyAlert() {
    if (!report?.familyAlert) return
    try {
      await navigator.clipboard.writeText(report.familyAlert)
      setCopied(true)
    } catch {
      setNotice('Copy did not work here. Select the text and copy it yourself.')
    }
  }

  const canCheck = (text.trim().length > 0 || !!image) && status !== 'checking'
  const verdict = report?.verdict
  const done = status === 'done' && !!report

  return (
    <section className="checker" id="check" aria-labelledby="check-h">
      <div className="checker-head">
        <div>
          <h2 id="check-h">Check a message</h2>
          <p>Paste it, or drop a screenshot. Your words stay yours: nothing is stored.</p>
        </div>
        <div className="langs" role="radiogroup" aria-label="Answer language">
          {LANGS.map((l) => (
            <button key={l.id} role="radio" aria-checked={lang === l.id} className={lang === l.id ? 'on' : ''} onClick={() => setLang(l.id)}>
              {l.label}
            </button>
          ))}
        </div>
      </div>

      <div className={`bench ${done ? 'has-result' : ''}`} ref={benchRef}>
        <div
          className={`phone ${drag ? 'drag' : ''}`}
          onDragOver={(e) => {
            e.preventDefault()
            setDrag(true)
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDrag(false)
            onFile(e.dataTransfer.files?.[0])
          }}
        >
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
            <span className="avatar" aria-hidden>
              {(from.match(/[A-Za-z0-9]/)?.[0] ?? '?').toUpperCase()}
            </span>
            <input value={from} onChange={(e) => setFrom(e.target.value)} placeholder="Who sent it? (optional)" aria-label="Sender" />
          </div>
          <div className="thread">
            {shared ? <p className="shared-chip">Shared into Jhaansa</p> : null}
            {image ? (
              <figure className="shot">
                <img src={image} alt="Screenshot you uploaded" />
                <button
                  className="textlink"
                  onClick={() => {
                    setImage(null)
                    reset()
                  }}
                >
                  Remove screenshot
                </button>
              </figure>
            ) : null}
            {done && shownText ? (
              <div className="bubble">
                <Annotated text={shownText} quotes={quotes} active={active} onHover={setActive} />
                <button className="textlink dark" onClick={reset}>
                  Edit message
                </button>
              </div>
            ) : !image ? (
              <div className={`bubble input ${status === 'checking' ? 'scanning' : ''}`}>
                <textarea
                  value={text}
                  onChange={(e) => {
                    setText(e.target.value)
                    setShared(false) // edited by hand: no longer the message that was shared in
                    if (report) reset()
                  }}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && canCheck) check()
                  }}
                  placeholder={'Paste the SMS, WhatsApp message or email here.\n\nOr drop a screenshot on this phone.'}
                  aria-label="Message to check"
                  rows={10}
                />
                {status === 'checking' ? <span className="beam" aria-hidden /> : null}
              </div>
            ) : null}
          </div>
          <div className="dock">
            <button className="ghost" onClick={() => fileRef.current?.click()}>
              Screenshot
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              hidden
              onChange={(e) => {
                onFile(e.target.files?.[0])
                e.target.value = ''
              }}
            />
            <button className="go" disabled={!canCheck} onClick={() => check()}>
              {status === 'checking' ? 'Reading it closely…' : done ? 'Check again' : 'Check this message'}
            </button>
          </div>
        </div>

        <div className="gutter" aria-hidden />

        <div className="report" aria-live="polite">
          {!report && status !== 'checking' ? (
            <div className="empty">
              <p className="empty-big">The verdict lands here.</p>
              <p>
                You will see whether it is a con, the exact words that give it away, which moves of the con it uses, and what to do in the next five minutes.
              </p>
              {notice ? <p className="notice">{notice}</p> : null}
            </div>
          ) : null}

          {status === 'checking' && !report ? <p className="reading">Reading the screenshot…</p> : null}

          {report && verdict ? (
            <div className={`result v-${verdict} ${status === 'checking' ? 'pending' : ''}`}>
              <div className="verdict">
                <Stamp verdict={verdict} key={`${verdict}-${report.source}`} />
                <div className="verdict-text">
                  <p className="verdict-line">{STAMP[verdict].line}</p>
                  {report.scamType !== 'none' ? <p className="verdict-type">{SCAM_TYPE_LABEL[report.scamType]}</p> : null}
                  <RiskMeter risk={report.risk} verdict={verdict} />
                </div>
              </div>

              {status === 'checking' ? <p className="reading">The quick check is done. The AI is reading it closely…</p> : null}
              {notice ? <p className="notice">{notice}</p> : null}

              <p className="summary">{report.summary}</p>
              <div className="speak-row">
                <ReadAloud report={report} lang={lang} />
              </div>

              {report.flags.length ? (
                <div className="cards">
                  <h3>{verdict === 'safe' ? 'Worth a second look' : 'The giveaways'}</h3>
                  {report.flags.map((f, i) => (
                    <article
                      key={i}
                      data-n={i + 1}
                      className={`card ${active === i + 1 ? 'hot' : ''}`}
                      onMouseEnter={() => setActive(i + 1)}
                      onMouseLeave={() => setActive(null)}
                    >
                      <span className="num">{i + 1}</span>
                      <div>
                        <q>{f.quote}</q>
                        <p>{f.why}</p>
                      </div>
                      <span className={`tag t-${f.stage}`}>{STAGES.find((s) => s.id === f.stage)?.name}</span>
                    </article>
                  ))}
                </div>
              ) : null}

              {shownText ? <EvidencePanel text={shownText} /> : null}

              {verdict !== 'safe' ? <Playbook report={report} /> : null}

              <div className="todo">
                <h3>What to do now</h3>
                <ol>
                  {report.steps.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ol>
                {verdict !== 'safe' ? (
                  <div className="actions">
                    <a className="act call" href="tel:1930">
                      Call 1930
                    </a>
                    <a className="act" href="https://sancharsaathi.gov.in/sfc/" target="_blank" rel="noreferrer">
                      Report on Chakshu
                    </a>
                    <a className="act" href="https://cybercrime.gov.in/" target="_blank" rel="noreferrer">
                      File at cybercrime.gov.in
                    </a>
                  </div>
                ) : null}
                {verdict !== 'safe' && shownText ? <ComplaintPack report={report} text={shownText} from={from} /> : null}
              </div>

              {report.familyAlert ? (
                <div className="forward">
                  <h3>Warn the family group</h3>
                  <div className="fwd-bubble">
                    <span className="fwd-label">Forwarded</span>
                    <p>{report.familyAlert}</p>
                  </div>
                  <div className="actions">
                    <a className="act wa" href={`https://wa.me/?text=${encodeURIComponent(report.familyAlert)}`} target="_blank" rel="noreferrer">
                      Send on WhatsApp
                    </a>
                    <button className="act" onClick={copyAlert}>
                      {copied ? 'Copied' : 'Copy text'}
                    </button>
                  </div>
                </div>
              ) : null}

              <p className="how">
                {report.source === 'model'
                  ? `Checked by ${report.model} through Adaption, with Jhaansa's on-device rules as a second opinion.`
                  : "Checked by Jhaansa's on-device rules, which run in your browser and send nothing anywhere."}{' '}
                Jhaansa can be wrong. When money is involved, confirm through the official app or helpline.
              </p>
            </div>
          ) : null}
        </div>

        <Leaders root={benchRef} deps={[report, status, shownText]} active={active} />
      </div>
    </section>
  )
}
