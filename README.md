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
- Dynamic page titles, meta descriptions, canonical URLs, Open Graph/Twitter metadata and structured JSON-LD (including JobPosting on individual listings).
- Expanded cross-promotion: ecosystem cards remain on public pages, with a dedicated three-card career-growth section and Telegram alert CTA on the homepage.
- Job description line breaks are preserved on detail pages.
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


## SEO and promotion notes

The app updates metadata client-side for the homepage, saved-jobs page and individual job detail routes. Individual job pages emit JobPosting structured data using available listing fields. Keep job titles, employer names, locations, descriptions and deadlines accurate; only publish real, currently open roles. The included sitemap is a static starter sitemap and should be refreshed when you add important static routes. Because this project is a Vite client-rendered SPA, dynamic metadata is not equivalent to server-side rendering or prerendering; for strongest search-engine and social crawler coverage at scale, add prerendering/SSR or generate static job pages during deployment.

Promotional destinations and copy are currently maintained centrally in `src/App.jsx` (`PROMOS`) and in the homepage growth section. Update those URLs and copy there when your ProjectDuniya campaigns change. Tracking parameters can be added to outbound links if campaign attribution is needed.


## Clean routes and promotional hub

- `/jobs` is the clean job-browsing route (no hash fragments).
- `/jobs/:slug/:id` is the clean, shareable job detail route.
- `/career-resources` is a dedicated promotional landing page for ProjectDuniya, ProjectDuniya Blogs and ToolsCenterHub, with a hiring-alert CTA.
- Existing `/job/:id` links remain supported for backward compatibility.
- Header/footer internal navigation uses React Router links instead of `/#section` hash URLs.

Vercel must serve the SPA entry point for these routes. The included `vercel.json` rewrite should remain enabled so direct visits and refreshes on nested routes work.


## SEO deployment (important)

The production build now runs `vite build` followed by `node scripts/generate-seo.js`.

- The SEO generator creates clean canonical URLs, title/description metadata, Open Graph/Twitter tags and JSON-LD for the homepage, job index, career resources and saved-jobs page.
- It queries Firestore for published jobs (up to 500) using the public Firebase web API key and generates a crawlable HTML entry document plus `JobPosting` JSON-LD for each `/jobs/<slug>/<document-id>/` URL.
- It writes a fresh `dist/sitemap.xml` containing all generated public routes and a production `robots.txt`.
- Vercel's static-file-first behavior serves generated route HTML before the SPA fallback rewrite. Keep the existing Vercel rewrite.

**Build requirements:** Configure the six `VITE_FIREBASE_*` values in Vercel Project Settings → Environment Variables for Production, Preview and Development as appropriate. The build-time Firestore query must be permitted by your Firestore rules for published jobs. If generation reports a Firestore query error, inspect the build log; do not assume dynamic job URLs entered the sitemap. After publishing a new job or changing job details, trigger a new deployment to refresh generated job HTML and sitemap. This is build-time SEO generation, not instant sitemap updates between deployments.

**Important limits:** The job description schema uses the fields available in this project's current Firestore job documents. Review Google's current JobPosting requirements before relying on rich-result eligibility. Search engines control indexing and rich-result display; no implementation can guarantee rankings or rich results. Do not publish expired, misleading or unverified vacancies. Saved jobs and admin routes are not intended for search indexing.


## ProjectDuniya Jobs visual theme

The Jobs portal uses a coordinated ProjectDuniya visual language: deep navy foundations, confident blue actions, white/light-grey content surfaces, restrained warm-gold featured-job accents, rounded cards and readable DM Sans/Manrope typography. The portal remains purpose-built for recruitment rather than copying the editorial blog, utility tools or store layouts. The ecosystem promotion now includes all four companion destinations: main ProjectDuniya, Blogs, ToolsCenterHub and Stores ProjectDuniya.


## Visual redesign (December 2026)

The homepage has been restructured into an editorial-style recruitment experience: dark navy campaign hero with a typographic statement and custom abstract opportunity panel; separate opportunity-board introduction; prominent two-field search bar; category quick filters; desktop filter sidebar; full-width horizontal job listing rows; and a compact career-growth bridge. This replaces the previous centered hero illustration, large filter card, three-column job-card grid and stacked promotional-card layout. Mobile layout collapses into a single-column flow.

The palette is intentionally more restrained: warm off-white page background, deep ink/navy, muted blue actions, subtle stone separators and restrained gold feature markers. All four companion properties (main ProjectDuniya, Blogs, ToolsCenterHub and Stores) remain promoted.


## Alternative light theme

Replaced the dark navy campaign hero and tilted paper graphic with a light, opportunity-focused hero. The new composition uses a pale blue canvas, dark ink typography, blue action color, restrained orange accents, and a structured opportunity preview panel. The job board remains the primary focus. Existing routes, Firebase integration, admin dashboard, saved jobs, SEO generation and promotional destinations are retained from the supplied project source.


## Homepage hero ecosystem links

The hero's right-hand spotlight area is now a real set of outbound promotional links to ProjectDuniya, ProjectDuniya Blogs, ToolsCenterHub and ProjectDuniya Store. Each tile is a keyboard-accessible anchor opening the destination in a new tab with `noopener noreferrer`. The footer action links back to `/jobs`; the previous decorative arrow and non-clickable mock opportunity card have been removed.


