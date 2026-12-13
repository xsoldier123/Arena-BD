import { useEffect, useState } from 'react'
import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, increment, onSnapshot, serverTimestamp, writeBatch } from 'firebase/firestore'
import { db } from './firebase'
import { Ic, Modal, Ask, Field, Toggle, Submit, AB, Loader, Copy } from './ui'
import { list, audit, entry, pool, n, useBusy, toast, removeMatch, exportMatches, newMid, setStatus, cancelMatch, notify, ymKey } from './lib'

const SIZE = { solo: 1, duo: 2, squad: 4 }
const blank = { title: '', game: '', time: '', type: 'solo', fee: '', prizeMode: 'fixed', prizeValue: '', max: 50, map: '', min: 2, autoCancel: false, perKill: '', rules: '' }
const NUM = ['fee', 'prizeValue', 'max', 'min', 'perKill']
const OPT = ['perKill', 'map']
const FORM = [['title', 'Title'], ['game', 'Game'], ['time', 'Start time', 'datetime-local'], ['type', 'Match type', ['solo', 'duo', 'squad']],
  ['fee', 'Entry fee per player (৳)', 'number'], ['prizeMode', 'Prize mode', ['fixed', 'percent']], ['prizeValue', 'Prize (৳ or %)', 'number'], ['perKill', 'Reward per kill (৳, optional)', 'number'],
  ['max', 'Max players', 'number'], ['min', 'Minimum players', 'number'], ['autoCancel', 'Auto-cancel and refund if the minimum is not met', 'check'], ['map', 'Map'], ['rules', 'Rules', 'area']]

function GamePick({ value, onChange, setAsk }) {
  const [games, setGames] = useState([])
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  useEffect(() => onSnapshot(collection(db, 'games'), s => setGames(list(s).sort((a, b) => a.name.localeCompare(b.name)))), [])
  useEffect(() => { if (!value && games.length) onChange(games[0].name) }, [games])
  const add = async () => {
    const v = name.trim()
    if (!v) throw new Error('Type a game name.')
    if (games.some(g => g.name.toLowerCase() === v.toLowerCase())) throw new Error('This game already exists.')
    await addDoc(collection(db, 'games'), { name: v })
    onChange(v); setName(''); setAdding(false)
  }
  const del = () => {
    const g = games.find(x => x.name === value)
    if (g) setAsk({ title: `Delete ${g.name}?`, text: 'Matches already created keep their game name.', ok: 'Delete', done: 'Game deleted', onSubmit: async () => { await deleteDoc(doc(db, 'games', g.id)); onChange('') } })
  }
  return (
    <div>
      <span className="lbl">Game</span>
      <div className="row" style={{ margin: '4px 0 10px' }}>
        <select value={value} onChange={e => onChange(e.target.value)} required>
          {!games.length && <option value="">Add a game with +</option>}
          {games.map(g => <option key={g.id}>{g.name}</option>)}
        </select>
        <button type="button" className="ico" onClick={() => setAdding(!adding)} aria-label="Add game"><Ic n="plus" /></button>
        <button type="button" className="ico" onClick={del} aria-label="Delete game"><Ic n="trash" /></button>
      </div>
      {adding && (
        <div className="row" style={{ marginBottom: 10 }}>
          <input value={name} onChange={e => setName(e.target.value)} placeholder="New game name, e.g. PUBG" />
          <AB className="btn pri" ok="Game added" onClick={add}>Add</AB>
        </div>
      )}
    </div>
  )
}

function PRow({ nm, gid, u, me, setAsk }) {
  const ban = () => setAsk({ title: `Ban ${u.name || 'user'}?`, fields: [['reason', 'Reason (the user will see it)']], ok: 'Ban', done: 'User banned', onSubmit: v => setStatus(me, u, 'banned', v.reason) })
  return (
    <div className="pl">
      <div className="row">
        <span><Ic n="user" /> {nm} <span className="mut">{gid}</span></span>
        {u.status === 'banned' ? <span className="badge bad">banned</span> : u.id !== me.id && (me.role === 'admin' || (u.role || 'user') === 'user') && <button className="ico" onClick={ban} aria-label="Ban user"><Ic n="ban" /></button>}
      </div>
      {(u.email || u.phone) && <Copy text={u.email || u.phone} />}
    </div>
  )
}

