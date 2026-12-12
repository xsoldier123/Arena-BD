import { useState } from 'react'
import { signOut } from 'firebase/auth'
import { auth } from './firebase'
import { useT } from './i18n'
import { Ic, Modal } from './ui'
import { getTheme, setTheme, share, shareText } from './lib'

export default function Drawer({ me, cfg, go, onClose }) {
  const { t, lang, toggle } = useT()
  const [theme, setT] = useState(getTheme())
  const [page, setPage] = useState(null)
  const pick = v => { setTheme(v); setT(v) }
  const wa = cfg.whatsapp && `https://wa.me/${cfg.whatsapp.replace(/\D/g, '')}`
  const ext = { target: '_blank', rel: 'noreferrer' }
  return (
    <>
      <div className="scrim" onClick={onClose}>
        <aside className="drawer" onClick={e => e.stopPropagation()}>
          <div className="row"><b className="brand"><Ic n="gamepad" /> ARENA BD</b><button className="ico" onClick={onClose} aria-label="Close"><Ic n="xmark" /></button></div>
          <span className="lbl"><Ic n="language" /> {t('language')}</span>
          <div className="seg">
            {[['en', 'English'], ['bn', 'বাংলা']].map(([k, l]) => <button key={k} className={`btn ${lang === k ? 'on' : ''}`} onClick={() => lang !== k && toggle()}>{l}</button>)}
          </div>
          <span className="lbl"><Ic n="circle-half-stroke" /> {t('theme')}</span>
          <div className="seg">
            {[['light', 'sun'], ['dark', 'moon'], ['system', 'circle-half-stroke']].map(([k, i]) => <button key={k} className={`btn ${theme === k ? 'on' : ''}`} onClick={() => pick(k)}><Ic n={i} /> {t(k)}</button>)}
          </div>
          {cfg.playStore && <a className="btn menu" href={cfg.playStore} {...ext}><Ic b n="google-play" /> Google Play</a>}
          {cfg.apk && <a className="btn menu" href={cfg.apk} {...ext}><Ic n="download" /> APK</a>}
          <button className="btn menu" onClick={() => share(shareText(me, cfg, t))}><Ic n="share-nodes" /> {t('shareApp')}</button>
          {wa && <a className="btn menu" href={wa} {...ext}><Ic n="headset" /> {t('whatsapp')}</a>}
          <button className="btn menu" onClick={() => { go('profile'); onClose() }}><Ic n="user-group" /> {t('referFriend')}</button>
          {[['about', 'circle-info'], ['privacy', 'shield-halved'], ['terms', 'file-contract']].map(([k, i]) => <button key={k} className="btn menu" onClick={() => setPage(k)}><Ic n={i} /> {t(k)}</button>)}
          <button className="btn menu bad" onClick={() => signOut(auth)}><Ic n="right-from-bracket" /> {t('logout')}</button>
        </aside>
      </div>
      {page && <Modal title={t(page)} onClose={() => setPage(null)}><p className="pre">{cfg[page] || '-'}</p></Modal>}
    </>
  )
}
