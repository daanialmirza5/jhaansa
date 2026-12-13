import { isStage, STAGE_OF, type Stage } from './playbook'
import { scan, SCAM_TYPE_LABEL, type ScamType, type Verdict } from './signals'

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

export type Lang = 'en' | 'hi' | 'hinglish' | 'mr'

export const LANGS: { id: Lang; label: string }[] = [
  { id: 'en', label: 'English' },
  { id: 'hinglish', label: 'Hinglish' },
  { id: 'hi', label: 'हिंदी' },
  { id: 'mr', label: 'मराठी' },
]

export interface Flag {
  quote: string
  why: string
  stage: Stage
}

export interface Report {
  verdict: Verdict
  scamType: ScamType
  confidence: 'high' | 'medium' | 'low'
  /** 0 to 100: how likely this message is a con. */
  risk: number
  summary: string
  flags: Flag[]
  steps: string[]
  familyAlert: string
  source: 'model' | 'offline'
  model?: string
  /** Text the model read off a screenshot, when the input was an image. */
  extracted?: string
}

const VERDICTS: Verdict[] = ['scam', 'suspicious', 'safe']
const TYPES = Object.keys(SCAM_TYPE_LABEL) as ScamType[]

/** Validate whatever the model returned; anything malformed is dropped, never trusted. */
export function coerceReport(raw: unknown, model: string): Report | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const verdict = VERDICTS.includes(r.verdict as Verdict) ? (r.verdict as Verdict) : null
  if (!verdict) return null
  const str = (v: unknown, max = 600) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
  const flags = Array.isArray(r.red_flags)
    ? r.red_flags
        .map((f) =>
          f && typeof f === 'object'
            ? { quote: str((f as Flag).quote, 200), why: str((f as Flag).why, 300), stage: isStage((f as Flag).stage) ? (f as Flag).stage : ('ask' as Stage) }
            : null,
        )
        .filter((f): f is Flag => !!f && !!f.quote && !!f.why)
        .slice(0, 6)
    : []
  const steps = Array.isArray(r.what_to_do) ? r.what_to_do.map((s) => str(s, 240)).filter(Boolean).slice(0, 5) : []
  const conf = r.confidence === 'high' || r.confidence === 'medium' || r.confidence === 'low' ? r.confidence : 'medium'
  const fallbackRisk = verdict === 'scam' ? 90 : verdict === 'suspicious' ? 55 : 8
  const rawRisk = typeof r.risk === 'number' && Number.isFinite(r.risk) ? Math.round(r.risk) : fallbackRisk
  // Keep the number consistent with the verdict, whatever the model said.
  const risk = verdict === 'scam' ? clamp(rawRisk, 70, 99) : verdict === 'suspicious' ? clamp(rawRisk, 35, 75) : clamp(rawRisk, 1, 30)
  return {
    verdict,
    scamType: TYPES.includes(r.scam_type as ScamType) ? (r.scam_type as ScamType) : verdict === 'safe' ? 'none' : 'other',
    confidence: conf,
    risk,
    summary: str(r.summary, 500),
    flags,
    steps,
    familyAlert: str(r.family_alert, 400),
    source: 'model',
    model,
    extracted: str(r.extracted_text, 3000) || undefined,
  }
}

