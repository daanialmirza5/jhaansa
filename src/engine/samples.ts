// Example messages, written for this app in the style of real ones reported in India.
// Names, numbers, UPI ids and links are made up.

export interface Sample {
  id: string
  label: string
  from: string
  text: string
}

export const SAMPLES: Sample[] = [
  {
    id: 'arrest',
    label: '"Digital arrest" call',
    from: '+91 70913 48820',
    text: `This is Inspector Rajesh Verma, Mumbai Police Cyber Crime Branch. A parcel booked on your Aadhaar was seized by FedEx with 5 fake passports and MDMA drugs. An FIR has been registered and a non-bailable arrest warrant is issued against you. You must stay on video call for statement recording. Do not tell your family, this is a strictly confidential national security matter. To verify your funds, transfer Rs 1,85,000 to the RBI safe account today before 6 pm. Amount is fully refundable after verification.`,
  },
  {
    id: 'bijli',
    label: 'Electricity cut tonight',
    from: 'VM-PWRBIL',
    text: `Dear Consumer, your electricity power will be disconnected tonight at 9.30 pm from electricity office because your previous month bill was not updated. Please immediately contact our electricity officer 9832014577. Thank you.`,
  },
  {
    id: 'task',
    label: 'Part-time job offer',
    from: '+91 88604 21173',
    text: `Hello! I am Priya from DigitalBoost Agency. We are hiring for part-time work from home. Just like YouTube videos and get paid Rs 150 per task, earn Rs 3000-8000 daily. No experience needed. Payment same day to UPI. To start, WhatsApp "YES" to our HR. After 3 free tasks you can join VIP task with small deposit for higher commission.`,
  },
  {
    id: 'kyc',
    label: 'Bank KYC expired',
    from: 'AX-YONOKY',
    text: `Dear Customer your YONO account will be blocked today. Please update your PAN card KYC immediately by clicking the link: http://sbi-kyc-update.online/verify Thank you SBI`,
  },
  {
    id: 'refund',
    label: '"Sent by mistake"',
    from: '+91 63902 77514',
    text: `bhai maine galti se aapke number pe 5000 rupay bhej diye, mera beta hospital me hai please wapas kar do. maine aapko collect request bheji hai, bas approve kar do aur UPI pin daal do. bahut meherbani hogi 🙏`,
  },
  {
    id: 'otp',
    label: 'Real OTP message',
    from: 'JD-HDFCBK',
    text: `OTP for txn of Rs 2,340.00 at SWIGGY on HDFC Bank card ending 4417 is 482913. Valid for 10 mins. Do not share this OTP with anyone. If not you, call 18002586161.`,
  },
  {
    id: 'parcel',
    label: 'Real delivery update',
    from: 'BX-AMAZON',
    text: `Your order of "Prestige Electric Kettle 1.5L" will be delivered today by 9 PM. Delivery agent: Sunil. Share the 4-digit code only with the agent at your door. Track in the Amazon app.`,
  },
]
