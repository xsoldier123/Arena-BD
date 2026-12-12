import { createContext, useContext, useState } from 'react'

const D = {
  en: {
    matches: 'Matches', wallet: 'Wallet', staff: 'Staff', logout: 'Log out', login: 'Log in', signup: 'Sign up',
    name: 'Full name', email: 'Email', password: 'Password', age: 'I am 18 or older', ageReq: 'You must be 18 or older.',
    google: 'Continue with Google', suspended: 'Your account is suspended.',
    upcoming: 'Upcoming', live: 'Live', results: 'Results', fee: 'Entry fee', prize: 'Prize pool', left: 'slots left',
    join: 'Join', joined: 'Joined', full: 'Match is full.', empty: 'Nothing here yet.', needDep: 'Not enough deposit balance.',
    deposit: 'Deposit', winning: 'Winning', bonus: 'Bonus', locked: 'Locked', withdraw: 'Withdraw',
    number: 'Phone number', trx: 'Trx ID or phone number', amount: 'Amount (BDT)', submit: 'Submit',
    sent: 'Sent. Waiting for approval.', minMax: 'Min ৳100 per request, max ৳10,000 per day.',
    needWin: 'Not enough winning balance.', holdRule: 'First withdrawal needs an account 7+ days old and 5 completed matches.',
    history: 'History', sendTo: 'Send money to', approve: 'Approve', reject: 'Reject', reason: 'Reason for rejection',
    newMatch: 'New match', release: 'Release room', complete: 'Enter result', cancel: 'Cancel and refund', pendingPay: 'Pending payments',
    profile: 'Profile', admin: 'Admin', mine: 'Mine', how: 'How to play', rules: 'Rules', roomId: 'Room ID', roomPass: 'Password',
    playerId: 'Your player ID', friendId: 'Friend player ID', joinedM: 'Matches joined', kills: 'Kills', wins: 'Wins', edit: 'Edit', save: 'Save',
    howToUse: 'How to use', howToDownload: 'Download app', whatsapp: 'Helpline (WhatsApp)', about: 'About us', terms: 'Terms and conditions',
    privacy: 'Privacy policy', maint: 'Server maintenance in progress. Please try again later.',
    addFriend: 'Add friend', teamHint: 'Join alone, or add friends. Entry fee is per player.', dupId: 'Player IDs must be different.',
    contact: 'Contact info', contactHint: 'Admins may use these to reach you.', saved: 'Saved',
    pName: 'Player name', pId: 'Player ID', you: 'You', friend: 'Friend',
    cancelMsg: 'This match was cancelled. Entry fees were refunded.', cancelled: 'Cancelled', completed: 'Completed',
    players: 'Players', player: 'Player', reward: 'Reward', joinOk: 'Joined successfully!',
    watch: 'Watch live', mid: 'Match ID', back: 'Back', welcomeBack: 'Welcome back! Your account is active again.',
    minNote: 'Cancelled and refunded automatically if fewer than {n} players join.',
    menu: 'Menu', language: 'Language', theme: 'Theme', light: 'Light', dark: 'Dark', system: 'System', shareApp: 'Share app', referFriend: 'Refer a friend',
    notifs: 'Notifications', readAll: 'Read all', alertsOn: 'Turn on alerts', noNotifs: 'No notifications yet.',
    refer: 'Refer and earn', myCode: 'My refer code', referred: 'Total referred', enterCode: 'Friend refer code', apply: 'Apply', refUsed: 'Code used',
    referInfo: 'Earn ৳{n} bonus for every friend who uses your code.', offerInfo: 'Special offer: refer {t} friends and get an extra ৳{e} bonus! ({c}/{t})',
    referOpt: 'Refer code (optional)', refOk: 'Refer code applied!', shareText: 'Join me on Arena BD and win cash in esports tournaments!',
    allGames: 'All games', allTypes: 'All types', perKill: 'per kill',
    clearAll: 'Clear all', cleared: 'Notifications cleared', alertsAsk: 'Turn on notifications to get room details, payment updates and messages.',
    later: 'Later', blocked: 'Notifications are blocked in your browser settings.', testAlert: 'Test alert',
    appeal: 'If you think this is a mistake, contact our helpline.',
  },
  bn: {
    matches: 'ম্যাচ', wallet: 'ওয়ালেট', staff: 'স্টাফ', logout: 'লগ আউট', login: 'লগইন', signup: 'সাইন আপ',
    name: 'পুরো নাম', email: 'ইমেইল', password: 'পাসওয়ার্ড', age: 'আমার বয়স ১৮ বা তার বেশি', ageReq: 'আপনার বয়স ১৮ বা তার বেশি হতে হবে।',
    google: 'Google দিয়ে চালিয়ে যান', suspended: 'আপনার অ্যাকাউন্ট সাসপেন্ড করা হয়েছে।',
    upcoming: 'আসন্ন', live: 'লাইভ', results: 'ফলাফল', fee: 'এন্ট্রি ফি', prize: 'প্রাইজ পুল', left: 'স্লট বাকি',
    join: 'যোগ দিন', joined: 'যোগ দিয়েছেন', full: 'ম্যাচ পূর্ণ হয়ে গেছে।', empty: 'এখনো কিছু নেই।', needDep: 'ডিপোজিট ব্যালেন্স যথেষ্ট নয়।',
    deposit: 'ডিপোজিট', winning: 'জেতা', bonus: 'বোনাস', locked: 'লক করা', withdraw: 'উইথড্র',
    number: 'ফোন নম্বর', trx: 'Trx ID বা ফোন নম্বর', amount: 'পরিমাণ (BDT)', submit: 'জমা দিন',
    sent: 'জমা হয়েছে। অনুমোদনের অপেক্ষায়।', minMax: 'প্রতি অনুরোধে সর্বনিম্ন ৳১০০, দিনে সর্বোচ্চ ৳১০,০০০।',
    needWin: 'জেতা ব্যালেন্স যথেষ্ট নয়।', holdRule: 'প্রথম উইথড্রর জন্য অ্যাকাউন্ট ৭ দিনের পুরনো এবং ৫টি ম্যাচ সম্পন্ন হতে হবে।',
    history: 'লেনদেনের ইতিহাস', sendTo: 'এই নম্বরে টাকা পাঠান', approve: 'অনুমোদন', reject: 'প্রত্যাখ্যান', reason: 'প্রত্যাখ্যানের কারণ',
    newMatch: 'নতুন ম্যাচ', release: 'রুম রিলিজ', complete: 'ফলাফল দিন', cancel: 'বাতিল ও রিফান্ড', pendingPay: 'অপেক্ষমান পেমেন্ট',
    profile: 'প্রোফাইল', admin: 'অ্যাডমিন', mine: 'আমার', how: 'কীভাবে খেলবেন', rules: 'নিয়ম', roomId: 'রুম ID', roomPass: 'পাসওয়ার্ড',
    playerId: 'আপনার প্লেয়ার ID', friendId: 'বন্ধুর প্লেয়ার ID', joinedM: 'ম্যাচ খেলেছেন', kills: 'কিল', wins: 'জয়', edit: 'এডিট', save: 'সেভ',
    howToUse: 'কীভাবে ব্যবহার করবেন', howToDownload: 'অ্যাপ ডাউনলোড', whatsapp: 'হেল্পলাইন (WhatsApp)', about: 'আমাদের সম্পর্কে', terms: 'শর্তাবলী',
    privacy: 'গোপনীয়তা নীতি', maint: 'সার্ভার মেইনটেন্যান্স চলছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।',
    addFriend: 'বন্ধু যোগ করুন', teamHint: 'একা যোগ দিন, অথবা বন্ধুদের যোগ করুন। এন্ট্রি ফি প্রতি জনের।', dupId: 'প্লেয়ার ID আলাদা হতে হবে।',
    contact: 'যোগাযোগের তথ্য', contactHint: 'প্রয়োজনে অ্যাডমিন এই মাধ্যমে যোগাযোগ করবেন।', saved: 'সেভ হয়েছে',
    pName: 'প্লেয়ারের নাম', pId: 'প্লেয়ার ID', you: 'আপনি', friend: 'বন্ধু',
    cancelMsg: 'এই ম্যাচ বাতিল করা হয়েছে। এন্ট্রি ফি ফেরত দেওয়া হয়েছে।', cancelled: 'বাতিল', completed: 'সম্পন্ন',
    players: 'প্লেয়ার', player: 'প্লেয়ার', reward: 'পুরস্কার', joinOk: 'সফলভাবে যোগ দিয়েছেন!',
    watch: 'লাইভ দেখুন', mid: 'ম্যাচ ID', back: 'পিছনে', welcomeBack: 'স্বাগতম! আপনার অ্যাকাউন্ট আবার সক্রিয় হয়েছে।',
    minNote: '{n} জনের কম প্লেয়ার যোগ দিলে ম্যাচ বাতিল হবে এবং টাকা ফেরত দেওয়া হবে।',
    menu: 'মেনু', language: 'ভাষা', theme: 'থিম', light: 'লাইট', dark: 'ডার্ক', system: 'সিস্টেম', shareApp: 'অ্যাপ শেয়ার করুন', referFriend: 'বন্ধুকে রেফার করুন',
    notifs: 'নোটিফিকেশন', readAll: 'সব পড়া হয়েছে', alertsOn: 'অ্যালার্ট চালু করুন', noNotifs: 'এখনো কোনো নোটিফিকেশন নেই।',
    refer: 'রেফার করুন, আয় করুন', myCode: 'আমার রেফার কোড', referred: 'মোট রেফার', enterCode: 'বন্ধুর রেফার কোড', apply: 'প্রয়োগ করুন', refUsed: 'ব্যবহৃত কোড',
    referInfo: 'আপনার কোড ব্যবহার করলে প্রতিজন বন্ধুর জন্য ৳{n} বোনাস পাবেন।', offerInfo: 'বিশেষ অফার: {t} জন বন্ধুকে রেফার করলে অতিরিক্ত ৳{e} বোনাস! ({c}/{t})',
    referOpt: 'রেফার কোড (ঐচ্ছিক)', refOk: 'রেফার কোড প্রয়োগ হয়েছে!', shareText: 'আমার সাথে Arena BD-তে যোগ দিন এবং ই-স্পোর্টস টুর্নামেন্টে নগদ টাকা জিতুন!',
    allGames: 'সব গেম', allTypes: 'সব ধরন', perKill: 'প্রতি কিলে',
    clearAll: 'সব মুছুন', cleared: 'নোটিফিকেশন মুছে ফেলা হয়েছে', alertsAsk: 'রুমের তথ্য, পেমেন্ট আপডেট ও মেসেজ পেতে নোটিফিকেশন চালু করুন।',
    later: 'পরে', blocked: 'ব্রাউজার সেটিংসে নোটিফিকেশন ব্লক করা আছে।', testAlert: 'টেস্ট অ্যালার্ট',
    appeal: 'আপনি যদি মনে করেন এটি ভুল, তাহলে আমাদের হেল্পলাইনে যোগাযোগ করুন।',
  },
}

const Ctx = createContext()
export const useT = () => useContext(Ctx)

export function I18n({ children }) {
  const [lang, setLang] = useState(localStorage.lang || 'bn')
  const t = k => D[lang][k] ?? k
  const toggle = () => { const n = lang === 'bn' ? 'en' : 'bn'; localStorage.lang = n; setLang(n) }
  return <Ctx.Provider value={{ t, lang, toggle }}>{children}</Ctx.Provider>
}
