import { useEffect, useState } from 'react'
import { addDoc, collection, doc, onSnapshot, query, serverTimestamp, where, writeBatch } from 'firebase/firestore'
import { db } from './firebase'
import { useT } from './i18n'

const BAL = [['dep', 'deposit'], ['win', 'winning'], ['bonus', 'bonus'], ['locked', 'locked']]

export default function Wallet({ me }) {
  const { t } = useT()
  const [mode, setMode] = useState('deposit')
  const [f, setF] = useState({ method: 'bkash', number: '', trx: '', amount: '' })
  const [pay, setPay] = useState([])
  const [tx, setTx] = useState([])
  const [cfg, setCfg] = useState({})
  const [msg, setMsg] = useState('')

  useEffect(() => {
    const mine = (c, set) => onSnapshot(query(collection(db, c), where('uid', '==', me.id)),
      s => set(s.docs.map(d => ({ id: d.id, ...d.data() }))))
    const off = [mine('payments', setPay), mine('tx', setTx), onSnapshot(doc(db, 'config', 'app'), s => setCfg(s.data() || {}))]
    return () => off.forEach(o => o())
  }, [me.id])

  const set = k => e => setF({ ...f, [k]: e.target.value })
  const submit = async e => {
    e.preventDefault(); setMsg('')
    const amt = Number(f.amount)
    try {
      if (mode === 'deposit') {
        await addDoc(collection(db, 'payments'), { uid: me.id, type: 'deposit', method: f.method, number: f.number, trx: f.trx, amount: amt, status: 'pending', createdAt: serverTimestamp() })
      } else {
        const day = new Date().setHours(0, 0, 0, 0)
        const today = pay.filter(p => p.type === 'withdraw' && p.status !== 'rejected' && (p.createdAt?.toMillis() || 0) >= day)
          .reduce((s, p) => s + p.amount, 0)
        const age = Date.now() - (me.createdAt?.toMillis() || Date.now())
        if (amt < 100 || today + amt > 10000) throw new Error(t('minMax'))
        if (amt > me.win) throw new Error(t('needWin'))
        if (!me.wCount && (me.completed < 5 || age < 7 * 864e5)) throw new Error(t('holdRule'))
        const b = writeBatch(db)
        b.update(doc(db, 'users', me.id), { win: me.win - amt })
        b.set(doc(collection(db, 'payments')), { uid: me.id, type: 'withdraw', method: f.method, number: f.number, amount: amt, status: 'pending', createdAt: serverTimestamp() })
        await b.commit()
      }
      setMsg(t('sent')); setF({ ...f, trx: '', amount: '' })
    } catch (x) { setMsg(x.message) }
  }

  const rows = [...pay, ...tx].sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0))
  return (
    <>
      <p className="mut">ID: {me.referCode}</p>
      <div className="grid">{BAL.map(([k, l]) => <div className="card" key={k}><div className="mut">{t(l)}</div><div className="amt">৳{me[k]}</div></div>)}</div>
      <div className="tabs">{['deposit', 'withdraw'].map(k => <button key={k} className={mode === k ? 'on' : ''} onClick={() => setMode(k)}>{t(k)}</button>)}</div>
      <form className="card" onSubmit={submit}>
        <select value={f.method} onChange={set('method')}>
          <option value="bkash">bKash</option><option value="nagad">Nagad</option><option value="rocket">Rocket</option>
        </select>
        {mode === 'deposit' && cfg[f.method] && <p className="mut">{t('sendTo')}: <b>{cfg[f.method]}</b></p>}
        <input placeholder={t('number')} value={f.number} onChange={set('number')} required />
        {mode === 'deposit' && <input placeholder={t('trx')} value={f.trx} onChange={set('trx')} required />}
        <input type="number" min="1" placeholder={t('amount')} value={f.amount} onChange={set('amount')} required />
        {mode === 'withdraw' && <p className="mut">{t('minMax')}</p>}
        <button className="pri">{t('submit')}</button>
        {msg && <p className="mut">{msg}</p>}
      </form>
      <h3>{t('history')}</h3>
      {rows.map(r => <div className="card row" key={r.id}><span>{r.type} {r.status} {r.reason}</span><b>৳{r.amount}</b></div>)}
    </>
  )
}
