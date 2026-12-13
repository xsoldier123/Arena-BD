import { useEffect, useState } from 'react'
import { collection, doc, getDocs, onSnapshot, runTransaction, serverTimestamp } from 'firebase/firestore'
import { db } from './firebase'
import { useT } from './i18n'
import { Ic, Copy, Modal, Toggle, Loader, Submit } from './ui'
import { useBusy } from './lib'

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

function Names({ id }) {
  const { t } = useT()
  const [rows, setRows] = useState(null)
  useEffect(() => {
    getDocs(collection(db, 'matches', id, 'players')).then(s => setRows(s.docs.flatMap(d => {
      const p = d.data(), ns = (p.names || []).filter(Boolean)
      return ns.length ? ns : [p.name]
    })))
  }, [id])
  if (!rows) return <Loader />
  return rows.length ? rows.map((x, i) => <div className="pl" key={i}><Ic n="user" /> {x}</div>) : <p className="mut">{t('empty')}</p>
}

function Result({ id }) {
  const { t } = useT()
  const [rows, setRows] = useState(null)
  useEffect(() => {
    getDocs(collection(db, 'matches', id, 'players')).then(s => setRows(s.docs.map(d => d.data()).sort((a, b) => (a.place || 999) - (b.place || 999))))
  }, [id])
  if (!rows) return <Loader />
  return (
    <div>
      <div className="rh"><span>#</span><span>{t('player')}</span><span>{t('kills')}</span><span>{t('reward')}</span></div>
      {rows.map((r, i) => (
        <div className="rr" key={i}>
          <b className={`p${r.place}`}>{r.place || '-'}</b>
          <span>{(r.names || []).filter(Boolean).join(', ') || r.name}</span>
          <span>{r.kills || 0}</span>
          <b className="gold">{r.reward ? `৳${r.reward}` : '-'}</b>
        </div>
      ))}
    </div>
  )
}

function Join({ m, me, onClose }) {
  const { t } = useT()
  const max = m.size || 1
  const [ps, setPs] = useState([{ name: '', id: '' }])
  const [busy, wrap] = useBusy()
  const list = ps.map(p => ({ name: p.name.trim(), id: p.id.trim() })).filter(p => p.id)
  const set = (i, k) => e => setPs(ps.map((v, j) => (j === i ? { ...v, [k]: e.target.value.trimStart() } : v)))
  const go = wrap(async e => {
    e.preventDefault()
    if (new Set(list.map(p => p.id)).size < list.length) throw new Error(t('dupId'))
    await runTransaction(db, async tx => {
      const uRef = doc(db, 'users', me.id), mRef = doc(db, 'matches', m.id)
      const pRef = doc(db, 'matches', m.id, 'players', me.id), jRef = doc(db, 'users', me.id, 'joins', m.id)
      const [u, mm, p] = await Promise.all([tx.get(uRef), tx.get(mRef), tx.get(pRef)])
      if (p.exists()) { tx.set(jRef, { at: serverTimestamp() }); return }
      const d = u.data(), x = mm.data(), k = list.length, c = x.fee * k
      if (x.joined + k > x.max) throw new Error(t('full'))
      if (d.dep < c) throw new Error(t('needDep'))
      tx.update(uRef, { dep: d.dep - c, locked: d.locked + c, joined: (d.joined || 0) + 1 })
      tx.update(mRef, { joined: x.joined + k })
      tx.set(pRef, { name: d.name, ids: list.map(p => p.id), names: list.map(p => p.name), joinedAt: serverTimestamp() })
      tx.set(jRef, { at: serverTimestamp() })
      tx.set(doc(collection(db, 'tx')), { uid: me.id, type: 'entry', amount: -c, ref: m.id, createdAt: serverTimestamp() })
    })
    onClose()
  }, t('joinOk'))
  return (
    <Modal title={m.title} onClose={onClose} sticky>
      <form onSubmit={go}>
        {ps.map((p, i) => (
          <div key={i}>
            <span className="lbl">{i ? `${t('friend')} ${i}` : t('you')}</span>
            <div className="row" style={{ margin: '4px 0 10px' }}>
              <input placeholder={t('pName')} value={p.name} onChange={set(i, 'name')} required={!i || !!p.id} />
              <input placeholder={t('pId')} value={p.id} onChange={set(i, 'id')} required={!i || !!p.name} />
              {i > 0 && <button type="button" className="ico" onClick={() => setPs(ps.filter((_, j) => j !== i))} aria-label="Remove"><Ic n="xmark" /></button>}
            </div>
          </div>
        ))}
        {ps.length < max && <button type="button" className="btn" style={{ marginBottom: 10 }} onClick={() => setPs([...ps, { name: '', id: '' }])}><Ic n="user-plus" /> {t('addFriend')}</button>}
        {max > 1 && <p className="mut">{t('teamHint')}</p>}
        <Submit busy={busy}><Ic n="gamepad" /> {t('join')} ৳{m.fee * Math.max(1, list.length)}</Submit>
      </form>
    </Modal>
  )
}

