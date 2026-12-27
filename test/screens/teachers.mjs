const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const browser = await chromium.launch();
for (const W of [1360, 390]) for (const who of ['lia','nina','pat','sam','tara','pia','tina','nora']) {
  const errs = [], p = await (await browser.newContext({ viewport: { width: W, height: 860 } })).newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8787/'); await p.waitForSelector('input[type=email]');
  await p.fill('input[type=email]', who + '@example.com'); await p.fill('input[type=password]', 'Secret#2026'); await p.keyboard.press('Enter'); await p.waitForTimeout(2500);
  const vs = await p.$$eval((W > 900 ? '.stnav' : '.sttabs') + ' [data-act=lnav]', b => b.map(x => x.dataset.v));
  for (const v of vs) { await p.evaluate(v => document.querySelector(`[data-act=lnav][data-v="${v}"]`)?.click(), v); await p.waitForTimeout(500); }
  // open first course and first open item
  await p.evaluate(() => document.querySelector('[data-act=lnav][data-v^="c:"]:not([disabled])')?.click()); await p.waitForTimeout(600);
  const hasBar = await p.$eval('.sttabs', e => getComputedStyle(e).display).catch(() => 'none');
  await p.evaluate(() => document.querySelector('[data-act=open]:not([disabled])')?.click()); await p.waitForTimeout(800);
  const barInLesson = await p.$('.sttabs');
  console.log(W, who, 'menu:', vs.join(','), '| course bar:', hasBar, '| bar in lesson:', !!barInLesson, '| errors:', errs.length ? errs : 'none');
  if (who === 'pat' || who === 'sam') await p.screenshot({ path: `/tmp/pw/st1-${who}-${W}.png` });
  await p.close();
}
await browser.close();
