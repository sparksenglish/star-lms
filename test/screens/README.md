# Screen checks (Playwright)

Run against the local server in star-lms-api (it serves this app's `dist/` with the real security headers):

```
cd ../star-lms-api && STAGES_DEMO=1 TOOLKIT_DEMO=1 node test/local-server.mjs &
cd ../star-lms && STAR_API=http://localhost:8787 node tools/build.mjs
node test/screens/teachers.mjs   # every teacher screen, laptop and phone: expect 16 "errors: none"
node test/screens/staff.mjs      # trainer, manager and center screens: expect 8 "errors: none"
node test/screens/crawl.mjs 1360 lia   # opens every menu and tab; prints ERRORS [] when no page or CSP errors
node test/screens/overlap.mjs 390 lia  # text spilling out of its card (prints TOTAL 0 when clean; hits inside a sideways-scrolling table are fine)
```

Set `PLAYWRIGHT=/path/to/playwright/index.mjs` if Playwright is installed globally. Test password: Secret#2026.

## Practice system
`SHOTS=<folder> node test/screens/practice.mjs` does all 8 practices like a perfect teacher (no server needed): every page fits a laptop, no right answer counts as wrong, and it prints the clicks each practice needs (`PRAC_NEED` in `app/AppLive.html`). Then a careless walk checks that mistakes and help are counted.
