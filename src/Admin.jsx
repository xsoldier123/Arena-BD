import { useEffect, useState } from 'react'
import { collection, doc, increment, limit, onSnapshot, orderBy, query, where, writeBatch } from 'firebase/firestore'
import { db } from './firebase'
import { Ic, Field, Ask, AB, Loader, Toggle } from './ui'
import { list, audit, entry, attempt, setStatus } from './lib'
import MatchAdmin from './MatchAdmin'

const SET = [['bkash', 'bKash number'], ['nagad', 'Nagad number'], ['rocket', 'Rocket number'], ['whatsapp', 'Helpline WhatsApp (with country code)'],
  ['howToUse', 'How to use app (video link)'], ['howToDownload', 'How to install guide (video link)'], ['playStore', 'Google Play link'], ['apk', 'APK download link'],
  ['about', 'About us', 1], ['terms', 'Terms and conditions', 1], ['privacy', 'Privacy policy', 1]]
const CT = [['facebook', v => (v.startsWith('http') ? v : `https://facebook.com/${v}`)], ['instagram', v => `https://instagram.com/${v.replace('@', '')}`],
  ['whatsapp', v => `https://wa.me/${v.replace(/\D/g, '')}`], ['telegram', v => `https://t.me/${v.replace('@', '')}`]]

function Pay({ me }) {
  const [rows, setRows] = useState(null)
  const [ask, setAsk] = useState(null)
  useEffect(() => onSnapshot(query(collection(db, 'payments'), where('status', '==', 'pending')), s => setRows(list(s))), [])
  const review = async (p, ok, reason = '') => {
    const b = writeBatch(db), u = doc(db, 'users', p.uid), to = ok ? 'approved' : 'rejected'
    b.update(doc(db, 'payments', p.id), { status: to, reason, reviewedBy: me.id })
    if (p.type === 'deposit' && ok) { b.update(u, { dep: increment(p.amount) }); entry(b, p.uid, 'deposit', p.amount, p.id) }
    if (p.type === 'withdraw') b.update(u, ok ? { wCount: increment(1) } : { win: increment(p.amount) })
    audit(b, me, to, p.id, 'pending', to)
    await b.commit()
  }
  const reject = p => setAsk({ title: 'Reject payment', fields: [['reason', 'Reason (the user will see it)']], ok: 'Reject', done: 'Payment rejected', onSubmit: v => review(p, false, v.reason) })
  if (!rows) return <Loader />
  return (
    <>
      {rows.length ? rows.map(p => (
        <div className="card" key={p.id}>
          <div className="row"><b>{p.type} {p.method}</b><span className="amt">৳{p.amount}</span></div>
          <p className="mut">{p.number || p.trx}</p>
          <div className="row">
            <AB className="btn pri" ok="Payment approved" onClick={() => review(p, true)}><Ic n="check" /> Approve</AB>
            <button className="btn" onClick={() => reject(p)}><Ic n="xmark" /> Reject</button>
          </div>
        </div>
      )) : <p className="mut">No pending payments.</p>}
      {ask && <Ask {...ask} onClose={() => setAsk(null)} />}
    </>
  )
}

