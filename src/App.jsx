import { useEffect, useState } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import { doc, onSnapshot, serverTimestamp, updateDoc } from 'firebase/firestore'
import { auth, db } from './firebase'
import { useT } from './i18n'
import { cleanup, watchAutoCancel, toast } from './lib'
import { Ic } from './ui'
import Auth from './Auth'
import Landing from './Landing'
import Matches from './Matches'
import Wallet from './Wallet'
import Profile from './Profile'
import Admin from './Admin'

const ROLES = ['admin', 'finance', 'matchadmin']

export default function App() {
  const { t, lang, toggle } = useT()
  const [user, setUser] = useState()
  const [me, setMe] = useState(null)
  const [cfg, setCfg] = useState({})
  const [tab, setTab] = useState('matches')
  const [view, setView] = useState('home')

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
      updateDoc(doc(db, 'users', me.id), { lastActive: serverTimestamp(), ...(me.status === 'inactive' && { status: 'active' }) })
        .then(() => me.status === 'inactive' && toast(t('welcomeBack'))).catch(() => {})
    }
  }, [me && me.id, me && me.status])
  if (user === undefined || (user && !me)) return <div className="splash"><Ic n="gamepad" /><span>ARENA BD</span></div>
  if (!user) return view === 'home' ? <Landing go={setView} /> : <Auth start={view} onBack={() => setView('home')} />
  if (me.status === 'banned') return <div className="pad"><p><Ic n="ban" /> {t('suspended')}</p><p className="mut">{me.banReason}</p></div>
  const staff = ROLES.includes(me.role)
  if (cfg.maintenance && !staff) return <p className="pad"><Ic n="screwdriver-wrench" /> {t('maint')}</p>

  const tabs = [['matches', 'gamepad'], ['wallet', 'wallet'], ['profile', 'user'], ...(staff ? [['admin', 'shield-halved']] : [])]
  return (
    <>
      <header>
        <b className="brand"><Ic n="gamepad" /> ARENA BD</b>
        <button className="ico" onClick={toggle} aria-label="Language"><Ic n="language" /> {lang === 'bn' ? 'EN' : 'বাং'}</button>
      </header>
      <main key={tab}>
        {tab === 'matches' && <Matches me={me} />}
        {tab === 'wallet' && <Wallet me={me} cfg={cfg} />}
        {tab === 'profile' && <Profile me={me} cfg={cfg} />}
        {tab === 'admin' && staff && <Admin me={me} cfg={cfg} />}
      </main>
      <nav>
        {tabs.map(([k, i]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}><Ic n={i} /><span>{t(k)}</span></button>)}
      </nav>
    </>
  )
}
