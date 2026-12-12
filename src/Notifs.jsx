import { useEffect, useState } from 'react'
import { collection, doc, onSnapshot, query, serverTimestamp, updateDoc, where, writeBatch } from 'firebase/firestore'
import { db } from './firebase'
import { useT } from './i18n'
import { Ic, Modal, AB } from './ui'
import { list, toast } from './lib'

const DAY7 = 7 * 864e5
const ms = x => (x ? x.toMillis() : Date.now())
const ICON = { account: 'user-shield', payment: 'wallet', match: 'gamepad', reward: 'gift', message: 'envelope', info: 'bullhorn' }

export function useNotifs(me) {
  const [a, setA] = useState([])
  const [b, setB] = useState([])
  useEffect(() => {
    if (!me) return
    const watch = (uid, set) => {
      let first = true
      return onSnapshot(query(collection(db, 'notifs'), where('uid', '==', uid)), s => {
        set(list(s))
        if (!first) s.docChanges().forEach(c => {
          if (c.type !== 'added' || c.doc.metadata.hasPendingWrites) return
          const n = c.doc.data()
          toast(n.title)
          if (window.Notification && Notification.permission === 'granted') new Notification(n.title, { body: n.body })
        })
        first = false
      }, () => {})
    }
    const x = watch(me.id, setA), y = watch('all', setB)
    return () => { x(); y() }
  }, [me && me.id])
  useEffect(() => {
    const old = a.filter(n => n.createdAt && ms(n.createdAt) < Date.now() - DAY7).slice(0, 20)
    if (old.length) { const w = writeBatch(db); old.forEach(n => w.delete(doc(db, 'notifs', n.id))); w.commit().catch(() => {}) }
  }, [a])
  const items = [...a, ...b].filter(n => ms(n.createdAt) > Date.now() - DAY7).sort((x, y) => ms(y.createdAt) - ms(x.createdAt))
  const seen = me ? ms(me.notifSeen || me.createdAt) : 0
  return { items, seen, unread: items.filter(n => ms(n.createdAt) > seen).length }
}

export function NotifSheet({ nt, me, onClose }) {
  const { t } = useT()
  const perm = window.Notification && Notification.permission
  return (
    <Modal title={t('notifs')} onClose={onClose}>
      <div className="row" style={{ marginBottom: 12 }}>
        <AB className="btn pri" onClick={() => updateDoc(doc(db, 'users', me.id), { notifSeen: serverTimestamp() })}><Ic n="check-double" /> {t('readAll')}</AB>
        {perm === 'default' && <button className="btn" onClick={() => Notification.requestPermission().then(onClose)}><Ic n="bell" /> {t('alertsOn')}</button>}
      </div>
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
