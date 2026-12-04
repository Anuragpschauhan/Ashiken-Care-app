# Ashiken Care — how the app is built

This document explains how the pieces fit together. It's written for someone who runs the app rather than someone who writes code full-time.

---

## 1. The big picture

```
   PHONES (Android app)          LAPTOPS / iPHONES (website)
   ┌──────────────────┐          ┌──────────────────────────┐
   │  app-debug.apk   │          │ ashiken-care.netlify.app │
   │ (built by Android│          │ (the "dist" folder you   │
   │  Studio)         │          │  dragged into Netlify)   │
   └────────┬─────────┘          └────────────┬─────────────┘
            │   both contain the SAME app code (React)
            │   and talk to the SAME backend over the internet
            ▼                                  ▼
   ┌───────────────────────────────────────────────────────┐
   │                 SUPABASE  (the backend)               │
   │  ┌─────────────┐  ┌────────────────┐  ┌────────────┐ │
   │  │ Auth        │  │ Postgres       │  │ Storage    │ │
   │  │ (logins,    │  │ database       │  │ (exercise  │ │
   │  │  passwords) │  │ (all the data  │  │  photos    │ │
   │  │             │  │  + the access  │  │  admins    │ │
   │  │             │  │  rules)        │  │  upload)   │ │
   │  └─────────────┘  └────────────────┘  └────────────┘ │
   └───────────────────────────────────────────────────────┘
```

There are three parts, each living in a different place:

| Part | What it is | Where it lives | How you change it |
|---|---|---|---|
| **Frontend** (the app) | The screens, buttons, plan generator, PDF | Your VS Code folder → built into the APK and the Netlify site | Edit the code, then rebuild the APK **and** re-upload `dist` to Netlify |
| **Backend** (the data) | Logins, seniors, plans, sessions, exercise library | Supabase (cloud) | Through the app's admin screens, or SQL in Supabase |
| **Access rules** | Who may see or change which rows | Inside the Supabase database (`supabase/schema.sql`) | SQL run in Supabase → SQL Editor |

The key idea is that **the app doesn't decide who sees what; the database does.** The app only asks for "all seniors". The database answers with the rows that this person is allowed to see. A Care Coach and an admin running the same app get different answers. Even someone who tampered with the app couldn't see more than the database allows.

---

## 2. The three kinds of account

| Account | How it's created | What they see | Stored in the database as |
|---|---|---|---|
| **Admin** | A Care Coach is made admin by an existing admin. The very first admin is made with one SQL command. | **Everything**: all Care Coaches, their seniors, all general users, all plans and sessions | `role = 'admin'` |
| **Care Coach** | Signs up with "I'm a Care Coach" and **waits for an admin to approve** | Only the seniors assigned to them | `role = 'supervisor'` (the original name; only the label shown in the app changed) |
| **General user** | Signs up with "I'm a general user" and **can start immediately** | Only their own profile, plans and sessions | `role = 'user'` |

Each account also has a **status**: `pending` (a new Care Coach), `active`, or `disabled` (the admin turned it off).

### What happens at sign-up
1. The app sends the email, password, name and the chosen **account type** to Supabase Auth.
2. A database trigger (`handle_new_user`) creates the person's **profile** row:
   - general user: `role 'user'`, `status 'active'`
   - Care Coach: `role 'supervisor'`, `status 'pending'`
   - Nobody can sign up as admin, whatever they send.
3. The app reads the profile and shows the right screens:
   - general user: **My plan · Library · Account**
   - Care Coach: **My seniors · Library · Account** (or "Waiting for approval")
   - admin: **Seniors · Accounts · Reports · Library · Levels · Account**

---

## 3. The data (database tables)

```
 profiles ───────────────┐  one row per login (admin / Care Coach / general user)
   id, email, full_name, │
   role, status          │
                         │ supervisor_id  ("who owns this record")
 seniors  ◄──────────────┘  one row per person being exercised
   name, age, level,        • a Care Coach's client  → owner = the Care Coach
   precautions, consent      • a general user's own   → owner = the general user
      │
      ├──► plans      every plan generated (history kept; newest is "current")
      └──► sessions   every logged session (date, completion, pain 0–10, notes)

 exercises            the shared library (142+ exercises), edited by admins only
 senior_overview      a ready-made summary used by the lists and Reports
                      (session counts, last session, owner name and owner_role)
```

