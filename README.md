# Jhaansa (झांसा)

**Check a message before it costs you.** Paste a suspicious SMS, WhatsApp message or email, or upload a screenshot. Jhaansa tells you if it is a scam, marks the exact words that give it away, and tells you what to do next: call 1930, report the number on Chakshu, and warn your family with a ready-made WhatsApp message.

**Live:** https://jhaansa.vercel.app
**Demo video (2:55):** https://drive.google.com/file/d/1iZhjV8ff5mOu_OkoxGlwM5_grJrZrf28/view?usp=sharing

Built solo by Daanial Baig for **Rack It Up 2026**, theme **AI for Everyday India**, in the 48-hour window (11–13 Dec 2026).

![Jhaansa checking a fake "digital arrest" message: the giveaway words are highlighted on the message, each linked to its explanation, with a scam stamp and a 97/100 risk score](docs/screenshot.jpg)

## New since the hack (semi-final, 17 Dec 2026)

Jhaansa is in the Rack It Up semi-finals (top 10, AI for Everyday India). Since the 48-hour build it is easier to reach, harder to fool and more useful after a scam:

| Added | What it does |
|---|---|
| **Link, UPI ID and number inspector** (`src/engine/links.ts`) | Checks every link, UPI ID, email and phone number in the message, on the device. It knows the real domains of 35 banks, payment apps, couriers, telecoms and government offices. It flags look-alikes (`sbi-kyc-update.xyz`, `onlines8i.com`, typo-squats like `flipkrat.com`, letters from other alphabets), short links that hide where they go, UPI IDs named after a bank or "police", and foreign numbers posing as Indian officials. Every finding names the real address. |
| **Installable app + share target** | Install Jhaansa from the browser. On Android it appears in the share menu: share a message from WhatsApp or SMS and it is checked straight away (`public/manifest.webmanifest`, `share_target`). |
| **Works offline** | A service worker (`public/sw.js`) keeps the app on the phone, so the on-device check opens and answers with no internet. An offline bar says so. |
| **Read aloud** | Reads the verdict and the steps in English, Hindi or Marathi, for parents and grandparents who find long text hard. |
| **Complaint pack** | Fills in what 1930 and cybercrime.gov.in ask for: scam type, time, sender, every number, link and UPI ID (with what each one is), and the exact message. You add the amount and UTR, copy it, and file. |

Bugs fixed:
- **SBI's real website was flagged as a suspicious link.** The keyword rule read "sbi" + ".co" in `sbi.co.in` as a cheap web address. The inspector now clears links it knows are official.
- **The same link could be explained twice** (as "suspicious link" and as "pretends to be SBI"). Only the more specific explanation is kept.

![A fake SBI KYC message shared into Jhaansa: scam verdict at 99/100, and the new "What's inside this message" panel showing the look-alike link, the SBI-named UPI ID and the +92 Pakistan number](docs/semifinal-result.jpg)

Measured on a **new hand-written test set** (32 messages, written on 17 Dec for the semi-final and never used to tune the rules), see the table under Results.

## Who it is for

The people who get these messages and are not sure: parents, grandparents, first-time UPI users, students looking for part-time work. In 2024 Indians reported 36.4 lakh financial fraud incidents and lost ₹22,845 crore, three times the 2023 loss (Ministry of Home Affairs, in Parliament, July 2025). Most of it starts with one message: a fake "digital arrest" by police, a KYC or account-block warning, an electricity disconnection notice, a part-time "task" job, a "sent by mistake" UPI refund.

Existing tools either block numbers after many people report them (Truecaller, Chakshu) or explain scams in general (awareness posts). Neither answers the question a scared person has right now: *is this message, the one in front of me, a con, and what exactly do I do?*

## What it does

