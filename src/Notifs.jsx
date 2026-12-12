import { useEffect, useState } from 'react'
import { collection, doc, onSnapshot, query, serverTimestamp, updateDoc, where, writeBatch } from 'firebase/firestore'
import { db } from './firebase'
import { useT } from './i18n'
import { Ic, Modal, AB } from './ui'
import { list, popup } from './lib'

const DAY7 = 7 * 864e5
const ms = x => (x ? x.toMillis() : Date.now())
const ICON = { account: 'user-shield', payment: 'wallet', match: 'gamepad', reward: 'gift', message: 'envelope', info: 'bullhorn' }
const perm = () => (window.Notification ? Notification.permission : 'unsupported')

export function useNotifs(me) {
  const [a, setA] = useState([])
  const [b, setB] = useState([])
  useEffect(() => {
    if (!me) return
    const watch = (uid, set) => {
      let armed = false
      return onSnapshot(query(collection(db, 'notifs'), where('uid', '==', uid)), s => {
        set(list(s))
        if (armed) s.docChanges().forEach(c => { if (c.type === 'added' && !c.doc.metadata.hasPendingWrites) popup(c.doc.data().title, c.doc.data().body) })
        if (!s.metadata.fromCache) armed = true
      }, () => {})
    }
    const x = watch(me.id, setA), y = watch('all', setB)
    return () => { x(); y() }
  }, [me && me.id])
  useEffect(() => {
    const old = a.filter(n => n.createdAt && ms(n.createdAt) < Date.now() - DAY7).slice(0, 20)
    if (old.length) { const w = writeBatch(db); old.forEach(n => w.delete(doc(db, 'notifs', n.id))); w.commit().catch(() => {}) }
  }, [a])
  const cleared = me && me.notifCleared ? me.notifCleared.toMillis() : 0
  const items = [...a, ...b].filter(n => ms(n.createdAt) > Date.now() - DAY7 && ms(n.createdAt) > cleared).sort((x, y) => ms(y.createdAt) - ms(x.createdAt))
  const seen = me ? ms(me.notifSeen || me.createdAt) : 0
  return { items, seen, unread: items.filter(n => ms(n.createdAt) > seen).length }
}

export function AlertPrompt() {
  const { t } = useT()
  const [hide, setHide] = useState(!!localStorage.nHide)
  const [p, setP] = useState(perm())
  if (hide || p !== 'default') return null
  return (
    <div className="prompt">
      <span><Ic n="bell" /> {t('alertsAsk')}</span>
      <span className="row">
        <button className="btn pri" onClick={() => Notification.requestPermission().then(setP)}>{t('alertsOn')}</button>
        <button className="btn link" onClick={() => { localStorage.nHide = 1; setHide(true) }}>{t('later')}</button>
      </span>
    </div>
  )
}

export function NotifSheet({ nt, me, onClose }) {
  const { t } = useT()
  const p = perm()
  const clear = async () => {
    const mine = nt.items.filter(n => n.uid === me.id)
    for (let i = 0; i < mine.length; i += 100) {
      const w = writeBatch(db)
      mine.slice(i, i + 100).forEach(n => w.delete(doc(db, 'notifs', n.id)))
      await w.commit()
    }
    await updateDoc(doc(db, 'users', me.id), { notifSeen: serverTimestamp(), notifCleared: serverTimestamp() })
  }
  return (
    <Modal title={t('notifs')} onClose={onClose}>
      <div className="row" style={{ marginBottom: 12 }}>
        <AB className="btn pri" onClick={() => updateDoc(doc(db, 'users', me.id), { notifSeen: serverTimestamp() })}><Ic n="check-double" /> {t('readAll')}</AB>
        {nt.items.length > 0 && <AB className="btn" ok={t('cleared')} onClick={clear}><Ic n="trash" /> {t('clearAll')}</AB>}
      </div>
      {p === 'default' && <button className="btn" style={{ marginBottom: 12 }} onClick={() => Notification.requestPermission().then(() => onClose())}><Ic n="bell" /> {t('alertsOn')}</button>}
      {p === 'granted' && <button className="btn link" onClick={() => popup('Arena BD', 'Notifications are working.')}><Ic n="bell" /> {t('testAlert')}</button>}
      {p === 'denied' && <p className="mut"><Ic n="bell-slash" /> {t('blocked')}</p>}
      {nt.items.length ? nt.items.map(n => (
        <div className={`nt ${ms(n.createdAt) > nt.seen ? 'new' : ''}`} key={n.id}>
          <b><Ic n={ICON[n.type] || 'bullhorn'} /> {n.title}</b>
          <p className="mut">{n.body}</p>
          <small className="mut">{n.createdAt ? n.createdAt.toDate().toLocaleString() : ''}</small>
        </div>
      )) : <p className="mut">{t('noNotifs')}</p>}
    </Modal>
  )
}