function Teams({ id, me, setAsk }) {
  const [rows, setRows] = useState(null)
  useEffect(() => {
    (async () => {
      const ps = list(await getDocs(collection(db, 'matches', id, 'players')))
      const us = await Promise.all(ps.map(p => getDoc(doc(db, 'users', p.id))))
      setRows(ps.map((p, i) => ({ p, u: { id: p.id, ...us[i].data() } })))
    })()
  }, [id])
  if (!rows) return <Loader />
  if (!rows.length) return <p className="mut">No players yet.</p>
  return rows.map(({ p, u }) => (p.ids || []).map((gid, i) => <PRow key={p.id + i} nm={(p.names || [])[i] || p.name} gid={gid} u={u} me={me} setAsk={setAsk} />))
}

function Find({ q, setQ, ms, me, setAsk }) {
  const [hits, setHits] = useState(null)
  const [busy, wrap] = useBusy()
  const go = wrap(async e => {
    e.preventDefault()
    const k = q.trim().toLowerCase()
    if (k.length < 3) throw new Error('Type at least 3 characters.')
    const out = []
    await Promise.all([...(ms || [])].sort((a, b) => b.time - a.time).slice(0, 80).map(async x => {
      const s = await getDocs(collection(db, 'matches', x.id, 'players'))
      s.forEach(p => {
        const d = p.data(), ids = d.ids || []
        ids.forEach((gid, i) => {
          const nm = (d.names || [])[i] || d.name
          if (`${nm} ${gid} ${d.name}`.toLowerCase().includes(k)) out.push({ x, uid: p.id, nm, gid })
        })
      })
    }))
    const us = {}
    await Promise.all([...new Set(out.map(o => o.uid))].map(async id => { us[id] = { id, ...(await getDoc(doc(db, 'users', id))).data() } }))
    setHits(out.map(o => ({ ...o, u: us[o.uid] })))
  })
  return (
    <>
      <form onSubmit={go} className="row" style={{ marginBottom: 12 }}>
        <input value={q} onChange={e => { setQ(e.target.value); setHits(null) }} placeholder="Match ID, title, player name or ID" />
        <Submit busy={busy} className="btn"><Ic n="magnifying-glass" /> Find</Submit>
      </form>
      {hits && (hits.length ? hits.map((o, i) => (
        <div className="card" key={i}>
          <div className="row"><b>{o.x.mid || o.x.id}</b><span className="mut">{o.x.title}</span></div>
          <PRow nm={o.nm} gid={o.gid} u={o.u} me={me} setAsk={setAsk} />
        </div>
      )) : <p className="mut">No player found.</p>)}
    </>
  )
}

