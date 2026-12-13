import { useState } from 'react'
import { createUserWithEmailAndPassword, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup } from 'firebase/auth'
import { auth, google } from './firebase'
import { useT } from './i18n'
import { Ic, Field, Submit } from './ui'
import { useBusy } from './lib'

export default function Auth({ start = 'login', onBack }) {
  const { t } = useT()
  const [mode, setMode] = useState(start)
  const [f, setF] = useState({ name: '', email: '', password: '' })
  const [age, setAge] = useState(false)
  const [refc, setRefc] = useState('')
  const [busy, wrap] = useBusy()
  const set = k => e => setF({ ...f, [k]: e.target.value })
  const keep = () => sessionStorage.setItem('signup', JSON.stringify({ name: f.name.trim(), ref: refc.trim(), age }))
  const go = wrap(async e => {
    e.preventDefault()
    if (mode === 'login') { await signInWithEmailAndPassword(auth, f.email, f.password); return }
    if (!age) throw new Error(t('ageReq'))
    keep()
    await createUserWithEmailAndPassword(auth, f.email, f.password)
  })
  const g = wrap(async () => {
    if (mode === 'signup' && !age) throw new Error(t('ageReq'))
    keep()
    await signInWithPopup(auth, google)
  })
  const reset = wrap(async e => {
    e.preventDefault()
    await sendPasswordResetEmail(auth, f.email.trim())
    setMode('login')
  }, t('resetSent'))

  if (mode === 'forgot') return (
    <form className="auth" onSubmit={reset}>
      <h1 className="brand"><Ic n="gamepad" /> ARENA BD</h1>
      <h3 className="center">{t('resetTitle')}</h3>
      <p className="mut center">{t('resetInfo')}</p>
      <Field i="envelope" type="email" placeholder={t('email')} value={f.email} onChange={set('email')} required />
      <Submit busy={busy}><Ic n="paper-plane" /> {t('sendReset')}</Submit>
      <button type="button" className="btn link" onClick={() => setMode('login')}><Ic n="arrow-left" /> {t('backLogin')}</button>
    </form>
  )
  return (
    <form className="auth" onSubmit={go}>
      <h1 className="brand"><Ic n="gamepad" /> ARENA BD</h1>
      {mode === 'signup' && <Field i="user" placeholder={t('name')} value={f.name} onChange={set('name')} required />}
      <Field i="envelope" type="email" placeholder={t('email')} value={f.email} onChange={set('email')} required />
      <Field i="lock" type="password" placeholder={t('password')} value={f.password} onChange={set('password')} minLength={6} required />
      {mode === 'signup' && <Field i="user-group" placeholder={t('referOpt')} value={refc} onChange={e => setRefc(e.target.value)} />}
      {mode === 'signup' && <label className="chk"><input type="checkbox" checked={age} onChange={e => setAge(e.target.checked)} />{t('age')}</label>}
      <Submit busy={busy}><Ic n={mode === 'login' ? 'right-to-bracket' : 'user-plus'} /> {t(mode)}</Submit>
      {mode === 'login' && <button type="button" className="btn link" onClick={() => setMode('forgot')}>{t('forgot')}</button>}
      <button type="button" className={`btn ${busy ? 'busy' : ''}`} onClick={g}><Ic n="g" /> {t('google')}</button>
      <button type="button" className="btn link" onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}>{t(mode === 'login' ? 'signup' : 'login')}</button>
      {onBack && <button type="button" className="btn link" onClick={onBack}><Ic n="arrow-left" /> {t('back')}</button>}
    </form>
  )
}
