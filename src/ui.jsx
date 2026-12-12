import { useEffect, useState } from 'react'
import { attempt, msg, toast } from './lib'

export const Ic = ({ n, b }) => <i className={`fa-${b ? 'brands' : 'solid'} fa-${n}`} aria-hidden="true" />
export const Field = ({ i, b, ...p }) => <div className="in"><Ic n={i} b={b} /><input {...p} /></div>

export function Copy({ text, label }) {
  const [ok, setOk] = useState(false)
  const go = async e => {
    e.stopPropagation()
    try { await navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1200) } catch {}
  }
  return <button type="button" className="chip" onClick={go}>{label ?? text} <Ic n={ok ? 'check' : 'copy'} /></button>
}

export const Modal = ({ title, onClose, sticky, children }) => (
  <div className="back" onClick={sticky ? undefined : onClose}>
    <div className="sheet" onClick={e => e.stopPropagation()}>
      <div className="row"><h3>{title}</h3><button className="ico" onClick={onClose} aria-label="Close"><Ic n="xmark" /></button></div>
      {children}
    </div>
  </div>
)

export const Loader = () => <div className="load"><Ic n="spinner fa-spin" /></div>

export const Submit = ({ busy, className = 'btn pri', children }) => (
  <button className={`${className} ${busy ? 'busy' : ''}`} disabled={busy}>{busy && <Ic n="spinner fa-spin sp" />}{children}</button>
)

export function AB({ onClick, ok, className = 'btn', children, ...p }) {
  const [busy, setBusy] = useState(false)
  const go = async e => {
    e.stopPropagation()
    if (busy) return
    setBusy(true)
    await attempt(() => onClick(e), ok)
    setBusy(false)
  }
  return <button type="button" {...p} className={`${className} ${busy ? 'busy' : ''}`} disabled={busy} onClick={go}>{busy && <Ic n="spinner fa-spin sp" />}{children}</button>
}

export function Toggle({ title, open = false, children }) {
  const [o, setO] = useState(open)
  return (
    <div className="tg">
      <button type="button" className="tgh" onClick={() => setO(!o)} aria-expanded={o}><span>{title}</span><Ic n={o ? 'chevron-up' : 'chevron-down'} /></button>
      {o && <div className="tgb">{children}</div>}
    </div>
  )
}

export function Toasts() {
  const [items, setItems] = useState([])
  useEffect(() => {
    const on = e => {
      const id = Math.random()
      setItems(l => [...l, { id, ...e.detail }])
      setTimeout(() => setItems(l => l.filter(t => t.id !== id)), 3500)
    }
    window.addEventListener('toast', on)
    return () => window.removeEventListener('toast', on)
  }, [])
  return (
    <div className="toasts" aria-live="polite">
      {items.map(t => <div key={t.id} className={`toast ${t.type}`}><Ic n={t.type === 'ok' ? 'circle-check' : 'circle-exclamation'} /> {t.msg}</div>)}
    </div>
  )
}

export function Ask({ title, text, fields = [], ok = 'OK', done = 'Done', onSubmit, onClose }) {
  const [v, setV] = useState({})
  const [busy, setBusy] = useState(false)
  const go = async e => {
    e.preventDefault(); setBusy(true)
    try { await onSubmit(v); toast(done); onClose() } catch (x) { toast(msg(x), 'err'); setBusy(false) }
  }
  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={go}>
        {text && <p className="mut">{text}</p>}
        {fields.map(([k, l, opt]) => <label key={k}>{l}<input value={v[k] || ''} onChange={e => setV({ ...v, [k]: e.target.value })} required={!opt} /></label>)}
        <Submit busy={busy}>{ok}</Submit>
      </form>
    </Modal>
  )
}
