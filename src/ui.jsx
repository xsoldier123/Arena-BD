import { useState } from 'react'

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

export const Modal = ({ title, onClose, children }) => (
  <div className="back" onClick={onClose}>
    <div className="sheet" onClick={e => e.stopPropagation()}>
      <div className="row"><h3>{title}</h3><button className="ico" onClick={onClose} aria-label="Close"><Ic n="xmark" /></button></div>
      {children}
    </div>
  </div>
)
