// HYPOTHESIS: Celine read "Well app-v95". Nobody ran a screen reader, so that came from reading the
// page. The app never splits its own name in markup -- both render sites concatenate in JS -- so if
// that string exists anywhere it is because "ChemoWell app-vNN" WRAPS mid-word, leaving "Well
// app-v95" alone on a line. This measures the actual rendered line boxes of every element whose text
// contains the app name plus the version, at a range of widths, using Range rectangles.
import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const APP_FILE = process.argv[2];
const APP_VERSION = (fs.readFileSync(APP_FILE,'utf8').match(/const APP_VERSION = '([^']+)'/)||[,''])[1];
const root = path.dirname(APP_FILE);
const server = http.createServer((req,res)=>{const rel=decodeURIComponent(req.url.split('?')[0]);const f=path.join(root, rel==='/'?path.basename(APP_FILE):rel);fs.readFile(f,(e,d)=>{if(e){res.writeHead(404);res.end('no');return;}res.writeHead(200,{'Content-Type':path.extname(f)==='.html'?'text/html':'text/javascript'});res.end(d);});}).listen(0,'127.0.0.1');
await new Promise(r=>server.once('listening',r));
const BASE='http://127.0.0.1:'+server.address().port+'/'+path.basename(APP_FILE);
const b = await chromium.launch();

// Split a text node into its RENDERED lines by walking characters and watching the Range rect's top
// change. This is what the eye sees, which is the only thing that can produce "Well app-v95".
const LINES_FN = `(needle) => {
  const out = [];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walk.nextNode())) {
    const t = n.nodeValue || '';
    if (!t.includes(needle)) continue;
    const el = n.parentElement;
    if (!el || !el.getBoundingClientRect().height) continue;
    const r = document.createRange();
    const lines = [];
    let cur = '', lastTop = null;
    for (let i = 0; i < t.length; i++) {
      r.setStart(n, i); r.setEnd(n, i + 1);
      const rect = r.getBoundingClientRect();
      const top = Math.round(rect.top);
      if (lastTop !== null && Math.abs(top - lastTop) > 2) { lines.push(cur); cur = ''; }
      if (rect.width > 0 || t[i] === ' ') { lastTop = top; }
      cur += t[i];
    }
    if (cur) lines.push(cur);
    out.push({
      where: el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : ''),
      overflowWrap: getComputedStyle(el).overflowWrap + ' / ' + getComputedStyle(el).wordBreak,
      full: t.slice(0, 90),
      lines: lines.map(s => s.trim()).filter(Boolean)
    });
  }
  return out;
}`;

async function at(width, openDrawer, gotoSettings) {
  const ctx = await b.newContext({ viewport:{width,height:880}, isMobile:true, hasTouch:true, deviceScaleFactor:1, timezoneId:'UTC' });
  await ctx.route('**/*',(route)=>{const u=route.request().url(); if(u.startsWith('http://127.0.0.1')) return route.continue(); if(u.includes('cdn.jsdelivr.net')) return route.fulfill({status:200,contentType:'application/javascript',body:'/**/'}); return route.abort();});
  const page = await ctx.newPage();
  await page.addInitScript(`(() => {
    const P='chemowell-app-p-p1-';
    localStorage.setItem('chemowell-app-profiles-v1', JSON.stringify({list:[{id:'p1',name:'Aaron',createdAt:1}],activeId:'p1'}));
    localStorage.setItem('chemowell-app-license-v1', JSON.stringify({tier:'free'}));
    localStorage.setItem(P+'prefs-v1', JSON.stringify({patientName:'Aaron',onboarded:true,treatmentType:'chemo',sex:'other',tourDone:true}));
    localStorage.setItem(P+'med-v1', JSON.stringify({version:2,archivedMeds:{},meds:[{id:'m1',name:'Ondansetron',purpose:'Nausea',dose:'8 mg',schedule:'asNeeded',alerts:false}]}));
    localStorage.setItem(P+'entries-v1','[]');
    localStorage.setItem('chemowell-app-seen-version', ${JSON.stringify(APP_VERSION)});
  })()`);
  await page.goto(BASE,{waitUntil:'load'}); await page.waitForTimeout(900);
  if (openDrawer) { const mb = page.locator('[data-tour="menu-btn"]').first(); if (await mb.count()) { await mb.click(); await page.waitForTimeout(400); } }
  if (gotoSettings) {
    const s = page.locator('button:has-text("Settings")').first();
    if (await s.count()) { await s.click(); await page.waitForTimeout(600); await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(300); }
  }
  // An arrow function literal has to be parenthesised before it can be called.
  const res = await page.evaluate('(' + LINES_FN + ')("ChemoWell ' + APP_VERSION + '")');
  await ctx.close();
  return res;
}

console.log('# does "ChemoWell ' + APP_VERSION + '" ever wrap mid-word? — ' + APP_VERSION);
console.log('# looking for a rendered line that begins "Well" — that is the string Celine read');
console.log('');
let hits = 0, seen = 0;
for (const [label, drawer, settings] of [['drawer footer', true, false], ['Settings / About & legal', true, true]]) {
  for (const w of [280, 300, 320, 340, 360, 390, 414, 480]) {
    const res = await at(w, drawer, settings);
    for (const r of res) {
      seen++;
      const split = r.lines.length > 1;
      const badStart = r.lines.find(l => /^Well\b/.test(l));
      if (split || badStart) {
        hits += badStart ? 1 : 0;
        console.log(String(w).padStart(3) + 'px  ' + label + '  [' + r.where + ']  wrap:' + r.overflowWrap);
        r.lines.forEach((l, i) => console.log('        line ' + (i + 1) + ': ' + JSON.stringify(l) + (/^Well\b/.test(l) ? '   <-- THIS IS THE STRING SHE READ' : '')));
      }
    }
  }
}
console.log('');
console.log('places the name+version text was found and measured: ' + seen);
console.log('rendered lines beginning "Well": ' + hits);
await b.close(); server.close();
