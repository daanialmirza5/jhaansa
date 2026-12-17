// Offline scam-signal engine. Runs in the browser with no network, so the app
// still gives a useful answer when the model is slow or unavailable. The model
// (via Adaption) gets these signals as hints and writes the final explanation.
import { inspect, type Evidence } from './links'

export type Verdict = 'scam' | 'suspicious' | 'safe'

export type SignalId =
  | 'threat'
  | 'authority'
  | 'payment'
  | 'secret'
  | 'link'
  | 'apk'
  | 'callback'
  | 'prize'
  | 'job'
  | 'isolation'
  | 'remote'
  | 'refund'
  | 'impostor'
  | 'foreign'

export interface Span {
  start: number
  end: number
  text: string
}

export interface Signal {
  id: SignalId
  weight: number
  label: string
  why: string
  spans: Span[]
}

export interface LocalResult {
  verdict: Verdict
  score: number
  signals: Signal[]
  scamType: ScamType
}

export type ScamType =
  | 'digital_arrest'
  | 'kyc_bank'
  | 'electricity'
  | 'courier_customs'
  | 'task_job'
  | 'lottery_prize'
  | 'upi_refund'
  | 'investment'
  | 'sextortion'
  | 'other'
  | 'none'

export const SCAM_TYPE_LABEL: Record<ScamType, string> = {
  digital_arrest: 'Fake police / "digital arrest"',
  kyc_bank: 'Fake bank KYC or account block',
  electricity: 'Fake electricity disconnection',
  courier_customs: 'Fake courier or customs parcel',
  task_job: 'Part-time job / task scam',
  lottery_prize: 'Lottery, prize or gift scam',
  upi_refund: 'UPI refund or "money sent by mistake"',
  investment: 'Fake investment or trading tip',
  sextortion: 'Video-call blackmail',
  other: 'Other fraud',
  none: 'No scam pattern',
}

interface Rule {
  id: SignalId
  weight: number
  label: string
  why: string
  patterns: RegExp[]
}

