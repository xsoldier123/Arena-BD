import { useEffect, useState } from 'react'
import { collection, doc, getDocs, increment, limit, onSnapshot, orderBy, query, serverTimestamp, where, writeBatch } from 'firebase/firestore'
import { db } from './firebase'
import { Ic, Field, Modal } from './ui'

const SIZE = { solo: 1, duo: 2, squad: 4 }
const blank = { title: '', game: '', time: '', type: 'solo', fee: '', prizeMode: 'fixed', prizeValue: '', max: 50, map: '', version: '', rules: '' }
const NUM = ['fee', 'prizeValue', 'max']
const FORM = [['title', 'Title'], ['game', 'Game'], ['time', 'Start time', 'datetime-local'], ['type', 'Match type', ['solo', 'duo', 'squad']],
  ['fee', 'Entry fee per player (৳)', 'number'], ['prizeMode', 'Prize mode', ['fixed', 'percent']], ['prizeValue', 'Prize (৳ or %)', 'number'],
  ['max', 'Max players', 'number'], ['map', 'Map'], ['version', 'Version'], ['rules', 'Rules', 'area']]
const SET = [['bkash', 'bKash number'], ['nagad', 'Nagad number'], ['rocket', 'Rocket number'], ['whatsapp', 'Helpline WhatsApp (with country code)'],
  ['howToUse', 'How to use app (video link)'], ['howToDownload', 'How to download app (link)'], ['ticketMsg', 'Support / ticket message', 1],
  ['about', 'About us', 1], ['terms', 'Terms and conditions', 1], ['privacy', 'Privacy policy', 1]]

const n = p => (p.ids || []).length || p.size || 1
const CT = [['facebook', v => (v.startsWith('http') ? v : `https://facebook.com/${v}`)], ['instagram', v => `https://instagram.com/${v.replace('@', '')}`],
  ['whatsapp', v => `https://wa.me/${v.replace(/\D/g, '')}`], ['telegram', v => `https://t.me/${v.replace('@', '')}`]]
const pool = m => (m.prizeMode === 'percent' ? Math.floor(m.joined * m.fee * m.prizeValue / 100) : m.prizeValue)
const list = s => s.docs.map(d => ({ id: d.id, ...d.data() }))
const audit = (b, me, action, target, before, after) => b.set(doc(collection(db, 'audit')), { actor: me.id, role: me.role, action, target, before, after, createdAt: serverTimestamp() })
const entry = (b, uid, type, amount, ref) => b.set(doc(collection(db, 'tx')), { uid, type, amount, ref, createdAt: serverTimestamp() })
const useErr = () => {
  const [e, setE] = useState('')
  return [e, fn => async (...a) => { setE(''); try { await fn(...a) } catch (x) { setE(x.message) } }]
}

function Pay({ me }) {
  const [rows, setRows] = useState([])
  const [err, run] = useErr()
  useEffect(() => onSnapshot(query(collection(db, 'payments'), where('status', '==', 'pending')), s => setRows(list(s))), [])
  const review = run(async (p, ok) => {
    const reason = ok ? '' : prompt('Reason for rejection')
    if (!ok && !reason) return
    const b = writeBatch(db), u = doc(db, 'users', p.uid), to = ok ? 'approved' : 'rejected'
    b.update(doc(db, 'payments', p.id), { status: to, reason, reviewedBy: me.id })
    if (p.type === 'deposit' && ok) { b.update(u, { dep: increment(p.amount) }); entry(b, p.uid, 'deposit', p.amount, p.id) }
    if (p.type === 'withdraw') b.update(u, ok ? { wCount: increment(1) } : { win: increment(p.amount) })
    audit(b, me, to, p.id, 'pending', to)
    await b.commit()
  })
  return (
    <>
      {err && <p className="err">{err}</p>}
      {rows.length ? rows.map(p => (
        <div className="card" key={p.id}>
          <div className="row"><b>{p.type} {p.method}</b><span className="amt">৳{p.amount}</span></div>
          <p className="mut">{p.number || p.trx}</p>
          <div className="row">
            <button className="btn pri" onClick={() => review(p, true)}><Ic n="check" /> Approve</button>
            <button className="btn" onClick={() => review(p, false)}><Ic n="xmark" /> Reject</button>
          </div>
        </div>
      )) : <p className="mut">No pending payments.</p>}
    </>
  )
}

