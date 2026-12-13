"""Build the seed dataset Jhaansa's model is trained on with Adaption AutoScientist.

Each row is a prompt (a message someone received) and a completion (the JSON
verdict we want back). Messages are generated from hand-written templates of
scams reported in India, plus ordinary messages that look similar but are
genuine, so the model learns not to cry wolf. Every name, number, UPI id and
link is made up.

Usage:
    python training/make_dataset.py          # writes training/data/*.jsonl
"""

from __future__ import annotations

import json
import random
from pathlib import Path

OUT = Path(__file__).parent / "data"
R = random.Random(20261213)

NAMES = ["Rajesh Verma", "Sunil Yadav", "Anita Sharma", "Vikram Singh", "Pooja Mehta", "Arjun Nair", "Kavita Joshi", "Imran Khan", "Deepak Patil", "Neha Gupta"]
CITIES = ["Mumbai", "Delhi", "Bengaluru", "Hyderabad", "Pune", "Kolkata", "Lucknow", "Jaipur"]
BANKS = ["SBI", "HDFC Bank", "ICICI Bank", "Axis Bank", "Bank of Baroda", "PNB", "Kotak Bank"]
DISCOMS = ["MSEDCL", "BSES", "Tata Power", "electricity board", "bijli vibhag"]
COURIERS = ["FedEx", "DHL", "Blue Dart", "India Post"]
SHOPS = ["Swiggy", "Zomato", "Amazon", "Flipkart", "BigBasket", "Myntra", "Zepto"]
APPS = ["Amazon", "Flipkart", "Meesho", "Myntra"]
TLDS = ["online", "xyz", "top", "site", "live", "click", "info"]


def mobile() -> str:
    return f"{R.choice('6789')}{R.randint(100000000, 999999999)}"


def amount(lo: int, hi: int) -> str:
    n = R.randrange(lo, hi, 50 if hi < 20000 else 500)
    s = str(n)
    if n >= 100000:
        return f"{s[:-5]},{s[-5:-3]},{s[-3:]}"
    if n >= 1000:
        return f"{s[:-3]},{s[-3:]}"
    return s


def upi() -> str:
    return f"{R.choice(['help', 'refund', 'support', 'verify', 'pay'])}{R.randint(10, 999)}@{R.choice(['ybl', 'okaxis', 'paytm', 'ibl'])}"


def link(word: str) -> str:
    return f"http://{word}-{R.choice(['update', 'verify', 'secure', 'portal', 'claim'])}.{R.choice(TLDS)}/{R.choice(['kyc', 'login', 'pay', 'form', 'v'])}"


def short() -> str:
    return f"https://{R.choice(['bit.ly', 'tinyurl.com', 'cutt.ly', 'rb.gy'])}/{''.join(R.choice('abcdefghjkmnpqrstuvwxyz23456789') for _ in range(6))}"


# Each template returns (message, quotes-with-reasons). Quotes must appear verbatim in the message.
WHY = {
    "threat": "It threatens you with a deadline so you act before you think; real offices give written notice.",
    "police": "Police, CBI or customs never question or arrest anyone over a phone or video call, or ask for money to close a case.",
    "pay": "It asks you to send money to fix, release or claim something, which is the core of almost every scam.",
    "secret": "No real bank or office ever asks for your OTP, UPI PIN, CVV or KYC through a message link.",
    "link": "The link is not the official website; look-alike and short links hide where they go.",
    "apk": "An app file sent in a message can read your OTPs and take over your phone.",
    "callback": "It asks you to call a personal mobile number instead of an official helpline.",
    "prize": "You cannot win a prize or lottery you never entered.",
    "job": "Easy money for liking videos or rating products is how task scams start.",
    "isolate": "Being told to keep it secret or stay on the call is meant to keep you alone and scared.",
    "refund": "A 'sent by mistake' story with a collect request takes money out of your account, not in.",
    "deposit": "Paying a deposit to unlock earnings means the 'job' is a trap.",
}


