import { useEffect, useRef, useState } from 'react'
import { RecaptchaVerifier, linkWithPhoneNumber, reauthenticateWithPhoneNumber, signInWithPhoneNumber } from 'firebase/auth'
import { auth } from './firebase'
import { useT } from './i18n'
import { Ic, Field, Modal, Submit } from './ui'
import { useBusy } from './lib'

export default function PhoneOtp({ mode, phone, onDone, onClose }) {
  const { t } = useT()
  const [conf, setConf] = useState(null)
  const [code, setCode] = useState('')
  const [busy, wrap] = useBusy()
  const vr = useRef(null)
  const send = wrap(async () => {
    try {
      vr.current = vr.current || new RecaptchaVerifier(auth, 'rc', { size: 'invisible' })
      const fn = { signin: signInWithPhoneNumber, link: linkWithPhoneNumber, reauth: reauthenticateWithPhoneNumber }[mode]
      setConf(await fn(mode === 'signin' ? auth : auth.currentUser, phone, vr.current))
    } catch (x) {
      try { vr.current && vr.current.clear() } catch {}
      vr.current = null
      throw x
    }
  })
  useEffect(() => { send(); return () => { try { vr.current && vr.current.clear() } catch {} } }, [])
  const verify = wrap(async e => { e.preventDefault(); onDone(await conf.confirm(code.trim())) })
  return (
    <Modal title={t('otpTitle')} onClose={onClose} sticky>
      <p className="mut">{conf ? t('otpSent').replace('{p}', phone) : t('sending')}</p>
      <div id="rc" />
      {conf && (
        <form onSubmit={verify}>
          <Field i="key" inputMode="numeric" placeholder={t('code')} value={code} onChange={e => setCode(e.target.value)} required />
          <Submit busy={busy}><Ic n="shield-halved" /> {t('verify')}</Submit>
        </form>
      )}
      {!conf && !busy && <button className="btn" onClick={send}><Ic n="rotate-right" /> {t('sendCode')}</button>}
    </Modal>
  )
}
