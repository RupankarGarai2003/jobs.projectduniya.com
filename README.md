# ProjectDuniya Jobs — Premium Firebase + React + Vercel Portal

This is an upgrade of the uploaded `job.zip` project. It keeps the existing React/Vite + Firebase Authentication + Firestore approach and existing `jobs` / `admins` collections. No public account registration is provided.

## Features

### Public portal
- Responsive job portal with a refreshed design and mobile navigation.
- Live Firestore listings (published jobs only).
- Search across job title, company, location, description and skills.
- Category, job type, location and experience filters.
- Sorting, featured-only filter, clear filters and pagination.
- Job detail pages, apply links, WhatsApp/share action.
- Saved jobs stored in the visitor's browser (localStorage; per-device).
- Dark/light theme saved in the visitor's browser.
- Dynamic page titles, descriptions, canonical URLs and JobPosting JSON-LD.
- `robots.txt`, `sitemap.xml`, social metadata and favicon.
- ProjectDuniya ecosystem promotion cards and footer links on every public page:
  - https://projectduniya.com
  - https://blogs.projectduniya.com
  - https://tools.projectduniya.com

### Admin
- Admin sign-in is at `/login-admin` only. There is no public sign-up.
- Dashboard is at `/dashboard`; `/admin` redirects to `/login-admin`.
- Admin access is checked against `admins/{uid}` and requires `role: "admin"`.
- Add and edit jobs; save drafts; publish; unpublish; close; feature/unfeature; delete.
- Dashboard statistics and status filtering.

## Existing Firebase data and security

The app uses the existing Firebase Web App config via Vite environment variables and keeps the existing `jobs` and `admins` collection names. The delivered ZIP deliberately excludes the uploaded `.env` file so that Firebase configuration values are not redistributed accidentally. Your original `.env` file is not modified in your existing folder; copy it into the extracted project folder yourself.

The security rules below are included in `firestore.rules`. They:
- Allow public reads only when a job's `status` is `published`.
- Allow an authorized admin to read/manage all job statuses.
- Require the authenticated UID to have `admins/{uid}` with `role` equal to `admin`.
- Prevent client-side writes to the `admins` collection.
- Allow admins to create/update only `draft`, `published` or `closed` job statuses.

**Important:** Existing admin document should remain:
`admins/<your-existing-auth-uid>` with field `role` (string) = `admin`.

### Publish rules
Firebase Console → Firestore Database → Rules. Replace the rules with the content of `firestore.rules` and click Publish. Do not delete your existing `admins` document or job documents.

The public listings query uses `status == "published"` ordered by `createdAt` descending. The matching composite index is included in `firestore.indexes.json`. If Firebase displays an index creation link, open it and create the suggested index.

## Local setup

1. Extract the ZIP.
2. Copy your current `.env` file from your existing project folder into the extracted project root (same folder as `package.json`). Do not upload `.env` to GitHub.
3. Confirm it contains the six `VITE_FIREBASE_...` variables shown in `.env.example`.
4. Open PowerShell in the project root and run:

```powershell
npm install
npm run dev
```

5. Public site: `http://localhost:5173/`
6. Admin login: `http://localhost:5173/login-admin`

The existing admin email/password is used. Public signup has been removed.

## Vercel deployment

1. Push the project folder to your GitHub repository. Ensure `.env` is excluded by `.gitignore`.
2. Import the GitHub repository into Vercel.
3. Framework preset: Vite.
4. Build command: `npm run build`.
5. Output directory: `dist`.
6. Add the six environment variables from your local `.env` in Vercel → Project → Settings → Environment Variables. Add them for Production and Preview as needed.
7. Deploy.
8. Vercel → Project → Settings → Domains → add `jobs.projectduniya.com`.
9. In Hostinger DNS, create the exact record Vercel requests for host `jobs`. Vercel commonly requests a CNAME, but use the target shown in your Vercel project. Remove conflicting records for that same host only.
10. In Firebase Authentication → Settings → Authorized domains, add `jobs.projectduniya.com` and your Vercel preview/production domain if needed.

`vercel.json` provides SPA rewrites so direct navigation to `/job/...`, `/login-admin` and `/dashboard` reaches the React app.

## Pre-launch checklist

- [ ] Copy `.env` into the project root locally (never commit it).
- [ ] Publish `firestore.rules`.
- [ ] Confirm the existing `admins/{uid}` document has `role: "admin"`.
- [ ] Test admin sign-in at `/login-admin`.
- [ ] Create a draft and verify it is not visible publicly.
- [ ] Publish a test job and verify it appears on the public homepage.
- [ ] Edit, feature, unpublish, close and delete a test job.
- [ ] Test filters, sorting, pagination, saved jobs, theme toggle and WhatsApp share.
- [ ] Test mobile layout.
- [ ] Configure Vercel environment variables and Hostinger DNS.
- [ ] Confirm Firebase Authentication authorized domains.

## Notes and limitations

- Saved jobs are stored locally in the visitor's browser, not synced between devices/accounts.
- Job listings are client-rendered with dynamic metadata and JSON-LD. For best possible search-engine rendering at scale, a future SSR/prerender implementation can be added.
- WhatsApp sharing opens a WhatsApp share URL; users choose the recipient and send.
- The job salary sort is text-based because the existing schema stores salary as display text (for example, `₹5–8 LPA`). Normalize salary into numeric min/max fields if true numeric sorting is required.
- No email notifications, resume uploads, candidate accounts, or application tracking are included because the original project has no backend workflows for those features.
- Before a high-traffic launch, enable Firebase App Check, configure budget alerts, and establish Firestore backups/retention policies.

## Admin login troubleshooting

The login page is `/login-admin`. Sign in with an existing user from Firebase Authentication → Users; public signup is intentionally disabled.

If the sign-in fails:
1. Confirm the email exists in Firebase Authentication → Users.
2. Confirm Firestore has `admins/<that exact user's UID>` with `role` as a string equal to `admin`.
3. Confirm the current website host is listed in Firebase Authentication → Settings → Authorized domains.
4. Confirm Firestore rules allow the signed-in user to read their own `admins/{uid}` document.
5. Read the error displayed on the login form; it distinguishes invalid credentials, unauthorized domain, and Firestore permission errors.

The login page does not run an automatic auth-state redirect. It checks credentials and admin permission only after the sign-in form is submitted.