1. **Paste or upload.** Text in English, Hinglish, Hindi or Marathi, or a screenshot.
2. **Instant offline check.** 12 rule families (threats and deadlines, fake authority, payment requests, OTP/PIN/KYC requests, look-alike and short links, APKs and screen-sharing apps, call-back numbers, prizes, task jobs, secrecy, "sent by mistake") run in the browser in milliseconds. Nothing leaves the phone for this step.
3. **AI check through Adaption.** The message, plus what the rules found, goes to a model served by [Adaption](https://adaptionlabs.ai). It returns a structured verdict: scam / suspicious / safe, the scam type, the exact giveaway quotes, why each is a warning sign, steps to take, and a family alert, written in the language the user picked. Screenshots are read by a vision model in the same call.
4. **The answer, on the message itself.** The giveaway phrases are highlighted in the message, and on wide screens a line runs from each one to its explanation, like labels on an exhibit. A verdict stamp says it plainly (*Jhaansa / धोखा है*, *Savdhaan*, or *Theek hai*) next to a 0–100 risk score.
5. **The con, in four moves.** Every flag is tagged with the move it belongs to: **Bait** (fake officer, bank, prize, job), **Pressure** (deadline, threat), **Isolate** (stay on the call, tell no one), **Ask** (pay, OTP, link, app). Seeing the pattern helps people catch the next scam on their own.
6. **Act.** Call 1930, open Chakshu and cybercrime.gov.in, or send the warning to the family WhatsApp group in one tap.

If the AI is slow or unavailable, the offline result stays on screen, so the app always answers.

## How Adaption is used

| Where | What |
|---|---|
| Live app (`api/check.ts`) | Every check calls Adaption's OpenAI-compatible `POST /api/v1/chat/completions` with a scam-analysis system prompt, the rule-engine hints and the message or screenshot. The key stays on the server. |
| Training (`training/`) | `make_dataset.py` builds 2,400 labelled prompt/completion pairs (scams in 8 families and genuine look-alikes: OTPs, debit alerts, bills, deliveries) in English, Hinglish and Hindi. `adaption_train.py` uploads it and runs **AutoScientist** to fine-tune a small model (Qwen3.5-4B) for this exact task. |
| Evaluation (`scripts/eval.ts`) | Scores the offline rules and the live Adaption model on a held-out set and a hand-written set, through the same `api/check.ts` the website uses. Results go to `training/eval.json`. |

## Results so far

From `training/eval.json`, run on 13 Dec 2026. The live AI check uses `gemma-4-31b-it` served by Adaption, for text and screenshots.

| Checker | Test set | Accuracy | Scams caught | Genuine wrongly flagged |
|---|---|---|---|---|
| Offline rules | 120 template messages | 100% | 90/90 | 0/30 |
| Offline rules | 24 hand-written messages | 87.5% | 13/14 | 2/10 |
| Gemma 4 31B via Adaption | 24 hand-written + 40 template messages | 100% | 38/38 | 0/26 |

**Semi-final, 17 Dec 2026**, on hand-written set 2 (`training/data/handwritten-v2.jsonl`: 19 scams, 13 genuine look-alikes such as bank credits, OTPs, bills and a relative's foreign number; results in `training/eval-set2.json`):

| Checker | Scams caught | Firm "scam" verdicts | Genuine wrongly flagged |
|---|---|---|---|
| Offline rules, before the inspector | 19/19 | 5/19 | 0/13 |
| Offline rules, with the inspector | 19/19 | **13/19** | 0/13 |
| Gemma 4 31B via Adaption, through the deployed site | 19/19 | 19/19 | 1/13 (0 failed calls, 2.7 s a check) |

The inspector does not change what gets a warning on this set; it turns 8 vague "suspicious" answers into clear "this is a scam" answers, each with the reason (the real website, the fake UPI ID, the foreign number). The template set comes from the same generator as the training data, so it flatters the rules; the hand-written sets use different wording and are the fairer numbers. The model got right all three hand-written messages the rules missed (a stock-tips scam, plus genuine Ola and Flipkart messages the rules flagged), with 0 failed calls at about 4 seconds a check.

We also compared Qwen 3.8 27B on the hand-written set: it was right on every call that returned, but 7 of 24 calls failed, so Gemma 4 31B is the live model.

**AutoScientist fine-tuning:** run `d131a9d1` trained Qwen3.5-4B on the 2,400 labelled messages and **succeeded after 2 iterations with a best win rate of 88.1%**, against a target of 70%. The run details are in `training/run.json`.

## Tech

- React 19 + TypeScript + Vite, plain CSS (Anek Devanagari and Mukta, both made for Indian scripts)
- Vercel (static site + one serverless function)
- Adaption: hosted inference API, AutoScientist fine-tuning, Python SDK
- Vitest: 31 tests (rule engine and the link / UPI / number inspector)
- Installable PWA: web app manifest with a share target, service worker for offline use
- Web Speech API for Read aloud (no audio leaves the phone)

```
browser ──► offline rules (src/engine/signals.ts) ──► instant verdict
   │
   └──► /api/check (Vercel) ──► Adaption chat completions ──► JSON verdict ──► validated (report.ts) ──► highlighted message + steps
```

## Project structure

```
api/check.ts          Vercel function: calls Adaption, returns the JSON verdict
src/engine/           offline rule engine (signals.ts), link / UPI / number inspector (links.ts),
                      the four moves (playbook.ts), report building and validation (report.ts), samples, tests
src/components/       the checker, evidence panel, read aloud and complaint pack (Extras.tsx),
                      the self-playing demo phone, stamp, leader lines, page sections
public/               app manifest (share target), service worker, app icons
training/             dataset generator, labelled data, AutoScientist scripts, eval results
scripts/eval.ts       scores the rules and the live model
docs/                 screenshot
```

## Run it

```bash
npm install
cp .env.example .env.local   # add ADAPTION_API_KEY and ADAPTION_MODEL to use the AI check
npm run dev                  # http://localhost:5173 ; /api/check works locally too
npm test                     # rule-engine tests
npx vite-node scripts/eval.ts              # score the offline rules -> training/eval-offline.json
npx vite-node scripts/eval.ts --model 20   # score rules + model     -> training/eval.json
JHAANSA_URL=https://jhaansa.vercel.app npx vite-node scripts/eval.ts --set2   # set 2 through the live site
```

Training:

```bash
pip install "adaption>=0.16"
python training/make_dataset.py
python training/adaption_train.py models   # pick a hosted model for ADAPTION_MODEL
python training/adaption_train.py train    # upload + start AutoScientist
python training/adaption_train.py status
```

## Privacy

Messages are not stored. The offline check never leaves the device. The AI check sends the message to Adaption only to produce the answer.

## Limits

- Jhaansa can be wrong. It says so on every result and always points to the official app or helpline when money is involved.
- The training data is synthetic (template-generated from scam patterns reported in India). All names, numbers, UPI ids and links in it are made up.
- Marathi output relies on the model; the offline explanations are in English and Hindi.
- The inspector knows 35 brands and offices. A site it does not know is shown as "Unverified", never as safe.
- Read aloud uses the voices installed on the phone; some phones have no Marathi voice and read it with a Hindi one.

## Next

- Serve the AutoScientist-trained Qwen3.5-4B for the AI check: smaller, faster and cheaper per message
- A WhatsApp bot: forward a message, get the verdict back
- Grow the inspector's list of official domains and check new links against public phishing lists
- Let users report new scam wording so the dataset keeps up

## Author

Daanial Baig ([@daanialmirza5](https://github.com/daanialmirza5))

## License

MIT