// Patterns cover English, Hinglish (Hindi in Latin script) and Devanagari Hindi,
// because that is how these messages actually arrive on Indian phones.
const RULES: Rule[] = [
  {
    id: 'threat',
    weight: 2,
    label: 'Threat or deadline',
    why: 'Scammers rush you so you act before you think. Real banks and offices give notice in writing and do not threaten to cut you off tonight.',
    patterns: [
      /\b(?:will be|shall be|is being|has been)\s+(?:blocked|suspended|disconnected|deactivated|frozen|seized|cancel(?:l)?ed|closed)\b/gi,
      /\b(?:within|in)\s+(?:the\s+next\s+)?\d{1,2}\s*(?:hours?|hrs?|minutes?|mins?)\b/gi,
      /\b(?:tonight|immediately|urgent(?:ly)?|last\s+(?:date|chance|warning|reminder))\b/gi,
      /\b(?:arrest\s+warrant|legal\s+action|fir\s+(?:has\s+been\s+)?(?:registered|filed)|non[- ]bailable)\b/gi,
      /\b(?:band|block|cut)\s+(?:ho\s+jayega|ho\s+jaega|kar\s+diya\s+jayega)\b/gi,
      /\baaj\s+raat\b/gi,
      /(?:बंद|ब्लॉक)\s+(?:हो\s+जाएगा|कर\s+दिया\s+जाएगा)/g,
      /(?:आज\s+रात|तुरंत|गिरफ्तारी)/g,
    ],
  },
  {
    id: 'authority',
    weight: 2,
    label: 'Claims to be police, a government office or your bank',
    why: 'Police, CBI, customs and RBI never question or "arrest" anyone over a phone or video call, and never ask for money to settle a case.',
    patterns: [
      /\b(?:cbi|ncb|narcotics|cyber\s*(?:cell|crime\s+branch)|crime\s+branch|enforcement\s+directorate|\bED\b|customs\s+(?:officer|department|dept)|trai|dot\b|rbi|reserve\s+bank|income\s*tax\s+(?:officer|department|dept)|mumbai\s+police|delhi\s+police)\b/gi,
      /\b(?:electricity\s+(?:board|department|office)|bijli\s+vibhag|msedcl|bses|tata\s+power|adani\s+electricity)\b/gi,
      /\b(?:fedex|dhl|blue\s*dart|india\s+post|speed\s+post)\b/gi,
      /(?:पुलिस|सीबीआई|कस्टम|बिजली\s+विभाग|आरबीआई)/g,
    ],
  },
  {
    id: 'payment',
    weight: 2,
    label: 'Asks you to pay',
    why: 'A message that asks for money to unlock, release, verify or claim something is the core of almost every scam.',
    patterns: [
      /\b(?:pay|transfer|deposit|send)\s+(?:rs\.?|inr|₹)?\s*[\d,]+/gi,
      /(?:rs\.?|inr|₹)\s*[\d,]+(?:\.\d+)?\s*(?:\/-)?\s*(?:only\s+)?(?:as\s+)?(?:processing|registration|verification|security|clearance|release|refundable|joining|activation|gst|tax|customs|penalty|fine)\s*(?:fee|charge|deposit|amount)?/gi,
      /\b(?:processing|registration|verification|clearance|release|joining|activation)\s+(?:fee|charge|charges)\b/gi,
      /\b(?:small|minimum|refundable|security)\s+(?:deposit|investment|amount)\b/gi,
      /\b(?:upi|gpay|phonepe|paytm)\s+(?:id|number|no\.?|pe|par|se)\b/gi,
      /\b[\w.-]{2,}@(?:ybl|okaxis|oksbi|okhdfcbank|okicici|paytm|upi|ibl|axl|apl)\b/gi,
      /\bpaise\s+(?:bhejo|bhejiye|transfer\s+karo|jama\s+karo)\b/gi,
      /(?:भुगतान|पैसे\s+भेजें|शुल्क)/g,
    ],
  },
  {
    id: 'secret',
    weight: 3,
    label: 'Asks for OTP, PIN, card or account details',
    why: 'No real bank, app or office ever asks for your OTP, UPI PIN, CVV or full card number. Anyone who asks is trying to take your money.',
    patterns: [
      /\b(?:share|send|tell|provide|forward|enter|batao|bataiye|bhejo)\s+(?:(?:me|us|the|your|apna|aapka)\s+)?(?:otp|o\.t\.p|pin|upi\s+pin|mpin|cvv|password|card\s+(?:number|details)|aadhaar|pan|bank\s+details)\b/gi,
      /\b(?:otp|upi\s+pin|cvv|mpin)\s+(?:batao|bataiye|bhejo|bhejiye|share\s+karo|de\s+do)\b/gi,
      /\b(?:upi\s+)?(?:pin|otp)\s+(?:daal|dal|daalo|dalo|daaliye|enter\s+karo)(?:\s+do|\s+dijiye)?\b/gi,
      /\b(?:update|complete|verify)\s+(?:your\s+)?(?:kyc|pan|aadhaar)\b/gi,
      /\bkyc\s+(?:update|pending|expired|incomplete|verification)\b/gi,
      /(?:ओटीपी|पिन)\s+(?:बताएं|भेजें|शेयर)/g,
    ],
  },
  {
    id: 'link',
    weight: 2,
    label: 'Suspicious link',
    why: 'Short links and look-alike websites hide where they really go. Official sites end in .gov.in or are the bank\'s own domain, and they never come from a random number.',
    patterns: [
      /\b(?:bit\.ly|tinyurl\.com|t\.ly|cutt\.ly|is\.gd|rb\.gy|shorturl\.at|tiny\.cc|ow\.ly|goo\.gl|s\.id|rebrand\.ly)\/\S+/gi,
      /\bhttps?:\/\/(?:\d{1,3}\.){3}\d{1,3}\S*/gi,
      /\b(?:https?:\/\/)?[a-z0-9-]*(?:kyc|sbi|hdfc|icici|axis|paytm|rbi|gov|police|customs|electricity|bill|refund|reward|bonus|parcel|lottery|kbc)[a-z0-9-]*\.(?:xyz|top|online|site|live|click|info|in\.net|co|cc|icu|shop|store|buzz|link|app)\b\S*/gi,
    ],
  },
  {
    id: 'apk',
    weight: 3,
    label: 'Asks you to install an app or APK',
    why: 'An APK sent over SMS or WhatsApp can read your OTPs and take over your phone. Install apps only from the Play Store, and never because a message told you to.',
    patterns: [
      /\b\S+\.apk\b/gi,
      /\b(?:download|install)\s+(?:the\s+|this\s+)?(?:app|application|apk|anydesk|teamviewer|quicksupport|rustdesk)\b/gi,
    ],
  },
  {
    id: 'remote',
    weight: 3,
    label: 'Asks for screen sharing or remote access',
    why: 'Screen-sharing apps let the caller see your OTPs and control your phone.',
    patterns: [/\b(?:anydesk|teamviewer|quick\s*support|rustdesk|screen\s*shar(?:e|ing))\b/gi],
  },
  {
    id: 'callback',
    weight: 1,
    label: 'Asks you to call or WhatsApp a personal number',
    why: 'Real organisations use their published helplines, not a 10-digit mobile number in a message.',
    patterns: [
      /\b(?:call|contact|whatsapp|message|sampark\s+karein|call\s+karein)\b[^\n.]{0,40}?(?<![\d+])(?:\+?91[-\s]?)?[6-9]\d{4}[-\s]?\d{5}\b/gi,
      /(?<![\d+])(?:\+?91[-\s]?)?[6-9]\d{4}[-\s]?\d{5}\b(?=[^\n]{0,40}\b(?:call|whatsapp|contact|officer|helpline|immediately)\b)/gi,
    ],
  },
  {
    id: 'prize',
    weight: 2,
    label: 'Prize, lottery or free gift',
    why: 'You cannot win a lottery you never entered. "Pay a small fee to claim your prize" is a classic trap.',
    patterns: [
      /\b(?:you\s+have\s+won|congratulations?!?|lucky\s+(?:draw|winner|customer)|lottery|jackpot|kbc|cash\s*back\s+of|claim\s+(?:your\s+)?(?:prize|reward|gift))\b/gi,
      /\b(?:aapne|apne)\s+(?:jeeta|jeete|jita)\b/gi,
      /(?:बधाई|लॉटरी|इनाम|जीत\s+लिया)/g,
    ],
  },
  {
    id: 'job',
    weight: 2,
    label: 'Easy money for small online tasks',
    why: 'Being paid to like videos, rate hotels or "complete tasks" is how task scams start. They pay you small amounts first, then ask you to "invest" to unlock bigger tasks.',
    patterns: [
      /\b(?:part[- ]?time|work\s+from\s+home|ghar\s+baithe|daily\s+(?:income|earning|payment))\b/gi,
      /\b(?:earn|kamao|kamaye|income\s+of)\s+(?:rs\.?|inr|₹)?\s*[\d,]+\s*(?:-\s*[\d,]+\s*)?(?:\/|per|a|daily|roz|rozana)?\s*(?:day|daily|hour|task|din)?\b/gi,
      /\b(?:like|subscribe|rate|review)\s+(?:youtube\s+)?(?:videos?|hotels?|products?|restaurants?)\b/gi,
      /\b(?:prepaid|merchant|vip)\s+task\b/gi,
    ],
  },
  {
    id: 'isolation',
    weight: 3,
    label: 'Tells you to stay on the call or tell no one',
    why: '"Do not tell your family", "stay on video call" and "this is confidential" are used to keep you alone and scared. Hang up and talk to someone you trust.',
    patterns: [
      /\b(?:do\s+not|don'?t|never)\s+(?:tell|inform|share\s+this\s+with)\s+(?:anyone|your\s+family|family|anybody|bank)\b/gi,
      /\b(?:stay|remain)\s+on\s+(?:the\s+)?(?:video\s+)?call\b/gi,
      /\b(?:strictly\s+)?confidential\b/gi,
      /\b(?:kisi\s+ko\s+(?:mat|na)\s+batana|kisi\s+ko\s+mat\s+bataiye)\b/gi,
      /(?:किसी\s+को\s+(?:न|मत)\s+बताएं)/g,
    ],
  },
  {
    id: 'refund',
    weight: 2,
    label: '"Sent by mistake" or refund trick',
    why: 'A "wrong transfer" or "refund" message often comes with a collect request. Approving a collect request takes money out of your account; it never puts money in.',
    patterns: [
      /\b(?:sent|transferred|credited)\s+(?:to\s+you(?:r\s+account)?\s+)?by\s+mistake\b/gi,
      /\b(?:galti\s+se)\b/gi,
      /\b(?:approve|accept)\s+(?:the\s+)?(?:collect\s+)?request\b/gi,
      /\brefund\s+(?:of|amount|process|initiated|pending)\b/gi,
      /\bcollect\s+request\b/gi,
      /\bapprove\s+kar\s+(?:do|dijiye|dena)\b/gi,
    ],
  },
]

const TYPE_HINTS: { type: ScamType; re: RegExp }[] = [
  { type: 'digital_arrest', re: /\b(?:cbi|ncb|narcotics|arrest|money\s+laundering|ed\b|crime\s+branch|police|warrant|drugs?\s+(?:found|parcel))\b|पुलिस|गिरफ्तार/i },
  { type: 'sextortion', re: /\b(?:video\s+call\s+recording|nude|obscene|viral\s+kar)\b/i },
  { type: 'electricity', re: /\b(?:electricity|bijli|power\s+supply|light\s+bill|meter)\b|बिजली/i },
  { type: 'courier_customs', re: /\b(?:parcel|courier|fedex|dhl|customs|package|shipment)\b/i },
  { type: 'kyc_bank', re: /\b(?:kyc|account\s+(?:will\s+be\s+)?(?:blocked|suspended)|pan\s+(?:card\s+)?update|net\s*banking|yono|credit\s+card)\b/i },
  { type: 'task_job', re: /\b(?:part[- ]?time|task|work\s+from\s+home|ghar\s+baithe|like\s+videos?|rate\s+hotels?)\b/i },
  { type: 'lottery_prize', re: /\b(?:lottery|won|winner|kbc|prize|lucky\s+draw|gift)\b|लॉटरी/i },
  { type: 'upi_refund', re: /\b(?:by\s+mistake|galti\s+se|refund|collect\s+request)\b/i },
  { type: 'investment', re: /\b(?:ipo|stock\s+tips?|trading|crypto|guaranteed\s+returns?|double\s+your\s+money|sebi)\b/i },
]

function collect(text: string, re: RegExp): Span[] {
  const out: Span[] = []
  const r = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g')
  let m: RegExpExecArray | null
  while ((m = r.exec(text))) {
    if (m[0].trim().length === 0) {
      r.lastIndex++
      continue
    }
    out.push({ start: m.index, end: m.index + m[0].length, text: m[0] })
  }
  return out
}

function mergeSpans(spans: Span[]): Span[] {
  const sorted = [...spans].sort((a, b) => a.start - b.start || b.end - a.end)
  const out: Span[] = []
  for (const s of sorted) {
    const last = out[out.length - 1]
    if (last && s.start < last.end) {
      if (s.end > last.end) {
        last.end = s.end
      }
      continue
    }
    out.push({ ...s })
  }
  return out
}

export function scan(text: string): LocalResult {
  const signals: Signal[] = []
  for (const rule of RULES) {
    const spans = mergeSpans(rule.patterns.flatMap((p) => collect(text, p))).map((s) => ({
      ...s,
      text: text.slice(s.start, s.end),
    }))
    if (spans.length) {
      // Several separate phrases of the same kind make the signal stronger.
      signals.push({ id: rule.id, weight: rule.weight + (spans.length >= 3 ? 1 : 0), label: rule.label, why: rule.why, spans })
    }
  }
  // Look inside every link, UPI ID and number (links.ts): borrowed names and foreign numbers.
  const evidence = inspect(text)
  const asSpan = (e: Evidence): Span => ({ start: e.start, end: e.end, text: e.text })
  // The keyword rule above sees "sbi" + ".co" in sbi.co.in; the inspector knows that is SBI's real site.
  const real = evidence.filter((e) => e.kind === 'link' && e.status === 'official')
  const linkSig = signals.find((s) => s.id === 'link')
  if (linkSig && real.length) {
    linkSig.spans = linkSig.spans.filter((s) => !real.some((r) => s.start < r.end && r.start < s.end))
    if (!linkSig.spans.length) signals.splice(signals.indexOf(linkSig), 1)
  }
  const fakes = evidence.filter((e) => e.status === 'lookalike')
  if (fakes.length) {
    signals.push({
      id: 'impostor',
      weight: 3,
      label: 'Pretends to be a bank or office',
      why: fakes[0].note,
      spans: fakes.map(asSpan),
    })
  }
  // The same link should not be explained twice: "pretends to be SBI" says more than "suspicious link".
  const linkSig2 = signals.find((s) => s.id === 'link')
  if (linkSig2 && fakes.length) {
    linkSig2.spans = linkSig2.spans.filter((s) => !fakes.some((f) => s.start < f.end && f.start < s.end))
    if (!linkSig2.spans.length) signals.splice(signals.indexOf(linkSig2), 1)
  }
  const shady = evidence.filter((e) => e.kind === 'link' && (e.status === 'hidden' || e.status === 'risky'))
  if (shady.length && !signals.some((s) => s.id === 'link')) {
    const rule = RULES.find((r) => r.id === 'link')!
    signals.push({ id: 'link', weight: rule.weight, label: rule.label, why: shady[0].note, spans: shady.map(asSpan) })
  }
  const foreign = evidence.filter((e) => e.status === 'foreign')
  if (foreign.length) {
    // weak on its own (family abroad message too); it adds up with a fake officer or a threat
    signals.push({ id: 'foreign', weight: 1, label: 'Foreign number', why: foreign[0].note, spans: foreign.map(asSpan) })
  }
  // Each signal counts once; several different kinds of pressure together is what
  // separates a scam from an ordinary reminder that happens to mention a deadline.
  const score = signals.reduce((s, x) => s + x.weight, 0)
  const kinds = signals.length
  let verdict: Verdict = 'safe'
  if (score >= 5 || (kinds >= 2 && signals.some((s) => s.weight >= 3))) verdict = 'scam'
  // Naming a bank, power company or courier is not a warning sign by itself;
  // it only counts alongside something else (a threat, a payment, a link...).
  else if (score >= 2 && !(kinds === 1 && signals[0].id === 'authority')) verdict = 'suspicious'

  let scamType: ScamType = 'none'
  if (verdict !== 'safe') {
    scamType = TYPE_HINTS.find((h) => h.re.test(text))?.type ?? 'other'
  }
  return { verdict, score, signals, scamType }
}

/** Flatten signals into non-overlapping highlight ranges, numbered in reading order. */
export interface Mark {
  start: number
  end: number
  n: number
  signal: SignalId
}

export function marksFor(text: string, quotes: { quote: string; n: number }[]): Mark[] {
  const marks: Mark[] = []
  const lower = text.toLowerCase()
  for (const q of quotes) {
    const needle = q.quote.trim().toLowerCase()
    if (needle.length < 3) continue
    const at = lower.indexOf(needle)
    if (at === -1) continue
    const end = at + needle.length
    if (marks.some((m) => at < m.end && end > m.start)) continue
    marks.push({ start: at, end, n: q.n, signal: 'threat' })
  }
  return marks.sort((a, b) => a.start - b.start)
}
