// The decisive check: every rendered occurrence of "Well app-v" in the whole document, with the
// characters immediately before it. If it is ALWAYS preceded by "Chemo", the app never puts the
// string "Well app-v95" in front of anyone, on any screen, and the truncation happened downstream.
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
const ctx = await b.newContext({ viewport:{width:390,height:880}, isMobile:true, hasTouch:true, deviceScaleFactor:1, timezoneId:'UTC' });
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

const probe = async (label) => {
  const r = await page.evaluate(() => {
    const hits = [];
    // Every text node, and separately the per-node value, so a node boundary shows up as its own hit.
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walk.nextNode())) {
      const t = n.nodeValue || '';
      let i = -1;
      while ((i = t.indexOf('Well app-v', i + 1)) !== -1) hits.push({ src: 'text node', before: JSON.stringify(t.slice(Math.max(0, i - 6), i)) });
    }
    // And the whole-document concatenation, which is what a naive extractor reads.
    const all = document.body.innerText || '';
    let j = -1;
    while ((j = all.indexOf('Well app-v', j + 1)) !== -1) hits.push({ src: 'innerText', before: JSON.stringify(all.slice(Math.max(0, j - 6), j)) });
    return hits;
  });
  r.forEach(h => console.log('  ' + label.padEnd(26) + h.src.padEnd(11) + ' preceded by ' + h.before));
  return r;
};

console.log('# every rendered "Well app-v" and what comes before it — ' + APP_VERSION);
console.log('');
let all = [];
all = all.concat(await probe('Home'));
const mb = page.locator('[data-tour="menu-btn"]').first();
if (await mb.count()) { await mb.click(); await page.waitForTimeout(400); all = all.concat(await probe('menu drawer open')); }
const s = page.locator('button:has-text("Settings")').first();
if (await s.count()) { await s.click(); await page.waitForTimeout(700); await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(300); all = all.concat(await probe('Settings / About')); }

console.log('');
const bad = all.filter(h => !/Chemo"$/.test(h.before));
console.log('occurrences found            : ' + all.length);
console.log('NOT preceded by "Chemo"      : ' + bad.length);
console.log(bad.length === 0
  ? 'VERDICT: every occurrence is part of "ChemoWell app-v..". The app never renders the bare string.'
  : 'VERDICT: the app DOES render it bare — this is a real defect.');
await b.close(); server.close();
