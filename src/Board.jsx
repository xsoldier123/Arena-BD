import { useEffect, useState } from 'react'
import { collection, getDocs, limit, orderBy, query } from 'firebase/firestore'
import { db } from './firebase'
import { useT } from './i18n'
import { Ic, Loader } from './ui'
import { ymKey } from './lib'

const CATS = [['refs', 'user-group', 'cRefs'], ['kills', 'crosshairs', 'kills'], ['earned', 'trophy', 'reward']]

export default function Board({ me }) {
  const { t } = useT()
  const [per, setPer] = useState('all')
  const [cat, setCat] = useState('kills')
  const [rows, setRows] = useState(null)
  const ym = ymKey()
  const path = per === 'all' ? { refs: 'refs', kills: 'kills', earned: 'earned' }[cat] : { refs: `r_${ym}`, kills: `mo.m${ym}.k`, earned: `mo.m${ym}.e` }[cat]
  const val = (r, own) => (per === 'all'
    ? (cat === 'refs' ? (own ? r.refCount : r.refs) : r[cat])
    : cat === 'refs' ? r[`r_${ym}`] : r.mo?.[`m${ym}`]?.[cat === 'kills' ? 'k' : 'e']) || 0
  useEffect(() => {
    setRows(null)
    getDocs(query(collection(db, 'board'), orderBy(path, 'desc'), limit(99)))
      .then(s => setRows(s.docs.map(d => ({ id: d.id, ...d.data() })).filter(r => val(r) > 0)))
      .catch(() => setRows([]))
  }, [path])
  const fmt = v => (cat === 'earned' ? `৳${v}` : v)
  const inList = rows && rows.some(r => r.id === me.id)
  return (
    <>
      <div className="tabs">{[['all', 'allTime'], ['month', 'thisMonth']].map(([k, l]) => <button key={k} className={`btn ${per === k ? 'on' : ''}`} onClick={() => setPer(k)}>{t(l)}</button>)}</div>
      <div className="tabs">{CATS.map(([k, i, l]) => <button key={k} className={`btn ${cat === k ? 'on' : ''}`} onClick={() => setCat(k)}><Ic n={i} /> {t(l)}</button>)}</div>
      {!rows ? <Loader /> : (
        <>
          {rows.length ? rows.map((r, i) => (
            <div className={`lb ${r.id === me.id ? 'me' : ''}`} key={r.id}>
              <b className={`p${i + 1}`}>{i + 1}</b><span>{r.name}</span><span className="v">{fmt(val(r))}</span>
            </div>
          )) : <p className="mut">{t('noData')}</p>}
          {!inList && <div className="lb me"><b>99+</b><span>{me.name} ({t('you')})</span><span className="v">{fmt(val(me, true))}</span></div>}
        </>
      )}
    </>
  )
}