function Details({ m, joined, onJoin, onClose }) {
  const { t } = useT()
  const rows = [['gamepad', m.game], ['calendar', new Date(m.time).toLocaleString()], ['map', m.map], ['users', m.type || 'solo'],
    ['ticket', `৳${m.fee}`], ['trophy', `৳${pool(m)}`], ['user-group', `${m.joined}/${m.max}`], ['crosshairs', m.perKill > 0 ? `৳${m.perKill} ${t('perKill')}` : '']]
  return (
    <Modal title={m.title} onClose={onClose}>
      {m.status === 'cancelled' && <div className="note"><Ic n="ban" /> {t('cancelMsg')}</div>}
      {rows.filter(r => r[1]).map(([i, v]) => <div className="line" key={i}><Ic n={i} /><span>{v}</span></div>)}
      <div className="line"><Ic n="hashtag" /><span>{t('mid')}: <span className="sel">{m.mid || m.id}</span></span></div>
      {m.autoCancel && m.status === 'upcoming' && <div className="line"><Ic n="circle-info" /><span>{t('minNote').replace('{n}', m.min)}</span></div>}
      {m.live && m.status !== 'cancelled' && /^https?:\/\//i.test(m.live) && <a className="btn pri" style={{ margin: '8px 0' }} href={m.live} target="_blank" rel="noreferrer"><Ic n="tower-broadcast" /> {t('watch')}</a>}
      {joined && m.released && ['upcoming', 'live'].includes(m.status) && <Room id={m.id} />}
      {m.status === 'completed' && <Toggle title={t('results')} open><Result id={m.id} /></Toggle>}
      {['upcoming', 'live'].includes(m.status) && <Toggle title={`${t('players')} (${m.joined})`}><Names id={m.id} /></Toggle>}
      {m.rules && <Toggle title={t('rules')}><p className="pre">{m.rules}</p></Toggle>}
      {m.status === 'upcoming' && !joined && <button className="btn pri" onClick={onJoin}><Ic n="gamepad" /> {t('join')}</button>}
    </Modal>
  )
}

export default function Matches({ me }) {
  const { t } = useT()
  const [list, setList] = useState(null)
  const [mine, setMine] = useState(new Set())
  const [tab, setTab] = useState('upcoming')
  const [game, setGame] = useState('')
  const [type, setType] = useState('')
  const [open, setOpen] = useState(null)
  const [joining, setJoining] = useState(null)
  useEffect(() => {
    const a = onSnapshot(collection(db, 'matches'), s => setList(s.docs.map(d => ({ id: d.id, ...d.data() })).sort((x, y) => x.time - y.time)))
    const b = onSnapshot(collection(db, 'users', me.id, 'joins'), s => setMine(new Set(s.docs.map(d => d.id))))
    return () => { a(); b() }
  }, [me.id])
  const pass = m => (!game || m.game === game) && (!type || (m.type || 'solo') === type)
  const inTab = (m, k) => (k === 'mine' ? mine.has(m.id) : GROUP[k].includes(m.status))
  const count = k => (list || []).filter(m => pass(m) && inTab(m, k)).length
  const shown = (list || []).filter(m => pass(m) && inTab(m, tab))
  const games = [...new Set((list || []).map(m => m.game).filter(Boolean))]
  const cur = (list || []).find(m => m.id === open)
  return (
    <>
      <div className="tabs">
        {Object.keys(GROUP).map(k => <button key={k} className={`btn ${tab === k ? 'on' : ''}`} onClick={() => setTab(k)}><Ic n={ICON[k]} /> {t(k)} <span className="cnt">{count(k)}</span></button>)}
      </div>
      <div className="fl">
        <select value={game} onChange={e => setGame(e.target.value)}><option value="">{t('allGames')}</option>{games.map(g => <option key={g}>{g}</option>)}</select>
        <select value={type} onChange={e => setType(e.target.value)}><option value="">{t('allTypes')}</option>{['solo', 'duo', 'squad'].map(x => <option key={x}>{x}</option>)}</select>
      </div>
      <div className="mgrid">{!list ? [1, 2, 3].map(i => <div key={i} className="card sk" />) : shown.length ? shown.map(m => (
        <div className="card tap mc" key={m.id} onClick={() => setOpen(m.id)}>
          <div className="row"><b><Ic n="gamepad" /> {m.title}</b><span className="badge">{[m.game, m.type || 'solo'].filter(Boolean).join(' - ')}</span></div>
          <div className="row mut"><span><Ic n="calendar" /> {new Date(m.time).toLocaleString()}</span><span>#{m.mid || m.id.slice(0, 6)}</span></div>
          <div className="row">
            <span><Ic n="ticket" /> ৳{m.fee}</span>
            {m.perKill > 0 && <span><Ic n="crosshairs" /> ৳{m.perKill} {t('perKill')}</span>}
            <b className="gold"><Ic n="trophy" /> ৳{pool(m)}</b>
          </div>
          {m.status === 'cancelled' && <div className="note"><Ic n="ban" /> {t('cancelMsg')}</div>}
          {m.status === 'upcoming' && <div className="bar"><span style={{ width: `${Math.min(100, (m.joined / m.max) * 100)}%` }} /></div>}
          <div className="row">
            {m.status === 'upcoming'
              ? <small className="mut">{m.max - m.joined} {t('left')}</small>
              : <span className={`badge ${m.status === 'cancelled' ? 'bad' : 'ok'}`}>{t(m.status)}</span>}
            {mine.has(m.id)
              ? <span className="badge ok"><Ic n="check" /> {t('joined')}</span>
              : m.status === 'upcoming' && <button className="btn pri" onClick={e => { e.stopPropagation(); setJoining(m) }}><Ic n="gamepad" /> {t('join')}</button>}
          </div>
        </div>
      )) : <p className="mut">{t('empty')}</p>}</div>
      {cur && <Details m={cur} joined={mine.has(cur.id)} onJoin={() => setJoining(cur)} onClose={() => setOpen(null)} />}
      {joining && <Join m={joining} me={me} onClose={() => setJoining(null)} />}
    </>
  )
}
