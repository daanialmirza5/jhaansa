import { useEffect, useMemo, useState } from 'react'
import { inspect, STATUS_LABEL, type Evidence } from '../engine/links'
import type { Lang, Report } from '../engine/report'
import { SCAM_TYPE_LABEL } from '../engine/signals'
import { STAMP } from './Stamp'

const KIND_LABEL: Record<Evidence['kind'], string> = { link: 'Link', upi: 'UPI ID', phone: 'Number', email: 'Email' }

/** Every link, UPI ID, email and number in the message, and what each one really is. */
export function EvidencePanel({ text }: { text: string }) {
  const items = useMemo(() => inspect(text), [text])
  if (!items.length) return null
  return (
    <div className="evidence">
      <h3>What's inside this message</h3>
      <p className="evidence-sub">Every link, UPI ID and number, checked on your phone against the real addresses.</p>
      <ul>
        {items.map((e, i) => (
          <li key={i} className={`ev s-${e.status}`}>
            <span className="ev-kind">{KIND_LABEL[e.kind]}</span>
            <div className="ev-body">
              <code>{e.text}</code>
              <p>{e.note}</p>
            </div>
            <span className="ev-status">{STATUS_LABEL[e.status]}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

const VOICE_LANG: Record<Lang, string> = { en: 'en-IN', hinglish: 'en-IN', hi: 'hi-IN', mr: 'mr-IN' }

/** Reads the verdict and the steps out loud, for parents and grandparents who find long text hard. */
export function ReadAloud({ report, lang }: { report: Report; lang: Lang }) {
  const [speaking, setSpeaking] = useState(false)
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window
  useEffect(() => () => {
    if (supported) window.speechSynthesis.cancel()
  }, [supported])
  useEffect(() => {
    if (supported) window.speechSynthesis.cancel()
    setSpeaking(false)
  }, [report, supported])
  if (!supported) return null

  function toggle() {
    const synth = window.speechSynthesis
    if (speaking) {
      synth.cancel()
      setSpeaking(false)
      return
    }
    const want = VOICE_LANG[lang]
    const voices = synth.getVoices()
    const voice = voices.find((v) => v.lang === want) ?? voices.find((v) => v.lang.startsWith(want.slice(0, 2))) ?? null
    const parts = [STAMP[report.verdict].line, report.summary, ...report.steps.map((s, i) => `${i + 1}. ${s}`)]
    synth.cancel()
    parts.forEach((p, i) => {
      const u = new SpeechSynthesisUtterance(p)
      u.lang = voice?.lang ?? want
      if (voice) u.voice = voice
      u.rate = 0.92
      if (i === parts.length - 1) u.onend = () => setSpeaking(false)
      u.onerror = () => setSpeaking(false)
      synth.speak(u)
    })
    setSpeaking(true)
  }

  return (
    <button className={`act speak ${speaking ? 'on' : ''}`} onClick={toggle} aria-pressed={speaking}>
      <span className="speak-icon" aria-hidden>
        <i />
        <i />
        <i />
      </span>
      {speaking ? 'Stop reading' : lang === 'hi' ? 'सुनिए (Read aloud)' : lang === 'mr' ? 'ऐका (Read aloud)' : 'Read aloud'}
    </button>
  )
}

/** Fills in what 1930 and cybercrime.gov.in ask for, so a scared person does not have to think. */
export function ComplaintPack({ report, text, from }: { report: Report; text: string; from: string }) {
  const [open, setOpen] = useState(false)
  const [paid, setPaid] = useState(false)
  const [amount, setAmount] = useState('')
  const [utr, setUtr] = useState('')
  const [copied, setCopied] = useState(false)
  const items = useMemo(() => inspect(text), [text])
  const when = useMemo(() => new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }), [])

  const list = (kind: Evidence['kind']) =>
    items
      .filter((e) => e.kind === kind)
      .map((e) => `${e.text} (${STATUS_LABEL[e.status].toLowerCase()})`)
      .join(', ') || 'none'

  const body = [
    'CYBER FRAUD COMPLAINT DETAILS (prepared with Jhaansa)',
    '',
    `Type of fraud: ${report.scamType !== 'none' ? SCAM_TYPE_LABEL[report.scamType] : 'Suspicious message'}`,
    `When I checked the message: ${when}`,
    `Sender shown on my phone: ${from.trim() || 'not noted'}`,
    `Phone numbers in the message: ${list('phone')}`,
    `Links in the message: ${list('link')}`,
    `UPI IDs in the message: ${list('upi')}`,
    `Email addresses in the message: ${list('email')}`,
    paid
      ? `Money lost: Rs ${amount.trim() || '[amount]'}, transaction / UTR number: ${utr.trim() || '[UTR from your bank SMS or UPI app]'}`
      : 'Money lost: none, I did not pay. Reporting so the number and link can be blocked.',
    '',
    'The message, exactly as I received it:',
    `"${text.trim()}"`,
  ].join('\n')

  async function copy() {
    try {
      await navigator.clipboard.writeText(body)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2500)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className={`complaint ${open ? 'open' : ''}`}>
      <button className="complaint-toggle" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span>
          <b>Lost money, or want it blocked?</b> Get your complaint ready
        </span>
        <span className="chev" aria-hidden>
          {open ? '−' : '+'}
        </span>
      </button>
      {open ? (
        <div className="complaint-body">
          <div className="paid-q" role="radiogroup" aria-label="Did you pay any money?">
            <span>Did you pay any money?</span>
            <button role="radio" aria-checked={!paid} className={!paid ? 'on' : ''} onClick={() => setPaid(false)}>
              No
            </button>
            <button role="radio" aria-checked={paid} className={paid ? 'on' : ''} onClick={() => setPaid(true)}>
              Yes
            </button>
          </div>
          {paid ? (
            <>
              <p className="golden">Call 1930 now. The first hour matters most: the bank can still freeze the money before it moves on.</p>
              <div className="paid-fields">
                <label>
                  Amount (Rs)
                  <input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="e.g. 25000" />
                </label>
                <label>
                  Transaction / UTR number
                  <input value={utr} onChange={(e) => setUtr(e.target.value)} placeholder="12-digit number in your bank SMS" />
                </label>
              </div>
            </>
          ) : null}
          <pre className="complaint-text">{body}</pre>
          <div className="actions">
            <button className="act call" onClick={copy}>
              {copied ? 'Copied. Now paste it in the form' : 'Copy complaint'}
            </button>
            <a className="act" href="https://cybercrime.gov.in/Webform/Crime_AuthoLogin.aspx" target="_blank" rel="noreferrer">
              Open cybercrime.gov.in
            </a>
            <a className="act" href="tel:1930">
              Call 1930
            </a>
          </div>
          <p className="keep">Keep the screenshot and do not delete the chat: the police may ask for both.</p>
        </div>
      ) : null}
    </div>
  )
}
