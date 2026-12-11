import { useEffect, useState } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import { doc, onSnapshot } from 'firebase/firestore'
import { auth, db } from './firebase'
import { useT } from './i18n'
import { cleanup } from './lib'
import { Ic } from './ui'
import Auth from './Auth'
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

  useEffect(() => onAuthStateChanged(auth, u => setUser(u || null)), [])
  useEffect(() => {
    if (!user) return setMe(null)
    const a = onSnapshot(doc(db, 'users', user.uid), s => setMe(s.exists() ? { id: s.id, ...s.data() } : null))
    const b = onSnapshot(doc(db, 'config', 'app'), s => setCfg(s.data() || {}))
    return () => { a(); b() }
  }, [user])

  useEffect(() => { if (me && ROLES.includes(me.role)) cleanup(me) }, [me && me.role])
  if (user === undefined || (user && !me)) return <div className="splash"><Ic n="gamepad" /><span>ARENA BD</span></div>
  if (!user) return <Auth />
  if (me.status !== 'active') return <div className="pad"><p><Ic n="ban" /> {t('suspended')}</p><p className="mut">{me.banReason}</p></div>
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
