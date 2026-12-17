// Look inside every link, UPI ID and phone number in a message.
//
// Scam messages borrow trust: a link with "sbi" in it, a UPI ID named
// "sbi.refund", a "police" number that is really from abroad. These checks are
// deterministic and offline, so they work with no network and never guess:
// each finding says exactly what was checked and what the real address is.

export type EvidenceKind = 'link' | 'upi' | 'phone' | 'email'
export type EvidenceStatus = 'official' | 'lookalike' | 'hidden' | 'risky' | 'unknown' | 'foreign' | 'indian' | 'helpline'

export interface Evidence {
  kind: EvidenceKind
  text: string
  start: number
  end: number
  status: EvidenceStatus
  /** Plain-language explanation shown to the user. */
  note: string
  /** The brand or office this item pretends to be, if any. */
  pretends?: string
}

interface Brand {
  name: string
  /** Words that, inside an address, claim to be this brand. */
  tokens: string[]
  /** The brand's real domains. */
  domains: string[]
}

// Real domains of the names scammers borrow most in India.
export const BRANDS: Brand[] = [
  { name: 'SBI', tokens: ['sbi', 'onlinesbi', 'yonosbi', 'yono', 'statebank'], domains: ['sbi.co.in', 'onlinesbi.sbi', 'sbi.bank.in', 'sbicard.com', 'yonobusiness.sbi'] },
  { name: 'HDFC Bank', tokens: ['hdfc', 'hdfcbank'], domains: ['hdfcbank.com', 'hdfc.bank.in', 'hdfc.com'] },
  { name: 'ICICI Bank', tokens: ['icici', 'icicibank'], domains: ['icicibank.com', 'icici.bank.in'] },
  { name: 'Axis Bank', tokens: ['axisbank', 'axis'], domains: ['axisbank.com', 'axis.bank.in'] },
  { name: 'Kotak', tokens: ['kotak'], domains: ['kotak.com', 'kotak.bank.in'] },
  { name: 'PNB', tokens: ['pnb', 'punjabnational'], domains: ['pnbindia.in', 'pnb.bank.in'] },
  { name: 'Bank of Baroda', tokens: ['bankofbaroda', 'barodabank'], domains: ['bankofbaroda.in', 'bankofbaroda.bank.in'] },
  { name: 'Canara Bank', tokens: ['canara'], domains: ['canarabank.com', 'canarabank.bank.in'] },
  { name: 'RBI', tokens: ['rbi', 'reservebank'], domains: ['rbi.org.in'] },
  { name: 'NPCI / UPI', tokens: ['npci', 'bhim'], domains: ['npci.org.in', 'bhimupi.org.in'] },
  { name: 'Paytm', tokens: ['paytm'], domains: ['paytm.com', 'paytmbank.com', 'paytm.me', 'paytm.in'] },
  { name: 'PhonePe', tokens: ['phonepe'], domains: ['phonepe.com'] },
  { name: 'Google Pay', tokens: ['gpay', 'googlepay'], domains: ['pay.google.com', 'google.com'] },
  { name: 'Amazon', tokens: ['amazon', 'amzn'], domains: ['amazon.in', 'amazon.com', 'amzn.in', 'amzn.to', 'amazonaws.com', 'amazonpay.in', 'media-amazon.com'] },
  { name: 'Flipkart', tokens: ['flipkart'], domains: ['flipkart.com', 'fkrt.it', 'dl.flipkart.com'] },
  { name: 'India Post', tokens: ['indiapost', 'indianpost', 'speedpost'], domains: ['indiapost.gov.in'] },
  { name: 'Income Tax Department', tokens: ['incometax', 'itrefund', 'taxrefund'], domains: ['incometax.gov.in', 'incometaxindia.gov.in'] },
  { name: 'UIDAI / Aadhaar', tokens: ['uidai', 'aadhaar', 'aadhar'], domains: ['uidai.gov.in', 'myaadhaar.uidai.gov.in'] },
  { name: 'EPFO', tokens: ['epfo', 'epf', 'pfindia'], domains: ['epfindia.gov.in'] },
  { name: 'IRCTC', tokens: ['irctc'], domains: ['irctc.co.in'] },
  { name: 'Jio', tokens: ['jio'], domains: ['jio.com', 'jiomart.com', 'jiosaavn.com', 'jiocinema.com', 'jiohotstar.com', 'jiofiber.com'] },
  { name: 'Airtel', tokens: ['airtel'], domains: ['airtel.in', 'airtel.com', 'airtelbank.com'] },
  { name: 'Vi', tokens: ['myvi', 'vodafone', 'vodafoneidea'], domains: ['myvi.in'] },
  { name: 'BSNL', tokens: ['bsnl'], domains: ['bsnl.co.in'] },
  { name: 'Maharashtra electricity (MSEDCL)', tokens: ['mahadiscom', 'msedcl', 'mahavitaran'], domains: ['mahadiscom.in'] },
  { name: 'BESCOM', tokens: ['bescom'], domains: ['bescom.co.in', 'bescom.karnataka.gov.in'] },
  { name: 'Tata Power', tokens: ['tatapower'], domains: ['tatapower.com', 'tatapower-ddl.com'] },
  { name: 'Adani Electricity', tokens: ['adanielectricity'], domains: ['adanielectricity.com'] },
  { name: 'Blue Dart', tokens: ['bluedart'], domains: ['bluedart.com'] },
  { name: 'Delhivery', tokens: ['delhivery'], domains: ['delhivery.com'] },
  { name: 'DHL', tokens: ['dhl'], domains: ['dhl.com', 'dhl.co.in'] },
  { name: 'FedEx', tokens: ['fedex'], domains: ['fedex.com'] },
  { name: 'WhatsApp', tokens: ['whatsapp'], domains: ['whatsapp.com', 'wa.me'] },
  { name: 'KBC', tokens: ['kbc', 'kaunbanegacrorepati'], domains: ['sonyliv.com'] },
  { name: 'Police / cyber cell', tokens: ['police', 'cybercell', 'cybercrime', 'cbi', 'ncb', 'customs', 'trai'], domains: ['cybercrime.gov.in', 'cbi.gov.in', 'trai.gov.in', 'cbic.gov.in'] },
]

