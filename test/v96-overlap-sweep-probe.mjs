// DIAGNOSTIC, not a suite. Celine reported the Home status banner sitting ON TOP of the Quick Log
// card on app-v95. My first pass measured five widths and found nothing, so this sweeps densely and
// tests the CLASS rather than the one pair she named: every block that renders above Quick Log on
// Home, against Quick Log itself, for real geometric intersection -- plus every adjacent pair of
// Home blocks, so an overlap between two cards I did not think of still shows up.
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = (() => {
  const _p = require('node:path');
  for (const c of ['playwright', '/opt/node-tools/node_modules/playwright',
    _p.join(_p.dirname(process.execPath), '..', 'lib', 'node_modules', 'playwright'),
    '/opt/node22/lib/node_modules/playwright']) { try { return require(c); } catch (e) {} }
  throw new Error('playwright not found');
})();

const APP_FILE = process.argv[2];
const LABEL = process.argv[3] || path.basename(path.dirname(APP_FILE));

// The What's New modal is keyed to the version THIS file declares, not to some arbitrary newer
// string -- seeding a mismatched version leaves the modal up, which is how the first run of this
// probe measured 66 widths of nothing. Read the version out of the file under test.
const APP_VERSION = (fs.readFileSync(APP_FILE, 'utf8').match(/const APP_VERSION = '([^']+)'/) || [, ''])[1];
if (!APP_VERSION) throw new Error('could not read APP_VERSION from ' + APP_FILE);

const root = path.dirname(APP_FILE);
const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(req.url.split('?')[0]);
  const f = path.join(root, rel === '/' ? path.basename(APP_FILE) : rel);
  fs.readFile(f, (e, data) => {
    if (e) { res.writeHead(404); res.end('no'); return; }
    const ext = path.extname(f);
    res.writeHead(200, { 'Content-Type': ext === '.html' ? 'text/html' : ext === '.js' ? 'text/javascript' : 'application/octet-stream' });
    res.end(data);
  });
}).listen(0, '127.0.0.1');
await new Promise(r => server.once('listening', r));
const BASE = 'http://127.0.0.1:' + server.address().port + '/' + path.basename(APP_FILE);

// Several meds, several states, so Home carries the banners a real user sees: a dose due, a
// ceiling, a treatment-only med with no date. A one-med fixture renders almost no banner at all,
// which is exactly how a sweep finds nothing and proves nothing.
const MEDS = [
  { id: 'm1', name: 'Ondansetron', purpose: 'Nausea', dose: '8 mg', schedule: 'asNeeded', alerts: true },
  { id: 'm2', name: 'Pantoprazole', purpose: 'Stomach acid', dose: '40 mg', schedule: 'twiceDaily', alerts: true },
  { id: 'm3', name: 'Acetaminophen', purpose: 'Pain and fever', dose: '500 mg', ceilingMg: 3000, schedule: 'asNeeded', alerts: false },
  { id: 'm4', name: 'Dexamethasone', purpose: 'Swelling', dose: '4 mg', treatmentOnly: true, schedule: 'daily', alerts: true },
  { id: 'm5', name: 'Loperamide', purpose: 'Diarrhoea', dose: '2 mg', schedule: 'asNeeded', alerts: false }
];

const b = await chromium.launch();

