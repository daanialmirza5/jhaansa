import type { SignalId } from './signals'

// Almost every phone scam runs the same four moves. Showing which moves a
// message makes teaches people to spot the next one on their own.
export type Stage = 'bait' | 'pressure' | 'isolate' | 'ask'

export const STAGES: { id: Stage; name: string; hi: string; line: string; example: string }[] = [
  {
    id: 'bait',
    name: 'Bait',
    hi: 'चारा',
    line: 'A reason to trust or want something: an officer, your bank, a prize, a job, a refund.',
    example: '"This is Inspector Verma, Mumbai Police"',
  },
  {
    id: 'pressure',
    name: 'Pressure',
    hi: 'दबाव',
    line: 'A deadline or a threat, so you act before you think.',
    example: '"Your power will be cut tonight at 9.30"',
  },
  {
    id: 'isolate',
    name: 'Isolate',
    hi: 'अकेला',
    line: 'Keep you alone: stay on the call, tell no one, it is confidential.',
    example: '"Do not tell your family"',
  },
  {
    id: 'ask',
    name: 'Ask',
    hi: 'मांग',
    line: 'The point of it all: pay, share an OTP or PIN, open a link, install an app.',
    example: '"Transfer Rs 1,85,000 for verification"',
  },
]

export const STAGE_OF: Record<SignalId, Stage> = {
  authority: 'bait',
  prize: 'bait',
  job: 'bait',
  refund: 'bait',
  impostor: 'bait',
  foreign: 'bait',
  threat: 'pressure',
  isolation: 'isolate',
  remote: 'ask',
  payment: 'ask',
  secret: 'ask',
  link: 'ask',
  apk: 'ask',
  callback: 'ask',
}

export const isStage = (s: unknown): s is Stage => s === 'bait' || s === 'pressure' || s === 'isolate' || s === 'ask'
