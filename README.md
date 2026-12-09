# Arena BD - Gaming Tournament App

Vite + React + Firebase (Auth + Firestore). Currency BDT, Bengali/English toggle.
Players pay an entry fee from their deposit balance to join esports matches and win cash prizes. Co-admins approve payments and run matches.

## What works now
- Email + Google sign-in, mandatory 18+ checkbox, bn/en toggle
- Wallet with 4 balances (deposit, winning, bonus, locked), manual bKash/Nagad/Rocket deposit and withdraw requests
- Withdraw rules: min 100, 10,000/day, first withdrawal needs account 7+ days old and 5 completed matches
- Matches: Upcoming / Live / Results, join (fee moves deposit -> locked), room ID/password visible only to joined players after release
- Staff tab (co-admin/admin): approve/reject payments with reason, add match (fixed or % prize), release room, enter result and pay winners, cancel with auto-refund, audit log
- Firestore rules enforce balances, one join per user, and staff-only actions

## Not built yet (priority order)
Phone OTP, username/phone login, 2FA, push notifications, auto-cancel, referral, leaderboard, favorites/filters, support tickets, admin panel (feature flags, maintenance, analytics, content), device/IP anti-cheat.

## 1. Firebase setup
1. console.firebase.google.com -> Add project -> Add web app -> copy the config values.
2. Build -> Authentication -> enable Email/Password and Google.
3. Build -> Firestore Database -> Create database (production mode).
4. Firestore -> Rules -> paste the contents of `firestore.rules` -> Publish.
5. Firestore -> create document `config/app` with string fields `bkash`, `nagad`, `rocket` (your receiving numbers).
6. Sign up in the app, then open `users/<your uid>` in the Firestore console and set `role` to `admin` (or `coadmin`). Do this by hand: the rules stop users from changing their own role.

## 2. Env secrets
Copy `.env.example` to `.env` and fill in the six `VITE_FIREBASE_*` values. `.env` is git-ignored, never commit it.
Firebase web keys are not true secrets (the Firestore rules are your security), but keep them in env vars anyway.

## 3. Run locally (Termux)
```
pkg install nodejs git
npm install
npm run dev -- --host
```

## 4. Deploy on Vercel
1. Push the project to GitHub.
2. vercel.com -> Add New -> Project -> import the repo (Vite is auto-detected).
3. Settings -> Environment Variables -> add all six `VITE_FIREBASE_*` values.
4. Deploy.
5. Firebase -> Authentication -> Settings -> Authorized domains -> add your `*.vercel.app` domain (needed for Google sign-in).

## Before taking real money
- The daily withdrawal cap, AML flags, auto-cancel and push notifications need server-side code (Cloud Functions, Blaze plan). Rules cap each withdrawal but cannot sum a whole day.
- Check Bangladesh law on paid-entry, cash-prize games before launch.
