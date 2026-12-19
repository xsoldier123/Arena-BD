import { useState } from 'react'
import { collection, doc, getDoc, getDocs, increment, limit, onSnapshot, query, runTransaction, serverTimestamp, where, writeBatch } from 'firebase/firestore'
import { auth, db } from './firebase'

const E = {
  'auth/invalid-credential': 'Wrong email or password.', 'auth/invalid-email': 'Invalid email address.', 'auth/user-not-found': 'No account found with this email.', 'auth/too-many-requests': 'Too many tries. Please wait a few minutes.',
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
    const ns = await getDocs(query(collection(db, 'notifs'), where('createdAt', '<', new Date(ago(7))), limit(300)))
    await wipe(ns.docs.map(d => d.ref))
    if (['admin', 'finance'].includes(me.role)) {
      for (const c of ['tx', 'payments']) {
        const s = await getDocs(query(collection(db, c), where('createdAt', '<', new Date(ago(30))), limit(300)))
        await wipe(s.docs.filter(d => d.data().status !== 'pending').map(d => d.ref))
      }
    }
    if (['admin', 'matchadmin'].includes(me.role)) {
      const s = await getDocs(query(collection(db, 'matches'), where('time', '<', ago(90)), limit(10)))
      for (const d of s.docs) if (['completed', 'cancelled'].includes(d.data().status)) await removeMatch(d.id)
      const us = await getDocs(query(collection(db, 'users'), where('lastActive', '<', new Date(ago(30))), limit(100)))
      const stale = us.docs.filter(d => d.data().status === 'active' && (me.role === 'admin' || (d.data().role || 'user') === 'user'))
      for (let i = 0; i < stale.length; i += 10) {
        const b = writeBatch(db)
        stale.slice(i, i + 10).forEach(d => { b.update(d.ref, { status: 'inactive' }); notify(b, d.id, 'Account inactive', 'You were away for 30 days. Open the app to become active again.', 'account') })
        await b.commit()
      }
    }
  } catch (e) { console.warn('cleanup', e) }
}

const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const newMid = () => 'M' + Array.from(crypto.getRandomValues(new Uint8Array(6)), x => A[x % 32]).join('')

export async function setStatus(me, u, status, reason = '') {
  const b = writeBatch(db)
  b.update(doc(db, 'users', u.id), { status, banReason: status === 'banned' ? reason : '' })
  if (status === 'banned') b.delete(doc(db, 'board', u.id))
  audit(b, me, status === 'banned' ? 'ban' : `set_${status}`, u.id, u.status || 'active', status)
  notify(b, u.id, status === 'banned' ? 'Account banned' : status === 'active' ? 'Account activated' : 'Account inactive',
    status === 'banned' ? `Reason: ${reason}` : status === 'active' ? 'Your account is active.' : 'Open the app to become active again.', 'account')
  await b.commit()
}

export async function cancelMatch(x, me, auto = false) {
  const ps = (await getDocs(collection(db, 'matches', x.id, 'players'))).docs
  const cnt = ps.reduce((s, p) => s + n(p.data()), 0)
  await runTransaction(db, async tx => {
    const mRef = doc(db, 'matches', x.id), cur = await tx.get(mRef)
    if (!cur.exists() || !['upcoming', 'live'].includes(cur.data().status)) throw new Error('This match is already finished.')
    if ((cur.data().joined || 0) > cnt) throw new Error('Players changed just now. Please try again.')
    ps.forEach(p => {
      const c = x.fee * n(p.data())
      tx.update(doc(db, 'users', p.id), { dep: increment(c), locked: increment(-c) })
      tx.set(doc(collection(db, 'tx')), { uid: p.id, type: 'refund', amount: c, ref: x.id, createdAt: serverTimestamp() })
      tx.set(doc(collection(db, 'notifs')), { uid: p.id, title: 'Match cancelled', body: `${x.title} was cancelled. ৳${c} was refunded to your deposit balance.`, type: 'match', createdAt: serverTimestamp() })
    })
    tx.update(mRef, { status: 'cancelled' })
    tx.delete(doc(db, 'matches', x.id, 'room', 'info'))
    tx.set(doc(collection(db, 'audit')), { actor: me.id, role: me.role, action: auto ? 'auto_cancel' : 'cancel_match', target: x.id, before: x.status, after: 'cancelled', createdAt: serverTimestamp() })
  })
}

