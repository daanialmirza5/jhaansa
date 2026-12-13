// Vercel function: sends the message (or screenshot) to a model served by Adaption
// and returns its structured verdict. The API key stays on the server.
//
// Env:
//   ADAPTION_API_KEY       required
//   ADAPTION_MODEL         text model id (from GET /api/v1/models)
//   ADAPTION_VISION_MODEL  model id that accepts images (defaults to ADAPTION_MODEL)

const BASE = process.env.ADAPTION_BASE_URL || 'https://api.prod.adaptionlabs.ai'
const MAX_TEXT = 4000
const MAX_IMAGE = 4_500_000 // characters of base64 data URL, about 3.3 MB

const LANG_NAME: Record<string, string> = {
  en: 'simple English',
  hinglish: 'Hinglish (Hindi written in Latin script, the way people text in India)',
  hi: 'Hindi in Devanagari script',
  mr: 'Marathi in Devanagari script',
}

const SYSTEM = `You are Jhaansa, a scam checker for people in India. Someone has received a message (SMS, WhatsApp, email or a call transcript) and wants to know if it is a scam before they act on it. Many users are older, not technical, and scared. Be calm, direct and specific.

Know the common Indian frauds: fake police/CBI/customs "digital arrest" calls, fake bank KYC or account-block messages, fake electricity disconnection, fake courier or customs parcels, part-time "task" jobs (like videos, rate hotels, then pay to unlock), lottery/KBC prizes, "sent by mistake" UPI refunds and collect requests, fake investment or trading groups, video-call blackmail, APK or screen-sharing app installs.

Facts you can rely on: no Indian police or agency arrests anyone over a video call or asks for money to close a case; banks never ask for OTP, UPI PIN, CVV or passwords; a UPI collect request or entering a PIN only ever takes money out; the national cyber fraud helpline is 1930; fraud is reported at cybercrime.gov.in; suspicious numbers and messages are reported on Chakshu at sancharsaathi.gov.in.

Ordinary messages are common too: OTPs the user asked for, bank debit alerts, delivery updates, bills from a known app. Do not call something a scam only because it mentions money or a bank. Call it "scam" when it asks for money, secrets, installs or secrecy under pressure or false authority. Use "suspicious" when it might be real but has a sign worth checking. Use "safe" when nothing points to fraud.

Reply with one JSON object and nothing else:
{
  "verdict": "scam" | "suspicious" | "safe",
  "scam_type": "digital_arrest" | "kyc_bank" | "electricity" | "courier_customs" | "task_job" | "lottery_prize" | "upi_refund" | "investment" | "sextortion" | "other" | "none",
  "confidence": "high" | "medium" | "low",
  "risk": 0-100, how likely this message is a con,
  "summary": "two sentences at most: what this message is and what it wants the reader to do",
  "red_flags": [{"quote": "exact words copied from the message", "why": "one sentence on why this is a warning sign", "stage": "bait" | "pressure" | "isolate" | "ask"}],
  "what_to_do": ["short concrete step", "..."],
  "family_alert": "a 2-3 line warning the user can forward to their family WhatsApp group, or empty string if safe",
  "extracted_text": "only when the input is an image: the message text you read from it, else empty string"
}
Stages: almost every scam makes four moves. "bait" = a reason to trust or want it (fake officer, bank, prize, job, refund); "pressure" = deadline or threat; "isolate" = stay on the call, tell no one; "ask" = pay, share OTP/PIN, open a link, install an app, call a number. Tag each red flag with its move.
Rules: every "quote" must be copied exactly from the message, character for character, 3 to 12 words, so it can be highlighted. Give 2 to 5 red_flags for scams, 0 to 2 for safe messages. Give 2 to 4 steps. Do not invent facts about the sender. Write summary, why, what_to_do and family_alert in the language the user picked.`

interface Body {
  text?: string
  image?: string
  lang?: string
  hints?: { signal: string; quotes: string[] }[]
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}

function firstJsonObject(s: string): unknown {
  const start = s.indexOf('{')
  const end = s.lastIndexOf('}')
  if (start === -1 || end <= start) return null
  try {
    return JSON.parse(s.slice(start, end + 1))
  } catch {
    return null
  }
}

export function GET() {
  return json({
    ready: !!process.env.ADAPTION_API_KEY && !!process.env.ADAPTION_MODEL,
    model: process.env.ADAPTION_MODEL || null,
    vision: !!(process.env.ADAPTION_VISION_MODEL || process.env.ADAPTION_MODEL),
  })
}

export async function POST(req: Request) {
  const key = process.env.ADAPTION_API_KEY
  const model = process.env.ADAPTION_MODEL
  if (!key || !model) return json({ error: 'not_configured' }, 503)

  let body: Body
  try {
    body = (await req.json()) as Body
  } catch {
    return json({ error: 'bad_json' }, 400)
  }
  const text = typeof body.text === 'string' ? body.text.trim().slice(0, MAX_TEXT) : ''
  const image = typeof body.image === 'string' && /^data:image\/(png|jpe?g|webp);base64,/.test(body.image) ? body.image : ''
  if (!text && !image) return json({ error: 'empty' }, 400)
  if (image.length > MAX_IMAGE) return json({ error: 'image_too_large' }, 413)

  const lang = LANG_NAME[body.lang ?? 'en'] ?? LANG_NAME.en
  const hints = Array.isArray(body.hints)
    ? body.hints
        .slice(0, 12)
        .map((h) => `- ${String(h.signal).slice(0, 80)}: ${(h.quotes || []).slice(0, 3).map((q) => JSON.stringify(String(q).slice(0, 120))).join(', ')}`)
        .join('\n')
    : ''

  const intro = `Answer language: ${lang}.\n${hints ? `A rule-based pre-check flagged these phrases (they may be wrong; judge for yourself):\n${hints}\n` : ''}`
  const userContent: unknown = image
    ? [
        { type: 'text', text: `${intro}The message is in this screenshot. Read it, put the text you read in extracted_text, then judge it.${text ? `\nThe user also typed: """${text}"""` : ''}` },
        { type: 'image_url', image_url: { url: image } },
      ]
    : `${intro}The message:\n"""\n${text}\n"""`

  const useModel = image ? process.env.ADAPTION_VISION_MODEL || model : model
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 45_000)
  try {
    const r = await fetch(`${BASE}/api/v1/chat/completions`, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        model: useModel,
        temperature: 0.1,
        max_tokens: 1400,
        messages: [
          { role: 'system', content: SYSTEM },
          { role: 'user', content: userContent },
        ],
      }),
    })
    if (!r.ok) {
      const detail = (await r.text()).slice(0, 300)
      console.error('adaption error', r.status, detail)
      return json({ error: 'model_error', status: r.status }, 502)
    }
    const data = (await r.json()) as { choices?: { message?: { content?: string } }[] }
    const content = data.choices?.[0]?.message?.content ?? ''
    const parsed = firstJsonObject(content)
    if (!parsed) return json({ error: 'unparseable' }, 502)
    return json({ model: useModel, report: parsed })
  } catch (e) {
    const aborted = e instanceof Error && e.name === 'AbortError'
    return json({ error: aborted ? 'timeout' : 'network' }, 504)
  } finally {
    clearTimeout(timer)
  }
}
