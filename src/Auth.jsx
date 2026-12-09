import { useState } from 'react'
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signInWithPopup } from 'firebase/auth'
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore'
import { auth, db, google } from './firebase'
import { useT } from './i18n'

const profile = (u, name) => setDoc(doc(db, 'users', u.uid), {
  name: name || u.displayName || '', email: u.email, role: 'user', status: 'active',
  dep: 0, win: 0, bonus: 0, locked: 0, completed: 0, wCount: 0, age18: true,
  referCode: u.uid.slice(0, 6).toUpperCase(), createdAt: serverTimestamp(),
})

export default function Auth() {
  const { t, lang, toggle } = useT()
  const [mode, setMode] = useState('login')
  const [f, setF] = useState({ name: '', email: '', password: '' })
  const [age, setAge] = useState(false)
  const [err, setErr] = useState('')
  const set = k => e => setF({ ...f, [k]: e.target.value })

  const go = async e => {
    e.preventDefault(); setErr('')
    try {
      if (mode === 'login') await signInWithEmailAndPassword(auth, f.email, f.password)
      else {
        if (!age) return setErr(t('ageReq'))
        const { user } = await createUserWithEmailAndPassword(auth, f.email, f.password)
        await profile(user, f.name)
      }
    } catch (x) { setErr(x.code || x.message) }
  }
  const g = async () => {
    if (!age) return setErr(t('ageReq'))
    try {
      const { user } = await signInWithPopup(auth, google)
      if (!(await getDoc(doc(db, 'users', user.uid))).exists()) await profile(user)
    } catch (x) { setErr(x.code || x.message) }
  }

  return (
    <form className="auth" onSubmit={go}>
      <h1 className="brand">ARENA BD</h1>
      {mode === 'signup' && <input placeholder={t('name')} value={f.name} onChange={set('name')} required />}
      <input type="email" placeholder={t('email')} value={f.email} onChange={set('email')} required />
      <input type="password" placeholder={t('password')} value={f.password} onChange={set('password')} minLength={6} required />
      <label className="chk"><input type="checkbox" checked={age} onChange={e => setAge(e.target.checked)} />{t('age')}</label>
      {err && <p className="err">{err}</p>}
      <button className="pri">{t(mode)}</button>
      <button type="button" onClick={g}>{t('google')}</button>
      <button type="button" className="link" onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}>{t(mode === 'login' ? 'signup' : 'login')}</button>
      <button type="button" className="link" onClick={toggle}>{lang === 'bn' ? 'English' : 'বাংলা'}</button>
    </form>
  )
}