function Teams({ id }) {
  const [t, setT] = useState([])
  useEffect(() => { getDocs(collection(db, 'matches', id, 'players')).then(s => setT(list(s))) }, [id])
  return t.map(p => <div className="mut" key={p.id}><Ic n="user" /> {p.name}: {(p.ids || []).join(', ')}</div>)
}

function MatchAdmin({ me }) {
  const [ms, setMs] = useState([])
  const [m, setM] = useState(blank)
  const [show, setShow] = useState(false)
  const [open, setOpen] = useState(null)
  const [err, run] = useErr()
  useEffect(() => onSnapshot(collection(db, 'matches'), s => setMs(list(s))), [])
  const upd = k => e => setM({ ...m, [k]: e.target.value })
  const teams = x => getDocs(collection(db, 'matches', x.id, 'players')).then(list)

  const add = run(async e => {
    e.preventDefault()
    const d = { ...m, time: new Date(m.time).getTime(), size: SIZE[m.type], status: 'upcoming', joined: 0, released: false, createdBy: me.id, createdAt: serverTimestamp() }
    NUM.forEach(k => (d[k] = Number(m[k])))
    const b = writeBatch(db), r = doc(collection(db, 'matches'))
    b.set(r, d); audit(b, me, 'add_match', r.id, null, m.title)
    await b.commit(); setM(blank); setShow(false)
  })
  const release = run(async x => {
    const id = prompt('Room ID'), pass = id && prompt('Room password')
    if (!pass) return
    const b = writeBatch(db)
    b.set(doc(db, 'matches', x.id, 'room', 'info'), { id, pass })
    b.update(doc(db, 'matches', x.id), { released: true, status: 'live' })
    audit(b, me, 'release_room', x.id, x.status, 'live')
    await b.commit()
  })
  const cancel = run(async x => {
    const b = writeBatch(db), ts = await teams(x)
    ts.forEach(p => {
      const c = x.fee * n(p)
      b.update(doc(db, 'users', p.id), { dep: increment(c), locked: increment(-c) })
      entry(b, p.id, 'refund', c, x.id)
    })
    b.update(doc(db, 'matches', x.id), { status: 'cancelled' })
    audit(b, me, 'cancel_match', x.id, x.status, 'cancelled')
    await b.commit()
  })
  const complete = run(async x => {
    const input = prompt('Result, one entry per team (any team member game ID):\ngameID:prize:kills, gameID:prize:kills')
    if (!input) return
    const res = Object.fromEntries(input.split(',').map(s => s.trim().split(':').map(v => v.trim())).map(([id, p, k]) => [id, [Number(p) || 0, Number(k) || 0]]))
    const total = Object.values(res).reduce((s, r) => s + r[0], 0)
    if (total > pool(x)) throw new Error('Prizes exceed pool: ' + pool(x))
    const b = writeBatch(db), ts = await teams(x)
    ts.forEach(p => {
      const [prize = 0, kills = 0] = (p.ids || []).map(i => res[i]).find(Boolean) || []
      b.update(doc(db, 'users', p.id), { locked: increment(-x.fee * n(p)), completed: increment(1), kills: increment(kills), ...(prize && { win: increment(prize), wins: increment(1) }) })
      if (prize) entry(b, p.id, 'prize', prize, x.id)
    })
    b.update(doc(db, 'matches', x.id), { status: 'completed', revenue: x.joined * x.fee - total })
    audit(b, me, 'complete_match', x.id, x.status, 'completed')
    await b.commit()
  })

  return (
    <>
      <button className="btn pri" style={{ marginBottom: 12 }} onClick={() => setShow(true)}><Ic n="plus" /> New match</button>
      {err && <p className="err">{err}</p>}
      {ms.filter(x => ['upcoming', 'live'].includes(x.status)).sort((a, b) => a.time - b.time).map(x => (
        <div className="card" key={x.id}>
          <div className="row tap" onClick={() => setOpen(open === x.id ? null : x.id)}>
            <b>{x.title}</b>
            <span className="mut">{x.joined}/{x.max} <Ic n={open === x.id ? 'chevron-up' : 'chevron-down'} /></span>
          </div>
          {open === x.id && (
            <>
              <div className="mut"><Ic n="calendar" /> {new Date(x.time).toLocaleString()} ({x.type}, {x.status})</div>
              <Teams id={x.id} />
              <div className="row" style={{ marginTop: 10 }}>
                {x.status === 'upcoming' && <button className="btn" onClick={() => release(x)}><Ic n="key" /> Room</button>}
                <button className="btn" onClick={() => complete(x)}><Ic n="flag-checkered" /> Result</button>
                <button className="btn" onClick={() => cancel(x)}><Ic n="rotate-left" /> Cancel</button>
              </div>
            </>
          )}
        </div>
      ))}
      {show && (
        <Modal title="New match" onClose={() => setShow(false)}>
          <form onSubmit={add}>
            {FORM.map(([k, l, o]) => (
              <label key={k}>{l}
                {Array.isArray(o)
                  ? <select value={m[k]} onChange={upd(k)}>{o.map(x => <option key={x}>{x}</option>)}</select>
                  : o === 'area' ? <textarea value={m[k]} onChange={upd(k)} />
                  : <input type={o || 'text'} value={m[k]} onChange={upd(k)} required={k !== 'version'} />}
              </label>
            ))}
            {err && <p className="err">{err}</p>}
            <button className="btn pri"><Ic n="floppy-disk" /> Publish match</button>
          </form>
        </Modal>
      )}
    </>
  )
}