// Short-link services: the real destination is hidden until you tap.
const SHORTENERS = new Set(['bit.ly', 'tinyurl.com', 't.ly', 'cutt.ly', 'is.gd', 'rb.gy', 'shorturl.at', 'tiny.cc', 'ow.ly', 'goo.gl', 's.id', 'rebrand.ly', 'shorte.st', 'v.gd', 'bitly.com', 'surl.li', 'tinu.be', 'u.to'])
// Cheap or free endings used far more by throwaway scam sites than by real businesses.
const RISKY_TLDS = new Set(['xyz', 'top', 'online', 'site', 'live', 'click', 'info', 'cc', 'icu', 'shop', 'buzz', 'link', 'rest', 'mom', 'sbs', 'cfd', 'bond', 'cyou', 'monster', 'quest', 'cam', 'support', 'help', 'tk', 'ml', 'ga', 'cf', 'gq', 'work', 'club', 'vip', 'win'])
const OFFICIAL_SUFFIXES = ['.gov.in', '.nic.in', '.bank.in']

const TLD = '(?:com|in|co\\.in|org|net|io|gov\\.in|nic\\.in|bank\\.in|org\\.in|co|me|app|' + [...RISKY_TLDS].join('|') + ')'
const URL_RE = new RegExp(`\\b(?:https?:\\/\\/[^\\s<>"')]+|(?:www\\.)?[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\\.[a-z0-9-]+)*\\.${TLD}(?:\\/[^\\s<>"')]*)?)`, 'gi')
const EMAIL_RE = /\b[\w.+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+\b/gi
const UPI_RE = /\b[\w.-]{2,}@[a-z][a-z0-9]{1,15}\b(?!\.[a-z])/gi
const PHONE_RE = /(?<![\w+])(?:\+\s?\d{1,3}[\s-]?)?(?:\(?\d{2,5}\)?[\s-]?){1,3}\d{3,5}(?![\w])/g
const HELPLINES: Record<string, string> = {
  '1930': 'National cyber-fraud helpline',
  '112': 'Emergency number',
  '100': 'Police',
  '1800114000': 'National Consumer Helpline',
  '14404': 'National Consumer Helpline',
  '155260': 'Cyber-fraud helpline (old number, now 1930)',
  '1947': 'UIDAI Aadhaar helpline',
  '139': 'Railway helpline',
}
// short public numbers worth naming when they appear (not 100 or 112: too easily an amount)
const HELPLINE_RE = /(?<![\d,.])(?:1930|14404|155260|1947|1800[\s-]?11[\s-]?4000)(?![\d,])/g
const COUNTRY: Record<string, string> = {
  '92': 'Pakistan', '84': 'Vietnam', '62': 'Indonesia', '63': 'the Philippines', '855': 'Cambodia', '856': 'Laos', '95': 'Myanmar',
  '880': 'Bangladesh', '977': 'Nepal', '94': 'Sri Lanka', '971': 'the UAE', '966': 'Saudi Arabia', '1': 'the US or Canada', '44': 'the UK',
  '86': 'China', '60': 'Malaysia', '66': 'Thailand', '234': 'Nigeria', '254': 'Kenya', '27': 'South Africa', '7': 'Russia', '61': 'Australia',
}

// Words scammers glue onto a bank's short name to build a convincing address.
const AFFIX = new Set(['kyc', 'online', 'net', 'netbanking', 'bank', 'banking', 'login', 'secure', 'verify', 'update', 'support', 'help', 'care',
  'refund', 'reward', 'rewards', 'points', 'pay', 'card', 'cards', 'india', 'in', 'app', 'apk', 'customer', 'service', 'official', 'portal',
  'gov', 'govt', 'helpline', 'alert', 'block', 'unblock', 'ekyc', 'pan', 'link', 'yono', 'credit', 'loan', 'bill', 'recharge', 'offer', 'gift'])

/** Undo the tricks used to dodge filters: 0 for o, 1 for l, 3 for e, 5 for s, 4 for a, @ for a. */
const deLeet = (s: string) => s.replace(/0/g, 'o').replace(/1/g, 'l').replace(/3/g, 'e').replace(/5/g, 's').replace(/4/g, 'a').replace(/\$/g, 's')

function levenshtein(a: string, b: string): number {
  if (a === b) return 0
  const d = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0]
    d[0] = i
    for (let j = 1; j <= b.length; j++) {
      const t = d[j]
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1))
      prev = t
    }
  }
  return d[b.length]
}

