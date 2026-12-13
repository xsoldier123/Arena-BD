import { useEffect, useState } from 'react'
import { doc, onSnapshot } from 'firebase/firestore'
import { db } from './firebase'
import { useT } from './i18n'
import { Ic, Modal } from './ui'

const L = {
  en: {
    browser: 'Open in browser', dlBtn: 'Download app',
    tag: 'Bangladesh mobile esports', h1: ['Play.', 'Win.', 'Get paid.'],
    sub: 'Join solo, duo and squad tournaments from your phone. Pay a small entry fee, play with friends and win real cash prizes.',
    signup: 'Sign up free', login: 'Log in', watch: 'Watch how to play', why: 'Why players love Arena BD',
    feats: [['users', 'Solo, Duo and Squad', 'Join alone or bring your friends.'], ['wallet', 'bKash, Nagad, Rocket', 'Deposit and withdraw with the wallets you already use.'],
      ['shield-halved', 'Fair play', 'Results are checked by admins and cheaters are banned.'], ['tower-broadcast', 'Live streams', 'Watch matches live on YouTube or Facebook.'],
      ['key', 'Instant room access', 'Room ID and password in the app, one tap to copy.'], ['language', 'Bangla and English', 'Switch language any time.']],
    how: 'How to play',
    steps: [['user-plus', 'Create your account', 'Sign up with email or Google. You must be 18 or older.'], ['wallet', 'Add money', 'Deposit with bKash, Nagad or Rocket and wait for approval.'],
      ['gamepad', 'Join a match', 'Pick a match and enter your player name and ID.'], ['trophy', 'Play and win', 'Get the room details, play, and collect your winnings.']],
    get: 'Get the app', getSub: 'Install Arena BD on your phone for the fastest experience.', play: 'Google Play', apk: 'Download APK',
    web: 'Or keep using it in your browser.', foot: '18+ only. Play responsibly.',
    about: 'About us', privacy: 'Privacy policy', terms: 'Terms and conditions', dev: 'Developed by',
  },
  bn: {
    browser: 'ব্রাউজারে খুলুন', dlBtn: 'অ্যাপ ডাউনলোড',
    tag: 'বাংলাদেশের মোবাইল ই-স্পোর্টস', h1: ['খেলুন।', 'জিতুন।', 'টাকা পান।'],
    sub: 'ফোন থেকেই সোলো, ডুও ও স্কোয়াড টুর্নামেন্টে যোগ দিন। সামান্য এন্ট্রি ফি দিয়ে বন্ধুদের সাথে খেলুন এবং জিতে নিন নগদ পুরস্কার।',
    signup: 'ফ্রি সাইন আপ', login: 'লগইন', watch: 'কীভাবে খেলবেন দেখুন', why: 'কেন খেলোয়াড়রা Arena BD ভালোবাসে',
    feats: [['users', 'সোলো, ডুও ও স্কোয়াড', 'একা খেলুন অথবা বন্ধুদের নিয়ে যোগ দিন।'], ['wallet', 'বিকাশ, নগদ, রকেট', 'আপনার পরিচিত মোবাইল ওয়ালেট দিয়ে ডিপোজিট ও উইথড্র করুন।'],
      ['shield-halved', 'ন্যায্য খেলা', 'অ্যাডমিন ফলাফল যাচাই করে এবং চিটারদের ব্যান করা হয়।'], ['tower-broadcast', 'লাইভ স্ট্রিম', 'YouTube বা Facebook-এ ম্যাচ লাইভ দেখুন।'],
      ['key', 'তাৎক্ষণিক রুম অ্যাক্সেস', 'রুম ID ও পাসওয়ার্ড অ্যাপেই পাবেন, এক ট্যাপে কপি করুন।'], ['language', 'বাংলা ও ইংরেজি', 'যেকোনো সময় ভাষা বদলান।']],
    how: 'কীভাবে খেলবেন',
    steps: [['user-plus', 'অ্যাকাউন্ট খুলুন', 'ইমেইল বা Google দিয়ে সাইন আপ করুন। বয়স ১৮ বা তার বেশি হতে হবে।'], ['wallet', 'টাকা যোগ করুন', 'বিকাশ, নগদ বা রকেট দিয়ে ডিপোজিট করুন এবং অনুমোদনের অপেক্ষা করুন।'],
      ['gamepad', 'ম্যাচে যোগ দিন', 'একটি ম্যাচ বেছে নিন এবং আপনার প্লেয়ারের নাম ও ID দিন।'], ['trophy', 'খেলুন ও জিতুন', 'রুমের তথ্য নিন, খেলুন এবং জেতা টাকা তুলে নিন।']],
    get: 'অ্যাপ ডাউনলোড করুন', getSub: 'দ্রুততম অভিজ্ঞতার জন্য আপনার ফোনে Arena BD ইনস্টল করুন।', play: 'Google Play', apk: 'APK ডাউনলোড',
    web: 'অথবা ব্রাউজারেই ব্যবহার চালিয়ে যান।', foot: 'শুধুমাত্র ১৮+। দায়িত্বের সাথে খেলুন।',
    about: 'আমাদের সম্পর্কে', privacy: 'গোপনীয়তা নীতি', terms: 'শর্তাবলী', dev: 'ডেভেলপ করেছেন',
  },
}