def s_arrest():
    n, c, a = R.choice(NAMES), R.choice(CITIES), amount(50000, 900000)
    agency = R.choice([f"{c} Police Cyber Crime Branch", "CBI", "Narcotics Control Bureau", "Customs Department"])
    courier = R.choice(COURIERS)
    msg = R.choice([
        f"This is Inspector {n} from {agency}. A parcel in your name with illegal drugs was seized by {courier}. An FIR has been registered against you. You must stay on video call for statement recording. Do not tell your family. To prove your innocence transfer Rs {a} to the verification account today.",
        f"Your Aadhaar number is linked to a money laundering case. Officer {n}, {agency}. An arrest warrant is issued. Stay on video call and do not tell anyone. Transfer Rs {a} for fund verification, it is fully refundable.",
        f"Aapke Aadhaar par ek parcel pakda gaya hai jisme drugs hai. Main {agency} se {n} bol raha hoon. Aap par FIR has been registered. Kisi ko mat batana aur video call par rahiye. Rs {a} verification ke liye transfer karo.",
    ])
    quotes = []
    for q, k in [("FIR has been registered", "police"), ("arrest warrant is issued", "police"), ("stay on video call", "isolate"), ("Stay on video call", "isolate"), ("video call par rahiye", "isolate"), ("Do not tell your family", "isolate"), ("do not tell anyone", "isolate"), ("Kisi ko mat batana", "isolate"), (f"transfer Rs {a}", "pay"), (f"Transfer Rs {a}", "pay"), (f"Rs {a} verification ke liye transfer karo", "pay")]:
        if q in msg and all(q not in x[0] and x[0] not in q for x in quotes):
            quotes.append((q, k))
    return msg, quotes, "digital_arrest", "Someone pretending to be police or a government agency is scaring you into paying."


def s_bijli():
    d, num, t = R.choice(DISCOMS), mobile(), R.choice(["9.30 pm", "10 pm", "8.30 pm", "9 pm"])
    msg = R.choice([
        f"Dear Consumer, your electricity power will be disconnected tonight at {t} from {d} office because your previous month bill was not updated. Please immediately contact our electricity officer {num}. Thank you.",
        f"Dear customer your electricity connection will be cut tonight at {t}. Bill not updated. Call officer {num} immediately.",
        f"Priya grahak, aapka bijli connection aaj raat {t} band ho jayega kyunki pichhla bill update nahi hua. Turant {num} par call karein.",
    ])
    quotes = [(q, k) for q, k in [("will be disconnected tonight", "threat"), ("will be cut tonight", "threat"), (f"aaj raat {t} band ho jayega", "threat"), (num, "callback")] if q in msg]
    return msg, quotes, "electricity", "A fake disconnection warning pushing you to call a private number, where they will ask for payment or a remote-access app."


def s_kyc():
    b = R.choice(BANKS)
    l = R.choice([link(b.split()[0].lower() + "-kyc"), short()])
    msg = R.choice([
        f"Dear Customer your {b} account will be blocked today. Please update your PAN card KYC immediately by clicking the link: {l}",
        f"{b}: Your KYC has expired. Account will be suspended within 24 hours. Update KYC now {l}",
        f"Dear {b} user, aapka account aaj band ho jayega. KYC update karne ke liye link par click karein {l}",
    ])
    quotes = [(q, k) for q, k in [("account will be blocked today", "threat"), ("will be suspended within 24 hours", "threat"), ("aapka account aaj band ho jayega", "threat"), ("update your PAN card KYC", "secret"), ("Update KYC now", "secret"), ("KYC update karne ke liye", "secret"), (l, "link")] if q in msg]
    return msg, quotes, "kyc_bank", "A fake bank warning that sends you to a look-alike site to steal your login, card or OTP."


def s_task():
    n, lo, hi, per = R.choice(NAMES).split()[0], amount(2000, 4000), amount(5000, 12000), amount(50, 300)
    msg = R.choice([
        f"Hello! I am {n} from a digital marketing agency. We are hiring for part-time work from home. Just like YouTube videos and get paid Rs {per} per task. Earn Rs {lo}-{hi} daily. After 3 free tasks join VIP task with small deposit for higher commission.",
        f"Part time job offer: rate hotels on Google and earn Rs {lo} daily. No experience. For prepaid task you must deposit Rs {per} first, returned with 30% profit.",
        f"Ghar baithe kamao Rs {lo} roz! Bas YouTube videos like karo. Joining ke liye Rs {per} registration fee bhejo {upi()}",
    ])
    quotes = [(q, k) for q, k in [("part-time work from home", "job"), ("Part time job offer", "job"), ("Ghar baithe kamao", "job"), ("like YouTube videos", "job"), ("rate hotels on Google", "job"), ("join VIP task with small deposit", "deposit"), (f"you must deposit Rs {per} first", "deposit"), (f"Rs {per} registration fee bhejo", "deposit")] if q in msg]
    return msg, quotes, "task_job", "A task scam: small payouts first, then you are asked to deposit money that you never get back."


