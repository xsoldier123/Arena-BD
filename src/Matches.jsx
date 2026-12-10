import { useEffect, useState } from 'react'
import { collection, doc, onSnapshot, runTransaction, serverTimestamp } from 'firebase/firestore'
import { db } from './firebase'
import { useT } from './i18n'
import { Ic, Copy, Modal } from './ui'

const GROUP = { upcoming: ['upcoming'], live: ['live'], results: ['completed', 'cancelled'], mine: [] }
const ICON = { upcoming: 'calendar', live: 'tower-broadcast', results: 'flag-checkered', mine: 'user-check' }
const pool = m => m.prizeMode === 'percent' ? Math.floor(m.joined * m.fee * m.prizeValue / 100) : m.prizeValue

function Room({ id }) {
  const { t } = useT()
  const [r, setR] = useState()
  useEffect(() => onSnapshot(doc(db, 'matches', id, 'room', 'info'), s => setR(s.data())), [id])
  return r ? (
    <div className="card">
      <div className="row"><span>{t('roomId')}</span><Copy text={r.id} /></div>
      <div className="row"><span>{t('roomPass')}</span><Copy text={r.pass} /></div>
    </div>
  ) : null
}

function Join({ m, me, onClose }) {
  const { t } = useT()
  const [ids, setIds] = useState(Array(m.size || 1).fill(''))
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = i => e => setIds(ids.map((v, j) => (j === i ? e.target.value : v)))
  const go = async e => {
    e.preventDefault(); setErr(''); setBusy(true)
    try {
      await runTransaction(db, async tx => {
        const uRef = doc(db, 'users', me.id), mRef = doc(db, 'matches', m.id), pRef = doc(db, 'matches', m.id, 'players', me.id)
        const [u, mm, p] = await Promise.all([tx.get(uRef), tx.get(mRef), tx.get(pRef)])
        if (p.exists()) return
        const d = u.data(), x = mm.data(), cost = x.fee * ids.length
        if (x.joined + ids.length > x.max) throw new Error(t('full'))
        if (d.dep < cost) throw new Error(t('needDep'))
        tx.update(uRef, { dep: d.dep - cost, locked: d.locked + cost, joined: (d.joined || 0) + 1 })
        tx.update(mRef, { joined: x.joined + ids.length })
        tx.set(pRef, { name: d.name, ids: ids.map(s => s.trim()), size: ids.length, joinedAt: serverTimestamp() })
        tx.set(doc(db, 'users', me.id, 'joins', m.id), { at: serverTimestamp() })
        tx.set(doc(collection(db, 'tx')), { uid: me.id, type: 'entry', amount: -cost, ref: m.id, createdAt: serverTimestamp() })
      })
      onClose()
    } catch (x) { setErr(x.message) }
    setBusy(false)
  }
  return (
    <Modal title={m.title} onClose={onClose}>
      <form onSubmit={go}>
        {ids.map((v, i) => <label key={i}>{i ? `${t('friendId')} ${i}` : t('playerId')}<input value={v} onChange={set(i)} required /></label>)}
        {err && <p className="err">{err}</p>}
        <button className="btn pri" disabled={busy}><Ic n="gamepad" /> {t('join')} ৳{m.fee * ids.length}</button>
      </form>
    </Modal>
  )
}

function Details({ m, joined, onJoin, onClose }) {
  const { t } = useT()
  const rows = [['calendar', new Date(m.time).toLocaleString()], ['map', m.map], ['code-branch', m.version], ['users', m.type || 'solo'],
    ['ticket', `৳${m.fee}`], ['trophy', `৳${pool(m)}`], ['user-group', `${m.joined}/${m.max}`]]
  return (
    <Modal title={m.title} onClose={onClose}>
      {rows.map(([i, v]) => <div className="line" key={i}><Ic n={i} /><span>{v}</span></div>)}
      {joined && m.released && <Room id={m.id} />}
      {m.how && <><h3>{t('how')}</h3><p className="pre">{m.how}</p></>}
      {m.rules && <><h3>{t('rules')}</h3><p className="pre">{m.rules}</p></>}
      {m.status === 'upcoming' && !joined && <button className="btn pri" onClick={onJoin}><Ic n="gamepad" /> {t('join')}</button>}
    </Modal>
  )
}

export default function Matches({ me }) {
  const { t } = useT()
  const [list, setList] = useState([])
  const [mine, setMine] = useState(new Set())
  const [tab, setTab] = useState('upcoming')
  const [open, setOpen] = useState(null)
  const [joining, setJoining] = useState(null)
  useEffect(() => {
    const a = onSnapshot(collection(db, 'matches'), s => setList(s.docs.map(d => ({ id: d.id, ...d.data() })).sort((x, y) => x.time - y.time)))
    const b = onSnapshot(collection(db, 'users', me.id, 'joins'), s => setMine(new Set(s.docs.map(d => d.id))))
    return () => { a(); b() }
  }, [me.id])
  const shown = list.filter(m => (tab === 'mine' ? mine.has(m.id) : GROUP[tab].includes(m.status)))
  const cur = list.find(m => m.id === open)
  return (
    <>
      <div className="tabs">
        {Object.keys(GROUP).map(k => <button key={k} className={`btn ${tab === k ? 'on' : ''}`} onClick={() => setTab(k)}><Ic n={ICON[k]} /> {t(k)}</button>)}
      </div>
      {shown.length ? shown.map(m => (
        <div className="card tap" key={m.id} onClick={() => setOpen(m.id)}>
          <div className="row"><b><Ic n="gamepad" /> {m.title}</b><span className="badge">{m.type || 'solo'}</span></div>
          <div className="mut"><Ic n="calendar" /> {new Date(m.time).toLocaleString()}</div>
          <div className="row"><span><Ic n="ticket" /> ৳{m.fee}</span><b className="gold"><Ic n="trophy" /> ৳{pool(m)}</b></div>
          <div className="bar"><span style={{ width: `${Math.min(100, (m.joined / m.max) * 100)}%` }} /></div>
          <div className="row">
            <small className="mut">{m.max - m.joined} {t('left')}</small>
            {mine.has(m.id)
              ? <span className="badge ok"><Ic n="check" /> {t('joined')}</span>
              : m.status === 'upcoming' && <button className="btn pri" onClick={e => { e.stopPropagation(); setJoining(m) }}><Ic n="gamepad" /> {t('join')}</button>}
          </div>
        </div>
      )) : <p className="mut">{t('empty')}</p>}
      {cur && <Details m={cur} joined={mine.has(cur.id)} onJoin={() => setJoining(cur)} onClose={() => setOpen(null)} />}
      {joining && <Join m={joining} me={me} onClose={() => setJoining(null)} />}
    </>
  )
}
