import { useState } from 'react'
import { signOut } from 'firebase/auth'
import { doc, updateDoc } from 'firebase/firestore'
import { auth, db } from './firebase'
import { useT } from './i18n'
import { Ic, Field, AB, Copy } from './ui'
import { applyRef, share, shareText, attempt } from './lib'
import EmailOtp from './EmailOtp'

const CT = [['facebook', 'Facebook link or username'], ['instagram', 'Instagram username'], ['whatsapp', 'WhatsApp number'], ['telegram', 'Telegram username']]

export default function Profile({ me, cfg }) {
  const { t } = useT()
  const [edit, setEdit] = useState(false)
  const [name, setName] = useState(me.name)
  const [c, setC] = useState(me.contacts || {})
  const [code, setCode] = useState('')
  const [otp, setOtp] = useState(false)
  const toggle2fa = () => setOtp(true)
  const save = async () => {
    const n = name.trim().slice(0, 30)
    if (n) await updateDoc(doc(db, 'users', me.id), { name: n })
    setEdit(false)
  }
  const saveC = () => updateDoc(doc(db, 'users', me.id), { contacts: Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v.trim()])) })
  const stats = [['gamepad', 'joinedM', me.joined], ['crosshairs', 'kills', me.kills], ['trophy', 'wins', me.wins], ['user-group', 'referred', me.refCount]]
  const offer = cfg.offerOn && cfg.offerTarget > 0
  return (
    <>
      <div className="card center">
        <div className="av">{(me.name || '?')[0].toUpperCase()}</div>
        {edit
          ? <div className="row"><input value={name} onChange={e => setName(e.target.value)} maxLength={30} /><AB className="btn pri" ok={t('saved')} onClick={save}><Ic n="check" /> {t('save')}</AB></div>
          : <h3>{me.name} <button className="ico" onClick={() => setEdit(true)} aria-label={t('edit')}><Ic n="pen" /></button></h3>}
        <div className="mut"><Ic n="envelope" /> {me.email || me.phone}</div>
      </div>
      <div className="grid" style={{ marginBottom: 12 }}>
        {stats.map(([i, l, v]) => <div className="card center" key={l}><Ic n={i} /><div className="amt">{v || 0}</div><small className="mut">{t(l)}</small></div>)}
      </div>
      <div className="card">
        <h3><Ic n="gift" /> {t('refer')}</h3>
        <div className="row"><span className="mut">{t('myCode')}</span><Copy text={me.referCode} /></div>
        {cfg.refBonus > 0 && <p className="mut">{t('referInfo').replace('{n}', cfg.refBonus)}</p>}
        {offer && <div className="tip"><Ic n="bolt" /> {t('offerInfo').replaceAll('{t}', cfg.offerTarget).replace('{e}', cfg.offerExtra || 0).replace('{c}', me.refCount || 0)}</div>}
        {me.refBy
          ? <p className="mut">{t('refUsed')}: <b>{me.refBy}</b></p>
          : <div className="row" style={{ margin: '10px 0' }}><input placeholder={t('enterCode')} value={code} onChange={e => setCode(e.target.value)} /><AB className="btn pri" ok={t('refOk')} onClick={() => applyRef(me.id, code)}>{t('apply')}</AB></div>}
        <AB className="btn" onClick={() => share(shareText(me, cfg, t))}><Ic n="share-nodes" /> {t('shareApp')}</AB>
      </div>
      <div className="card">
        <h3><Ic n="shield-halved" /> {t('security')}</h3>
        <label className="chk"><input type="checkbox" checked={!!me.twoFA} onChange={toggle2fa} />{t('twoFA')}</label>
        <p className="mut">{t('twoFAHint')}</p>
      </div>
      <div className="card">
        <h3><Ic n="address-book" /> {t('contact')}</h3>
        <p className="mut">{t('contactHint')}</p>
        {CT.map(([k, ph]) => <Field key={k} b i={k} placeholder={ph} value={c[k] || ''} onChange={e => setC({ ...c, [k]: e.target.value })} />)}
        <AB className="btn pri" ok={t('saved')} onClick={saveC}><Ic n="floppy-disk" /> {t('save')}</AB>
      </div>
      {otp && <EmailOtp purpose="wallet" email={me.email} onClose={() => setOtp(false)} onDone={async () => { setOtp(false); const on = !me.twoFA; await attempt(() => updateDoc(doc(db, 'users', me.id), { twoFA: on }), on ? t('twoOn') : t('twoOff')) }} />}
      <button className="btn menu bad" onClick={() => signOut(auth)}><Ic n="right-from-bracket" /> {t('logout')}</button>
    </>
  )
}
