import { useEffect, useState } from 'react'
import { useT } from './i18n'
import { Ic, Field, Modal, Submit } from './ui'
import { useBusy, otpApi } from './lib'

export default function EmailOtp({ purpose, email, onDone, onClose }) {
  const { t } = useT()
  const [sent, setSent] = useState(false)
  const [code, setCode] = useState('')
  const [left, setLeft] = useState(0)
  const [busy, wrap] = useBusy()
  const send = wrap(async () => { await otpApi('send', purpose); setSent(true); setLeft(60) }, t('codeSent'))
  const verify = wrap(async e => { e.preventDefault(); await otpApi('verify', purpose, code.trim()); await onDone() })
  useEffect(() => {
    if (left <= 0) return
    const id = setTimeout(() => setLeft(left - 1), 1000)
    return () => clearTimeout(id)
  }, [left])
  return (
    <Modal title={t('verifyEmail')} onClose={onClose} sticky>
      <p className="mut">{t('otpMail').replace('{e}', email || '')}</p>
      {!sent ? (
        <button className={`btn pri ${busy ? 'busy' : ''}`} onClick={send}>{busy && <Ic n="spinner fa-spin sp" />}<Ic n="paper-plane" /> {t('sendCode')}</button>
      ) : (
        <form onSubmit={verify}>
          <Field i="key" inputMode="numeric" maxLength={6} placeholder={t('code')} value={code} onChange={e => setCode(e.target.value)} required />
          <Submit busy={busy}><Ic n="shield-halved" /> {t('verify')}</Submit>
          <button type="button" className="btn link" disabled={left > 0 || busy} onClick={send}>{left > 0 ? `${t('resend')} (${left})` : t('resend')}</button>
        </form>
      )}
    </Modal>
  )
}
