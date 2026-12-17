import { describe, expect, it } from 'vitest'
import { inspect, inspectHost, inspectUpi } from './links'
import { scan } from './signals'

const status = (host: string) => inspectHost(host).status

describe('links: what an address really is', () => {
  it('knows the real sites of banks, apps and government', () => {
    for (const h of ['sbi.co.in', 'onlinesbi.sbi', 'retail.onlinesbi.sbi', 'hdfcbank.com', 'netbanking.hdfcbank.com', 'incometax.gov.in', 'cybercrime.gov.in', 'amazon.in', 'jiomart.com', 'sbi.bank.in']) {
      expect(status(h), h).toBe('official')
    }
  })

  it('treats any .gov.in, .nic.in or .bank.in address as official', () => {
    expect(status('mahabhumi.gov.in')).toBe('official')
    expect(status('services.ecourts.nic.in')).toBe('official')
  })

  it('catches look-alikes that borrow a brand name', () => {
    for (const h of ['sbi-kyc-update.xyz', 'onlinesbi-verify.com', 'hdfcbank-netbanking.in', 'sbikyc.online', 'paytm-refund.co', 'incometax-refund.org', 'sbi.co.in.kyc-check.top', 'indiapost-parcel.com', 'onlines8i.com']) {
      expect(status(h), h).toBe('lookalike')
    }
    expect(inspectHost('sbi-kyc-update.xyz').note).toContain('sbi.co.in')
  })

  it('catches typo-squats', () => {
    expect(status('flipkrat.com')).toBe('lookalike')
    expect(status('phonepay.com')).toBe('lookalike')
    expect(status('amaz0n.in')).toBe('lookalike')
  })

  it('catches letters from another alphabet, bare IPs and short links', () => {
    expect(status('xn--sbi-xqa.com')).toBe('lookalike')
    expect(status('103.21.44.9')).toBe('risky')
    expect(status('bit.ly')).toBe('hidden')
  })

  it('does not mistake ordinary words for banks', () => {
    for (const h of ['taxis.com', 'trainer.com', 'bobby.com', 'jiosaavn.com', 'zomato.com', 'example.com']) {
      expect(status(h), h).not.toBe('lookalike')
    }
  })
})

describe('UPI IDs', () => {
  it('flags UPI IDs named after a bank or an office', () => {
    expect(inspectUpi('sbi.refund@ybl').status).toBe('lookalike')
    expect(inspectUpi('cyberpolice.help@okaxis').status).toBe('lookalike')
    expect(inspectUpi('electricity.bill@paytm').status).toBe('lookalike')
  })

  it('leaves personal UPI IDs as unverified, not fake', () => {
    expect(inspectUpi('ramesh.kumar92@okicici').status).toBe('unknown')
  })
})

describe('inspect(): everything in one message', () => {
  const msg =
    'Dear customer your SBI account will be blocked today. Update KYC at https://sbi-kyc-update.xyz/login or pay Rs 10 to sbi.refund@ybl. ' +
    'Call officer +92 301 4567890. Email: support@gmail.com. Helpline 1930.'

  it('finds the link, the UPI ID, the numbers and the email, in reading order', () => {
    const ev = inspect(msg)
    expect(ev.map((e) => e.kind)).toEqual(['link', 'upi', 'phone', 'email', 'phone'])
    expect(ev.find((e) => e.kind === 'link')!.status).toBe('lookalike')
    expect(ev.find((e) => e.kind === 'upi')!.status).toBe('lookalike')
    const phones = ev.filter((e) => e.kind === 'phone')
    expect(phones[0].status).toBe('foreign')
    expect(phones[0].note).toContain('Pakistan')
    expect(phones[1].status).toBe('helpline')
  })

  it('every finding points at the exact text in the message', () => {
    for (const e of inspect(msg)) expect(msg.slice(e.start, e.end)).toBe(e.text)
  })

  it('does not read money as a phone number', () => {
    expect(inspect('Pay Rs 1,85,000 now or 2500000 later').filter((e) => e.kind === 'phone')).toHaveLength(0)
  })

  it('reads Indian mobiles in any common format', () => {
    for (const n of ['98765 43210', '+91 98765 43210', '09876543210', '+91-9876543210']) {
      expect(inspect(`call ${n} now`)[0]?.status, n).toBe('indian')
    }
  })
})

describe('signals from the inspector', () => {
  it('a look-alike link alone is a warning, with a fake officer it is a scam', () => {
    expect(scan('Check your reward at sbi-rewards-points.xyz').verdict).not.toBe('safe')
    expect(scan('SBI: your account is blocked. Update KYC at sbi-kyc-update.xyz within 24 hours').verdict).toBe('scam')
  })

  it('a foreign number alone does not raise an alarm', () => {
    expect(scan('Hi beta, I reached Dubai. My new number is +971 50 123 4567').verdict).toBe('safe')
  })

  it('a genuine bank SMS with the real site stays safe', () => {
    expect(scan('Your a/c XX1234 is credited with Rs 5,000 on 12-12-26. Details at sbi.co.in. - SBI').verdict).toBe('safe')
  })
})