export function hostOf(raw: string): string | null {
  try {
    const u = new URL(/^https?:\/\//i.test(raw) ? raw : `http://${raw}`)
    return u.hostname.toLowerCase().replace(/^www\./, '').replace(/\.$/, '')
  } catch {
    return null
  }
}

const isUnder = (host: string, domain: string) => host === domain || host.endsWith('.' + domain)

/** Which brand does this address claim to be? Checks every label, joined labels and typo-squats. */
function claimedBrand(host: string): Brand | undefined {
  const labels = host.split('.')
  const words = labels.flatMap((l) => l.split(/[-_]/)).map(deLeet)
  const joined = deLeet(labels.slice(0, -1).join(''))
  for (const b of BRANDS) {
    for (const t of b.tokens) {
      if (t.length <= 4) {
        // short names ("sbi", "axis", "jio") count only as a whole word, or glued to a scam word
        // ("sbikyc", "onlinesbi"), so "taxis" or "trainer" are not mistaken for a bank or TRAI
        if (words.some((w) => w === t || (w.startsWith(t) && AFFIX.has(w.slice(t.length))) || (w.endsWith(t) && AFFIX.has(w.slice(0, -t.length))))) return b
      } else if (joined.includes(t)) return b
    }
  }
  // typo-squats: "flipkrat", "paytmm", "amaz0n"
  const main = deLeet(labels.length >= 2 ? labels[labels.length - (/(co|org|gov|nic|bank)$/.test(labels[labels.length - 2]) ? 3 : 2)] ?? '' : '')
  if (main.length >= 5) {
    for (const b of BRANDS) {
      for (const dom of b.domains) {
        const real = dom.split('.')[0]
        if (real.length >= 5 && main !== real && levenshtein(main, real) <= (real.length >= 7 ? 2 : 1)) return b
      }
    }
  }
  return undefined
}

export function inspectHost(host: string): { status: EvidenceStatus; note: string; pretends?: string } {
  const brandOf = BRANDS.find((b) => b.domains.some((d) => isUnder(host, d)))
  if (host.startsWith('xn--') || host.includes('.xn--')) {
    return { status: 'lookalike', note: 'This address uses letters from another alphabet that look like English ones, to imitate a real site.' }
  }
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) {
    return { status: 'risky', note: 'A bare number instead of a name. Real banks and offices never send links like this.' }
  }
  if (SHORTENERS.has(host)) {
    return { status: 'hidden', note: `A short link (${host}). It hides where it really goes, so you cannot tell if it is safe before you tap.` }
  }
  if (brandOf) {
    return { status: 'official', note: `This is ${brandOf.name}'s real website. Still, never enter an OTP or PIN because a message asked you to.`, pretends: brandOf.name }
  }
  if (OFFICIAL_SUFFIXES.some((s) => host.endsWith(s))) {
    const kind = host.endsWith('.bank.in') ? 'an Indian bank' : 'the Government of India'
    return { status: 'official', note: `Ends in ${OFFICIAL_SUFFIXES.find((s) => host.endsWith(s))}, which only ${kind} can register.` }
  }
  const claim = claimedBrand(host)
  if (claim) {
    return {
      status: 'lookalike',
      note: `Pretends to be ${claim.name}, but it is not ${claim.name}'s website. The real one is ${claim.domains[0]}.`,
      pretends: claim.name,
    }
  }
  const tld = host.split('.').pop() ?? ''
  if (RISKY_TLDS.has(tld)) {
    return { status: 'risky', note: `Ends in .${tld}, a cheap web address that scam sites use a lot. Do not enter any details there.` }
  }
  return { status: 'unknown', note: 'Not a site Jhaansa knows. Do not log in or pay through a link in a message; open the official app yourself.' }
}

