const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const W = +(process.argv[2] || 1360), who = process.argv[3];
const browser = await chromium.launch(), p = await (await browser.newContext({ viewport: { width: W, height: 860 } })).newPage();
await p.goto('http://localhost:8787/'); await p.waitForSelector('input[type=email]');
await p.fill('input[type=email]', who + '@example.com'); await p.fill('input[type=password]', 'Secret#2026'); await p.keyboard.press('Enter'); await p.waitForTimeout(3000);
const check = () => p.evaluate(() => {
  const out = [], boxes = [...document.querySelectorAll('article,section.card,.card,.mgtile,.stcourse,.lhcourse,.tllane,.tlstep,button,.chip,td')].filter(e => e.offsetParent);
  for (const el of document.querySelectorAll('.chip,h1,h2,h3,b,small,span,p,a,button,label')) {
    if (!el.offsetParent || !el.textContent.trim()) continue;
    const r = el.getBoundingClientRect(); if (!r.width) continue;
    const box = el.parentElement && el.parentElement.closest('article,section,.card,.mgtile,.lhcourse,.tllane,.tlstep,td,.stcb');
    if (box) { const b = box.getBoundingClientRect(), cs = getComputedStyle(box); if (r.right > b.right + 1 && cs.overflowX !== 'auto' && cs.overflowX !== 'scroll' && !box.closest('.tbl,[style*="overflow"]')) out.push('OUT ' + el.tagName + '.' + el.className + ': ' + el.textContent.trim().slice(0, 50)); }
    if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflow === 'visible' && el.children.length === 0) out.push('CLIP ' + el.tagName + '.' + el.className + ': ' + el.textContent.trim().slice(0, 50));
  }
  return [...new Set(out)];
});
const navs = await p.$$eval('[data-act=lnav],[data-act=ttab]', b => [...new Set(b.filter(x => x.offsetParent).map(x => x.dataset.act + '|' + x.dataset.v))]);
const all = new Set();
for (const n of navs) { const [a, v] = n.split('|'); await p.evaluate(([a, v]) => document.querySelector(`[data-act="${a}"][data-v="${v}"]`)?.click(), [a, v]); await p.waitForTimeout(700);
  for (const x of await check()) if (!all.has(x)) { all.add(x); console.log(n, '::', x); }
  const subs = await p.$$eval('[data-act]', b => [...new Set(b.filter(x => x.offsetParent && x.dataset.v != null && /tab|view|pw|chip|sec|mode/i.test(x.dataset.act) && !/^(lnav|ttab)$/.test(x.dataset.act)).map(x => x.dataset.act + '|' + x.dataset.v))]).catch(() => []);
  for (const s of subs.slice(0, 10)) { const [sa, sv] = s.split('|'); await p.evaluate(([a, v]) => document.querySelector(`[data-act="${a}"][data-v="${v}"]`)?.click(), [sa, sv]); await p.waitForTimeout(400);
    for (const x of await check()) if (!all.has(x)) { all.add(x); console.log(n, '>', s, '::', x); } }
}
console.log('TOTAL', all.size); await browser.close();
