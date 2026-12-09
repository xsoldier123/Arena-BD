import { useEffect, useState } from 'react'
import { collection, doc, getDocs, increment, onSnapshot, query, serverTimestamp, where, writeBatch } from 'firebase/firestore'
import { db } from './firebase'
import { useT } from './i18n'

const blank = { title: '', game: '', time: '', fee: '', prizeMode: 'fixed', prizeValue: '', min: 2, max: 50, map: '', version: '', how: '' }
const NUM = ['fee', 'prizeValue', 'min', 'max']
const pool = m => m.prizeMode === 'percent' ? Math.floor(m.joined * m.fee * m.prizeValue / 100) : m.prizeValue

export default function Staff({ me }) {
  const { t } = useT()
  const [pend, setPend] = useState([])
  const [ms, setMs] = useState([])
  const [m, setM] = useState(blank)
  const [msg, setMsg] = useState('')

  useEffect(() => {
    const a = onSnapshot(query(collection(db, 'payments'), where('status', '==', 'pending')), s => setPend(s.docs.map(d => ({ id: d.id, ...d.data() }))))
    const b = onSnapshot(collection(db, 'matches'), s => setMs(s.docs.map(d => ({ id: d.id, ...d.data() }))))
    return () => { a(); b() }
  }, [])

  const audit = (b, action, target, before, after) =>
    b.set(doc(collection(db, 'audit')), { actor: me.id, role: me.role, action, target, before, after, createdAt: serverTimestamp() })
  const run = fn => async (...a) => { setMsg(''); try { await fn(...a) } catch (e) { setMsg(e.message) } }
  const entry = (b, uid, type, amount, ref) => b.set(doc(collection(db, 'tx')), { uid, type, amount, ref, createdAt: serverTimestamp() })

  const review = run(async (p, ok) => {
    const reason = ok ? '' : prompt(t('reason'))
    if (!ok && !reason) return
    const b = writeBatch(db), u = doc(db, 'users', p.uid), to = ok ? 'approved' : 'rejected'
    b.update(doc(db, 'payments', p.id), { status: to, reason, reviewedBy: me.id })
    if (p.type === 'deposit' && ok) { b.update(u, { dep: increment(p.amount) }); entry(b, p.uid, 'deposit', p.amount, p.id) }
    if (p.type === 'withdraw') b.update(u, ok ? { wCount: increment(1) } : { win: increment(p.amount) })
    audit(b, to, p.id, 'pending', to)
    await b.commit()
  })

  const add = run(async e => {
    e.preventDefault()
    const d = { ...m, time: new Date(m.time).getTime(), status: 'upcoming', joined: 0, released: false, createdBy: me.id, createdAt: serverTimestamp() }
    NUM.forEach(k => (d[k] = Number(m[k])))
    const b = writeBatch(db), r = doc(collection(db, 'matches'))
    b.set(r, d); audit(b, 'add_match', r.id, null, m.title)
    await b.commit(); setM(blank)
  })

  const release = run(async x => {
    const id = prompt('Room ID'), pass = id && prompt('Password')
    if (!pass) return
    const b = writeBatch(db)
    b.set(doc(db, 'matches', x.id, 'room', 'info'), { id, pass })
    b.update(doc(db, 'matches', x.id), { released: true, status: 'live' })
    audit(b, 'release_room', x.id, x.status, 'live')
    await b.commit()
  })

  const cancel = run(async x => {
    const ps = await getDocs(collection(db, 'matches', x.id, 'players')), b = writeBatch(db)
    ps.forEach(p => {
      b.update(doc(db, 'users', p.id), { dep: increment(x.fee), locked: increment(-x.fee) })
      entry(b, p.id, 'refund', x.fee, x.id)
    })
    b.update(doc(db, 'matches', x.id), { status: 'cancelled' })
    audit(b, 'cancel_match', x.id, x.status, 'cancelled')
    await b.commit()
  })

  const complete = run(async x => {
    const input = prompt('ID:prize, ID:prize  (player ID is shown in their Wallet)')
    if (!input) return
    const win = Object.fromEntries(input.split(',').map(s => s.split(':').map(v => v.trim())).map(([c, a]) => [c.toUpperCase(), Number(a)]))
    const total = Object.values(win).reduce((s, v) => s + v, 0)
    if (total > pool(x)) throw new Error('Prizes exceed pool: ' + pool(x))
    const ps = await getDocs(collection(db, 'matches', x.id, 'players')), b = writeBatch(db)
    ps.forEach(p => {
      const prize = win[p.id.slice(0, 6).toUpperCase()] || 0
      b.update(doc(db, 'users', p.id), { locked: increment(-x.fee), completed: increment(1), ...(prize && { win: increment(prize) }) })
      if (prize) entry(b, p.id, 'prize', prize, x.id)
    })
    b.update(doc(db, 'matches', x.id), { status: 'completed', revenue: x.joined * x.fee - total })
    audit(b, 'complete_match', x.id, x.status, 'completed')
    await b.commit()
  })

  const upd = k => e => setM({ ...m, [k]: e.target.value })
  return (
    <>
      {msg && <p className="err">{msg}</p>}
      <h3>{t('pendingPay')}</h3>
      {pend.map(p => (
        <div className="card" key={p.id}>
          <div className="row"><b>{p.type} {p.method}</b><span className="amt">৳{p.amount}</span></div>
          <p className="mut">{p.number} {p.trx}</p>
          <div className="row">
            <button className="pri" onClick={() => review(p, true)}>{t('approve')}</button>
            <button onClick={() => review(p, false)}>{t('reject')}</button>
          </div>
        </div>
      ))}
      <h3>{t('newMatch')}</h3>
      <form className="card" onSubmit={add}>
        {Object.keys(blank).map(k => k === 'prizeMode'
          ? <select key={k} value={m[k]} onChange={upd(k)}><option value="fixed">Fixed ৳</option><option value="percent">Percent %</option></select>
          : <label key={k}>{k}<input type={k === 'time' ? 'datetime-local' : NUM.includes(k) ? 'number' : 'text'} value={m[k]} onChange={upd(k)} required={k !== 'how'} /></label>)}
        <button className="pri">{t('submit')}</button>
      </form>
      {ms.filter(x => ['upcoming', 'live'].includes(x.status)).map(x => (
        <div className="card" key={x.id}>
          <div className="row"><b>{x.title}</b><span className="mut">{x.joined}/{x.max}</span></div>
          <div className="row">
            {x.status === 'upcoming' && <button onClick={() => release(x)}>{t('release')}</button>}
            <button onClick={() => complete(x)}>{t('complete')}</button>
            <button onClick={() => cancel(x)}>{t('cancel')}</button>
          </div>
        </div>
      ))}
    </>
  )
}
