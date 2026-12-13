import { describe, expect, it } from 'vitest'
import { coerceReport, offlineReport } from './report'
import { SAMPLES } from './samples'
import { marksFor, scan } from './signals'

const byId = (id: string) => SAMPLES.find((s) => s.id === id)!.text

describe('offline signal engine', () => {
  it.each(['arrest', 'bijli', 'task', 'kyc', 'refund'])('flags the %s sample as a scam', (id) => {
    expect(scan(byId(id)).verdict).toBe('scam')
  })

  it.each(['otp', 'parcel'])('leaves the real %s message alone', (id) => {
    expect(scan(byId(id)).verdict).toBe('safe')
  })

  it('names the scam type', () => {
    expect(scan(byId('arrest')).scamType).toBe('digital_arrest')
    expect(scan(byId('bijli')).scamType).toBe('electricity')
    expect(scan(byId('task')).scamType).toBe('task_job')
    expect(scan(byId('kyc')).scamType).toBe('kyc_bank')
    expect(scan(byId('refund')).scamType).toBe('upi_refund')
  })

  it('catches Hinglish and Hindi wording', () => {
    expect(scan('aapka bijli connection aaj raat band ho jayega, turant 9876543210 par call karein').verdict).not.toBe('safe')
    expect(scan('आपका खाता आज रात बंद हो जाएगा। ओटीपी बताएं।').verdict).toBe('scam')
  })

  it('reports exact spans from the message', () => {
    const text = byId('kyc')
    for (const s of scan(text).signals) for (const sp of s.spans) expect(text.slice(sp.start, sp.end)).toBe(sp.text)
  })

  it('does not panic on an ordinary chat', () => {
    expect(scan('Mummy, I will reach home by 8. Keep dinner ready please').verdict).toBe('safe')
    expect(scan('Your electricity bill of Rs 1,240 for Nov is generated. Pay by 20 Dec in the app.').verdict).not.toBe('scam')
  })
})

describe('reports', () => {
  it('builds an offline report with steps and a family alert', () => {
    const r = offlineReport(byId('arrest'), 'en')
    expect(r.source).toBe('offline')
    expect(r.verdict).toBe('scam')
    expect(r.steps.join(' ')).toContain('1930')
    expect(r.familyAlert).toContain('1930')
  })

  it('rejects malformed model output and keeps only valid fields', () => {
    expect(coerceReport({ verdict: 'maybe' }, 'm')).toBeNull()
    expect(coerceReport('nope', 'm')).toBeNull()
    const r = coerceReport(
      { verdict: 'scam', scam_type: 'weird', red_flags: [{ quote: 'pay now', why: 'x' }, { quote: '' }], what_to_do: ['a', 3] },
      'm',
    )!
    expect(r.scamType).toBe('other')
    expect(r.flags).toHaveLength(1)
    expect(r.steps).toEqual(['a'])
  })

  it('places highlight marks on the exact quoted words, case-insensitively, without overlaps', () => {
    const text = 'Pay Rs 500 now or your account will be blocked today'
    const m = marksFor(text, [
      { quote: 'pay rs 500', n: 1 },
      { quote: 'account will be blocked', n: 2 },
      { quote: 'Rs 500 now', n: 3 },
      { quote: 'not in text', n: 4 },
    ])
    expect(m.map((x) => x.n)).toEqual([1, 2])
    expect(text.slice(m[1].start, m[1].end)).toBe('account will be blocked')
  })
})

describe('toll-free and short numbers', () => {
  it('does not treat a bank toll-free number as a personal mobile number', () => {
    expect(scan('If not you, call 18002586161.').signals.map((s) => s.id)).not.toContain('callback')
  })
  it('still catches a personal mobile number in a call-back request', () => {
    expect(scan('Please call our officer 9832014577 now').signals.map((s) => s.id)).toContain('callback')
  })
})
