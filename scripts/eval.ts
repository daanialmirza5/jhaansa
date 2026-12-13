// Score Jhaansa on the held-out test set (training/data/test.jsonl).
//   npx vite-node scripts/eval.ts            offline rules only
//   npx vite-node scripts/eval.ts --model 40 also the live Adaption model on 40 rows,
//                                            through the same api/check.ts the website uses
// Writes training/eval.json.
import { readFileSync, writeFileSync } from 'node:fs'
import { hintsFor } from '../src/engine/report'
import { scan } from '../src/engine/signals'

interface Row {
  message: string
  label: 'scam' | 'safe'
}
const read = (p: string): Row[] =>
  readFileSync(p, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l))
const rows = read('training/data/test.jsonl')
// Written by hand in different words from the training templates: the harder, fairer test.
const hand = read('training/data/handwritten.jsonl')

type Pred = 'scam' | 'suspicious' | 'safe'
function score(name: string, preds: { label: Row['label']; pred: Pred }[]) {
  // "suspicious" counts as a warning: the user is told to stop and check.
  const flagged = (p: Pred) => p !== 'safe'
  const tp = preds.filter((x) => x.label === 'scam' && flagged(x.pred)).length
  const fn = preds.filter((x) => x.label === 'scam' && !flagged(x.pred)).length
  const fp = preds.filter((x) => x.label === 'safe' && flagged(x.pred)).length
  const tn = preds.filter((x) => x.label === 'safe' && !flagged(x.pred)).length
  const out = {
    name,
    n: preds.length,
    accuracy: +((tp + tn) / preds.length).toFixed(3),
    scam_caught: `${tp}/${tp + fn}`,
    genuine_wrongly_flagged: `${fp}/${fp + tn}`,
    strict_scam_verdicts: preds.filter((x) => x.label === 'scam' && x.pred === 'scam').length,
  }
  console.log(out)
  return out
}

const results: unknown[] = []
results.push(score('offline rules, template test set', rows.map((r) => ({ label: r.label, pred: scan(r.message).verdict }))))
results.push(score('offline rules, hand-written set', hand.map((r) => ({ label: r.label, pred: scan(r.message).verdict }))))

const i = process.argv.indexOf('--model')
if (i !== -1) {
  const n = Number(process.argv[i + 1] || 40)
  const { POST } = await import('../api/check')
  const preds: { label: Row['label']; pred: Pred }[] = []
  let failed = 0
  const t0 = Date.now()
  // All hand-written rows, plus n template rows (60% scam, 40% genuine).
  const sample = [...hand, ...rows.filter((r) => r.label === 'scam').slice(0, Math.ceil(n * 0.6)), ...rows.filter((r) => r.label === 'safe').slice(0, Math.floor(n * 0.4))]
  for (const r of sample) {
    const res: Response = await POST(
      new Request('http://x/api/check', { method: 'POST', body: JSON.stringify({ text: r.message, lang: 'en', hints: hintsFor(r.message) }) }),
    )
    const d = (await res.json()) as { report?: { verdict?: Pred } }
    if (!res.ok || !d.report?.verdict) {
      failed++
      continue
    }
    preds.push({ label: r.label, pred: d.report.verdict })
    process.stdout.write('.')
  }
  console.log()
  const s = score(`model ${process.env.ADAPTION_MODEL} via Adaption`, preds)
  results.push({ ...s, failed_calls: failed, avg_seconds: +((Date.now() - t0) / 1000 / sample.length).toFixed(1) })
}

writeFileSync('training/eval.json', JSON.stringify({ when: new Date().toISOString(), test_rows: rows.length, handwritten_rows: hand.length, results }, null, 2))
