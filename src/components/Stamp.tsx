import type { Verdict } from '../engine/signals'

export const STAMP: Record<Verdict, { en: string; hi: string; line: string; ring: string }> = {
  scam: { en: 'Jhaansa', hi: 'धोखा है', line: 'This is a scam. Do not pay, do not share anything.', ring: 'DO NOT PAY ✦ DO NOT SHARE OTP ✦ CALL 1930 ✦' },
  suspicious: { en: 'Savdhaan', hi: 'सावधान', line: 'Something here is off. Check it yourself before you act.', ring: 'CHECK FIRST ✦ DO NOT ACT ON THE MESSAGE ✦' },
  safe: { en: 'Theek hai', hi: 'ठीक है', line: 'No scam signs found. Stay careful with OTPs and PINs anyway.', ring: 'NO SCAM SIGNS ✦ NEVER SHARE YOUR OTP ✦' },
}

/** The rubber-stamp verdict: a ring of text around the word, slammed onto the page. */
export function Stamp({ verdict, size = 'lg' }: { verdict: Verdict; size?: 'sm' | 'lg' }) {
  const s = STAMP[verdict]
  const id = `ring-${size}-${verdict}`
  return (
    <div className={`stamp stamp-${size} v-${verdict}`} aria-label={s.line} role="img">
      <svg viewBox="0 0 200 200" aria-hidden>
        <defs>
          <path id={id} d="M100,100 m-79,0 a79,79 0 1,1 158,0 a79,79 0 1,1 -158,0" />
        </defs>
        <circle cx="100" cy="100" r="95" className="ring-outer" />
        <circle cx="100" cy="100" r="66" className="ring-inner" />
        <text className="ring-text">
          <textPath href={`#${id}`} textLength="490" lengthAdjust="spacing">
            {s.ring}
          </textPath>
        </text>
      </svg>
      <span className="s-en">{s.en}</span>
      <span className="s-hi" lang="hi">
        {s.hi}
      </span>
    </div>
  )
}
