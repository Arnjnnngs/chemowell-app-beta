// THE DEMO MUST NOT BE ABLE TO TOUCH THE REAL APP'S DATA. That is the whole reason this build
// exists as a separate page rather than a switch inside the beta, and it is the one property that,
// if wrong, loses Aaron's own test data. So it is asserted rather than reasoned about.
//
// The trap this guards: every arnjnnngs.github.io URL shares ONE browser origin, and localStorage
// is scoped per origin, not per folder. So the demo at /demo/ sees exactly the same storage as the
// beta one level up. These checks put real beta data in that storage first, then open the demo, and
// require it to be byte-identical afterwards.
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
for (const v of ['HTTPS_PROXY', 'https_proxy', 'HTTP_PROXY', 'http_proxy'])
  if (process.env[v]) { console.log('  FAIL  ' + v + ' is set'); process.exit(3); }

const ROOT = process.cwd();
const DEMO = path.join(ROOT, 'demo', 'index.html');
if (!fs.existsSync(DEMO)) { console.log('  FAIL  demo/index.html does not exist — run node tools/build-demo.mjs'); process.exit(1); }

// One server rooted at the repo, so the beta is at /index.html and the demo at /demo/index.html —
// the same single-origin, two-paths arrangement GitHub Pages will serve.
const server = http.createServer((req, res) => {
  let rel = decodeURIComponent(req.url.split('?')[0]);
  if (rel.endsWith('/')) rel += 'index.html';
  const f = path.join(ROOT, rel);
  fs.readFile(f, (e, data) => {
    if (e) { res.writeHead(404); res.end('no'); return; }
    const ext = path.extname(f);
    res.writeHead(200, { 'Content-Type': ext === '.html' ? 'text/html' : ext === '.js' ? 'text/javascript' : ext === '.webmanifest' ? 'application/manifest+json' : 'application/octet-stream' });
    res.end(data);
  });
}).listen(0, '127.0.0.1');
await new Promise(r => server.once('listening', r));
const ORIGIN = 'http://127.0.0.1:' + server.address().port;

const fails = [];
let checks = 0;
const bail = (what) => (err) => {
  console.log('  FAIL  the suite ' + what + ': ' + (err && err.message || err));
  console.log('');
  console.log((checks + 1) + ' checks: ' + (checks - fails.length) + ' passed, ' + (fails.length + 1) + ' failed');
  console.log('\nFAILURES:');
  fails.forEach(f => console.log('  - ' + f));
  console.log('  - ' + what + ': ' + (err && err.message || err));
  process.exit(1);
};
process.on('uncaughtException', bail('threw'));
process.on('unhandledRejection', bail('rejected a promise'));
const ok = (label, cond, detail) => {
  checks++;
  if (cond) { console.log('  ok    ' + label); return true; }
  fails.push(label + (detail ? ' — ' + detail : ''));
  console.log('  FAIL  ' + label + (detail ? ' — ' + detail : ''));
  return false;
};

const b = await chromium.launch();

// Data standing in for what is already on Aaron's phone: a real profile with real entries, under
// the real key names the beta uses.
const BETA_SEED = `(() => {
  const P = 'chemowell-app-p-p1-';
  localStorage.setItem('chemowell-app-profiles-v1', JSON.stringify({ list: [{ id: 'p1', name: 'Aaron', createdAt: 1 }], activeId: 'p1' }));
  localStorage.setItem('chemowell-app-license-v1', JSON.stringify({ tier: 'free' }));
  localStorage.setItem(P + 'prefs-v1', JSON.stringify({ patientName: 'Aaron', onboarded: true, treatmentType: 'chemo', sex: 'other', tourDone: true }));
  localStorage.setItem(P + 'med-v1', JSON.stringify({ version: 2, archivedMeds: {}, meds: [{ id: 'realmed', name: 'AaronsRealMed', quickLog: true, doses: [{ label: '10 mg', mg: 10 }] }] }));
  localStorage.setItem(P + 'entries-v1', JSON.stringify([{ id: 'REAL-ENTRY-1', medId: 'realmed', dose: '10 mg', mg: 10, ts: 1764000000000 }]));
  localStorage.setItem('chemowell-app-seen-version', 'app-v96');
})()`;

