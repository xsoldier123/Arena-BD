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
  const x = JSON.parse(sessionStorage.getItem('signup') || '{}')
  const [ok, setOk] = useState(!!x.age)
  const [age, setAge] = useState(false)
  const [fail, setFail] = useState(false)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (!ok) return
    attempt(async () => { await make(user, x.name, x.ref, t); sessionStorage.removeItem('signup') }).then(done => !done && setFail(true))
  }, [ok, tick])
  if (!ok) return (
    <div className="auth center">
      <h1 className="brand"><Ic n="gamepad" /> ARENA BD</h1>
      <label className="chk"><input type="checkbox" checked={age} onChange={e => setAge(e.target.checked)} />{t('age')}</label>
      <button className="btn pri" disabled={!age} onClick={() => setOk(true)}>{t('continue')}</button>
      <button className="btn link" onClick={() => signOut(auth)}>{t('logout')}</button>
    </div>
  )
  if (fail) return (
    <div className="pad center">
      <p className="err">{t('setupFail')}</p>
      <button className="btn pri" style={{ marginBottom: 10 }} onClick={() => { setFail(false); setTick(tick + 1) }}>{t('retry')}</button>
      <button className="btn" onClick={() => signOut(auth)}><Ic n="right-from-bracket" /> {t('logout')}</button>
    </div>
  )
  return <div className="splash"><Ic n="gamepad" /><span>ARENA BD</span></div>
}
