import { STAGES } from '../engine/playbook'
import { offlineReport } from '../engine/report'
import { SAMPLES } from '../engine/samples'
import { SCAM_TYPE_LABEL } from '../engine/signals'
import { DemoPhone } from './DemoPhone'
import type { ModelInfo } from './Checker'

export function Hero({ onTry }: { onTry: () => void }) {
  return (
    <section className="hero">
      <div className="hero-copy">
        <p className="kicker" lang="hi">
          झांसा <span>/ jhaan·saa / a con, a trick</span>
        </p>
        <h1>
          Every scam
          <br />
          has a tell.
        </h1>
        <p className="lede">
          Paste the SMS, WhatsApp message or screenshot. Jhaansa marks the exact words that give the con away, and tells you what to do before you pay, click or call back.
        </p>
        <div className="hero-cta">
          <button className="go big" onClick={onTry}>
            Check a message
          </button>
          <span className="cta-note">Free. No sign-up. English, Hinglish, हिंदी, मराठी.</span>
        </div>
      </div>
      <div className="hero-stage">
        <div className="glow" aria-hidden />
        <DemoPhone />
      </div>
    </section>
  )
}

export function Gallery({ onPick }: { onPick: (id: string) => void }) {
  return (
    <section className="gallery" aria-labelledby="gal-h">
      <div className="sec-head">
        <h2 id="gal-h">Going around right now</h2>
        <p>Written in the style of messages people across India report. Tap one to see how Jhaansa reads it.</p>
      </div>
      <div className="notes">
        {SAMPLES.map((s) => {
          const r = offlineReport(s.text, 'en')
          return (
            <button key={s.id} className={`note v-${r.verdict}`} onClick={() => onPick(s.id)}>
              <span className="note-top">
                <span className="avatar sm" aria-hidden>
                  {(s.from.match(/[A-Za-z0-9]/)?.[0] ?? '?').toUpperCase()}
                </span>
                <b>{s.from}</b>
                <time>now</time>
              </span>
              <span className="note-body">{s.text}</span>
              <span className="note-foot">
                <span className="note-label">{s.label}</span>
                <span className={`pill v-${r.verdict}`}>{r.verdict === 'scam' ? SCAM_TYPE_LABEL[r.scamType] : r.verdict === 'safe' ? 'Genuine' : 'Check first'}</span>
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

export function ConMoves() {
  return (
    <section className="moves" id="how" aria-labelledby="moves-h">
      <div className="sec-head">
        <h2 id="moves-h">The con, in four moves</h2>
        <p>A fake police call, a KYC warning and a part-time job look nothing alike. Underneath, they run the same play. Once you can name the moves, you can spot the next one yourself.</p>
      </div>
      <ol className="move-row">
        {STAGES.map((s, i) => (
          <li key={s.id} className={`m-${s.id}`}>
            <span className="m-n">{i + 1}</span>
            <h3>
              {s.name} <span lang="hi">{s.hi}</span>
            </h3>
            <p>{s.line}</p>
            <q>{s.example.replace(/"/g, '')}</q>
          </li>
        ))}
      </ol>
    </section>
  )
}

export function TwoChecks({ info }: { info: ModelInfo | null }) {
  return (
    <section className="two" aria-labelledby="two-h">
      <div className="sec-head">
        <h2 id="two-h">Two checks, one answer</h2>
        <p>The first answer comes from your own phone. The second reads the message the way a careful person would.</p>
      </div>
      <div className="lanes">
        <div className="lane">
          <span className="lane-time">in milliseconds</span>
          <h3>On your phone</h3>
          <p>
            Twelve families of warning signs, written for how Indian scam messages actually read: English, Hinglish and Hindi. Runs in the browser, works with no network, and sends nothing anywhere.
          </p>
        </div>
        <div className="lane-arrow" aria-hidden>
          <svg viewBox="0 0 80 24">
            <path d="M0 12 H72 M62 3 L74 12 L62 21" />
          </svg>
        </div>
        <div className="lane ai">
          <span className="lane-time">in a few seconds</span>
          <h3>Through Adaption</h3>
          <p>
            The message, or the screenshot, goes to a model served by Adaption with what the rules found. It returns the verdict, the scam type, the exact quotes and the steps, in your language. Its answer is checked before it is shown.
          </p>
          <span className={`lane-status ${info?.ready ? 'on' : ''}`}>{info?.ready ? `Connected: ${info.model}` : 'Not connected right now: on-device check only'}</span>
        </div>
      </div>
    </section>
  )
}

export function Facts() {
  return (
    <section className="facts" aria-label="Why this matters">
      <p className="fact-big">
        <span className="amt">₹22,845 crore</span> is what Indians lost to cyber fraud in 2024, across <span className="amt sm">36.4 lakh</span> reported incidents. Three times the year before.
      </p>
      <p className="fact-src">Ministry of Home Affairs, reply in Parliament, July 2025.</p>
    </section>
  )
}

export function Footer() {
  return (
    <footer className="foot">
      <div className="foot-help">
        <h2>Already paid, or shared an OTP?</h2>
        <p>Call 1930 now. The first hour is when money can still be frozen. Then report it at cybercrime.gov.in.</p>
        <div className="actions">
          <a className="act call" href="tel:1930">
            Call 1930
          </a>
          <a className="act" href="https://cybercrime.gov.in/" target="_blank" rel="noreferrer">
            cybercrime.gov.in
          </a>
          <a className="act" href="https://sancharsaathi.gov.in/sfc/" target="_blank" rel="noreferrer">
            Report a number on Chakshu
          </a>
        </div>
      </div>
      <div className="foot-meta">
        <span className="word">Jhaansa</span>
        <p>Built in 48 hours for Rack It Up 2026, theme AI for Everyday India. Messages are not stored. Jhaansa can be wrong; when money is involved, confirm through the official app or helpline.</p>
        <a href="https://github.com/daanialmirza5/jhaansa" target="_blank" rel="noreferrer">
          Source code on GitHub
        </a>
      </div>
    </footer>
  )
}