## Career resources page redesign

Replaced the gradient banner and pastel resource-card grid with a restrained editorial directory: plain background, typographic introduction, compact growth principles, four full-width platform rows, and a concise return-to-jobs call to action. Each platform row is a real external link. This page intentionally avoids gradient hero panels, pastel cards and large decorative illustrations.


## Network page visual refresh

The previous narrow text directory has been replaced with a warm editorial composition: charcoal hero with amber accent, a compact four-step growth motif, and a two-column platform directory with distinct identity marks and clear outbound actions. This is intentionally different from the previous minimalist plain list and from the blue-gradient/pastel-card treatment. All four outbound links remain direct clickable anchors.


## Readability and automatically updated sitemap

### Readability pass
The latest visual pass increases undersized interface labels and helper text throughout the app. The network/platform page labels and descriptions, footer/promo text, job metadata, filters and mobile labels have larger minimum sizes and more comfortable line spacing.

### Live sitemap (no redeploy after each job)
Vercel now rewrites `/sitemap.xml` to the serverless function at `api/sitemap.js`. That function queries Firestore for **published** documents in the `jobs` collection and builds XML from the current records whenever search engines or visitors request the sitemap. It includes the homepage, jobs index, career resources and each published job at `/jobs/<slug>/<document-id>`.

After an admin publishes a job, it is eligible to appear in `/sitemap.xml` automatically. No Vercel redeployment is required for each new listing. The function uses a 60-second shared cache, so allow up to about one minute for a newly published listing to show in the sitemap. Draft and closed jobs are excluded. The query reads only documents matching `status == published`, consistent with the supplied Firestore public-read rule. It paginates with Firestore query offsets in batches of 500 and caps one response at 10,000 records.

### Required Vercel environment variables
In Vercel → Project → Settings → Environment Variables, ensure these are set for Production:
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_API_KEY`

The function needs these values to access the correct Firestore project. The Firebase web API key is a client identifier, not an admin credential; Firestore security rules remain the access control. Do not put service-account private keys or admin credentials in the frontend.

### Verify after deployment
1. Open `https://jobs.projectduniya.com/sitemap.xml` in a browser. It should return XML, not the React app.
2. Confirm the response contains the static pages and currently published job URLs.
3. Publish a new job with status **Published** in the admin dashboard.
4. Wait up to 60 seconds, then refresh the sitemap. The new job URL should appear.
5. Change a job to Draft or Closed; its URL should disappear from the sitemap after the cache expires.
6. If the sitemap returns HTTP 500, inspect Vercel → Logs → Functions → `/api/sitemap`. Check the two environment variables and Firestore rules/indexes.

The sitemap is dynamic on request; Google still decides when to recrawl it and whether to index each URL. Sitemap inclusion does not guarantee indexing or ranking.


## Jobs discovery layout redesign

The jobs discovery section has been restructured rather than merely restyled. The left-side sticky filter sidebar is removed. The page now uses a full-width keyword/location search, category quick filters, a horizontal filter toolbar, and a full-width results list. Each job is presented as a clean, self-contained listing with company identity, title, employer, job attributes, readable summary, compensation, date, details link, save and share controls. The layout collapses into a single-column mobile flow. Existing search/filter state, sorting, pagination, saved-job actions and job detail routing are preserved.


## Job listing structure v3

Replaced the single large horizontal card with an editorial directory row: company mark and role label in a narrow identity column, job title/employer/tags/location/type/experience/summary in the central content column, and a separate right-side compensation/date/action rail. Save and share controls are grouped in the action rail. On mobile, the identity and content remain side by side and the compensation/action rail moves below the content. Search, filtering, saved jobs, sharing and detail links remain wired to the existing data.


## Site-wide layout standard (wide-screen reference)

Applied the supplied opportunity-board screenshot as the shared layout standard across the website. Main page containers now share a fluid viewport gutter (`clamp(22px, 6.35vw, 122px)`) and a wide 1,680px maximum content width, so the UI uses the available desktop canvas rather than staying constrained to narrow 1,100–1,200px columns. Header, homepage hero, jobs search/listing, career resources, job detail, admin dashboard, ecosystem promotions and footer align to the same grid.

The opportunity-board visual language is standardized: pale neutral canvas, white bordered surfaces, dark ink typography, blue actions, consistent corner radius, clear section hierarchy, larger form controls and readable job metadata. At tablet/mobile breakpoints the gutters and multi-column layouts collapse responsively; the desktop full-width composition is not forced onto small screens.


## Homepage alignment correction

Corrected the homepage hero wrapper so the text column and ProjectDuniya promotional panel sit inside the same site-wide page gutters as the header and other page sections. The previous global width update expanded the inner hero grid without adding horizontal padding to its actual wrapper, causing the left column to touch the viewport edge. The section now owns the shared fluid gutters; its inner grid uses the available content width and remains responsive.


## Job results redesigned as cards

Replaced the horizontal three-column opportunity rows with a responsive card grid. Desktop uses two equal-width cards per row; tablet retains a two-column grid where space permits; mobile switches to one full-width card. Each card groups company mark and save/share actions at the top, role tags and title next, employer and job facts in the middle, and compensation/date/details in a consistent footer. The job data, save/share handlers, detail routes, filtering and pagination remain connected to the existing app state.
