# Arena BD - Gaming Tournament App

Vite + React + Firebase (Auth + Firestore). Currency BDT, Bengali/English toggle.
Players pay an entry fee from their deposit balance to join esports matches and win cash prizes. Co-admins approve payments and run matches.

## What works now
- Email + Google sign-in, mandatory 18+ checkbox, Bengali/English toggle, FontAwesome icons
- Wallet: 4 balances, manual bKash/Nagad/Rocket deposit (tap-to-copy number, Trx ID or phone) and withdraw, history with date and time
- Matches: Upcoming / Live / Results / Mine tabs, details sheet (how to play, rules), join solo/duo/squad alone or with friends (fee per player), copyable room ID and password
- Profile: matches joined, kills, wins, edit name, contact IDs (Facebook, Instagram, WhatsApp, Telegram), help links, About/Terms/Privacy, logout
- Three admin roles (set `role` on the user doc, or later from Admin -> Users):
  - `admin` Main Admin: everything, plus roles, users, app settings, maintenance mode
  - `finance` Co-Admin 2: approve/reject deposits and withdrawals only
  - `matchadmin` Co-Admin 3: matches (saved game list), result sheet, refunds, ban/unban users
- Result sheet: every joined team listed with place, kills and reward (prize-by-place autofill); save a draft, then publish to pay winners
- Firestore rules enforce balances, one join per user and role permissions
- Toast messages for every success or error, loading spinners on buttons, skeleton cards while data loads
- Admin -> Matches: Active/History tabs, players toggle, delete finished matches, Export JSON (this month, last month or custom dates)
- Auto cleanup (runs when a finance or match admin opens the app, at most every 6 hours): money history older than 30 days and finished matches older than 3 months are deleted. There is no server, so if nobody with those roles opens the app, nothing is deleted.
- Landing page for visitors (features, how to play, download buttons, sign up and log in). The Play Store and APK links come from Admin -> Settings (press Save once so they publish to the public config).
- Every match gets a random unique Match ID. Admins can search by Match ID, player name or player ID, see each player's email and ban cheaters.
- Release room can include a YouTube or Facebook live link. Room details disappear once results are published.
- New match: minimum players and optional auto-cancel with full refund. Auto-cancel only runs while a match admin has the app open.
- User status: active, inactive (set automatically after 30 days without a visit, or by an admin) and banned with a reason. Inactive users become active again when they open the app.
- Menu drawer (language, Light/Dark/System theme, app download, share app with refer code, helpline, refer friend, about, privacy, terms, logout) and a notification bell with an unread dot and Read all.
- Notifications: ban/unban, inactive/active, deposit/withdraw result, room released, cancelled match, admin messages, admin rewards and messages to all users. Bell with unread dot, Read all, Clear all. No toast for new notifications. Browser alerts use a service worker (public/sw.js), so they work on Android Chrome and open the app when tapped. They arrive while the browser is running, even in the background. When the browser is fully closed, real push needs a server (for example a Vercel function with Firebase Cloud Messaging). Notifications older than 7 days are deleted automatically.
- Safety: nobody can ban themselves, Co-Admins can only ban or reactivate regular users, only the main admin can change staff accounts. Banned users see a helpline button and can log out.
- Leaderboard tab: All time and This month, ranked by Refers, Kills or Reward. Top 99 players (name and count); anyone outside it sees "99+". Banned players are removed from the board. A player's row updates when that player opens the app.
- Auth: email and password or Google. Forgot password shows only an email box and a Send reset link button. Optional 2FA (Profile -> Security) asks for an email code before deposits and withdrawals.
- Landing footer: About us, Privacy policy and Terms (shown from Admin -> Settings after you press Save) and a Developed by Ebrat link to the portfolio.
- Bangla fonts (Hind Siliguri) are bundled with the app, and the layout adapts to phone, tablet (two-column match grid) and desktop (side navigation rail).
- App icon and favicon: files in `public/` (`favicon.svg`, `favicon.ico`, `favicon-32.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`) plus `manifest.webmanifest`, so phones can use Add to Home screen or Install app. To change the icon, replace those image files. Browser notifications use the same icon.
- Referral: optional code at signup or later in Profile (one time). Admin -> Settings sets the bonus per refer and a special offer (target count + extra bonus). Bonuses go to the Bonus balance.
- Matches: Game and Solo/Duo/Squad filters, tab counts, optional per-kill reward (the result sheet fills rewards from kills, still editable).
- Admin -> Users: category chips with live counts (All, Active, Inactive, Banned, Admin, Co-Admin Match, Co-Admin Payment). Co-Admin (Payment) sees the pending payments count.

## Not built yet
Phone OTP, username/phone login, 2FA, push notifications, auto-cancel, referral, leaderboard, support ticket inbox, analytics, device/IP anti-cheat.

## 1. Firebase setup
1. console.firebase.google.com -> Add project -> Add web app -> copy the config values.
2. Build -> Authentication -> enable Email/Password and Google.
3. Build -> Firestore Database -> Create database (production mode).
4. Firestore -> Rules -> paste the contents of `firestore.rules` -> Publish.
5. After step 6, open Admin -> Settings to enter payment numbers, WhatsApp, links and legal text. Re-publish the rules whenever you update the project.
6. Sign up in the app, then in the Firestore console open `users/<your uid>` and set `role` to `admin` by hand. Rules stop users from changing their own role.

## 2. Env secrets
Copy `.env.example` to `.env` and fill in the six `VITE_FIREBASE_*` values. `.env` is git-ignored, never commit it.
Firebase web keys are not true secrets (the Firestore rules are your security), but keep them in env vars anyway.

## 3. Run locally (Termux)
Run `npm install` again every time you replace the project files with a new version (new packages are added now and then).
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

## Email code setup (only needed for 2FA)
Signup needs no email code. Turning 2FA on or off, and every deposit or withdrawal while 2FA is on, needs a 6-digit code sent by email. Firebase has no free email-code feature, so this uses one small Vercel function (`api/otp.js`).
1. Firebase -> Project settings -> Service accounts -> Generate new private key. Open the downloaded file and copy all of its JSON text.
2. Vercel -> your project -> Settings -> Environment Variables. Add:
   - `FIREBASE_SERVICE_ACCOUNT` = the JSON text from step 1
   - `SMTP_HOST` = `smtp.gmail.com`, `SMTP_PORT` = `465`
   - `SMTP_USER` = your Gmail address
   - `SMTP_PASS` = a Gmail App Password (Google Account -> Security -> 2-Step Verification -> App passwords)
   - `MAIL_FROM` (optional, example: `Arena BD <you@gmail.com>`) and `OTP_SECRET` (any random text)
3. Redeploy. `npm run dev` does not run `/api`, so test this on Vercel. The function's packages are listed in `api/package.json`, so `npm install` on your phone stays light.
The Firestore rules enforce it. If the email service ever breaks, an admin can turn 2FA off for a user from Admin -> Users.

## Before taking real money
- The daily withdrawal cap, AML flags, auto-cancel and push notifications need server-side code (Cloud Functions, Blaze plan). Rules cap each withdrawal but cannot sum a whole day.
- Check Bangladesh law on paid-entry, cash-prize games before launch.
