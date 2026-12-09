import { useEffect, useState } from 'react'
import { collection, doc, onSnapshot, runTransaction, serverTimestamp } from 'firebase/firestore'
import { db } from './firebase'
import { useT } from './i18n'

const GROUP = { upcoming: ['upcoming'], live: ['live'], results: ['completed', 'cancelled'] }
const pool = m => m.prizeMode === 'percent' ? Math.floor(m.joined * m.fee * m.prizeValue / 100) : m.prizeValue

function Room({ id }) {
  const [r, setR] = useState()
  useEffect(() => onSnapshot(doc(db, 'matches', id, 'room', 'info'), s => setR(s.data())), [id])
  return r ? <p className="amt">{r.id} / {r.pass}</p> : null
}

function Card({ m, me }) {
  const { t } = useT()
  const [mine, setMine] = useState(false)
  const [msg, setMsg] = useState('')
  useEffect(() => onSnapshot(doc(db, 'matches', m.id, 'players', me.id), s => setMine(s.exists())), [m.id, me.id])

  const join = async () => {
    setMsg('')
    try {
      await runTransaction(db, async tx => {
        const uRef = doc(db, 'users', me.id), mRef = doc(db, 'matches', m.id), pRef = doc(db, 'matches', m.id, 'players', me.id)
        const [u, mm, p] = await Promise.all([tx.get(uRef), tx.get(mRef), tx.get(pRef)])
        const d = u.data(), x = mm.data()
        if (p.exists()) return
        if (x.joined >= x.max) throw new Error(t('full'))
        if (d.dep < x.fee) throw new Error(t('needDep'))
        tx.update(uRef, { dep: d.dep - x.fee, locked: d.locked + x.fee })
        tx.update(mRef, { joined: x.joined + 1 })
        tx.set(pRef, { name: d.name, joinedAt: serverTimestamp() })
        tx.set(doc(collection(db, 'tx')), { uid: me.id, type: 'entry', amount: -x.fee, ref: m.id, createdAt: serverTimestamp() })
      })
    } catch (e) { setMsg(e.message) }
  }

  return (
    <div className="card">
      <div className="row"><b>{m.title}</b><span className="mut">{m.game}</span></div>
      <div className="row mut"><span>{new Date(m.time).toLocaleString()}</span><span>{m.map}</span><span>{m.version}</span></div>
      <div className="row"><span>{t('fee')}: ৳{m.fee}</span><span>{t('prize')}: <b className="gold">৳{pool(m)}</b></span></div>
      <p className="mut">{m.max - m.joined} {t('left')}</p>
      {m.how && <p className="mut">{m.how}</p>}
      {mine && m.released && <Room id={m.id} />}
      {m.status === 'upcoming' && (mine ? <b>{t('joined')}</b> : <button className="pri" onClick={join}>{t('join')}</button>)}
      {msg && <p className="err">{msg}</p>}
    </div>
  )
}

export default function Matches({ me }) {
  const { t } = useT()
  const [list, setList] = useState([])
  const [tab, setTab] = useState('upcoming')
  useEffect(() => onSnapshot(collection(db, 'matches'), s =>
    setList(s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => a.time - b.time))), [])
  const shown = list.filter(m => GROUP[tab].includes(m.status))
  return (
    <>
      <div className="tabs">{Object.keys(GROUP).map(k => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t(k)}</button>)}</div>
      {shown.length ? shown.map(m => <Card key={m.id} m={m} me={me} />) : <p className="mut">{t('empty')}</p>}
    </>
  )
}
