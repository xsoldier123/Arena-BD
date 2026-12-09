import { useEffect, useState } from 'react'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { doc, onSnapshot } from 'firebase/firestore'
import { auth, db } from './firebase'
import { useT } from './i18n'
import Auth from './Auth'
import Matches from './Matches'
import Wallet from './Wallet'
import Staff from './Staff'

export default function App() {
  const { t, lang, toggle } = useT()
  const [user, setUser] = useState()
  const [me, setMe] = useState(null)
  const [tab, setTab] = useState('matches')

  useEffect(() => onAuthStateChanged(auth, u => setUser(u || null)), [])
  useEffect(() => {
    if (!user) return setMe(null)
    return onSnapshot(doc(db, 'users', user.uid), s => setMe(s.exists() ? { id: s.id, ...s.data() } : null))
  }, [user])

  if (user === undefined || (user && !me)) return <p className="pad">…</p>
  if (!user) return <Auth />
  if (me.status !== 'active') return <p className="pad">{t('suspended')}</p>

  const staff = ['coadmin', 'admin'].includes(me.role)
  const tabs = ['matches', 'wallet', ...(staff ? ['staff'] : [])]
  return (
    <>
      <header>
        <b className="brand">ARENA BD</b>
        <span>
          <button className="link" onClick={toggle}>{lang === 'bn' ? 'EN' : 'বাং'}</button>
          <button className="link" onClick={() => signOut(auth)}>{t('logout')}</button>
        </span>
      </header>
      <main>
        {tab === 'matches' && <Matches me={me} />}
        {tab === 'wallet' && <Wallet me={me} />}
        {tab === 'staff' && staff && <Staff me={me} />}
      </main>
      <nav>
        {tabs.map(k => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t(k)}</button>)}
      </nav>
    </>
  )
}
