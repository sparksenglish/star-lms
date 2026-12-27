const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const browser = await chromium.launch();
for (const W of [1360, 390]) for (const who of ['maya','omar','vera','center']) {
  const errs = [], p = await (await browser.newContext({ viewport: { width: W, height: 900 } })).newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:8787/'); await p.waitForSelector('input[type=email]');
  await p.fill('input[type=email]', who + '@example.com'); await p.fill('input[type=password]', 'Secret#2026'); await p.keyboard.press('Enter'); await p.waitForTimeout(3000);
  await p.screenshot({ path: `/tmp/pw/st2-home-${who}-${W}.png`, fullPage: W > 900 });
  const vs = await p.$$eval((W > 900 ? '.stnav' : '.sttabs') + ' [data-act=ttab]', b => b.map(x => x.dataset.v)).catch(() => []);
  for (const v of vs) { await p.evaluate(v => document.querySelector(`${innerWidth>900?'.stnav':'.sttabs'} [data-act=ttab][data-v="${v}"]`)?.click(), v); await p.waitForTimeout(700); if (who==='maya') await p.screenshot({ path: `/tmp/pw/st2-${v}-${who}-${W}.png` }); }
  console.log(W, who, 'menu:', vs.join(','), '| errors:', errs.length ? errs.slice(0,3) : 'none');
  await p.close();
}
await browser.close();
