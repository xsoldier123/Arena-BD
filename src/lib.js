import { useState } from 'react'
import { collection, doc, getDocs, limit, query, serverTimestamp, where, writeBatch } from 'firebase/firestore'
import { db } from './firebase'

const E = {
  'auth/invalid-credential': 'Wrong email or password.', 'auth/invalid-email': 'Invalid email address.',
  'auth/email-already-in-use': 'This email is already registered.', 'auth/weak-password': 'Password is too weak (min 6 characters).',
  'auth/popup-closed-by-user': 'Sign-in was cancelled.', 'permission-denied': 'Permission denied. Contact support if this continues.',
  unavailable: 'No internet connection. Please try again.',
}
export const msg = x => E[x?.code] || x?.message || 'Something went wrong.'
export const toast = (m, type = 'ok') => window.dispatchEvent(new CustomEvent('toast', { detail: { msg: m, type } }))
export const attempt = async (fn, ok) => {
  try { await fn(); if (ok) toast(ok); return true } catch (x) { toast(msg(x), 'err'); return false }
}
export function useBusy() {
  const [busy, setBusy] = useState(false)
  const wrap = (fn, ok) => async (...a) => { if (busy) return; setBusy(true); await attempt(() => fn(...a), ok); setBusy(false) }
  return [busy, wrap]
}

export const n = p => (p.ids || []).length || p.size || 1
export const pool = m => (m.prizeMode === 'percent' ? Math.floor(m.joined * m.fee * m.prizeValue / 100) : m.prizeValue)
export const list = s => s.docs.map(d => ({ id: d.id, ...d.data() }))
export const audit = (b, me, action, target, before, after) =>
  b.set(doc(collection(db, 'audit')), { actor: me.id, role: me.role, action, target, before, after, createdAt: serverTimestamp() })
export const entry = (b, uid, type, amount, ref) => b.set(doc(collection(db, 'tx')), { uid, type, amount, ref, createdAt: serverTimestamp() })

const wipe = async refs => {
  for (let i = 0; i < refs.length; i += 20) {
    const b = writeBatch(db)
    refs.slice(i, i + 20).forEach(r => b.delete(r))
    await b.commit()
  }
}

export async function removeMatch(id, me) {
  const ps = await getDocs(collection(db, 'matches', id, 'players'))
  const refs = [doc(db, 'matches', id, 'room', 'info')]
  ps.forEach(p => refs.push(p.ref, doc(db, 'users', p.id, 'joins', id)))
  await wipe([...refs, doc(db, 'matches', id)])
  if (me) { const b = writeBatch(db); audit(b, me, 'delete_match', id, null, null); await b.commit() }
}

export async function exportMatches(from, to) {
  const a = new Date(`${from}T00:00:00`).getTime(), z = new Date(`${to}T23:59:59`).getTime()
  const s = await getDocs(query(collection(db, 'matches'), where('time', '>=', a), where('time', '<=', z)))
  const out = []
  for (const d of s.docs) {
    const p = await getDocs(collection(db, 'matches', d.id, 'players'))
    out.push({ id: d.id, ...d.data(), players: p.docs.map(x => ({ id: x.id, ...x.data() })) })
  }
  if (!out.length) return 0
  const json = JSON.stringify(out, (k, v) => (v && typeof v === 'object' && 'seconds' in v && 'nanoseconds' in v ? new Date(v.seconds * 1000).toISOString() : v), 2)
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url; link.download = `matches_${from}_to_${to}.json`; link.click()
  URL.revokeObjectURL(url)
  return out.length
}

export async function cleanup(me) {
  if (Date.now() - Number(localStorage.cleanAt || 0) < 6 * 36e5) return
  localStorage.cleanAt = Date.now()
  const ago = d => Date.now() - d * 864e5
  try {
    if (['admin', 'finance'].includes(me.role)) {
      for (const c of ['tx', 'payments']) {
        const s = await getDocs(query(collection(db, c), where('createdAt', '<', new Date(ago(30))), limit(300)))
        await wipe(s.docs.filter(d => d.data().status !== 'pending').map(d => d.ref))
      }
    }
    if (['admin', 'matchadmin'].includes(me.role)) {
      const s = await getDocs(query(collection(db, 'matches'), where('time', '<', ago(90)), limit(10)))
      for (const d of s.docs) if (['completed', 'cancelled'].includes(d.data().status)) await removeMatch(d.id)
    }
  } catch (e) { console.warn('cleanup', e) }
}