**How general users fit in without new tables:** a general user's own profile is stored as a row in `seniors`, owned by themselves. The existing rule, "you see the rows you own, admins see everything", then gives exactly the right access. Coaches don't own those rows, so they never see them. That's why the access rules didn't need rewriting for this update.

---

## 4. The access rules (Row Level Security)

These rules live in `supabase/schema.sql` and are checked by the database on **every** request:

| Table | Can read | Can change |
|---|---|---|
| profiles | yourself; admins: everyone | your own name/phone; only admins change role/status |
| seniors | rows you own (if your account is active); admins: all | the same; only admins reassign or delete |
| plans, sessions | those belonging to a senior you can see | the same |
| exercises | any active account | admins only |

There are also some extra safeguards built into the database:
- A Care Coach or general user can't promote themselves or change their own status.
- A Care Coach can't hand a senior to someone else; only admins reassign.
- **Delete my account:**
  - general user: deletes their login **and** all their own data
  - Care Coach: deletes their login only; their seniors stay with the programme, unassigned, for an admin to reassign

The tests in `supabase/tests/` check all of these on a real Postgres database: 27 original checks plus 18 for general users.

---

## 5. The code: where things are

```
ashiken-care-app/
├─ src/
│  ├─ App.jsx               which screens/tabs each account type gets; sign-in flow
│  ├─ lib/
│  │  ├─ engine.js          the exercise planning engine (unchanged from your original calculator)
│  │  ├─ api.js             EVERY call to Supabase lives here (sign up, load seniors, save plan…)
│  │  ├─ supabase.js        connects to your Supabase project using .env
│  │  └─ platform.js        phone vs web differences (PDF sharing, CSV download)
│  ├─ screens/
│  │  ├─ Auth.jsx           sign-in screen with the two options, sign-up, waiting-for-approval
│  │  ├─ Seniors.jsx        seniors list, profile form, a senior's plan/sessions/profile
│  │  ├─ Admin.jsx          Accounts (Care Coaches + general users), Reports + CSV export, My account
│  │  └─ Library.jsx        exercise library and Levels (admin editing)
│  ├─ components/
│  │  ├─ planner.jsx        plan builder + plan view (from your original Plan / Preview tabs)
│  │  └─ ui.jsx             shared buttons, cards, role names ("Care Coach", "General user")
│  └─ data/seedExercises.json   the starter library (photos are in public/exercise-images)
├─ supabase/
│  ├─ schema.sql            the whole database: tables, rules, triggers (for a brand-new project)
│  ├─ migrations/002_…sql   the update to run on your EXISTING database for this change
│  └─ tests/                access-rule tests
├─ privacy.html, delete-account.html   public pages Google Play needs
├─ android/                 the Android project Android Studio opens
├─ .env                     your Supabase address and key (never share the service_role key)
├─ SETUP.md                 step-by-step setup
└─ ARCHITECTURE.md          this file
```

**A request, end to end.** Here is what happens when a general user taps "Generate & save plan":
1. `planner.jsx` collects the settings, and `engine.js` builds the plan on the phone itself.
2. `api.js → createPlan()` sends it to Supabase.
3. The database checks that this user owns that senior row, saves the plan, and marks older plans as "not current".
4. Later, the admin opens **Reports**. `api.js → listSeniors()` reads `senior_overview`, and because they're an admin, the database returns everyone's rows.

---

## 6. Making changes later: which kind is it?

| You want to… | Change where | Then |
|---|---|---|
| Edit exercises, level pools, approve or disable accounts, reassign seniors | The app's admin screens | Nothing; it's live for everyone |
| Change wording, screens or features | `src/…` in VS Code | Test with `npm run dev`, then `npm run build` → Netlify, and `npm run android:sync` → Build APK → send it |
| Store something new (a new field or table) | SQL in Supabase **and** the code | Run the SQL first, then rebuild as above |
| Change who can see what | SQL policies in `schema.sql` | Run it in Supabase; no app rebuild needed |

Before any code change, copy the whole folder as a backup.
