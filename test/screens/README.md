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

Day 3 (microteaching, OPT, Presale checkpoint, readiness overview): start the server with `ONB2_DEMO=2027-01-04 LIVE_STEPS=1 ONB2_TASKS=1 ONB2_DAY3=1 ONB2_AT=2027-01-07T08:00:00+07:00 ONB2_DONE=lia:Proficient,nina:Developing:presale` (Day 1 and 2 finished, with that demo level) and set the browser clock to the same time.

Set `PLAYWRIGHT=/path/to/playwright/index.mjs` if Playwright is installed globally. Test password: Secret#2026.

## Practice system
`SHOTS=<folder> node test/screens/practice.mjs` does all 8 practices like a perfect teacher (no server needed): every page fits a laptop, no right answer counts as wrong, and it prints the clicks each practice needs (`PRAC_NEED` in `app/AppLive.html`). Then a careless walk checks that mistakes and help are counted.