function Users({ me }) {
  const [rows, setRows] = useState([])
  const [q, setQ] = useState('')
  const [err, run] = useErr()
  useEffect(() => onSnapshot(query(collection(db, 'users'), orderBy('createdAt', 'desc'), limit(100)), s => setRows(list(s))), [])
  const act = run(async (u, patch, action) => {
    const b = writeBatch(db)
    b.update(doc(db, 'users', u.id), patch)
    audit(b, me, action, u.id, `${u.status}/${u.role}`, JSON.stringify(patch))
    await b.commit()
  })
  const ban = u => {
    if (u.status !== 'active') return act(u, { status: 'active', banReason: '' }, 'unban')
    const r = prompt('Ban reason')
    if (r) act(u, { status: 'banned', banReason: r }, 'ban')
  }
  const shown = rows.filter(u => `${u.name} ${u.email} ${u.referCode}`.toLowerCase().includes(q.toLowerCase()))
  return (
    <>
      <Field i="magnifying-glass" placeholder="Search name, email or ID" value={q} onChange={e => setQ(e.target.value)} />
      {err && <p className="err">{err}</p>}
      {shown.map(u => (
        <div className="card" key={u.id}>
          <div className="row"><b>{u.name}</b><span className={`badge ${u.status === 'active' ? 'ok' : 'bad'}`}>{u.status}</span></div>
          <div className="mut">{u.email} ({u.referCode})</div>
          <div className="mut">Deposit ৳{u.dep} / Winning ৳{u.win}</div>
          <div className="row" style={{ justifyContent: 'flex-start', margin: '6px 0' }}>
            {CT.map(([k, f]) => u.contacts?.[k] && <a key={k} className="chip" href={f(u.contacts[k])} target="_blank" rel="noreferrer"><Ic b n={k} /> {u.contacts[k]}</a>)}
          </div>
          <div className="row" style={{ marginTop: 8 }}>
            {me.role === 'admin' && (
              <select value={u.role} onChange={e => act(u, { role: e.target.value }, 'role')}>
                {['user', 'finance', 'matchadmin', 'admin'].map(r => <option key={r}>{r}</option>)}
              </select>
            )}
            <button className="btn" onClick={() => ban(u)}><Ic n={u.status === 'active' ? 'ban' : 'rotate-left'} /> {u.status === 'active' ? 'Ban' : 'Unban'}</button>
          </div>
        </div>
      ))}
    </>
  )
}

function Settings({ me, cfg }) {
  const [v, setV] = useState(cfg)
  const [msg, setMsg] = useState('')
  const [err, run] = useErr()
  const upd = k => e => setV({ ...v, [k]: e.target.value })
  const save = run(async () => {
    const b = writeBatch(db)
    b.set(doc(db, 'config', 'app'), v, { merge: true })
    audit(b, me, 'settings', 'config', null, 'updated')
    await b.commit(); setMsg('Saved')
  })
  return (
    <>
      {SET.map(([k, l, area]) => <label key={k}>{l}{area ? <textarea value={v[k] || ''} onChange={upd(k)} /> : <input value={v[k] || ''} onChange={upd(k)} />}</label>)}
      <label className="chk"><input type="checkbox" checked={!!v.maintenance} onChange={e => setV({ ...v, maintenance: e.target.checked })} />Maintenance mode (users see a maintenance screen)</label>
      {err && <p className="err">{err}</p>}{msg && <p className="ok">{msg}</p>}
      <button className="btn pri" onClick={save}><Ic n="floppy-disk" /> Save settings</button>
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
