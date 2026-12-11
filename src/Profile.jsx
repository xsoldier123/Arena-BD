import { useState } from 'react'
import { signOut } from 'firebase/auth'
import { doc, updateDoc } from 'firebase/firestore'
import { auth, db } from './firebase'
import { useT } from './i18n'
import { Ic, Modal, Field } from './ui'

const CT = [['facebook', 'Facebook link or username'], ['instagram', 'Instagram username'], ['whatsapp', 'WhatsApp number'], ['telegram', 'Telegram username']]

export default function Profile({ me, cfg }) {
  const { t } = useT()
  const [edit, setEdit] = useState(false)
  const [name, setName] = useState(me.name)
  const [page, setPage] = useState(null)
  const [c, setC] = useState(me.contacts || {})
  const [saved, setSaved] = useState(false)
  const save = async () => {
    const n = name.trim().slice(0, 30)
    if (n) await updateDoc(doc(db, 'users', me.id), { name: n })
    setEdit(false)
  }
  const saveC = async () => {
    await updateDoc(doc(db, 'users', me.id), { contacts: Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v.trim()])) })
    setSaved(true); setTimeout(() => setSaved(false), 1500)
  }
  const stats = [['gamepad', 'joinedM', me.joined], ['crosshairs', 'kills', me.kills], ['trophy', 'wins', me.wins]]
  const links = [['howToUse', 'circle-play', cfg.howToUse], ['howToDownload', 'download', cfg.howToDownload],
    ['whatsapp', 'headset', cfg.whatsapp && `https://wa.me/${cfg.whatsapp.replace(/\D/g, '')}`]]
  return (
    <>
      <div className="card center">
        <div className="av">{(me.name || '?')[0].toUpperCase()}</div>
        {edit
          ? <div className="row"><input value={name} onChange={e => setName(e.target.value)} maxLength={30} /><button className="btn pri" onClick={save}><Ic n="check" /> {t('save')}</button></div>
          : <h3>{me.name} <button className="ico" onClick={() => setEdit(true)} aria-label={t('edit')}><Ic n="pen" /></button></h3>}
        <div className="mut"><Ic n="envelope" /> {me.email}</div>
      </div>
      <div className="grid3">
        {stats.map(([i, l, v]) => <div className="card center" key={l}><Ic n={i} /><div className="amt">{v || 0}</div><small className="mut">{t(l)}</small></div>)}
      </div>
      <div className="card">
        <h3><Ic n="address-book" /> {t('contact')}</h3>
        <p className="mut">{t('contactHint')}</p>
        {CT.map(([k, ph]) => <Field key={k} b i={k} placeholder={ph} value={c[k] || ''} onChange={e => setC({ ...c, [k]: e.target.value })} />)}
        <button className="btn pri" onClick={saveC}><Ic n={saved ? 'check' : 'floppy-disk'} /> {saved ? t('saved') : t('save')}</button>
      </div>
      {cfg.ticketMsg && <div className="card mut"><Ic n="circle-info" /> {cfg.ticketMsg}</div>}
      {links.map(([k, i, href]) => href && <a key={k} className="btn menu" href={href} target="_blank" rel="noreferrer"><Ic n={i} /> {t(k)}</a>)}
      {['about', 'terms', 'privacy'].map((k, j) => <button key={k} className="btn menu" onClick={() => setPage(k)}><Ic n={['circle-info', 'file-contract', 'shield-halved'][j]} /> {t(k)}</button>)}
      <button className="btn menu bad" onClick={() => signOut(auth)}><Ic n="right-from-bracket" /> {t('logout')}</button>
      {page && <Modal title={t(page)} onClose={() => setPage(null)}><p className="pre">{cfg[page] || '-'}</p></Modal>}
    </>
  )
}