def s_refund():
    a, u = amount(2000, 25000), upi()
    msg = R.choice([
        f"bhai maine galti se aapke number pe {a} rupay bhej diye, please wapas kar do. Maine collect request bheji hai, bas approve kar do aur UPI pin daal do.",
        f"Sir I sent Rs {a} to you by mistake. Kindly return it. I have sent a collect request from {u}, please approve the request and enter PIN.",
        f"Your refund of Rs {a} is pending. To receive the refund approve the collect request and enter your UPI PIN.",
    ])
    quotes = [(q, k) for q, k in [("galti se", "refund"), ("by mistake", "refund"), ("approve kar do aur UPI pin daal do", "secret"), ("approve the request and enter PIN", "secret"), ("approve the collect request and enter your UPI PIN", "secret"), (f"refund of Rs {a} is pending", "refund")] if q in msg]
    return msg, quotes, "upi_refund", "A collect request dressed up as a refund; entering your PIN sends money to them."


def s_parcel():
    c, a, l = R.choice(COURIERS), amount(25, 500), R.choice([short(), link("parcel")])
    msg = R.choice([
        f"{c}: Your package could not be delivered due to incomplete address. Pay Rs {a} redelivery charge within 12 hours or it will be returned: {l}",
        f"Customs duty of Rs {amount(2000, 30000)} pending for your international parcel. Pay immediately to release the shipment: {l}",
    ])
    quotes = [(q, k) for q, k in [(f"Pay Rs {a} redelivery charge within 12 hours", "pay"), ("Pay immediately to release the shipment", "pay"), (l, "link")] if q in msg]
    return msg, quotes, "courier_customs", "A fake delivery or customs fee meant to take your card details or money."


def s_prize():
    a, l = amount(25000, 2500000), R.choice([short(), link("kbc-lottery")])
    msg = R.choice([
        f"Congratulations! You have won Rs {a} in the KBC lucky draw. To claim your prize pay Rs {amount(5000, 15000)} processing fee and WhatsApp {mobile()}.",
        f"Dear customer you have won a free iPhone in our anniversary lucky draw. Claim your gift here {l} before midnight.",
    ])
    quotes = [(q, k) for q, k in [(f"You have won Rs {a}", "prize"), ("you have won a free iPhone", "prize"), ("processing fee", "pay"), (l, "link")] if q in msg]
    return msg, quotes, "lottery_prize", "A fake prize: you are asked to pay a fee or share details to claim something you never won."


def s_apk():
    b = R.choice(BANKS)
    msg = R.choice([
        f"Your {b} reward points worth Rs {amount(3000, 9000)} expire today. Download the {b.split()[0]} Rewards.apk to redeem now.",
        f"Customer care: to fix your UPI issue please install AnyDesk and share the 9 digit code with our executive.",
    ])
    quotes = [(q, k) for q, k in [("Rewards.apk", "apk"), ("install AnyDesk", "apk"), ("share the 9 digit code with our executive", "secret")] if q in msg]
    return msg, quotes, "kyc_bank" if "reward" in msg else "other", "It wants you to install an app that can read your messages or control your phone."


SCAMS = [s_arrest, s_bijli, s_kyc, s_task, s_refund, s_parcel, s_prize, s_apk]


def g_otp():
    b, a, s = R.choice(BANKS), amount(100, 9000), R.choice(SHOPS)
    return R.choice([
        f"OTP for txn of Rs {a}.00 at {s} on {b} card ending {R.randint(1000, 9999)} is {R.randint(100000, 999999)}. Valid for 10 mins. Do not share this OTP with anyone.",
        f"{R.randint(100000, 999999)} is your OTP to log in to {s}. Do not share it with anyone. {s} never calls to ask for OTP.",
    ]), "An ordinary one-time password you asked for. Use it only on the app you are logging into, and never read it out to a caller."