async function measure(width) {
  const ctx = await b.newContext({ viewport: { width, height: 860 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, timezoneId: 'UTC' });
  await ctx.route('**/*', (route) => {
    const u = route.request().url();
    if (u.startsWith('http://127.0.0.1')) return route.continue();
    if (u.includes('cdn.jsdelivr.net')) return route.fulfill({ status: 200, contentType: 'application/javascript', body: '/* stubbed */' });
    return route.abort();
  });
  const page = await ctx.newPage();
  await page.addInitScript(`(() => {
    const P = 'chemowell-app-p-p1-';
    localStorage.setItem('chemowell-app-profiles-v1', JSON.stringify({ list: [{ id: 'p1', name: 'Aaron', createdAt: 1 }], activeId: 'p1' }));
    localStorage.setItem('chemowell-app-license-v1', JSON.stringify({ tier: 'free' }));
    localStorage.setItem(P + 'prefs-v1', JSON.stringify({ patientName: 'Aaron', onboarded: true, treatmentType: 'chemo', sex: 'other', tourDone: true }));
    localStorage.setItem(P + 'med-v1', JSON.stringify({ version: 2, archivedMeds: {}, meds: ${JSON.stringify(MEDS)} }));
    localStorage.setItem(P + 'entries-v1', '[]');
    // The What's New modal (and its first-ever variant) covers Home and intercepts the dismissal
    // click, which timed this probe out before it measured anything. Marking the release as already
    // acknowledged is the honest way past it: a returning user has seen it, and it is not what
    // Celine was looking at when she reported the overlap.
    localStorage.setItem('chemowell-app-seen-version', ${JSON.stringify(APP_VERSION)});
  })()`);
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForTimeout(1000);
  // A modal still on screen means the measurement below is of the wrong thing, so say so loudly
  // rather than measure Home through an overlay.
  const modal = await page.locator('[role="dialog"]').count();

  const out = await page.evaluate((modalCount) => {
    // The Home blocks are the direct children of whatever container holds the Quick Log section.
    if (modalCount > 0) return { error: modalCount + ' modal(s) still on screen — Home not measurable' };
    const ql = document.querySelector('[data-tour="quick-log"]');
    if (!ql) return { error: 'no Quick Log on screen' };
    const qlSection = ql.closest('section') || ql.parentElement;
    const container = qlSection.parentElement;
    const label = (el) => {
      const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
      return (el.tagName.toLowerCase() + (el.getAttribute('data-tour') ? '[' + el.getAttribute('data-tour') + ']' : '')
        + ' "' + t.slice(0, 48) + (t.length > 48 ? '…' : '') + '"');
    };
    const blocks = [...container.children]
      .filter(el => el.getBoundingClientRect().height > 0 && getComputedStyle(el).display !== 'none')
      .map(el => ({ el, r: el.getBoundingClientRect(), name: label(el) }));
    const qlIndex = blocks.findIndex(bl => bl.el === qlSection || bl.el.contains(qlSection));
    const overlaps = [];
    const inter = (a, c) => {
      const w = Math.min(a.right, c.right) - Math.max(a.left, c.left);
      const h = Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top);
      return (w > 0.5 && h > 0.5) ? { w: +w.toFixed(1), h: +h.toFixed(1) } : null;
    };
    // (a) everything above Quick Log, against Quick Log -- the pair she named
    if (qlIndex > 0) for (let i = 0; i < qlIndex; i++) {
      const hit = inter(blocks[i].r, blocks[qlIndex].r);
      if (hit) overlaps.push({ kind: 'above-vs-quicklog', a: blocks[i].name, b: blocks[qlIndex].name, ...hit });
    }
    // (b) every adjacent pair on Home -- the class
    for (let i = 0; i + 1 < blocks.length; i++) {
      const hit = inter(blocks[i].r, blocks[i + 1].r);
      if (hit) overlaps.push({ kind: 'adjacent', a: blocks[i].name, b: blocks[i + 1].name, ...hit });
    }
    // smallest vertical gap above Quick Log, so "no overlap" comes with a margin rather than a word
    let minGap = null;
    if (qlIndex > 0) {
      const prev = blocks[qlIndex - 1].r;
      minGap = +(blocks[qlIndex].r.top - prev.bottom).toFixed(1);
    }
    return {
      blocks: blocks.length,
      qlIndex,
      above: qlIndex > 0 ? blocks[qlIndex - 1].name : '(nothing above it)',
      minGap,
      overlaps,
      horizScroll: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
    };
  }, modal);
  await ctx.close();
  return out;
}

const widths = [];
for (let w = 300; w <= 900; w += 10) widths.push(w);
for (const w of [320, 360, 375, 390, 414, 428, 768, 834]) if (!widths.includes(w)) widths.push(w);
widths.sort((a, c) => a - c);

console.log('# overlap sweep — ' + LABEL + ' — ' + widths.length + ' widths, 300..900px');
let bad = 0, minGapSeen = Infinity, minGapAt = null, errs = 0;
for (const w of widths) {
  const r = await measure(w);
  if (r.error) { errs++; console.log(String(w).padStart(3) + 'px  ERROR  ' + r.error); continue; }
  if (r.minGap !== null && r.minGap < minGapSeen) { minGapSeen = r.minGap; minGapAt = w; }
  if (r.overlaps.length || r.horizScroll) {
    bad++;
    console.log(String(w).padStart(3) + 'px  OVERLAP' + (r.horizScroll ? ' + horizontal page scroll' : ''));
    r.overlaps.forEach(o => console.log('        ' + o.kind + ': ' + o.a + '  X  ' + o.b + '  (' + o.w + ' x ' + o.h + 'px)'));
  }
}
console.log('');
console.log('widths tested      : ' + widths.length + (errs ? ('  (' + errs + ' could not render Quick Log)') : ''));
console.log('widths with overlap: ' + bad);
console.log('smallest gap above Quick Log: ' + (minGapSeen === Infinity ? 'n/a' : minGapSeen + 'px at ' + minGapAt + 'px wide'));
await b.close();
server.close();
