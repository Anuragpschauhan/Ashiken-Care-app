# Ashiken Care — setup & Play Store guide

This folder is the full source of the **Ashiken Care** app: your Exercise Calculator, rebuilt as a multi-user app for Android and the web.

| Who | What they can do |
|---|---|
| **Care Coach** | Signs up in the app. Once an admin approves them, they can add seniors (assigned to themselves automatically), build, edit and share plans, and log each session (completion, pain 0–10, notes). They only ever see **their own** seniors. The exercise library is read-only for them. |
| **Admin** | Sees **every** senior, plan and session, filtered by Care Coach. Approves or disables accounts and makes other admins. Reassigns seniors, edits the exercise library and level pools for everyone, sees per-supervisor reports, and exports all data to CSV (Excel). |
| **General user** | Anyone can sign up with "I'm a general user" and start straight away, with no approval. They set up their own profile, build their own plan and log their own sessions. They see **only their own** data. Admins see them under **Accounts → General users**. |
| **Pending / disabled account** | Sees nothing until an admin approves or re-enables it. |

The database enforces these rules itself (Row Level Security in `supabase/schema.sql`), so they hold even if someone tampers with the app. They are tested in `supabase/tests/rls_test.sql`.

---

## Part A — Backend (Supabase), about 20 minutes

1. Go to **supabase.com** and sign up. Click **New project** and fill in:
   - Name: `ashiken-care`
   - Region: **South Asia (Mumbai)**, so the data stays in India
   - A strong database password, saved in your password manager
2. When the project is ready, open **SQL Editor → New query**, paste the whole of `supabase/schema.sql`, and click **Run**. The result should say "Success. No rows returned".
3. Go to **Authentication → Sign In / Providers → Email**:
   - Keep **Email** enabled.
   - **Confirm email:** you can turn this **off** to start with. Every account still needs your approval, and turning it off avoids email-link setup. If you leave it on, set Site URL (step 4) first.
4. Go to **Authentication → URL Configuration** and set **Site URL** to your web address from Part C (for example `https://ashiken-care.netlify.app`). You can do this after Part C.
5. Go to **Project Settings → API** (or **API Keys**) and copy:
   - **Project URL**
   - **anon / publishable key.** This key is safe to put in the app. **Never** use the `service_role` / secret key in the app.

> **Staying on the free plan:** Supabase's free plan works fine for this app, because the 142 exercise photos ship inside the app rather than the database. It gives you 500 MB of database (thousands of plans and sessions), 50,000 monthly users and 2 projects. It has two catches:
> - **The project pauses after 7 days with nobody using it.** Daily use by Care Coaches and users keeps it awake. If it does pause, click **Restore** in the dashboard and nothing is lost.
> - **There are no automatic backups.** Once a week, use **Reports → Export all data (CSV)** and save the files to your Google Drive.

## Part B — Run the app on your computer, about 15 minutes

1. Install **Node.js 20 or newer** from nodejs.org.
2. In this folder, copy `.env.example` to a new file named `.env` and fill it in:
   - `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from step A5.
   - `VITE_SUPPORT_EMAIL`: the inbox for data or deletion requests.
   - `VITE_ORG_NAME`: the legal entity running the programme. It is pre-filled with *HxCo India Private Limited*, so check that this is correct.
3. Open a terminal in this folder and run:
   ```
   npm install
   npm run dev
   ```
4. Open the address it prints (usually http://localhost:5173), click **Create an account**, and sign up with your own email.
5. Make yourself the first admin. In Supabase **SQL Editor**, run this with your email:
   ```sql
   update public.profiles set role = 'admin', status = 'active', approved_at = now()
   where email = 'you@example.org';
   ```
6. Reload the app. You'll see the admin tabs. Go to **Library → Publish starter library**. This copies the 142 exercises, with their level overrides and video links, into the database so you can manage them for the whole team.

From now on, Care Coaches sign up themselves and appear under **Team → Waiting for approval**.

## Part C — Web version, about 10 minutes

You need this for three things: the **privacy policy and account-deletion pages** that Google Play requires, password-reset links, and using the admin view on a laptop.

1. Run `npm run build`. This creates a `dist` folder.
2. Go to **app.netlify.com/drop** and drag the `dist` folder in. Sign up (free) to keep the site, and rename it, for example `ashiken-care`.
3. Your public pages are now:
   - `https://<your-site>.netlify.app/privacy.html` (the Play Store "Privacy policy URL")
   - `https://<your-site>.netlify.app/delete-account.html` (the Play Store "Delete account URL")
4. Put that site address into `.env` as `VITE_PUBLIC_WEB_URL` and in Supabase step A4. Then rebuild and re-drop the folder.

> `privacy.html` is a **draft** written for the DPDP Act 2023 / Rules 2025. Have someone qualified review it before you publish.

## Part D — Android app

1. Install **Android Studio**. The current version is fine; it brings its own Java and Android SDK.
2. In this folder, run:
   ```
   npm run android:sync     # builds the web app and copies it into android/
   npm run android:open     # opens the android/ project in Android Studio
   ```
3. Test it on your own phone:
   - On the phone, turn on **Developer options → USB debugging** and plug it in.
   - In Android Studio, press ▶ **Run**.
4. Re-run `npm run android:sync` every time you change the app code.
5. Before each Play Store upload, raise `versionCode` (1 → 2 → 3 …) and `versionName` in `android/app/build.gradle`.
6. Build the upload file:
   - Choose **Build → Generate Signed App Bundle / APK → Android App Bundle**.
   - Create a new **upload key**. Keep the `.jks` file and its passwords safe and backed up. Without them you can't publish updates.
   - Pick **release**. The result is an `.aab` file.