function ResultSheet({ x, me, onClose }) {
  const [rows, setRows] = useState(null)
  const [q, setQ] = useState('')
  useEffect(() => {
    getDocs(collection(db, 'matches', x.id, 'players')).then(s => setRows(list(s).map(p => ({ ...p, place: p.place || '', kills: p.kills ?? '', reward: p.reward ?? '' }))))
  }, [x.id])
  const set = (id, k, v) => setRows(rows.map(r => {
    if (r.id !== id) return r
    const next = { ...r, [k]: v }
    if (k === 'kills' && x.perKill > 0) next.reward = String(Math.max(0, (Number(r.reward) || 0) + ((Number(v) || 0) - (Number(r.kills) || 0)) * x.perKill))
    return next
  }))
  if (!rows) return <Modal title="Result" onClose={onClose}><Loader /></Modal>

  const total = rows.reduce((s, r) => s + (Number(r.reward) || 0), 0), max = pool(x)
  const shown = rows.filter(r => `${r.name} ${(r.ids || []).join(' ')} ${(r.names || []).join(' ')}`.toLowerCase().includes(q.toLowerCase()))
  const save = async publish => {
    const places = rows.map(r => Number(r.place)).filter(Boolean)
    if (new Set(places).size < places.length) throw new Error('Two teams have the same place.')
    if (publish && total > max) throw new Error(`Rewards ৳${total} are more than the prize pool ৳${max}.`)
    const b = writeBatch(db), ym = ymKey()
    rows.forEach(r => {
      const k = Number(r.kills) || 0, w = Number(r.reward) || 0, pl = Number(r.place) || 0
      b.update(doc(db, 'matches', x.id, 'players', r.id), { place: pl, kills: k, reward: w })
      if (publish) {
        b.update(doc(db, 'users', r.id), { locked: increment(-x.fee * n(r)), completed: increment(1), kills: increment(k), [`mo.m${ym}.k`]: increment(k), ...(w && { win: increment(w), earned: increment(w), [`mo.m${ym}.e`]: increment(w) }), ...(pl === 1 && { wins: increment(1) }) })
        if (w) entry(b, r.id, 'prize', w, x.id)
      }
    })
    if (publish) {
      b.update(doc(db, 'matches', x.id), { status: 'completed', revenue: x.joined * x.fee - total })
      b.delete(doc(db, 'matches', x.id, 'room', 'info'))
      audit(b, me, 'complete_match', x.id, x.status, 'completed')
    }
    await b.commit()
    if (publish) onClose()
  }
  return (
    <Modal title={`Result: ${x.title}`} onClose={onClose} sticky>
      <p className={total > max ? 'bad' : 'mut'}>Prize pool ৳{max}, assigned ৳{total}, teams {rows.length}</p>
      {x.perKill > 0 && <p className="mut">Per kill ৳{x.perKill}: entering kills fills the reward automatically. You can still edit the reward to add extra.</p>}
      <Field i="magnifying-glass" placeholder="Search name or game ID" value={q} onChange={e => setQ(e.target.value)} />
      {shown.map(r => (
        <div className="card" key={r.id}>
          {(r.ids || []).map((id, i) => <div key={id + i}><Ic n="user" /> {(r.names || [])[i] || r.name} <span className="mut">{id}</span></div>)}
          <div className="grid3" style={{ marginTop: 8 }}>
            <label>Place<input type="number" min="1" value={r.place} onChange={e => set(r.id, 'place', e.target.value)} /></label>
            <label>Kills<input type="number" min="0" value={r.kills} onChange={e => set(r.id, 'kills', e.target.value)} /></label>
            <label>Reward ৳<input type="number" min="0" value={r.reward} onChange={e => set(r.id, 'reward', e.target.value)} /></label>
          </div>
        </div>
      ))}
      <div className="row">
        <AB className="btn" ok="Draft saved" onClick={() => save(false)}><Ic n="floppy-disk" /> Save draft</AB>
        <AB className="btn pri" ok="Result published, rewards paid" onClick={() => save(true)}><Ic n="flag-checkered" /> Publish and pay</AB>
      </div>
    </Modal>
  )
}

function Export({ onClose }) {
  const d = new Date(), p2 = x => String(x).padStart(2, '0')
  const iso = x => `${x.getFullYear()}-${p2(x.getMonth() + 1)}-${p2(x.getDate())}`
  const [from, setFrom] = useState(iso(new Date(d.getFullYear(), d.getMonth(), 1)))
  const [to, setTo] = useState(iso(d))
  const [busy, wrap] = useBusy()
  const month = k => { setFrom(iso(new Date(d.getFullYear(), d.getMonth() - k, 1))); setTo(iso(new Date(d.getFullYear(), d.getMonth() - k + 1, 0))) }
  const go = wrap(async e => {
    e.preventDefault()
    const c = await exportMatches(from, to)
    if (!c) throw new Error('No matches in this date range.')
    toast(`Exported ${c} matches`)
    onClose()
  })
  return (
    <Modal title="Export matches (JSON)" onClose={onClose}>
      <form onSubmit={go}>
        <div className="row" style={{ marginBottom: 10 }}>
          <button type="button" className="btn" onClick={() => month(0)}>This month</button>
          <button type="button" className="btn" onClick={() => month(1)}>Last month</button>
        </div>
        <label>From<input type="date" value={from} onChange={e => setFrom(e.target.value)} required /></label>
        <label>To<input type="date" value={to} onChange={e => setTo(e.target.value)} required /></label>
        <Submit busy={busy}><Ic n="file-export" /> Download JSON</Submit>
      </form>
    </Modal>
  )
}