export function watchAutoCancel(me) {
  let rows = []
  const busy = new Set()
  const off = onSnapshot(query(collection(db, 'matches'), where('status', '==', 'upcoming')), s => { rows = list(s) })
  const tick = () => rows.filter(x => x.autoCancel && x.time <= Date.now() && x.joined < (x.min || 0) && !busy.has(x.id)).forEach(x => {
    busy.add(x.id)
    cancelMatch(x, me, true).then(() => toast(`Match ${x.mid || x.id} was auto-cancelled and refunded`)).catch(() => {}).finally(() => busy.delete(x.id))
  })
  const t = setInterval(tick, 30000)
  return () => { off(); clearInterval(t) }
}

export const notify = (b, uid, title, body, type = 'info') =>
  b.set(doc(collection(db, 'notifs')), { uid, title, body, type, createdAt: serverTimestamp() })

export async function applyRef(uid, code) {
  const c = code.trim().toUpperCase()
  if (!c) throw new Error('Enter a refer code.')
  const s = await getDoc(doc(db, 'codes', c))
  if (!s.exists()) throw new Error('Refer code not found.')
  const by = s.data().uid
  if (by === uid) throw new Error('You cannot use your own code.')
  const conf = (await getDoc(doc(db, 'config', 'app'))).data() || {}
  for (const off of [0, -1, 1]) {
    const b = writeBatch(db)
    b.set(doc(db, 'refs', uid), { by, code: c, at: serverTimestamp() })
    b.update(doc(db, 'users', by), { bonus: increment(conf.refBonus || 0), refCount: increment(1), [`r_${ymKey(off)}`]: increment(1) })
    b.update(doc(db, 'users', uid), { refBy: c })
    try { await b.commit(); return } catch (e) { if (e.code !== 'permission-denied') throw e }
  }
  throw new Error('The refer code could not be applied. You may have used one already.')
}

export const shareText = (me, cfg, t) =>
  [t('shareText'), `Web: ${location.origin}`, cfg.playStore && `Google Play: ${cfg.playStore}`, cfg.apk && `APK: ${cfg.apk}`, `${t('myCode')}: ${me.referCode}`].filter(Boolean).join('\n')
export async function share(text) {
  if (navigator.share) { try { await navigator.share({ title: 'Arena BD', text }) } catch {} } else { await navigator.clipboard.writeText(text); toast('Copied') }
}

export const getTheme = () => localStorage.theme || 'system'
export const setTheme = v => {
  localStorage.theme = v
  if (v === 'system') document.documentElement.removeAttribute('data-theme')
  else document.documentElement.setAttribute('data-theme', v)
}

export async function popup(title, body) {
  if (!window.Notification || Notification.permission !== 'granted') return
  try {
    const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration()
    if (reg) { await reg.showNotification(title, { body, icon: '/icon-192.png', tag: `${title}${body}`, data: { url: '/' } }); return }
  } catch {}
  try { new Notification(title, { body, icon: '/icon-192.png' }) } catch {}
}

export const ymKey = (off = 0) => {
  const d = new Date()
  d.setUTCDate(1)
  d.setUTCMonth(d.getUTCMonth() + off)
  return `${d.getUTCFullYear()}_${d.getUTCMonth() + 1}`
}

export async function otpApi(action, purpose, code) {
  const token = await auth.currentUser.getIdToken()
  const r = await fetch('/api/otp', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ action, purpose, code }) })
  const d = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(r.status === 404 ? 'The verification service is not set up yet.' : d.error || 'Request failed.')
  return d
}
