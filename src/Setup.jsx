import { useEffect, useState } from 'react'
import { signOut } from 'firebase/auth'
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore'
import { auth, db } from './firebase'
import { useT } from './i18n'
import { Ic } from './ui'
import { applyRef, attempt, toast, msg } from './lib'

const make = async (u, name, ref, t) => {
  const code = u.uid.slice(0, 6).toUpperCase(), b = writeBatch(db)
  b.set(doc(db, 'codes', code), { uid: u.uid })
  b.set(doc(db, 'users', u.uid), {
    name: name || u.displayName || (u.email || '').split('@')[0], email: u.email || '', role: 'user', status: 'active',
    dep: 0, win: 0, bonus: 0, locked: 0, completed: 0, wCount: 0, joined: 0, kills: 0, wins: 0, age18: true,
    referCode: code, createdAt: serverTimestamp(), lastActive: serverTimestamp(), refCount: 0,
  })
  await b.commit()
  if (ref) { try { await applyRef(u.uid, ref); toast(t('refOk')) } catch (x) { toast(msg(x), 'err') } }
}

export default function Setup({ user }) {
  const { t } = useT()
  const [fail, setFail] = useState(false)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const x = JSON.parse(sessionStorage.getItem('signup') || '{}')
    attempt(async () => { await make(user, x.name, x.ref, t); sessionStorage.removeItem('signup') }).then(ok => !ok && setFail(true))
  }, [tick])
  if (fail) return (
    <div className="pad center">
      <p className="err">{t('setupFail')}</p>
      <button className="btn pri" style={{ marginBottom: 10 }} onClick={() => { setFail(false); setTick(tick + 1) }}>{t('retry')}</button>
      <button className="btn" onClick={() => signOut(auth)}><Ic n="right-from-bracket" /> {t('logout')}</button>
    </div>
  )
  return <div className="splash"><Ic n="gamepad" /><span>ARENA BD</span></div>
}
