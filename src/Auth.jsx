import { useState } from 'react'
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signInWithPopup } from 'firebase/auth'
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore'
import { auth, db, google } from './firebase'
import { useT } from './i18n'
import { Ic, Field } from './ui'

const profile = (u, name) => setDoc(doc(db, 'users', u.uid), {
  name: name || u.displayName || '', email: u.email, role: 'user', status: 'active',
  dep: 0, win: 0, bonus: 0, locked: 0, completed: 0, wCount: 0, joined: 0, kills: 0, wins: 0, age18: true,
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
      <h1 className="brand"><Ic n="gamepad" /> ARENA BD</h1>
      {mode === 'signup' && <Field i="user" placeholder={t('name')} value={f.name} onChange={set('name')} required />}
      <Field i="envelope" type="email" placeholder={t('email')} value={f.email} onChange={set('email')} required />
      <Field i="lock" type="password" placeholder={t('password')} value={f.password} onChange={set('password')} minLength={6} required />
      <label className="chk"><input type="checkbox" checked={age} onChange={e => setAge(e.target.checked)} />{t('age')}</label>
      {err && <p className="err">{err}</p>}
      <button className="btn pri"><Ic n={mode === 'login' ? 'right-to-bracket' : 'user-plus'} /> {t(mode)}</button>
      <button type="button" className="btn" onClick={g}><Ic n="g" /> {t('google')}</button>
      <button type="button" className="btn link" onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}>{t(mode === 'login' ? 'signup' : 'login')}</button>
      <button type="button" className="btn link" onClick={toggle}><Ic n="language" /> {lang === 'bn' ? 'English' : 'বাংলা'}</button>
    </form>
  )
}