The app ID is `org.ashiken.care`, set in `capacitor.config.json` and `android/app/build.gradle`. **Change it now** if you want a different one, because it can never change after the first upload.

## Part E — Google Play Console

1. Create a developer account at **play.google.com/console** (US$25 one-time).
   - **Organisation account (recommended if HxCo publishes it):** needs a **D-U-N-S number** for the company, which is free from Dun & Bradstreet but can take a few weeks. It skips the closed-test rule below.
   - **Personal account:** before you can go public, you must run a **closed test with at least 12 testers who stay opted in for 14 days in a row**. Your Care Coaches are natural testers. Recruit 15 or more so one drop-out doesn't reset the clock.
2. Click **Create app**: name "Ashiken Care", type App, Free.
3. Fill in **App content**:
   - **Privacy policy:** your `privacy.html` URL.
   - **App access:** choose "All or some functionality is restricted" and give reviewers a working, **approved** test Care Coach login (and a general-user login). Add a couple of dummy seniors to that account.
   - **Ads:** No ads.
   - **Data safety:** see the answers below.
   - **Data deletion:** your `delete-account.html` URL. Also say that users can delete their account in the app (Account → Delete my account).
   - **Health apps declaration:** fitness / exercise; for use by care professionals.
   - **Target audience:** 18+.
   - **Content rating:** fill in the questionnaire.
4. Fill in the **Store listing**:
   - Short and full description.
   - The 512×512 icon (`store/play-icon-512.png`).
   - A 1024×500 feature graphic.
   - At least 2 phone screenshots, taken on your phone.
5. Upload the `.aab` to **Testing → Closed testing** (or Internal testing first), add testers' emails, and share the opt-in link with them.
6. When testing is done, go to **Production → Create release**.

### Data safety form — suggested answers (check against how you actually run the app)

- **Does the app collect user data?** Yes.
- **Is data encrypted in transit?** Yes.
- **Can users request deletion?** Yes.
- **Is data shared with third parties?** No. The database host is a service provider, not "sharing".

| Data type | Collected | Purpose | Optional? |
|---|---|---|---|
| Personal info → Name, Email, Phone, Address | Yes | App functionality, Account management | Phone/address optional |
| Health & fitness → Health info (care precautions, pain scores), Fitness info (plans, sessions) | Yes | App functionality | Required for the core feature |
| App activity, Location, Contacts, Photos, Device IDs | No | — | — |

---

## Updating an existing installation

### Update 002 — Care Coaches + general users (October 2026)
If your database was set up before this update:
1. In Supabase, open **SQL Editor → New query**.
2. Paste the whole of `supabase/migrations/002_care_coaches_and_general_users.sql` and click **Run**. You should see "Success". Your existing data is not touched.
3. Copy the updated files into your project folder, replacing the old ones. Keep your `.env`.
4. Test with `npm run dev`. Then update the website (`npm run build` → drag `dist` into Netlify) and the Android app (`npm run android:sync` → Build APK → send it out).

A brand-new installation only needs `supabase/schema.sql`, which already includes this update.

See `ARCHITECTURE.md` for how the whole app fits together.

## Everyday use

- **Care Coach:**
  1. Open My seniors → **+ Add senior**. Fill in their details, tick their precautions, and record consent.
  2. Go to **Build plan** → **Generate & save plan**.
  3. Swap, remove or add exercises as needed. Changes save automatically.
  4. Tap **Share / Save PDF** to send the plan on WhatsApp, Drive or a printer.
  5. After each visit, tap **✓ Log session** on that plan day.
- **Admin:**
  - **Accounts:** approve new Care Coaches; see every general user under the **General users** tab.
  - **Seniors:** filter by Care Coach, or choose "General users"; open a senior → Profile to reassign them.
  - **Reports:** caseload and 30-day activity per Care Coach (plus a General users row), and **Export all data (CSV)**.
  - **Library / Levels:** changes apply to everyone's next plan.
- **When a Care Coach leaves:**
  1. Under **Team**, click **Disable**. Their access stops immediately.
  2. Under **Seniors**, filter by their name and reassign each senior.
  3. If they delete their own account, their seniors show as **Unassigned** and nothing is lost.

## For developers

- `src/lib/engine.js`: the planning engine, unchanged from the single-file calculator.
- `src/lib/api.js`: every backend call, in one file.
- `src/screens/`, `src/components/`: the screens.
- `supabase/schema.sql`: tables, access rules, triggers. Safe to re-run after edits.
- Tests:
  - `supabase/tests/rls_test.sql` runs the 27 access-rule checks against Postgres. Run it after `supabase/tests/supabase_stub.sql` on a scratch database.
  - `MOCK=1 npm run build` then `python3 test/ui_test.py <out-dir>` runs 20 UI checks against an in-memory backend (`test/mockApi.js`); serve `dist-mock` on port 5180 first.
- `scripts/extract_seed.py`: how the 142 exercises and photos were pulled out of the old HTML file.

### Not built yet (sensible next steps)
- **Offline mode.** The app needs a data connection to load and save. If Care Coaches often work with no signal, add offline caching with sync later.
- **Hindi / Marathi interface.**
- **iPhone version.** The same code can be packaged with `npx cap add ios`. You need a Mac and an Apple developer account (US$99/year).