// UPI handles (the part after @) that belong to payment apps and banks.
const UPI_HANDLES = new Set(['ybl', 'ibl', 'axl', 'okaxis', 'oksbi', 'okhdfcbank', 'okicici', 'paytm', 'ptyes', 'ptsbi', 'pthdfc', 'ptaxis', 'upi', 'apl', 'yapl', 'rapl', 'waicici', 'wahdfcbank', 'wasbi', 'waaxis', 'fbl', 'sbi', 'hdfcbank', 'icici', 'axisbank', 'kotak', 'kmbl', 'idfcbank', 'idfcfirst', 'barodampay', 'aubank', 'jupiteraxis', 'slice', 'fam', 'superyes', 'pingpay', 'yesbank', 'yesbankltd', 'indus', 'federal', 'boi', 'pnb', 'cnrb', 'mahb', 'unionbank', 'airtel', 'jio', 'freecharge', 'amazonpay', 'apay', 'naviaxis', 'goaxb', 'icicipay', 'abfspay', 'dbs', 'hsbc', 'sc', 'citi', 'rbl', 'equitas', 'kvb', 'tjsb'])
const OFFICE_WORDS = /(refund|kyc|support|helpdesk|help|care|customer|service|official|verify|verification|update|police|cyber|crime|cbi|customs|court|govt|gov|income|tax|electricity|bill|bijli|lottery|kbc|prize|reward|bonus|rbi|npci|trai)/i

export function inspectUpi(id: string): { status: EvidenceStatus; note: string; pretends?: string } {
  const [name] = id.toLowerCase().split('@')
  const brand = claimedBrand(name.replace(/[._]/g, '-') + '.x')
  const office = name.match(OFFICE_WORDS)?.[1]
  if (brand || office) {
    const who = brand?.name ?? office!
    return {
      status: 'lookalike',
      note: `This UPI ID is named after "${who}", but anyone can create a UPI ID with any name. Banks, police and government offices never collect money on a UPI ID sent in a message.`,
      pretends: brand?.name,
    }
  }
  return { status: 'unknown', note: 'A personal UPI ID. Money sent here goes to whoever made it, and cannot be pulled back by the bank.' }
}

