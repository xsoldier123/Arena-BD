import { useEffect, useRef, useState } from 'react'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { doc, getDoc, increment, onSnapshot, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore'
import { auth, db } from './firebase'
import { useT } from './i18n'
import { cleanup, watchAutoCancel, toast, notify } from './lib'
import { Ic } from './ui'
import Auth from './Auth'
import Landing from './Landing'
import Matches from './Matches'
import Wallet from './Wallet'
import Profile from './Profile'
import Admin from './Admin'
import Drawer from './Drawer'
import { AlertPrompt, NotifSheet, useNotifs } from './Notifs'

const ROLES = ['admin', 'finance', 'matchadmin']

export default function App() {
  const { t } = useT()
  const [user, setUser] = useState()
  const [me, setMe] = useState(null)
  const [cfg, setCfg] = useState({})
  const [tab, setTab] = useState('matches')
  const [view, setView] = useState('home')
  const [menu, setMenu] = useState(false)
  const [bell, setBell] = useState(false)
  const claiming = useRef(false)
  const nt = useNotifs(me)

  useEffect(() => onAuthStateChanged(auth, u => { setUser(u || null); if (!u) setView('home') }), [])
  useEffect(() => {
    if (!user) return setMe(null)
    const a = onSnapshot(doc(db, 'users', user.uid), s => setMe(s.exists() ? { id: s.id, ...s.data() } : null))
    const b = onSnapshot(doc(db, 'config', 'app'), s => setCfg(s.data() || {}))
    return () => { a(); b() }
  }, [user])

  useEffect(() => { if (me && ROLES.includes(me.role)) cleanup(me) }, [me && me.role])
  useEffect(() => (me && ['admin', 'matchadmin'].includes(me.role) ? watchAutoCancel(me) : undefined), [me && me.role])
  useEffect(() => {
    if (!me || me.status === 'banned') return
    const last = me.lastActive?.toMillis?.() || 0
    if (me.status === 'inactive' || Date.now() - last > 36e5) {
      const b = writeBatch(db), back = me.status === 'inactive'
      b.update(doc(db, 'users', me.id), { lastActive: serverTimestamp(), ...(back && { status: 'active' }) })
      if (back) notify(b, me.id, 'Welcome back', 'Your account is active again.', 'account')
      b.commit().then(() => back && toast(t('welcomeBack'))).catch(() => {})
    }
  }, [me && me.id, me && me.status])
  useEffect(() => {
    if (me && me.referCode) {
      getDoc(doc(db, 'codes', me.referCode)).then(s => (s.exists() ? null : setDoc(doc(db, 'codes', me.referCode), { uid: me.id }))).catch(() => {})
    }
  }, [me && me.id])
  useEffect(() => {
    if (!me || claiming.current || !cfg.offerOn || !(cfg.offerTarget > 0) || (me.refCount || 0) < cfg.offerTarget || me.offerDone === cfg.offerTarget) return
    claiming.current = true
    const b = writeBatch(db)
    b.update(doc(db, 'users', me.id), { bonus: increment(cfg.offerExtra || 0), offerDone: cfg.offerTarget })
    notify(b, me.id, 'Special offer reward', `You reached ${cfg.offerTarget} referrals! ৳${cfg.offerExtra || 0} bonus added.`, 'reward')
    b.commit().catch(() => {}).finally(() => { claiming.current = false })
  }, [me && me.refCount, me && me.offerDone, cfg.offerOn, cfg.offerTarget, cfg.offerExtra])

  if (user === undefined || (user && !me)) return <div className="splash"><Ic n="gamepad" /><span>ARENA BD</span></div>
  if (!user) return view === 'home' ? <Landing go={setView} /> : <Auth start={view} onBack={() => setView('home')} />
  const wa = cfg.whatsapp && `https://wa.me/${cfg.whatsapp.replace(/\D/g, '')}`
  if (me.status === 'banned') return (
    <div className="pad center">
      <h3><Ic n="ban" /> {t('suspended')}</h3>
      {me.banReason && <p className="err">{me.banReason}</p>}
      <p className="mut">{t('appeal')}</p>
      {wa && <a className="btn pri" style={{ marginBottom: 10 }} href={wa} target="_blank" rel="noreferrer"><Ic n="headset" /> {t('whatsapp')}</a>}
      <button className="btn" onClick={() => signOut(auth)}><Ic n="right-from-bracket" /> {t('logout')}</button>
    </div>
  )
  const staff = ROLES.includes(me.role)
  if (cfg.maintenance && !staff) return <p className="pad"><Ic n="screwdriver-wrench" /> {t('maint')}</p>

  const tabs = [['matches', 'gamepad'], ['wallet', 'wallet'], ['profile', 'user'], ...(staff ? [['admin', 'shield-halved']] : [])]
  return (
    <>
      <header>
        <button className="ico" onClick={() => setMenu(true)} aria-label={t('menu')}><Ic n="bars" /></button>
        <b className="brand"><Ic n="gamepad" /> ARENA BD</b>
        <button className="ico bell" onClick={() => setBell(true)} aria-label={t('notifs')}><Ic n="bell" />{nt.unread > 0 && <span className="dot" />}</button>
      </header>
      <AlertPrompt />
      <main key={tab}>
        {tab === 'matches' && <Matches me={me} />}
        {tab === 'wallet' && <Wallet me={me} cfg={cfg} />}
        {tab === 'profile' && <Profile me={me} cfg={cfg} />}
        {tab === 'admin' && staff && <Admin me={me} cfg={cfg} />}
      </main>
      <nav>
        {tabs.map(([k, i]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}><Ic n={i} /><span>{t(k)}</span></button>)}
      </nav>
      {menu && <Drawer me={me} cfg={cfg} go={setTab} onClose={() => setMenu(false)} />}
      {bell && <NotifSheet nt={nt} me={me} onClose={() => setBell(false)} />}
    </>
  )
}