function Users({ me }) {
  const [rows, setRows] = useState(null)
  const [q, setQ] = useState('')
  const [ask, setAsk] = useState(null)
  useEffect(() => onSnapshot(query(collection(db, 'users'), orderBy('createdAt', 'desc'), limit(100)), s => setRows(list(s))), [])
  const role = async (u, r) => {
    const b = writeBatch(db)
    b.update(doc(db, 'users', u.id), { role: r })
    audit(b, me, 'role', u.id, u.role, r)
    await b.commit()
  }
  const status = (u, st) => st === 'banned'
    ? setAsk({ title: `Ban ${u.name}?`, fields: [['reason', 'Reason (the user will see it)']], ok: 'Ban', done: 'User banned', onSubmit: v => setStatus(me, u, 'banned', v.reason) })
    : attempt(() => setStatus(me, u, st), `User is now ${st}`)
  if (!rows) return <Loader />
  const shown = rows.filter(u => `${u.name} ${u.email} ${u.referCode}`.toLowerCase().includes(q.toLowerCase()))
  const at = d => (d ? d.toDate().toLocaleString() : '-')
  return (
    <>
      <Field i="magnifying-glass" placeholder="Search name, email or ID" value={q} onChange={e => setQ(e.target.value)} />
      {shown.map(u => (
        <Toggle key={u.id} title={<><b>{u.name}</b> <span className={`badge ${u.status === 'banned' ? 'bad' : u.status === 'inactive' ? '' : 'ok'}`}>{u.status || 'active'}</span><span className="mut" style={{ display: 'block' }}>{u.email}</span></>}>
          <div className="mut">ID {u.referCode}, role {u.role}</div>
          <div className="mut">Deposit ৳{u.dep}, Winning ৳{u.win}, Locked ৳{u.locked}</div>
          <div className="mut">Matches {u.joined || 0}, kills {u.kills || 0}, wins {u.wins || 0}</div>
          <div className="mut">Joined {at(u.createdAt)}</div>
          <div className="mut">Last active {at(u.lastActive)}</div>
          {u.status === 'banned' && <div className="err">Ban reason: {u.banReason}</div>}
          <div className="row" style={{ justifyContent: 'flex-start', margin: '6px 0' }}>
            {CT.map(([k, f]) => u.contacts?.[k] && <a key={k} className="chip" href={f(u.contacts[k])} target="_blank" rel="noreferrer"><Ic b n={k} /> {u.contacts[k]}</a>)}
          </div>
          <div className="row">
            {me.role === 'admin' && (
              <select value={u.role} onChange={e => attempt(() => role(u, e.target.value), 'Role updated')}>
                {['user', 'finance', 'matchadmin', 'admin'].map(r => <option key={r}>{r}</option>)}
              </select>
            )}
            <select value={u.status || 'active'} onChange={e => status(u, e.target.value)}>
              {['active', 'inactive', 'banned'].map(r => <option key={r}>{r}</option>)}
            </select>
          </div>
        </Toggle>
      ))}
      {ask && <Ask {...ask} onClose={() => setAsk(null)} />}
    </>
  )
}

function Settings({ me, cfg }) {
  const [v, setV] = useState(cfg)
  const upd = k => e => setV({ ...v, [k]: e.target.value })
  const save = async () => {
    const b = writeBatch(db)
    b.set(doc(db, 'config', 'app'), v, { merge: true })
    b.set(doc(db, 'config', 'public'), Object.fromEntries(['playStore', 'apk', 'howToUse', 'howToDownload', 'whatsapp'].map(k => [k, v[k] || ''])))
    audit(b, me, 'settings', 'config', null, 'updated')
    await b.commit()
  }
  return (
    <>
      {SET.map(([k, l, area]) => <label key={k}>{l}{area ? <textarea value={v[k] || ''} onChange={upd(k)} /> : <input value={v[k] || ''} onChange={upd(k)} />}</label>)}
      <label className="chk"><input type="checkbox" checked={!!v.maintenance} onChange={e => setV({ ...v, maintenance: e.target.checked })} />Maintenance mode (users see a maintenance screen)</label>
      <AB className="btn pri" ok="Settings saved" onClick={save}><Ic n="floppy-disk" /> Save settings</AB>
    </>
  )
}

const ALL = [['pay', 'money-bill-transfer', 'Payments', ['admin', 'finance'], Pay], ['match', 'trophy', 'Matches', ['admin', 'matchadmin'], MatchAdmin],
  ['users', 'users', 'Users', ['admin', 'matchadmin'], Users], ['set', 'gear', 'Settings', ['admin'], Settings]]

export default function Admin({ me, cfg }) {
  const tabs = ALL.filter(a => a[3].includes(me.role))
  const [tab, setTab] = useState(tabs[0][0])
  const Cur = tabs.find(a => a[0] === tab)[4]
  return (
    <>
      <div className="tabs">{tabs.map(([k, i, l]) => <button key={k} className={`btn ${tab === k ? 'on' : ''}`} onClick={() => setTab(k)}><Ic n={i} /> {l}</button>)}</div>
      <Cur me={me} cfg={cfg} />
    </>
  )
}
