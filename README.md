# star-lms

The STAR LMS app (Sparks Teacher Academic Readiness): the screens teachers, trainers and centers use.
It is moving from Google Apps Script to Cloudflare Pages as an installable app. This repository holds app code only:
no data, no emails, no keys.

- `app/`: the app's pages, as they run today (build f84396d1), plus `api.js`, the new request layer that talks to the
  STAR server over `fetch` (with the 60-second time limit and retry messages from 2 Nov 2026).
- `test/`: checks for the request layer. Run `node --test test/*.test.mjs` (Node 22 or newer).
