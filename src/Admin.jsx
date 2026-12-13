import { useEffect, useState } from 'react'
import { collection, doc, getCountFromServer, increment, limit, onSnapshot, orderBy, query, updateDoc, where, writeBatch } from 'firebase/firestore'
import { db } from './firebase'
import { Ic, Field, Ask, AB, Loader, Toggle } from './ui'
import { list, audit, entry, attempt, setStatus, notify } from './lib'
import MatchAdmin from './MatchAdmin'

const SET = [['bkash', 'bKash number'], ['nagad', 'Nagad number'], ['rocket', 'Rocket number'], ['whatsapp', 'Helpline WhatsApp (with country code)'],
  ['howToUse', 'How to use app (video link)'], ['howToDownload', 'How to install guide (video link)'], ['playStore', 'Google Play link'], ['apk', 'APK download link'], ['refBonus', 'Referral bonus per refer (৳)', 'num'], ['offerTarget', 'Special offer: refer count target', 'num'], ['offerExtra', 'Special offer: extra bonus (৳)', 'num'],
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
    notify(b, p.uid, `${p.type === 'deposit' ? 'Deposit' : 'Withdrawal'} ${to}`, ok ? `Your ৳${p.amount} ${p.type} request was approved.` : `Your ৳${p.amount} ${p.type} request was rejected. Reason: ${reason}`, 'payment')
    audit(b, me, to, p.id, 'pending', to)
    await b.commit()
  }
  const reject = p => setAsk({ title: 'Reject payment', fields: [['reason', 'Reason (the user will see it)']], ok: 'Reject', done: 'Payment rejected', onSubmit: v => review(p, false, v.reason) })
  if (!rows) return <Loader />
  return (
    <>
      <div className="card row"><span>Pending payments</span><b className="amt">{rows.length}</b></div>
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

const ST = [['all', 'All users'], ['active', 'Active'], ['inactive', 'Inactive'], ['banned', 'Banned'], ['admin', 'Admin'], ['matchadmin', 'Co-Admin (Match)'], ['finance', 'Co-Admin (Payment)']]
const field = k => (['admin', 'matchadmin', 'finance'].includes(k) ? 'role' : 'status')

function Users({ me }) {
  const [rows, setRows] = useState(null)
  const [cat, setCat] = useState('all')
  const [cnt, setCnt] = useState({})
  const [q, setQ] = useState('')
  const [ask, setAsk] = useState(null)
  const cats = me.role === 'admin' ? ST : ST.slice(0, 4)
  useEffect(() => {
    const us = collection(db, 'users')
    setRows(null)
    return onSnapshot(cat === 'all' ? query(us, orderBy('createdAt', 'desc'), limit(100)) : query(us, where(field(cat), '==', cat), limit(200)),
      s => setRows(list(s).sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0))))
  }, [cat])
  useEffect(() => {
    const us = collection(db, 'users')
    Promise.all(cats.map(([k]) => getCountFromServer(k === 'all' ? us : query(us, where(field(k), '==', k))).then(s => [k, s.data().count])))
      .then(r => setCnt(Object.fromEntries(r))).catch(() => {})
  }, [rows])
  const role = async (u, r) => {
    const b = writeBatch(db)
    b.update(doc(db, 'users', u.id), { role: r })
    audit(b, me, 'role', u.id, u.role, r)
    await b.commit()
  }
  const status = (u, st) => st === 'banned'
    ? setAsk({ title: `Ban ${u.name}?`, fields: [['reason', 'Reason (the user will see it)']], ok: 'Ban', done: 'User banned', onSubmit: v => setStatus(me, u, 'banned', v.reason) })
    : attempt(() => setStatus(me, u, st), `User is now ${st}`)
  const say = u => setAsk({
    title: u ? `Message ${u.name}` : 'Message all users', fields: [['title', 'Title'], ['body', 'Message']], ok: 'Send', done: 'Message sent',
    onSubmit: async v => {
      const b = writeBatch(db)
      notify(b, u ? u.id : 'all', v.title.trim(), v.body.trim(), u ? 'message' : 'info')
      audit(b, me, u ? 'message' : 'broadcast', u ? u.id : 'all', null, v.title)
      await b.commit()
    },
  })
  const reward = u => setAsk({
    title: `Reward ${u.name}`, text: 'The amount is added to the Bonus balance.', fields: [['amt', 'Amount (৳)'], ['note', 'Note (optional)', true]], ok: 'Send reward', done: 'Reward sent',
    onSubmit: async v => {
      const a = Number(v.amt)
      if (!(a > 0)) throw new Error('Enter a valid amount.')
      const b = writeBatch(db)
      b.update(doc(db, 'users', u.id), { bonus: increment(a) })
      entry(b, u.id, 'bonus', a, 'reward')
      notify(b, u.id, 'Special reward', `You received a ৳${a} reward.${v.note ? ` ${v.note}` : ''}`, 'reward')
      audit(b, me, 'reward', u.id, null, a)
      await b.commit()
    },
  })
  const shown = (rows || []).filter(u => `${u.name} ${u.email} ${u.phone || ''} ${u.referCode}`.toLowerCase().includes(q.toLowerCase()))
  const at = d => (d ? d.toDate().toLocaleString() : '-')
  const canSet = u => u.id !== me.id && (me.role === 'admin' || (u.role || 'user') === 'user')
  return (
    <>
      <div className="tabs">
        {cats.map(([k, l]) => <button key={k} className={`btn ${cat === k ? 'on' : ''}`} onClick={() => setCat(k)}>{l} <span className="cnt">{cnt[k] ?? '-'}</span></button>)}
      </div>
      <Field i="magnifying-glass" placeholder="Search name, email or ID" value={q} onChange={e => setQ(e.target.value)} />
      {me.role === 'admin' && <button className="btn" style={{ marginBottom: 12 }} onClick={() => say(null)}><Ic n="bullhorn" /> Message all users</button>}
      {!rows ? <Loader /> : shown.map(u => (
        <Toggle key={u.id} title={<><b>{u.name}</b> <span className={`badge ${u.status === 'banned' ? 'bad' : u.status === 'inactive' ? '' : 'ok'}`}>{u.status || 'active'}</span><span className="mut" style={{ display: 'block' }}>{u.email || u.phone}</span></>}>
          <div className="mut">ID {u.referCode}, role {u.role}</div>
          <div className="mut">Deposit ৳{u.dep}, Winning ৳{u.win}, Bonus ৳{u.bonus || 0}, Locked ৳{u.locked}</div>
          <div className="mut">Matches {u.joined || 0}, kills {u.kills || 0}, wins {u.wins || 0}, referred {u.refCount || 0}</div>
          <div className="mut">Joined {at(u.createdAt)}</div>
          <div className="mut">Last active {at(u.lastActive)}</div>
          {u.status === 'banned' && <div className="err">Ban reason: {u.banReason}</div>}
          <div className="row" style={{ justifyContent: 'flex-start', margin: '6px 0' }}>
            {CT.map(([k, f]) => u.contacts?.[k] && <a key={k} className="chip" href={f(u.contacts[k])} target="_blank" rel="noreferrer"><Ic b n={k} /> {u.contacts[k]}</a>)}
          </div>
          <div className="row">
            {me.role === 'admin' && u.id !== me.id && (
              <select value={u.role} onChange={e => attempt(() => role(u, e.target.value), 'Role updated')}>
                {['user', 'finance', 'matchadmin', 'admin'].map(r => <option key={r}>{r}</option>)}
              </select>
            )}
            {canSet(u)
              ? <select value={u.status || 'active'} onChange={e => status(u, e.target.value)}>{['active', 'inactive', 'banned'].map(r => <option key={r}>{r}</option>)}</select>
              : <span className="mut">{u.id === me.id ? 'This is your account' : 'Only the main admin can change staff accounts'}</span>}
          </div>
          <div className="row" style={{ marginTop: 10 }}>
            <button className="btn" onClick={() => say(u)}><Ic n="envelope" /> Message</button>
            {me.role === 'admin' && <button className="btn" onClick={() => reward(u)}><Ic n="gift" /> Reward</button>}
            {me.role === 'admin' && u.twoFA && <AB className="btn" ok="2FA turned off" onClick={() => updateDoc(doc(db, 'users', u.id), { twoFA: false })}><Ic n="shield-halved" /> Turn off 2FA</AB>}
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
    b.set(doc(db, 'config', 'app'), { ...v, refBonus: Number(v.refBonus) || 0, offerTarget: Number(v.offerTarget) || 0, offerExtra: Number(v.offerExtra) || 0, offerOn: !!v.offerOn }, { merge: true })
    b.set(doc(db, 'config', 'public'), Object.fromEntries(['playStore', 'apk', 'howToUse', 'howToDownload', 'whatsapp', 'about', 'terms', 'privacy'].map(k => [k, v[k] || ''])))
    audit(b, me, 'settings', 'config', null, 'updated')
    await b.commit()
  }
  return (
    <>
      {SET.map(([k, l, kind]) => <label key={k}>{l}{kind === 'num' ? <input type="number" min="0" value={v[k] ?? ''} onChange={upd(k)} /> : kind ? <textarea value={v[k] || ''} onChange={upd(k)} /> : <input value={v[k] || ''} onChange={upd(k)} />}</label>)}
      <label className="chk"><input type="checkbox" checked={!!v.offerOn} onChange={e => setV({ ...v, offerOn: e.target.checked })} />Special referral offer ON</label>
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
  const [pend, setPend] = useState(0)
  useEffect(() => (['admin', 'finance'].includes(me.role)
    ? onSnapshot(query(collection(db, 'payments'), where('status', '==', 'pending')), s => setPend(s.size)) : undefined), [me.role])
  const Cur = tabs.find(a => a[0] === tab)[4]
  return (
    <>
      <div className="tabs">
        {tabs.map(([k, i, l]) => <button key={k} className={`btn ${tab === k ? 'on' : ''}`} onClick={() => setTab(k)}><Ic n={i} /> {l}{k === 'pay' && pend > 0 && <span className="cnt">{pend}</span>}</button>)}
      </div>
      <Cur me={me} cfg={cfg} />
    </>
  )
}