export default function MatchAdmin({ me }) {
  const [ms, setMs] = useState(null)
  const [m, setM] = useState(blank)
  const [tab, setTab] = useState('active')
  const [q, setQ] = useState('')
  const [show, setShow] = useState(false)
  const [exp, setExp] = useState(false)
  const [ask, setAsk] = useState(null)
  const [res, setRes] = useState(null)
  const [busy, wrap] = useBusy()
  useEffect(() => onSnapshot(collection(db, 'matches'), s => setMs(list(s))), [])
  const upd = k => e => setM({ ...m, [k]: e.target.value })
  const url = v => {
    const s = (v || '').trim()
    if (s && !/^https?:\/\//i.test(s)) throw new Error('The live link must start with https://')
    return s
  }

  const add = wrap(async e => {
    e.preventDefault()
    const d = { ...m, time: new Date(m.time).getTime(), size: SIZE[m.type], status: 'upcoming', joined: 0, released: false, createdBy: me.id, createdAt: serverTimestamp() }
    NUM.forEach(k => (d[k] = Number(m[k])))
    if (d.min > d.max) throw new Error('Minimum players cannot be more than max players.')
    let id
    do { id = newMid() } while ((await getDoc(doc(db, 'matches', id))).exists())
    d.mid = id
    const b = writeBatch(db)
    b.set(doc(db, 'matches', id), d); audit(b, me, 'add_match', id, null, m.title)
    await b.commit(); setM(blank); setShow(false)
  }, 'Match published')
  const release = x => setAsk({
    title: 'Release room', fields: [['id', 'Room ID'], ['pass', 'Room password'], ['live', 'Live link (YouTube or Facebook, optional)', true]], ok: 'Release', done: 'Room released',
    onSubmit: async v => {
      const live = url(v.live), b = writeBatch(db), ps = await getDocs(collection(db, 'matches', x.id, 'players'))
      b.set(doc(db, 'matches', x.id, 'room', 'info'), { id: v.id.trim(), pass: v.pass.trim() })
      b.update(doc(db, 'matches', x.id), { released: true, status: 'live', live })
      ps.forEach(p => notify(b, p.id, 'Room details released', `${x.title}: open the match to see the Room ID and password.`, 'match'))
      audit(b, me, 'release_room', x.id, x.status, 'live')
      await b.commit()
    },
  })
  const liveLink = x => setAsk({
    title: 'Live stream link', fields: [['live', 'YouTube or Facebook live link (empty removes it)', true]], ok: 'Save', done: 'Live link saved',
    onSubmit: v => writeBatch(db).update(doc(db, 'matches', x.id), { live: url(v.live) }).commit(),
  })
  const cancel = x => setAsk({
    title: 'Cancel this match?', text: 'Every joined player is refunded to their deposit balance.', ok: 'Cancel and refund', done: 'Match cancelled, players refunded',
    onSubmit: () => cancelMatch(x, me),
  })
  const del = x => setAsk({ title: 'Delete this match?', text: 'The match, its players and results are removed permanently.', ok: 'Delete', done: 'Match deleted', onSubmit: () => removeMatch(x.id, me) })

  const act = ['upcoming', 'live'], k = q.trim().toLowerCase()
  const rows = (ms || [])
    .filter(x => (k ? `${x.mid || ''} ${x.id} ${x.title} ${x.game}`.toLowerCase().includes(k) : (tab === 'active') === act.includes(x.status)))
    .sort((a, b) => (tab === 'active' && !k ? a.time - b.time : b.time - a.time))
  return (
    <>
      <Find q={q} setQ={setQ} ms={ms} me={me} setAsk={setAsk} />
      <div className="row" style={{ marginBottom: 12 }}>
        <button className="btn pri" onClick={() => setShow(true)}><Ic n="plus" /> New match</button>
        <button className="btn" onClick={() => setExp(true)}><Ic n="file-export" /> Export</button>
      </div>
      <div className="tabs">
        <button className={`btn ${tab === 'active' ? 'on' : ''}`} onClick={() => setTab('active')}><Ic n="bolt" /> Active</button>
        <button className={`btn ${tab === 'done' ? 'on' : ''}`} onClick={() => setTab('done')}><Ic n="clock-rotate-left" /> History</button>
      </div>
      {!ms ? <Loader /> : rows.length ? rows.map(x => (
        <div className="card" key={x.id}>
          <div className="row"><b>{x.title}</b><span className={`badge ${x.status === 'cancelled' ? 'bad' : x.status === 'upcoming' ? '' : 'ok'}`}>{x.status}</span></div>
          <div className="row" style={{ justifyContent: 'flex-start', margin: '6px 0' }}><Copy text={x.mid || x.id} label={`ID: ${x.mid || x.id}`} /></div>
          <div className="mut"><Ic n="calendar" /> {new Date(x.time).toLocaleString()}</div>
          <div className="mut"><Ic n="gamepad" /> {x.game} ({x.type}), ৳{x.fee} per player</div>
          <div className="mut"><Ic n="users" /> Min {x.min || 0}, max {x.max}{x.autoCancel ? ', auto-cancel on' : ''}</div>
          <Toggle title={`Players joined (${x.joined})`}><Teams id={x.id} me={me} setAsk={setAsk} /></Toggle>
          <div className="row">
            {act.includes(x.status) ? (
              <>
                {x.status === 'upcoming' && <button className="btn" onClick={() => release(x)}><Ic n="key" /> Room</button>}
                <button className="btn" onClick={() => liveLink(x)}><Ic n="tower-broadcast" /> Live link</button>
                <button className="btn" onClick={() => setRes(x)}><Ic n="flag-checkered" /> Result</button>
                <button className="btn" onClick={() => cancel(x)}><Ic n="rotate-left" /> Cancel</button>
              </>
            ) : <button className="btn" onClick={() => del(x)}><Ic n="trash" /> Delete</button>}
          </div>
        </div>
      )) : <p className="mut">{k ? 'No match found.' : tab === 'active' ? 'No active matches.' : 'No finished matches.'}</p>}
      {show && (
        <Modal title="New match" onClose={() => setShow(false)} sticky>
          <form onSubmit={add}>
            {FORM.map(([key, l, o]) => key === 'game'
              ? <GamePick key={key} value={m.game} onChange={v => setM(p => ({ ...p, game: v }))} setAsk={setAsk} />
              : o === 'check'
                ? <label key={key} className="chk"><input type="checkbox" checked={!!m[key]} onChange={e => setM({ ...m, [key]: e.target.checked })} />{l}</label>
                : (
                  <label key={key}>{l}
                    {Array.isArray(o)
                      ? <select value={m[key]} onChange={upd(key)}>{o.map(x => <option key={x}>{x}</option>)}</select>
                      : o === 'area' ? <textarea value={m[key]} onChange={upd(key)} />
                      : <input type={o || 'text'} value={m[key]} onChange={upd(key)} required={!OPT.includes(key)} />}
                  </label>
                ))}
            <Submit busy={busy}><Ic n="floppy-disk" /> Publish match</Submit>
          </form>
        </Modal>
      )}
      {exp && <Export onClose={() => setExp(false)} />}
      {ask && <Ask {...ask} onClose={() => setAsk(null)} />}
      {res && <ResultSheet x={res} me={me} onClose={() => setRes(null)} />}
    </>
  )
}
