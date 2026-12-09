# Upgrade validation report

Completed checks in this environment:
- TypeScript parser/transpiler accepted `src/App.jsx`, `src/firebase.js` and `src/main.jsx` with JSX enabled.
- `package.json`, `firebase.json`, `firestore.indexes.json` and `vercel.json` parsed as valid JSON.
- Confirmed the distributable excludes `.env` and contains `.env.example`.
- Confirmed the source has no public signup route; admin sign-in is `/login-admin`.
- Confirmed public listings query only `status == published`; admin dashboard reads all jobs after checking the `admins/{uid}` record.
- Confirmed Vercel SPA rewrite and Firebase rules are included.

Not completed here:
- `npm install` / `npm run build` could not be completed because package installation timed out and the offline npm cache lacked a required package.
- Live Firebase reads/writes, Authentication, App Check, browser interactions, mobile-device rendering, WhatsApp handoff, Vercel deployment and Hostinger DNS cannot be verified from this sandbox. Complete the README pre-launch checklist in your own Firebase/Vercel environment before launch.


## Dynamic sitemap checks after deployment

- [ ] `GET /sitemap.xml` returns `application/xml` from the Vercel function, not the SPA HTML.
- [ ] Published job records appear as `/jobs/<slug>/<document-id>` URLs.
- [ ] Draft and closed jobs do not appear.
- [ ] A newly published job appears after the 60-second cache window without a new deployment.
- [ ] Vercel Production environment includes `VITE_FIREBASE_PROJECT_ID` and `VITE_FIREBASE_API_KEY`.
- [ ] Function logs contain no Firestore permission, query, or environment errors.