const STEPS: Record<'en' | 'hi', Record<Verdict, string[]>> = {
  en: {
    scam: [
      'Do not pay, do not share any OTP or PIN, and do not open the link.',
      'If you already paid or shared details, call 1930 right now. The first hour matters most for freezing the money.',
      'Report the number at sancharsaathi.gov.in (Chakshu) and the fraud at cybercrime.gov.in.',
      'Block the sender and warn your family.',
    ],
    suspicious: [
      'Do not act on the message itself. Check it yourself through the official app, website or helpline.',
      'Never share an OTP, PIN or card details, whoever asks.',
      'If it turns out to be fraud, report it at sancharsaathi.gov.in (Chakshu) or call 1930.',
    ],
    safe: [
      'No common scam signs found. Still, never share an OTP or PIN, and check anything about money in the official app.',
    ],
  },
  hi: {
    scam: [
      'पैसे न भेजें, कोई OTP या PIN न बताएं, और लिंक न खोलें।',
      'अगर पैसे चले गए हैं तो तुरंत 1930 पर कॉल करें। पहला घंटा सबसे ज़रूरी है।',
      'नंबर की शिकायत sancharsaathi.gov.in (चक्षु) पर और धोखाधड़ी की cybercrime.gov.in पर करें।',
      'नंबर ब्लॉक करें और परिवार को सावधान करें।',
    ],
    suspicious: [
      'मैसेज के कहने पर कुछ न करें। आधिकारिक ऐप, वेबसाइट या हेल्पलाइन से खुद जांचें।',
      'कोई भी पूछे, OTP, PIN या कार्ड की जानकारी कभी न दें।',
      'धोखा लगे तो sancharsaathi.gov.in (चक्षु) पर शिकायत करें या 1930 पर कॉल करें।',
    ],
    safe: ['कोई आम धोखे का संकेत नहीं मिला। फिर भी OTP या PIN कभी न बताएं।'],
  },
}

const SUMMARY: Record<'en' | 'hi', Record<Verdict, (type: string, n: number) => string>> = {
  en: {
    scam: (t, n) => `This looks like a scam (${t}). It shows ${n} warning signs that real banks, offices and companies do not use.`,
    suspicious: (_t, n) => `Be careful. This message has ${n} warning sign${n === 1 ? '' : 's'}. Check it through an official channel before doing anything.`,
    safe: () => 'No common scam signs found in this message.',
  },
  hi: {
    scam: (_t, n) => `यह धोखा लगता है। इसमें ${n} ऐसे संकेत हैं जो असली बैंक या दफ़्तर इस्तेमाल नहीं करते।`,
    suspicious: (_t, n) => `सावधान रहें। इस मैसेज में ${n} चेतावनी संकेत हैं। कुछ भी करने से पहले आधिकारिक माध्यम से जांचें।`,
    safe: () => 'इस मैसेज में कोई आम धोखे का संकेत नहीं मिला।',
  },
}

/** The offline report: built only from the rule engine, used when the model cannot answer. */
export function offlineReport(text: string, lang: Lang): Report {
  const res = scan(text)
  const L = lang === 'hi' || lang === 'mr' ? 'hi' : 'en'
  const flags: Flag[] = [...res.signals].sort((a, b) => a.spans[0].start - b.spans[0].start).slice(0, 6).map((s) => ({ quote: s.spans[0].text, why: s.why, stage: STAGE_OF[s.id] }))
  const typeLabel = SCAM_TYPE_LABEL[res.scamType]
  return {
    verdict: res.verdict,
    scamType: res.scamType,
    confidence: res.verdict === 'safe' ? 'low' : res.score >= 7 ? 'high' : 'medium',
    risk: res.verdict === 'scam' ? clamp(62 + res.score * 3, 70, 97) : res.verdict === 'suspicious' ? clamp(30 + res.score * 6, 35, 70) : clamp(4 + res.score * 6, 2, 25),
    summary: SUMMARY[L][res.verdict](typeLabel, res.signals.length),
    flags,
    steps: STEPS[L][res.verdict],
    familyAlert:
      res.verdict === 'safe'
        ? ''
        : `Scam alert: messages like this are going around ("${text.slice(0, 80).replace(/\s+/g, ' ').trim()}…"). Do not pay, do not share OTPs, do not click links. If anyone has paid, call 1930 at once.`,
    source: 'offline',
  }
}

/** Hints sent to the model so it knows what the rule engine already found. */
export function hintsFor(text: string) {
  return scan(text).signals.map((s) => ({ signal: s.label, quotes: s.spans.slice(0, 3).map((x) => x.text) }))
}