function inspectPhone(raw: string): { status: EvidenceStatus; note: string } | null {
  const digits = raw.replace(/\D/g, '')
  if (HELPLINES[digits]) return { status: 'helpline', note: `${HELPLINES[digits]}. This is a real public number.` }
  if (/^1800\d{6,7}$/.test(digits)) return { status: 'unknown', note: 'A toll-free number. Check it on the official website before calling; scammers list fake helplines too.' }
  const plus = raw.trim().startsWith('+')
  if (plus && !digits.startsWith('91')) {
    const code = ['880', '855', '856', '977', '971', '966', '234', '254'].find((c) => digits.startsWith(c)) ?? (COUNTRY[digits.slice(0, 2)] ? digits.slice(0, 2) : digits.slice(0, 1))
    const where = COUNTRY[code] ?? 'outside India'
    return { status: 'foreign', note: `A foreign number (+${code}, ${where}). Indian banks, police and government offices do not call or WhatsApp you from abroad.` }
  }
  const local = digits.startsWith('91') && digits.length === 12 ? digits.slice(2) : digits.startsWith('0') && digits.length === 11 ? digits.slice(1) : digits
  if (/^[6-9]\d{9}$/.test(local)) {
    return { status: 'indian', note: 'An ordinary Indian mobile number. Real banks and offices use their official helpline, never a personal mobile.' }
  }
  return null
}

/** Every link, email, UPI ID and phone number in the message, with what it really is. */
export function inspect(text: string): Evidence[] {
  const out: Evidence[] = []
  const taken: [number, number][] = []
  const free = (s: number, e: number) => !taken.some(([a, b]) => s < b && a < e)
  const add = (ev: Evidence) => {
    out.push(ev)
    taken.push([ev.start, ev.end])
  }
  for (const m of text.matchAll(EMAIL_RE)) {
    const host = m[0].split('@')[1].toLowerCase()
    const h = inspectHost(host)
    const freeMail = /^(gmail|yahoo|outlook|hotmail|rediffmail|proton|protonmail)\.(com|in|co\.in)$/.test(host)
    add({
      kind: 'email', text: m[0], start: m.index!, end: m.index! + m[0].length,
      status: freeMail ? 'unknown' : h.status,
      note: freeMail ? 'A free personal email address. Banks and government offices write from their own domain, never from Gmail or Yahoo.' : h.note,
      pretends: h.pretends,
    })
  }
  for (const m of text.matchAll(UPI_RE)) {
    const s = m.index!, e = s + m[0].length
    const handle = m[0].split('@')[1].toLowerCase()
    if (!free(s, e) || !UPI_HANDLES.has(handle)) continue
    add({ kind: 'upi', text: m[0], start: s, end: e, ...inspectUpi(m[0]) })
  }
  for (const m of text.matchAll(URL_RE)) {
    let raw = m[0].replace(/[.,;:!?]+$/, '')
    const s = m.index!, e = s + raw.length
    if (!free(s, e) || /^\d+(\.\d+)*$/.test(raw)) continue
    const host = hostOf(raw)
    if (!host || !host.includes('.')) continue
    raw = text.slice(s, e)
    add({ kind: 'link', text: raw, start: s, end: e, ...inspectHost(host) })
  }
  for (const m of text.matchAll(HELPLINE_RE)) {
    const s = m.index!, e = s + m[0].length
    if (free(s, e)) add({ kind: 'phone', text: m[0], start: s, end: e, status: 'helpline', note: `${HELPLINES[m[0].replace(/\D/g, '')]}. This is a real public number.` })
  }
  for (const m of text.matchAll(PHONE_RE)) {
    const s = m.index!, e = s + m[0].trimEnd().length
    const raw = text.slice(s, e)
    const digits = raw.replace(/\D/g, '')
    if (!free(s, e) || digits.length < 3) continue
    // amounts and dates are not phone numbers
    if (/(?:rs\.?|₹|inr)\s*$/i.test(text.slice(Math.max(0, s - 5), s)) || /^\d{1,3}(,\d{2,3})+$/.test(raw.trim())) continue
    if (digits.length < 10 && !HELPLINES[digits]) continue
    const p = inspectPhone(raw)
    if (p) add({ kind: 'phone', text: raw, start: s, end: e, ...p })
  }
  return out.sort((a, b) => a.start - b.start)
}

export const STATUS_LABEL: Record<EvidenceStatus, string> = {
  official: 'Real',
  lookalike: 'Fake look-alike',
  hidden: 'Hidden link',
  risky: 'Risky address',
  unknown: 'Unverified',
  foreign: 'Foreign number',
  indian: 'Personal number',
  helpline: 'Real helpline',
}
