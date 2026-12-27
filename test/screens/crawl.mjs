const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const W = +(process.argv[2] || 1360), who = process.argv[3], mode = process.argv[4] || 'normal';
const browser = await chromium.launch(), errs = [];
const ctx = await browser.newContext({ viewport: { width: W, height: 860 } }), p = await ctx.newPage();
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && /Content Security|Refused/i.test(m.text())) errs.push('CSP: ' + m.text().slice(0, 160)); }); p.on('dialog', d => d.dismiss());
await p.goto('http://localhost:8787/'); await p.waitForSelector('input[type=email]');
await p.fill('input[type=email]', who + '@example.com'); await p.fill('input[type=password]', 'Secret#2026'); await p.keyboard.press('Enter'); await p.waitForTimeout(3000);
const main = async () => (await p.evaluate(() => (document.querySelector('main, #app') || document.body).innerText)).replace(/\s+/g, ' ').trim();
const navs = await p.$$eval('[data-act=lnav],[data-act=ttab]', b => [...new Set(b.filter(x => x.offsetParent).map(x => x.dataset.act + '|' + x.dataset.v))]);
const TABISH = /tab|nav|view|chip|kind|sec|mode|rv|filter|pw/i;
const seen = new Set();
for (const n of navs) {
  const [a, v] = n.split('|');
  await p.evaluate(([a, v]) => document.querySelector(`[data-act="${a}"][data-v="${v}"]`)?.click(), [a, v]); await p.waitForTimeout(700);
  const t = await main(); console.log(`== ${n} :: ${t.length} chars :: ${t.slice(0, 150)}`);
  const subs = await p.$$eval('[data-act]', b => [...new Set(b.filter(x => x.offsetParent && x.dataset.v != null).map(x => x.dataset.act + '|' + x.dataset.v))]);
  for (const s of subs.filter(s => TABISH.test(s.split('|')[0]) && !/^(lnav|ttab)\|/.test(s)).slice(0, 14)) {
    if (seen.has(s)) continue; seen.add(s);
    const [sa, sv] = s.split('|');
    await p.evaluate(([a, v]) => document.querySelector(`[data-act="${a}"][data-v="${v}"]`)?.click(), [sa, sv]); await p.waitForTimeout(500);
    const t2 = await main(); console.log(`   -- ${s} :: ${t2.length} :: ${t2.slice(0, 120)}`);
  }
}
console.log('ERRORS', errs); await browser.close();