export default function Landing({ go }) {
  const { lang, toggle } = useT()
  const [cfg, setCfg] = useState({})
  const [page, setPage] = useState(null)
  useEffect(() => onSnapshot(doc(db, 'config', 'public'), s => setCfg(s.data() || {}), () => {}), [])
  const c = L[lang]
  const dl = cfg.playStore && !cfg.apk ? cfg.playStore : cfg.apk && !cfg.playStore ? cfg.apk : null
  const ext = { target: '_blank', rel: 'noreferrer' }
  return (
    <div className="lp">
      <header className="lh">
        <b className="brand"><Ic n="gamepad" /> ARENA BD</b>
        <span>
          <button className="ico" onClick={toggle} aria-label="Language"><Ic n="language" /> {lang === 'bn' ? 'EN' : 'বাং'}</button>
          <button className="btn" onClick={() => go('login')}>{c.login}</button>
        </span>
      </header>
      <section className="hero">
        <span className="badge"><Ic n="bolt" /> {c.tag}</span>
        <h1>{c.h1[0]} <em>{c.h1[1]}</em> {c.h1[2]}</h1>
        <p className="mut">{c.sub}</p>
        <div className="cta">
          <button className="btn pri" onClick={() => go('signup')}><Ic n="globe" /> {c.browser}</button>
          <a className="btn" href={dl || '#get'} {...(dl ? ext : {})}><Ic n="download" /> {c.dlBtn}</a>
          <a className="btn" href={cfg.howToUse || '#how'} {...(cfg.howToUse ? ext : {})}><Ic n="circle-play" /> {c.watch}</a>
        </div>
      </section>
      <section>
        <h2>{c.why}</h2>
        <div className="feat">
          {c.feats.map(([i, t, d]) => <div className="card" key={t}><span className="fi"><Ic n={i} /></span><b>{t}</b><p className="mut">{d}</p></div>)}
        </div>
      </section>
      <section id="how">
        <h2>{c.how}</h2>
        {c.steps.map(([i, t, d], k) => (
          <div className="step" key={t}><span className="num">{k + 1}</span><div><b><Ic n={i} /> {t}</b><p className="mut">{d}</p></div></div>
        ))}
      </section>
      <section id="get" className="card dl">
        <h2>{c.get}</h2>
        <p className="mut">{c.getSub}</p>
        <div className="cta">
          {cfg.playStore && <a className="btn pri" href={cfg.playStore} target="_blank" rel="noreferrer"><Ic b n="google-play" /> {c.play}</a>}
          {cfg.apk && <a className="btn" href={cfg.apk} target="_blank" rel="noreferrer"><Ic n="download" /> {c.apk}</a>}
        </div>
        <p className="mut">{c.web}</p>
        <div className="cta"><button className="btn pri" onClick={() => go('signup')}><Ic n="user-plus" /> {c.signup}</button></div>
      </section>
      <footer className="lf">
        <div className="lfl">
          {['about', 'privacy', 'terms'].map(k => <button key={k} className="link" onClick={() => setPage(k)}>{c[k]}</button>)}
        </div>
        <p className="mut">{c.foot}</p>
        <a href="https://ebrat222.github.io/portfolio/" target="_blank" rel="noreferrer">{c.dev} Ebrat</a>
      </footer>
      {page && <Modal title={c[page]} onClose={() => setPage(null)}><p className="pre">{cfg[page] || '-'}</p></Modal>}
    </div>
  )
}