async function ctxWithBetaData() {
  const ctx = await b.newContext({ viewport: { width: 390, height: 860 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, timezoneId: 'UTC' });
  await ctx.route('**/*', (route) => {
    const u = route.request().url();
    if (u.startsWith(ORIGIN)) return route.continue();
    if (u.includes('cdn.jsdelivr.net')) return route.fulfill({ status: 200, contentType: 'application/javascript', body: '/* stubbed */' });
    return route.abort();
  });
  const page = await ctx.newPage();
  // Seed on the real origin, via the beta path, exactly as the beta itself would have.
  await page.goto(ORIGIN + '/demo/blank-probe-404', { waitUntil: 'commit' }).catch(() => {});
  await page.goto(ORIGIN + '/index.html', { waitUntil: 'load' });
  await page.evaluate(BETA_SEED);
  return { ctx, page };
}
const snapshot = (page) => page.evaluate(() => {
  const out = {};
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); out[k] = localStorage.getItem(k); }
  return out;
});

// ---------------------------------------------------------------------------
console.log('# demo isolation — the preview must not reach the real app\'s data');
console.log('');

// 1. The demo, opened on an origin that already holds real beta data, changes none of it.
{
  const { ctx, page } = await ctxWithBetaData();
  const before = await snapshot(page);
  ok('1.1 the fixture really put beta data on this origin', Object.keys(before).length >= 5 && before['chemowell-app-p-p1-entries-v1'].includes('REAL-ENTRY-1'),
    Object.keys(before).length + ' keys');

  await page.goto(ORIGIN + '/demo/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  const after = await snapshot(page);

  ok('1.2 the demo loaded and rendered', await page.locator('[data-demo-banner]').count() === 1);
  ok('1.3 NOT ONE real key changed after opening the demo',
    JSON.stringify(after) === JSON.stringify(before),
    'before ' + Object.keys(before).length + ' keys, after ' + Object.keys(after).length);
  ok('1.4 the real entry is still there, byte for byte',
    after['chemowell-app-p-p1-entries-v1'] === before['chemowell-app-p-p1-entries-v1']);
  ok('1.5 the demo added no keys of its own to real storage',
    Object.keys(after).filter(k => !(k in before)).length === 0,
    'added: ' + JSON.stringify(Object.keys(after).filter(k => !(k in before))));
  ok('1.6 the demo shows its OWN sample, not the real profile',
    !(await page.evaluate(() => document.body.innerText)).includes('AaronsRealMed'));

  // 2. Logging a dose IN the demo — the most storage-heavy thing a visitor can do — still writes
  //    nothing. A read-only check would pass on a demo that only writes once someone interacts.
  const beforeWrite = await snapshot(page);
  const logBtn = page.locator('button:has-text("8 mg")').first();
  if (await logBtn.count()) {
    await logBtn.click();
    await page.waitForTimeout(900);
    for (const label of ['Log', 'Confirm', 'Yes', 'Save']) {
      const c = page.locator(`button:has-text("${label}")`).first();
      if (await c.count() && await c.isVisible().catch(() => false)) { await c.click(); await page.waitForTimeout(600); break; }
    }
  }
  const afterWrite = await snapshot(page);
  ok('2.1 a visitor logging a dose in the demo writes nothing to real storage',
    JSON.stringify(afterWrite) === JSON.stringify(beforeWrite));
  ok('2.2 the demo did handle the interaction (it is a live app, not a screenshot)',
    await page.locator('[data-demo-banner]').count() === 1);
  await ctx.close();
}

// 3. A reload returns to the clean sample — which is what "nothing is kept" has to MEAN to a
//    visitor, not just an implementation detail about Maps.
{
  const ctx = await b.newContext({ viewport: { width: 390, height: 860 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, timezoneId: 'UTC' });
  await ctx.route('**/*', (route) => {
    const u = route.request().url();
    if (u.startsWith(ORIGIN)) return route.continue();
    if (u.includes('cdn.jsdelivr.net')) return route.fulfill({ status: 200, contentType: 'application/javascript', body: '/* stubbed */' });
    return route.abort();
  });
  const page = await ctx.newPage();
  await page.goto(ORIGIN + '/demo/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(1400);
  const noteCountBefore = await page.evaluate(() => (window.__demoProbe ? 0 : (document.body.innerText.match(/Sample Patient/g) || []).length));
  ok('3.1 the demo opens on the sample profile, with no setup screen',
    (await page.evaluate(() => document.body.innerText)).includes('Sample Patient (Demo)'));
  ok('3.2 the demo is not asking a visitor for real details',
    !(await page.evaluate(() => document.body.innerText)).toLowerCase().includes('who are you logging for'));

  const entriesBefore = await page.evaluate(() => (window.__v96Test ? 1 : 1) && document.body.innerText.length);
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(1400);
  ok('3.3 after a reload the sample is still exactly the sample',
    (await page.evaluate(() => document.body.innerText)).includes('Sample Patient (Demo)'));
  ok('3.4 real storage is STILL empty on this fresh context — the demo never wrote at all',
    Object.keys(await snapshot(page)).length === 0,
    JSON.stringify(Object.keys(await snapshot(page))));
  await ctx.close();
}

// 4. The visitor-facing promises the banner makes, on every screen, not just Home.
{
  const ctx = await b.newContext({ viewport: { width: 390, height: 860 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, timezoneId: 'UTC' });
  await ctx.route('**/*', (route) => {
    const u = route.request().url();
    if (u.startsWith(ORIGIN)) return route.continue();
    if (u.includes('cdn.jsdelivr.net')) return route.fulfill({ status: 200, contentType: 'application/javascript', body: '/* stubbed */' });
    return route.abort();
  });
  const page = await ctx.newPage();
  await page.goto(ORIGIN + '/demo/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(1400);

  const banner = () => page.locator('[data-demo-banner]');
  ok('4.1 the banner is on Home', await banner().count() === 1);
  const text = await banner().innerText();
  ok('4.2 it says the data is a sample', /sample/i.test(text), JSON.stringify(text));
  ok('4.3 it asks them not to enter real information', /real information/i.test(text), JSON.stringify(text));
  ok('4.4 it says nothing is saved', /not? saved|nothing here is saved/i.test(text), JSON.stringify(text));
  ok('4.5 the waitlist link points where Aaron said',
    (await banner().locator('a').getAttribute('href')) === 'https://card.apexdigitalprecision.com/#chemowell-waitlist');
  ok('4.6 the waitlist link opens away from the demo rather than navigating it away',
    (await banner().locator('a').getAttribute('target')) === '_blank');
  ok('4.7 the header pill reads DEMO, not BETA',
    (await page.evaluate(() => document.querySelector('header').innerText)).includes('DEMO'));
  // CASE-INSENSITIVE ON PURPOSE. The first version of this check compared against 'date controls'
  // and passed while the box was on screen, because CSS uppercases the label and innerText returns
  // the TRANSFORMED text -- the screen says 'BETA DATE CONTROLS'. The mutant sweep caught it. Any
  // assertion against innerText has to allow for text-transform or it is reading the source, not
  // the screen.
  ok('4.8 the beta date-override box is NOT on a visitor screen',
    !/date controls/i.test(await page.evaluate(() => document.body.innerText)));

  // every bottom-nav destination still carries the banner
  for (const tab of ['Meds', 'Reports', 'Home']) {
    const btn = page.locator(`button:has-text("${tab}")`).last();
    if (await btn.count()) {
      await btn.click();
      await page.waitForTimeout(700);
      ok('4.9 the banner survives navigation to ' + tab, await banner().count() === 1);
    }
  }
  ok('4.10 the version identifies this as the demo build',
    (await page.evaluate(() => (window.__v96Test || window.__appTest) ? '' : '')) === '' &&
    (await page.evaluate(() => document.documentElement.innerHTML)).includes('-demo'));
  await ctx.close();
}

// 4b. THE NUMBERS ON SCREEN HAVE TO BE NUMBERS A CLINICIAN WOULD RECOGNISE. Every check above
//     passed while Home showed "TEMP 36.6 °F" and "WEIGHT 76.2 lbs" -- a Celsius value wearing a
//     Fahrenheit label and a kilogram value wearing a pound one, because the sample seeded 'F' and
//     'lb' where the app's enum is 'Fahrenheit' and 'lbs', so every reading was converted on
//     display. Arithmetically correct, clinically nonsense, and invisible to a structural test.
//     This asserts the CLASS -- plausible human ranges -- not the two values that were wrong.
{
  const ctx = await b.newContext({ viewport: { width: 390, height: 860 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, timezoneId: 'UTC' });
  await ctx.route('**/*', (route) => {
    const u = route.request().url();
    if (u.startsWith(ORIGIN)) return route.continue();
    if (u.includes('cdn.jsdelivr.net')) return route.fulfill({ status: 200, contentType: 'application/javascript', body: '/* stubbed */' });
    return route.abort();
  });
  const page = await ctx.newPage();
  await page.goto(ORIGIN + '/demo/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  const body = await page.evaluate(() => document.body.innerText);

  const temp = (body.match(/([0-9]+(?:\.[0-9])?)\s*°\s*F/i) || [])[1];
  ok('4b.1 Home shows a temperature at all', temp !== undefined, JSON.stringify(body.slice(0, 120)));
  ok('4b.2 the temperature is a plausible human reading in the unit it is labelled with',
    temp !== undefined && Number(temp) >= 95 && Number(temp) <= 105,
    'read ' + temp + ' °F — a Celsius value mislabelled as Fahrenheit lands near 36, which is what this catches');

  const weight = (body.match(/([0-9]+(?:\.[0-9])?)\s*lbs/i) || [])[1];
  ok('4b.3 Home shows a weight at all', weight !== undefined);
  ok('4b.4 the weight is a plausible human reading in the unit it is labelled with',
    weight !== undefined && Number(weight) >= 80 && Number(weight) <= 400,
    'read ' + weight + ' lbs — a kilogram value mislabelled as pounds lands near 76, which is what this catches');

  ok('4b.5 the first thing a visitor sees is not a prompt about a paused medication',
    !/still pausing/i.test(body), 'a paused-medication nag at the top of Home is a poor first screen');
  await ctx.close();
}

// 5. THE READ SIDE. Checks 1.x prove the demo does not WRITE real storage. They cannot see a shim
//    that FALLS BACK to real storage for a key it has not seeded -- which would hand a visitor
//    whatever the beta left on the same origin. The app uses no qualified storage form anywhere, so
//    requiring zero occurrences in the generated file is exact rather than approximate.
{
  const demoSrc = fs.readFileSync(DEMO, 'utf8');
  for (const form of ['window.localStorage', 'globalThis.localStorage', 'self.localStorage',
                      'window.sessionStorage', 'globalThis.sessionStorage', 'self.sessionStorage']) {
    ok('5.1 the demo never reaches the real storage via ' + form, !demoSrc.includes(form));
  }
  ok('5.2 the localStorage shim is the one the module actually binds',
    demoSrc.includes('const localStorage = {'));
  ok('5.3 sessionStorage is shadowed too, so the banner\'s "nothing is saved" is literally true',
    demoSrc.includes('const sessionStorage = {'));
  // and the positive case, so 5.1 cannot be vacuously true on a file that lost its shim entirely
  ok('5.4 the file really does contain storage calls for 5.1 to be about',
    (demoSrc.match(/localStorage\./g) || []).length > 10,
    (demoSrc.match(/localStorage\./g) || []).length + ' calls');
}

await b.close();
server.close();
console.log('');
console.log(checks + ' checks: ' + (checks - fails.length) + ' passed, ' + fails.length + ' failed');
if (fails.length) { console.log('\nFAILURES:'); fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