def g_debit():
    b, a = R.choice(BANKS), amount(100, 20000)
    return f"Rs {a}.00 debited from A/c XX{R.randint(1000, 9999)} on {R.randint(1, 28)}-12-26 to {R.choice(SHOPS)}. Avl Bal Rs {amount(2000, 90000)}. Not you? Call the number on the back of your card. -{b}", "A normal debit alert from your bank. If you did not make this payment, call the number on your card or in the bank's app."


def g_delivery():
    s = R.choice(APPS)
    return f"Your order from {s} will be delivered today by {R.choice(['7 PM', '9 PM', '6 PM'])}. Share the 4-digit code only with the delivery agent at your door. Track in the {s} app.", "A normal delivery update. The code is meant for the delivery person at your door only."


def g_bill():
    d = R.choice(["MSEDCL", "Tata Power", "BSES", "Adani Electricity"])
    return f"Dear consumer, your {d} bill of Rs {amount(400, 4000)} for Nov is generated. Due date {R.randint(10, 28)}-12-26. Pay on the official {d} app or website.", "A normal bill notice that points you to the official app, with a due date weeks away and no threat."


def g_family():
    return R.choice([
        "Mummy I will reach home by 8, keep dinner ready please",
        "Bhai kal cricket khelne chal raha hai? 7 baje ground pe milte hai",
        "Meeting moved to 3 pm tomorrow, same link as last week",
        "Happy birthday Neha! Party kab de rahi ho",
    ]), "An ordinary personal message with nothing asking for money, codes or urgency."


def g_salary():
    return f"Dear Employee, salary for Nov 2026 has been credited to your account. Payslip is available on the HR portal. - Payroll Team", "A routine salary note with no request for money, codes or links."


GENUINE = [g_otp, g_debit, g_delivery, g_bill, g_family, g_salary]

STEPS_SCAM = [
    "Do not pay, do not share any OTP or PIN, and do not open the link.",
    "If you already paid or shared details, call 1930 immediately.",
    "Report the number on Chakshu at sancharsaathi.gov.in and the fraud at cybercrime.gov.in.",
]
STEPS_SAFE = ["Nothing to do. As always, never share an OTP or PIN with anyone who calls or messages you."]

PROMPT = "You are Jhaansa, a scam checker for people in India. Judge this message and reply with JSON only.\n\nMessage:\n\"\"\"\n{msg}\n\"\"\""


def scam_row():
    msg, quotes, kind, summary = R.choice(SCAMS)()
    assert all(q in msg for q, _ in quotes), (msg, quotes)
    out = {
        "verdict": "scam",
        "scam_type": kind,
        "confidence": "high" if len(quotes) >= 3 else "medium",
        "summary": summary,
        "red_flags": [{"quote": q, "why": WHY[k]} for q, k in quotes[:5]],
        "what_to_do": STEPS_SCAM,
    }
    return msg, out


def genuine_row():
    msg, summary = R.choice(GENUINE)()
    out = {"verdict": "safe", "scam_type": "none", "confidence": "high", "summary": summary, "red_flags": [], "what_to_do": STEPS_SAFE}
    return msg, out


def main(n: int = 2400, test: int = 120) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    seen: set[str] = set()
    rows = []
    while len(rows) < n + test:
        msg, out = scam_row() if R.random() < 0.6 else genuine_row()
        if msg in seen:
            continue
        seen.add(msg)
        rows.append({"prompt": PROMPT.format(msg=msg), "completion": json.dumps(out, ensure_ascii=False), "message": msg, "label": out["verdict"]})
    R.shuffle(rows)
    for name, part in [("train", rows[:n]), ("test", rows[n:])]:
        with open(OUT / f"{name}.jsonl", "w", encoding="utf-8") as f:
            for r in part:
                f.write(json.dumps(r, ensure_ascii=False) + "\n")
        scams = sum(r["label"] == "scam" for r in part)
        print(f"{name}: {len(part)} rows ({scams} scam, {len(part) - scams} genuine)")


if __name__ == "__main__":
    main()
