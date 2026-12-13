import { useEffect, useRef, useState } from 'react'
import { addDoc, collection, doc, onSnapshot, query, serverTimestamp, where, writeBatch } from 'firebase/firestore'
import { auth, db } from './firebase'
import { useT } from './i18n'
import { Ic, Copy, Field, Submit } from './ui'
import { useBusy } from './lib'
import EmailOtp from './EmailOtp'

const BAL = [['dep', 'deposit', 'wallet'], ['win', 'winning', 'trophy'], ['bonus', 'bonus', 'gift'], ['locked', 'locked', 'lock']]
const PLUS = ['deposit', 'prize', 'refund', 'bonus']
const ICON = { deposit: 'circle-arrow-down', withdraw: 'circle-arrow-up', entry: 'gamepad', prize: 'trophy', refund: 'rotate-left', bonus: 'gift' }

export default function Wallet({ me, cfg }) {
  const { t } = useT()
  const [mode, setMode] = useState('deposit')
  const [f, setF] = useState({ method: 'bkash', number: '', trx: '', amount: '' })
  const [pay, setPay] = useState([])
  const [tx, setTx] = useState([])
  const [busy, wrap] = useBusy()
  const [otp, setOtp] = useState(false)
  const fresh = useRef(0)

  useEffect(() => {
    const mine = (c, set) => onSnapshot(query(collection(db, c), where('uid', '==', me.id)), s => set(s.docs.map(d => ({ id: d.id, ...d.data() }))))
    const off = [mine('payments', setPay), mine('tx', setTx)]
    return () => off.forEach(o => o())
  }, [me.id])

  const set = k => e => setF({ ...f, [k]: e.target.value })
  const go = wrap(async () => {
    const amt = Number(f.amount)
    if (mode === 'deposit') {
      await addDoc(collection(db, 'payments'), { uid: me.id, type: 'deposit', method: f.method, trx: f.trx.trim(), amount: amt, status: 'pending', createdAt: serverTimestamp() })
    } else {
      const day = new Date().setHours(0, 0, 0, 0)
      const today = pay.filter(p => p.type === 'withdraw' && p.status !== 'rejected' && (p.createdAt?.toMillis() || 0) >= day).reduce((s, p) => s + p.amount, 0)
      const age = Date.now() - (me.createdAt?.toMillis() || Date.now())
      if (amt < 100 || today + amt > 10000) throw new Error(t('minMax'))
      if (amt > me.win) throw new Error(t('needWin'))
      if (!me.wCount && (me.completed < 5 || age < 7 * 864e5)) throw new Error(t('holdRule'))
      const b = writeBatch(db)
      b.update(doc(db, 'users', me.id), { win: me.win - amt })
      b.set(doc(collection(db, 'payments')), { uid: me.id, type: 'withdraw', method: f.method, number: f.number.trim(), amount: amt, status: 'pending', createdAt: serverTimestamp() })
      await b.commit()
    }
    setF({ ...f, trx: '', amount: '' })
  }, t('sent'))
  const submit = e => {
    e.preventDefault()
    if (me.twoFA && !(me.otpUntil > Date.now())) return setOtp(true)
    go()
  }

  const rows = [...pay, ...tx].sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0))
  return (
    <>
      <div className="grid">
        {BAL.map(([k, l, i]) => <div className="card" key={k}><div className="mut"><Ic n={i} /> {t(l)}</div><div className="amt">৳{me[k]}</div></div>)}
      </div>
      <div className="tabs">
        {['deposit', 'withdraw'].map(k => <button key={k} className={`btn ${mode === k ? 'on' : ''}`} onClick={() => setMode(k)}><Ic n={ICON[k]} /> {t(k)}</button>)}
      </div>
      <form className="card" onSubmit={submit}>
        <select value={f.method} onChange={set('method')}>
          <option value="bkash">bKash</option><option value="nagad">Nagad</option><option value="rocket">Rocket</option>
        </select>
        {mode === 'deposit' && cfg[f.method] && <div className="row" style={{ marginBottom: 10 }}><span className="mut">{t('sendTo')}:</span><Copy text={cfg[f.method]} /></div>}
        {mode === 'deposit'
          ? <Field i="hashtag" placeholder={t('trx')} value={f.trx} onChange={set('trx')} required />
          : <Field i="phone" placeholder={t('number')} value={f.number} onChange={set('number')} required />}
        <Field i="coins" type="number" min="1" placeholder={t('amount')} value={f.amount} onChange={set('amount')} required />
        {mode === 'withdraw' && <p className="mut">{t('minMax')}</p>}
        <Submit busy={busy}><Ic n="paper-plane" /> {t('submit')}</Submit>
      </form>
      {otp && <EmailOtp purpose="wallet" email={me.email} onClose={() => setOtp(false)} onDone={() => { setOtp(false); go() }} />}
      <h3><Ic n="clock-rotate-left" /> {t('history')}</h3>
      {rows.map(r => (
        <div className="card tx" key={r.id}>
          <Ic n={ICON[r.type] || 'receipt'} />
          <div className="grow">
            <div>{r.type} {r.status && <span className={`badge ${r.status === 'approved' ? 'ok' : r.status === 'rejected' ? 'bad' : ''}`}>{r.status}</span>}</div>
            <small className="mut">{r.createdAt?.toDate().toLocaleString()}{r.reason ? ` - ${r.reason}` : ''}</small>
          </div>
          <b className={PLUS.includes(r.type) ? 'ok' : 'bad'}>{PLUS.includes(r.type) ? '+' : '-'}৳{Math.abs(r.amount)}</b>
        </div>
      ))}
    </>
  )
}
