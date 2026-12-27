# STAR LMS app (public repo)

This is the app half of STAR LMS. The full handover (rules for working with the owner, architecture, tests, deploy, open items) is in the private repo `sparksenglish/star-lms-api`, file `CLAUDE.md`. Read it first.

Short version:
- `app/*.html` are joined into `dist/app.js` in the order of `app/AppFiles.html`; build with `STAR_API=http://localhost:8787 node tools/build.mjs` (`STAR_BETA=1` for the beta label).
- Branch `beta` = beta.star-lms.pages.dev (owner reviews there), `main` = star-lms.pages.dev (only when the owner says "push to main").
- Screen checks: `test/screens/README.md`. App tests: `node --test test/*.test.mjs`.
- Never put Sheet/Drive IDs, secrets, user data or server code in this public repo.
- Simple English with the owner; ask before design changes.
