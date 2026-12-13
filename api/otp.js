import admin from 'firebase-admin'
import nodemailer from 'nodemailer'
import { createHash, randomInt } from 'node:crypto'

if (!admin.apps.length) admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT || '{}')) })
const db = admin.firestore()
const hash = (uid, code) => createHash('sha256').update(`${uid}:${code}:${process.env.OTP_SECRET || 'arena'}`).digest('hex')
const port = Number(process.env.SMTP_PORT || 465)
const mailer = () => nodemailer.createTransport({ host: process.env.SMTP_HOST, port, secure: port === 465, auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } })

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only.' })
  try {
    const user = await admin.auth().verifyIdToken((req.headers.authorization || '').replace('Bearer ', ''))
    if (!user.email) return res.status(400).json({ error: 'This account has no email.' })
    const { action, purpose, code } = req.body || {}
    if (!['signup', 'wallet'].includes(purpose)) return res.status(400).json({ error: 'Bad request.' })
    const ref = db.collection('otp').doc(user.uid)
    const d = (await ref.get()).data() || {}
    if (action === 'send') {
      if (d.sentAt && Date.now() - d.sentAt < 60000) return res.status(429).json({ error: 'Please wait a minute before asking for a new code.' })
      const c = String(randomInt(100000, 1000000))
      await ref.set({ hash: hash(user.uid, c), purpose, exp: Date.now() + 600000, tries: 0, sentAt: Date.now() })
      await mailer().sendMail({
        from: process.env.MAIL_FROM || process.env.SMTP_USER, to: user.email, subject: 'Your Arena BD code',
        text: `Your Arena BD verification code is ${c}. It expires in 10 minutes. If you did not ask for it, ignore this email.`,
      })
      return res.json({ ok: true })
    }
    if (action === 'verify') {
      if (!d.hash || d.purpose !== purpose || Date.now() > d.exp) return res.status(400).json({ error: 'The code expired. Request a new one.' })
      if (d.tries >= 5) return res.status(429).json({ error: 'Too many wrong tries. Request a new code.' })
      if (hash(user.uid, String(code || '').trim()) !== d.hash) { await ref.update({ tries: d.tries + 1 }); return res.status(400).json({ error: 'Wrong code.' }) }
      if (purpose === 'signup') await admin.auth().updateUser(user.uid, { emailVerified: true })
      else await db.collection('users').doc(user.uid).update({ otpUntil: Date.now() + 600000 })
      await ref.delete()
      return res.json({ ok: true })
    }
    return res.status(400).json({ error: 'Bad request.' })
  } catch (e) {
    console.error(e)
    return res.status(500).json({ error: 'Could not complete the request. Check the server settings.' })
  }
}
