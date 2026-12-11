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
import os from 'node:os';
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
const REPO_ROOT_TMP = ROOT;
// Read the COMMITTED bytes before check 4e can regenerate over them, or 4e compares a file to
// itself and can never fail.
const DEMO_AT_START = fs.existsSync(DEMO) ? fs.readFileSync(DEMO, 'utf8') : null;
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

// The demo now starts its guided tour for every visitor (Aaron, 2026-12-11), so every section that
// tests something ELSE has to get past it first -- exactly as a visitor who taps Skip guide does.
// The tour's own section deliberately does NOT call this.
// READ THE SAMPLE THE WAY THE DEMO HOLDS IT. There is no entries() test hook in the app, and the
// shim is module-scoped, so the only honest route is the one read handle the demo exposes. The key
// is DISCOVERED, not pinned: a literal like 'chemowell-app-entries-v1' in a suite is the mistake
// that broke three patches and several suites on every legitimate release here.
const sampleEntries = async (page) => await page.evaluate(() => {
  if (typeof window.__demoShimRead !== 'function' || typeof window.__demoShimKeys !== 'function') return null;
  const key = window.__demoShimKeys().find(k => /entries/.test(k));
  if (!key) return null;
  try { const v = JSON.parse(window.__demoShimRead(key)); return Array.isArray(v) ? v : null; }
  catch (e) { return null; }
});

const skipTour = async (page) => {
  const btn = page.locator('button:has-text("Skip guide")').last();
  if (await btn.count() && await btn.isVisible().catch(() => false)) {
    await btn.click(); await page.waitForTimeout(500);
  }
};

// Data standing in for what is already on Aaron's phone: a real profile with real entries, under
// the real key names the beta uses.
// R4-7: the beta's version is READ from the beta, not typed in. A pinned 'app-v96' here would have
// gone stale on the next release -- the exact failure Rule 5 was written for after three patches
// and several suites broke on legitimate version bumps.
const BETA_VERSION = (fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')
  .match(/const APP_VERSION = '([^']+)'/) || [, 'unknown'])[1];
const BETA_SEED = `(() => {
  const P = 'chemowell-app-p-p1-';
  localStorage.setItem('chemowell-app-profiles-v1', JSON.stringify({ list: [{ id: 'p1', name: 'Aaron', createdAt: 1 }], activeId: 'p1' }));
  localStorage.setItem('chemowell-app-license-v1', JSON.stringify({ tier: 'free' }));
  localStorage.setItem(P + 'prefs-v1', JSON.stringify({ patientName: 'Aaron', onboarded: true, treatmentType: 'chemo', sex: 'other', tourDone: true }));
  localStorage.setItem(P + 'med-v1', JSON.stringify({ version: 2, archivedMeds: {}, meds: [{ id: 'realmed', name: 'AaronsRealMed', quickLog: true, doses: [{ label: '10 mg', mg: 10 }] }] }));
  localStorage.setItem(P + 'entries-v1', JSON.stringify([{ id: 'REAL-ENTRY-1', medId: 'realmed', dose: '10 mg', mg: 10, ts: 1764000000000 }]));
  localStorage.setItem('chemowell-app-seen-version', '${BETA_VERSION}');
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
  await skipTour(page);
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
  // THE DOSE HAS TO ACTUALLY GET LOGGED (auditor F1). The first version of this clicked "8 mg",
  // then took the FIRST visible button matching /Log|Confirm|Yes|Save/ and `break`-ed. Tapping
  // "8 mg" raises a gap sheet whose button reads "Log 8 mg now" -- so the loop matched that, broke,
  // and never reached the "Confirm" on the modal behind it. 2.1 then compared two snapshots either
  // side of a NO-OP, and 2.2 only asserted the banner still existed, which is true of a dead page.
  // The suite's only check on the WRITE path under interaction could not fail.
  //
  // Now: keep clicking confirm-ish buttons until none is left, and prove the write happened by
  // reading the demo's OWN entry count before and after. If that count does not move, the check
  // fails -- so it can no longer pass on an app that did nothing.
  const todayCount = () => page.evaluate(() => {
    const m = (document.body.innerText.match(/TODAY[\s\S]{0,40}?(\d+)/i) || [])[1];
    return m === undefined ? null : Number(m);
  });
  // D6: mutants that leave the What's New modal up were scored CAUGHT only because the modal
  // intercepts pointer events and the suite died on a 30-second click timeout -- no check named the
  // defect, and 4.10 never ran at all. A modal covering Home IS the defect; assert it here, before
  // anything tries to click through it.
  // RE-SCOPED, not loosened. This was added because mutants that left the What's New modal up were
  // only ever "caught" by a 30-second click timeout, with no check naming the defect. The demo now
  // shows its own guided tour on arrival BY DESIGN, so the check names the thing that must not be
  // there -- the changelog -- rather than "any dialog". The tour has its own section below, which
  // drives it end to end.
  ok('2.0 the What\'s New changelog is not covering the demo on arrival',
    (await page.locator('[data-whatsnew-modal]').count()) === 0,
    'a visitor\'s first screen must be the app or its tour, never a changelog');
  await skipTour(page);

  const beforeWrite = await snapshot(page);
  const countBefore = await todayCount();
  const logBtn = page.locator('button:has-text("8 mg")').first();
  let clicks = 0;
  if (await logBtn.count()) {
    await logBtn.click();
    await page.waitForTimeout(900);
    for (let round = 0; round < 6; round++) {
      let clicked = false;
      for (const label of ['Confirm', 'Log 8 mg now', 'Log', 'Yes', 'Save']) {
        const c = page.locator(`button:has-text("${label}")`).first();
        if (await c.count() && await c.isVisible().catch(() => false)) {
          await c.click(); await page.waitForTimeout(700); clicked = true; clicks++; break;
        }
      }
      if (!clicked) break;
    }
  }
  const afterWrite = await snapshot(page);
  const countAfter = await todayCount();
  ok('2.1 a visitor logging a dose in the demo writes nothing to real storage',
    JSON.stringify(afterWrite) === JSON.stringify(beforeWrite));
  ok('2.2 and the dose REALLY WAS logged, so 2.1 is about a write that happened',
    countBefore !== null && countAfter !== null && countAfter > countBefore,
    'today count ' + countBefore + ' -> ' + countAfter + ' after ' + clicks + ' click(s)');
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
  await skipTour(page);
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
  await skipTour(page);

  const banner = () => page.locator('[data-demo-banner]');
  ok('4.1 the banner is on Home', await banner().count() === 1);
  const text = await banner().innerText();
  ok('4.2 it says the data is a sample', /sample/i.test(text), JSON.stringify(text));
  ok('4.3 it asks them not to enter real information', /real information/i.test(text), JSON.stringify(text));
  // PINNED TO THE EXACT SENTENCE, because this one has been wrong twice. "nothing here is saved"
  // was false (Download CSV writes a file); "nothing you enter is kept" was MORE false, since the
  // export keeps precisely what the visitor entered -- proven on the downloaded bytes. The current
  // sentence is true whether or not they export. A loose regex here let the old wording come back
  // with every gate green, which is how a copy fix gets quietly undone.
  ok('4.4 it tells the visitor the preview resets, which is true whether or not they export',
    /it all resets when you reload/i.test(text), JSON.stringify(text));
  ok('4.4b and it does NOT make the two claims that were false',
    !/nothing here is saved|nothing you enter is kept/i.test(text), JSON.stringify(text));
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
  // THIS CHECK USED TO BE UNABLE TO FAIL (auditor F3). Half of it was `'' === ''`, and the other
  // half searched the page SOURCE for '-demo' -- which the seed's own key prefix
  // 'chemowell-app-p-demo1-' already contains, so stripping the version patch entirely still
  // passed. It now reads the version off the SCREEN, where a visitor would see it.
  await page.locator('[data-tour="menu-btn"]').first().click();
  await page.waitForTimeout(400);
  const settingsBtn = page.locator('button:has-text("Settings")').first();
  if (await settingsBtn.count()) { await settingsBtn.click(); await page.waitForTimeout(700); }
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(300);
  const shownVersion = await page.evaluate(() => document.body.innerText);
  ok('4.10 the version ON SCREEN identifies this as the demo build',
    /app-v\d+-demo/.test(shownVersion),
    'About line read: ' + JSON.stringify((shownVersion.match(/ChemoWell [^\n(]*/) || ['(not found)'])[0]));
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
  await skipTour(page);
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

// 4c. VENUE WIFI. The app loads four Capacitor bundles from a CDN with synchronous, render-blocking
//     <script src>. If that CDN merely FAILS the page is fine; if it HANGS -- a captive portal, a
//     blackholed DNS, ordinary hotel wifi -- parsing never resumes and the visitor gets a BLANK
//     WHITE PAGE. Measured, then removed from the demo build, which is a web preview that can never
//     be the native app and so needs none of them. This asserts the demo makes no external request
//     at all, and then proves it by loading the page with every off-origin request left to hang.
{
  const demoSrc = DEMO_AT_START;
  ok('4c.1 the demo loads no external scripts', !/<script[^>]+src="(https?:)?\/\//.test(demoSrc));
  ok('4c.2 specifically, no CDN bundles remain', !demoSrc.includes('cdn.jsdelivr.net'));

  const ctx = await b.newContext({ viewport: { width: 390, height: 860 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, timezoneId: 'UTC' });
  // Off-origin requests are left PENDING rather than aborted — a hang, not a failure. This is the
  // case that blanked the page, and an abort-based route would not reproduce it.
  await ctx.route('**/*', (route) => {
    if (route.request().url().startsWith(ORIGIN)) return route.continue();
    return; // never settled
  });
  const page = await ctx.newPage();
  let navOk = true;
  await page.goto(ORIGIN + '/demo/index.html', { waitUntil: 'domcontentloaded', timeout: 15000 }).catch(() => { navOk = false; });
  await page.waitForTimeout(2500);
  const hangBanner = await page.locator('[data-demo-banner]').count();
  ok('4c.3 the demo renders with every off-origin request hanging', navOk && hangBanner === 1,
    !navOk ? 'navigation never completed — this is the blank-page failure'
           : 'navigation completed but the banner is missing');
  ok('4c.4 and the sample is actually on screen, not an empty shell',
    (await page.evaluate(() => document.body.innerText).catch(() => '')).includes('Sample Patient (Demo)'));
  await ctx.close();
}

// 4d. NOTIFICATIONS (auditor F4). Permission is granted per ORIGIN and PERSISTS after the tab
//     closes -- the one thing the banner promises cannot happen. The gates were added and then
//     mutants 16 and 17 walked straight through, because nothing asserted them: a fix with no
//     check is a fix that lasts until the next edit.
{
  const demoSrc = DEMO_AT_START;
  ok('4d.1 the permission request is gated off in the demo build',
    demoSrc.includes('async function requestNotifPermission() {\n  if (DEMO_MODE) return false;'));
  ok('4d.2 sending a notification is gated off in the demo build',
    demoSrc.includes('function sendNotif(rawTitle, body, tag) {\n  if (DEMO_MODE) return;'));
  // THE THIRD DOOR. D11 added this gate and nothing asserted it, while DEMO.md and the PM report
  // both claimed a mutant pinned it. Neither was true: mutant 20 was only ever "caught" by the
  // drift check firing, and losing the gate in the GENERATOR -- the direction that matters, since
  // the demo is regenerated every build -- left the suite 50/50 green.
  ok('4d.2b the native permission retry is gated off too',
    demoSrc.includes('async function retryNotifPermission() {\n  if (DEMO_MODE) return;'));

  // ...and behaviourally, because a source check only proves the text is there. This drives the
  // real control a visitor would tap and asserts the browser was never asked.
  const ctx = await b.newContext({ viewport: { width: 390, height: 860 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, timezoneId: 'UTC' });
  await ctx.route('**/*', (route) => {
    const u = route.request().url();
    if (u.startsWith(ORIGIN)) return route.continue();
    return route.abort();
  });
  await ctx.addInitScript(`(() => {
    window.__askedForPermission = false;
    window.__notificationsConstructed = 0;
    try {
      Object.defineProperty(Notification, 'permission', { configurable: true, get: () => 'default' });
      Notification.requestPermission = function () { window.__askedForPermission = true; return Promise.resolve('granted'); };
    } catch (e) {}
    const RealNotification = window.Notification;
    try {
      window.Notification = function (...a) { window.__notificationsConstructed++; return new RealNotification(...a); };
      window.Notification.requestPermission = function () { window.__askedForPermission = true; return Promise.resolve('granted'); };
      Object.defineProperty(window.Notification, 'permission', { configurable: true, get: () => 'default' });
    } catch (e) {}
  })()`);
  const page = await ctx.newPage();
  await page.goto(ORIGIN + '/demo/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(1400);
  await skipTour(page);
  await page.locator('[data-tour="menu-btn"]').first().click();
  await page.waitForTimeout(400);
  const settings = page.locator('button:has-text("Settings")').first();
  if (await settings.count()) { await settings.click(); await page.waitForTimeout(800); }
  const turnOn = page.locator('button:has-text("Turn on notifications")').first();
  let tapped = false;
  if (await turnOn.count() && await turnOn.isVisible().catch(() => false)) {
    await turnOn.click(); await page.waitForTimeout(900); tapped = true;
  }
  const asked = await page.evaluate(() => window.__askedForPermission);
  ok('4d.3 tapping the demo\'s own notification control never asks the browser for permission',
    asked === false,
    // Report what HAPPENED, not what was attempted. This line used to read "permission was still
    // not requested" on the run where permission HAD been requested -- a log contradicting its own
    // verdict, which is worse than no log.
    (asked ? 'the browser WAS asked for permission' : 'the browser was not asked')
      + (tapped ? ' (the control was found and tapped)' : ' (the control was not present)'));
  // HONEST LABEL (delta audit D5). This passes whether or not sendNotif is gated, because nothing
  // in a two-second session fires a reminder -- two auditors tried and neither could make one fire.
  // It is a smoke check, and the send gate is actually held by 4d.2's source assertion. Counting it
  // as behavioural proof would be the same overclaim this release is full of corrections for.
  ok('4d.4 (smoke, not proof) no notification was constructed during the session',
    (await page.evaluate(() => window.__notificationsConstructed)) === 0);
  // R4-3. 4d.3 passes when the control is ABSENT, which is exactly the state the fix creates -- so
  // on its own it would pass just as happily on a demo that had lost its Settings screen entirely.
  // It was also green, before this release, on a button that was present and did nothing: the
  // permission call behind it is gated, so tapping it changed not one pixel. These two say what
  // should be there INSTEAD of the dead control: no button, and a sentence explaining why.
  ok('4d.5 the demo offers no notification button for a visitor to tap in vain',
    (await page.locator('button:has-text("Turn on notifications")').count())
      + (await page.locator('button:has-text("Check again")').count()) === 0,
    'a control that cannot work is worse than no control');
  ok('4d.6 and the preview says plainly that reminders are off',
    (await page.locator('[data-demo-notif-note]').count()) === 1);
  await ctx.close();
}

// 4e. THE DEMO MUST BE A CURRENT BUILD OF THE APP (delta audit D8). The whole argument for
//     generating the preview instead of copying it is that it "cannot drift from the app being
//     tested" -- and nothing checked that. Proven driftable: bump index.html's version, leave the
//     demo alone, and every suite stayed green while the demo served the old build. That matters
//     more than it sounds, because the DEMO_MODE safety gates live in the generator: an
//     un-regenerated demo is a demo whose safety fixes are however many releases old.
{
  // BUILDS TO A TEMP PATH. The first version of this rebuilt over demo/index.html mid-run, which
  // did three bad things at once: every mutant then differed from "a fresh build" so the sweep
  // scored all 20 CAUGHT by construction and could never report SURVIVED; mutants were ERASED
  // before section 5's read-side checks could see them; and running a test silently rewrote a
  // tracked, shipped file, so the ordinary response to a red 4e.2 — run it again — turned it green.
  const { execFileSync } = await import('node:child_process');
  const tmp = path.join(os.tmpdir(), 'demo-driftcheck-' + process.pid + '.html');
  let built = null, buildErr = null;
  try {
    execFileSync('node', ['tools/build-demo.mjs', '--out', tmp], { cwd: ROOT, stdio: 'pipe' });
    built = fs.readFileSync(tmp, 'utf8');
  } catch (e) { buildErr = (e && e.message) || String(e); }
  ok('4e.1 the generator still runs against the current app', buildErr === null, buildErr || '');
  // COMPARE AGAINST WHAT IS COMMITTED, NOT WHAT IS ON DISK. The question this check asks is "is the
  // demo we would SHIP a current build of the app" — a fact about the commit, not about the working
  // tree. Comparing the on-disk file made it fire on every deliberate mutation too, so the
  // falsification sweep scored all 20 mutants CAUGHT by construction and could never report
  // SURVIVED: the tautology survived the first fix and was caught by a control mutant that changed
  // only a comment and was still "caught". Reading from git makes the check immune to the harness
  // that is meant to test the other checks. In release_check.sh the suite runs inside a `git archive`
  // export with no .git, where the on-disk file IS the committed content — hence the fallback.
  let committed = null;
  try {
    committed = execFileSync('git', ['show', 'HEAD:demo/index.html'],
      { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024 }).toString('utf8');
  } catch (e) { committed = DEMO_AT_START; }
  ok('4e.2 the committed demo IS a current build of index.html',
    built !== null && built === committed,
    built === null ? 'could not rebuild'
      : 'the COMMITTED demo/index.html differs from a fresh build — run `node tools/build-demo.mjs` and commit the result');
  ok('4e.3 and running this check did not modify the file on disk',
    fs.readFileSync(DEMO, 'utf8') === DEMO_AT_START,
    'the drift check must never write to demo/index.html — see the note above');
  try { fs.unlinkSync(tmp); } catch (e) {}
}

// 4f. THE TOUR, AND THE COPY AROUND THE BANNER (auditor B1, B2). Three passes examined one banner
//     sentence and nobody read the screens it sits on. Two defects, both visitor-facing:
//     the guided tour was two taps away in Settings and its first card invites a stranger to add
//     their first medication; and Settings told them their data is "all stored on this device"
//     while the banner said it all resets. The banner was true; the page was not.
{
  const ctx = await b.newContext({ viewport: { width: 390, height: 860 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, timezoneId: 'UTC' });
  await ctx.route('**/*', (route) => route.request().url().startsWith(ORIGIN) ? route.continue() : route.abort());
  const page = await ctx.newPage();
  await page.goto(ORIGIN + '/demo/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(1400);
  await skipTour(page);
  await page.locator('[data-tour="menu-btn"]').first().click();
  await page.waitForTimeout(400);
  const settings = page.locator('button:has-text("Settings")').first();
  if (await settings.count()) { await settings.click(); await page.waitForTimeout(900); }
  const settingsText = await page.evaluate(() => document.body.innerText);

  // Aaron asked for the tour to be ON (2026-12-11). It was REMOVED a round earlier for a good
  // reason, and that reason has not changed: the app's real tour opens with "let's set up
  // together... walks you through adding your first medication" and drives step 3 into the
  // medication editor. So the demo gets its own steps, and what is checked is not "is there a
  // tour" but "does the tour ever ask a stranger to enter anything".
  const demoSrcTour = DEMO_AT_START;
  ok('4f.1 the demo ships its own tour, not the app\'s setup walkthrough',
    /const TOUR_STEPS = DEMO_MODE \? \[/.test(demoSrcTour));
  ok('4f.1b no demo tour step tells a visitor to add a medication',
    !/A quick look around[\s\S]*?\] : \[/.test(demoSrcTour) ||
      !/(adding your first medication|Add your first medication|Fill in the details)/.test(
        (demoSrcTour.match(/const TOUR_STEPS = DEMO_MODE \? \[([\s\S]*?)\n\] : \[/) || [,''])[1]),
    'the demo tour must never drive a stranger into the medication editor');
  ok('4f.1c no demo tour step WAITS for a real tap, so nobody can be stranded mid-guide',
    !/(advanceOn|wait:)/.test((demoSrcTour.match(/const TOUR_STEPS = DEMO_MODE \? \[([\s\S]*?)\n\] : \[/) || [,''])[1]),
    'every step must self-advance or navigate itself');
  // WRITTEN AGAINST THE PROMISE, NOT A PHRASE. The first version of this grepped for the exact
  // string "all stored on this device" while the About block two inches below said "All data STAYS
  // on this device" -- so the check's name covered the screen and its body covered one sentence,
  // and it passed on a screen still making the claim. That is the same mistake the commit before it
  // diagnosed out loud. This matches the whole class and requires any survivor to be attributed to
  // the real app rather than to this preview.
  const deviceClaims = (settingsText.match(/[^.!?]*\b(?:stays|stored|lives|kept|saved)\b[^.!?]{0,60}?\bon (?:this|your|the|one) (?:device|phone)[^.!?]*[.!?]/gi) || []);
  const unqualified = deviceClaims.filter(c => !/in the real app|the real app/i.test(c));
  ok('4f.3 Settings makes no unqualified claim that the visitor\'s data is kept on the device',
    unqualified.length === 0,
    unqualified.length ? JSON.stringify(unqualified[0]) : deviceClaims.length + ' claim(s), all attributed to the real app');
  // The phrase may REMAIN, but only qualified: "In the real app your medications, doses and history
  // are all kept" is true and promises the preview nothing. An unqualified "Your medications ...
  // are all kept" is the contradiction. Check for the promise, not for the words.
  // My first two attempts at this check were both wrong in the same way: they searched for WORDS.
  // The words may stay; what must not stay is the PROMISE. So find the sentence the phrase lives
  // in and require it to be attributed to the real app rather than to this preview.
  const keptSentence = (settingsText.match(/[^.!?]*are all kept[^.!?]*[.!?]/i) || [''])[0];
  ok('4f.4 any "are all kept" promise is attributed to the real app, not the preview',
    keptSentence === '' || /in the real app/i.test(keptSentence),
    JSON.stringify(keptSentence || '(phrase not present at all)'));
  ok('4f.5 Settings still explains what the real app does, rather than going silent',
    /resets when you reload|In the real app/i.test(settingsText),
    JSON.stringify(settingsText.slice(0, 160)));
  await ctx.close();
}

// 4f-help. THE HELP SCREEN, which three reviews walked past while fixing the banner and Settings.
//     Four taps from a banner saying it all resets, the demo was giving step-by-step instructions
//     to ADD THE PREVIEW TO AN iPHONE HOME SCREEN -- leaving a guest with a permanent icon pointing
//     at a page the teardown deletes -- and saying their log "stays on this device".
{
  const demoSrc = DEMO_AT_START;
  // These assert the DEMO BRANCH exists rather than that a string is absent: the originals
  // legitimately survive as the non-demo side of each ternary, so an absence check would be
  // asserting something false. The first version of 4f.7 did exactly that and failed on a correct
  // file. What must be true is that the demo takes a different path.
  ok('4f.6 the Help topic tells a visitor NOT to install the preview',
    /it is here to be looked at, not installed/i.test(demoSrc),
    'a guest must not be left with a permanent icon for a page the teardown deletes');
  ok('4f.6b and the browser notice card says the same, without them going looking',
    /DEMO_MODE \? \['This is a preview'/.test(demoSrc),
    // R5-8: this comment used to say the card "fires for every web visitor". It does not -- the
    // sample seeds browserNoticeSeen: true, so the notice never renders in the demo at all. The
    // patch is still right (the card's copy would be wrong if it ever did render, and one seeded
    // flag is a thin thing to rest on), but the comment claimed the opposite of the truth, which
    // is worse than no comment. Kept as belt and braces, described as belt and braces.
    'the notice is suppressed by the seeded flag too; this guards the copy if that ever changes');
  ok('4f.7 the Help note no longer promises unconditionally that their log stays on the device',
    !/note: "Nothing you log is sent anywhere in either version\. It stays on this device\."/.test(demoSrc));
  // Pins the MECHANISM, and says so. A visitor opening the preview in the morning used to see rows
  // stamped later today, with Home reading "just now" for them. This asserted the one-line clamp
  // that fixed it -- and audit round 4 showed the clamp itself was wrong, because it moved every
  // such row to the SAME instant: six rows all reading 7:03 AM. So the mechanism changed, and a
  // check that pins a mechanism has to change with it. The behavioural half now lives in 4i, which
  // drives the clock to 07:05 and 00:20 and reads the rows; this is the source half.
  ok('4f.9 the sample spreads its later-today rows into the past rather than stamping them alike',
    /entries\.filter\(e => typeof e\.ts === 'number' && e\.ts > now - 60000\)/.test(demoSrc)
      && /late\.forEach\(\(e, i\) =>/.test(demoSrc),
    'see 4i for the behavioural check at an early hour');

  ok('4f.8 and Help still says what the preview DOES do, rather than going silent',
    /it is a temporary page|This preview keeps nothing/i.test(demoSrc));
}

// 4f-tour. THE TOUR A VISITOR ACTUALLY GETS. Driven end to end rather than read: it must start on
//     its own, advance through every step, finish, leave the preview banner behind it, and never
//     ask for anything.
{
  const ctx = await b.newContext({ viewport: { width: 390, height: 860 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, timezoneId: 'UTC' });
  await ctx.route('**/*', (route) => route.request().url().startsWith(ORIGIN) ? route.continue() : route.abort());
  const page = await ctx.newPage();
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  await page.goto(ORIGIN + '/demo/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(1500);

  const start = await page.evaluate(() => (window.__v96Test ? window.__v96Test.tourStepNow() : null));
  const total = await page.evaluate(() => (window.__v96Test ? window.__v96Test.tourStepCount() : 0));
  ok('4f.10 the tour starts on its own when a visitor opens the preview', start === 0, 'step = ' + start);
  ok('4f.11 and it is the demo tour, not the app\'s ten-step setup walkthrough', total === 6, total + ' steps');
  ok('4f.12 the preview banner is visible behind the tour card',
    (await page.locator('[data-demo-banner]').count()) === 1);

  let steps = 0;
  for (let i = 0; i < 10; i++) {
    const n = await page.evaluate(() => (window.__v96Test ? window.__v96Test.tourStepNow() : null));
    if (n === null) break;
    let moved = false;
    for (const label of ['Show me', 'Next', 'Finish']) {
      const btn = page.locator(`button:has-text("${label}")`).last();
      if (await btn.count() && await btn.isVisible().catch(() => false)) {
        await btn.click(); await page.waitForTimeout(700); moved = true; steps++; break;
      }
    }
    if (!moved) break;
  }
  ok('4f.13 every step has a way forward and the tour runs to the end', steps === 6, steps + ' step(s) advanced');
  ok('4f.14 the tour closes itself at the end',
    (await page.evaluate(() => (window.__v96Test ? window.__v96Test.tourStepNow() : 'x'))) === null);
  ok('4f.15 and the preview banner is still there afterwards',
    (await page.locator('[data-demo-banner]').count()) === 1);
  ok('4f.16 no page errors while running the tour', pageErrors.length === 0, pageErrors.join(' | '));
  // R5-3's guard. Step 5 told visitors symptoms "like nausea, pain or fever" are logged here and
  // sent them to a picker offering neither pain nor fever. The copy is now generated from the
  // picker's own list; this holds the rendered words to the rendered control, so the two cannot
  // drift apart again whichever of them somebody edits.
  {
    const offered = await page.evaluate(() => {
      const t = window.__v86Test;
      if (!t || !t.selectableSymptomIds || !t.symptomTypes) return null;
      const names = t.symptomTypes();
      return t.selectableSymptomIds().map(id => String(names[id] || id).toLowerCase());
    });
    const stepText = await page.evaluate(() => {
      if (typeof window.__demoTourSteps !== 'function') return null;
      const s = window.__demoTourSteps().find(st => /Symptoms/i.test(st.title || ''));
      return s ? String(s.text || '') : null;
    });
    if (offered === null || stepText === null) {
      ok('4f.17 the tour\'s symptom examples are ones the picker offers', false,
        'could not read the tour steps or the picker list through the test hooks');
    } else {
      const named = (stepText.match(/Symptoms like ([^.]+?) are logged here/) || [, ''])[1]
        .split(/,| and | or /).map(x => x.trim().toLowerCase()).filter(Boolean);
      const missing = named.filter(n => !offered.includes(n));
      ok('4f.17 the tour\'s symptom examples are ones the picker offers',
        named.length >= 2 && missing.length === 0,
        named.length ? 'named: ' + named.join(', ') + (missing.length ? ' | NOT offered: ' + missing.join(', ') : '') : 'named nothing');
    }
  }
  await ctx.close();
}

// 4g. NOT INSTALLABLE, ON THE DEVICE THAT MATTERS (auditor C1). Removing the manifest only
//     suppresses Chrome/Android's prompt; iOS Safari's Add to Home Screen never needed one. The
//     app's own Help tells iPhone users to do exactly that, which at a gala would leave a guest
//     with a permanent icon pointing at a folder that gets deleted after the event.
{
  const demoSrc = DEMO_AT_START;
  ok('4g.1 no web manifest', !/rel="manifest"/.test(demoSrc));
  // Match the META TAG, not the name: the first version of this check matched the COMMENT left
  // behind by the patch that removed the tag, so it failed on a file that was already correct.
  // A check that fires on its own fix is the same class as a check that cannot fire at all.
  ok('4g.2 no iOS standalone meta, so Add to Home Screen does not make it an app',
    !/<meta\s+name="apple-mobile-web-app-capable"/.test(demoSrc),
    'the <meta> itself must be gone; a comment mentioning it is fine');
}

// 4h. THE SAMPLE MUST BE IN THE SHAPE THE APP READS. Audit round 4's BLOCK: the two seeded symptoms
//     used medId:'symptom' with a symptomId, where the app's own logSymptom() writes
//     medId:'symptom_<type>' with symptomType and symptomEntries() filters on the 'symptom_' prefix.
//     So the Symptoms screen -- the screen the new tour navigates a visitor to in step 5 -- read
//     "No symptoms or reactions logged yet", the rows appeared in History under the raw internal
//     name "symptom", and they were COUNTED AS DOSES in the day totals. Nothing caught it: the med
//     ratchet parses only the meds array, and 72 checks said nothing about this screen although the
//     release had just added a tour step pointing at it. Same class as the 'F'/'lb' unit bug --
//     a seed that bypasses the app's writer has to match it field for field, and only the rendered
//     screen proves it does. So these assert the SCREEN, not the seed.
{
  const ctx = await b.newContext({ viewport: { width: 390, height: 900 } });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.goto(ORIGIN + '/demo/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(1400);
  await skipTour(page);

  const go = async (label) => {
    const t = page.locator('button:has-text("' + label + '")').first();
    if (await t.count()) { await t.click(); await page.waitForTimeout(800); return true; }
    return false;
  };
  const bodyText = async () => await page.locator('body').innerText();

  await go('Symptoms');
  const sym = await bodyText();
  // The app's own empty state IS the bug report, exactly as the Enhancer rule says: if this string
  // is on screen, the sample did not reach the screen, whatever the seed array looks like.
  ok('4h.1 the Symptoms screen is not empty for a visitor the tour sends there',
    !/No symptoms or reactions logged yet/i.test(sym),
    'the app\'s own empty state is on screen, so the seeded rows are invisible to it');
  ok('4h.2 the seeded symptoms render under their real names, not an internal id',
    /Nausea/.test(sym) && /Fatigue/.test(sym) && !/^\s*symptom\s*$/m.test(sym));
  // A symptom type the app does not know renders as the raw key. 'tiredness' was exactly that.
  const types = await page.evaluate(() => Object.keys((window.__v86Test && window.__v86Test.symptomTypes()) || {}));
  const all = await sampleEntries(page);
  const seeded = (all || []).filter(e => e.medId && e.medId.indexOf('symptom_') === 0).map(e => e.symptomType);
  ok('4h.3 every seeded symptom is a type the app actually has a name for',
    seeded.length > 0 && seeded.every(t => types.includes(t)),
    seeded.join(', ') + ' | known: ' + types.length + ' types');

  await go('Home'); await go('Reports');
  const openHistory = page.locator('text=Review dose, symptom, and vital logs by day').first();
  if (await openHistory.count()) { await openHistory.click(); await page.waitForTimeout(900); }
  const hist = await bodyText();
  // R5-4: THIS CHECK COULD NOT FAIL. Its filter admitted the History screen's own blurb, "Review
  // dose, symptom, and vital logs by day.", which contains both words -- so corpus mutant 31 turned
  // 4h.1, 4h.2, 4h.3 and 4h.5 red and left this one green. A day summary always has a COUNT in
  // front of the noun; the blurb never does, so requiring the digit is what separates them.
  const dayLines = hist.split('\n').filter(l => /\b\d+\s+doses?\b/.test(l));
  ok('4h.4a there are day summaries to read at all', dayLines.length >= 3,
    dayLines.length + ' summary line(s)');
  ok('4h.4 History counts symptoms as symptoms, not as doses',
    dayLines.length >= 3 && dayLines.some(l => /\b\d+\s+symptoms?\b/.test(l)),
    'day summaries: ' + dayLines.slice(0, 4).join(' / '));
  ok('4h.5 and no History row is labelled with a raw internal id',
    !/\n\s*symptom\s*\n/.test(hist));
  ok('4h.6 no page errors while reading the sample', errs.length === 0, errs.join(' | '));
  await ctx.close();
}

// 4i. A SAMPLE ROW DATED LATER TODAY HAS TO MOVE, AND THE MOVE MUST NOT MAKE THE DAY ABSURD.
//     4f.9 forbids a future row and is satisfied by moving every one of them to the same instant --
//     which audit round 4 measured at 07:05 as six rows all reading 7:03 AM: three medications, a
//     temperature, a weight and a blood pressure in one minute. The rule was kept and the screen
//     was nonsense. This drives the clock to an early hour, the case Aaron hits checking it over
//     breakfast, and requires the rows to be spread as well as in the past.
{
  // R5-5: the first version of this used 07:05 and 00:20, and the window that was broken was
  // 00:01 to about 00:13 -- so both clocks sat outside it and 4i.2 passed on a build that put six
  // rows on one minute a few minutes after midnight, and six rows on YESTERDAY at 00:01. The
  // clocks now straddle the boundary deliberately, and each one carries what it should see: inside
  // the no-room window the day is EMPTY on purpose, which is what a real record looks like at
  // three minutes past midnight, and anywhere else it is populated and spread.
  for (const { clock, expect } of [
    { clock: '00:03', expect: 'empty' },
    { clock: '00:20', expect: 'populated' },
    { clock: '07:05', expect: 'populated' },
    { clock: '23:59', expect: 'populated' }
  ]) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 900 } });
    const page = await ctx.newPage();
    const when = new Date(); const [hh, mm] = clock.split(':').map(Number);
    when.setHours(hh, mm, 0, 0);
    await page.clock.install({ time: when });
    await page.goto(ORIGIN + '/demo/index.html', { waitUntil: 'load' });
    await page.waitForTimeout(1400);
    await skipTour(page);
    const all = await sampleEntries(page);
    const nowMs = await page.evaluate(() => Date.now());
    const dayStart = new Date(nowMs); dayStart.setHours(0, 0, 0, 0);
    const rows = all === null ? null
      : all.filter(e => e.ts >= dayStart.getTime() && e.ts <= nowMs).map(e => e.ts).sort((a, c) => a - c);
    ok('4i.1 at ' + clock + ' the day holds what it should (' + expect + ')',
      rows !== null && (expect === 'populated' ? rows.length >= 3 : rows.length === 0),
      (rows === null ? 'could not read the sample' : rows.length + ' rows today'));
    const minutes = new Set((rows || []).map(ts => Math.floor(ts / 60000)));
    ok('4i.2 at ' + clock + ' no two of today\'s rows share a minute',
      rows !== null && minutes.size === rows.length,
      (rows ? rows.length : 0) + ' rows across ' + minutes.size + ' distinct minute(s)');
    ok('4i.3 at ' + clock + ' no row is in the future',
      all !== null && all.every(e => typeof e.ts !== 'number' || e.ts <= nowMs),
      all === null ? 'could not read the sample' : all.length + ' rows checked');
    // The exact regression round 5 measured: at 00:01 every moved row landed on YESTERDAY 11:59 PM.
    // Dropping them is the intended behaviour inside the no-room window; pushing them onto the
    // previous evening is not, and is invisible to all three checks above.
    const lateYesterday = (all || []).filter(e => typeof e.ts === 'number'
      && e.ts < dayStart.getTime() && e.ts >= dayStart.getTime() - 15 * 60000).length;
    ok('4i.4 at ' + clock + ' nothing was pushed back into the last minutes of yesterday',
      all !== null && lateYesterday === 0, lateYesterday + ' row(s) in yesterday\'s final quarter hour');
    await ctx.close();
  }
}

// 4j. EVERY SCREEN THAT PROMISES THE VISITOR THEIR DATA IS KEPT. Finding B2 fixed Settings, About
//     and Help; audit round 4 found four more surfaces still saying it, one of them (Meds) visible
//     behind tour step 3. 4f.3 only ever read the Settings screen, so it could not see them. This
//     reads the promise CLASS off each screen in turn rather than grepping one page for one string.
// R5-2: the rendered half below reads three screens, and audit round 5 found FIVE more live
// surfaces it could not see -- two Help topics, the erase confirmation body, Report a problem and
// one more Help note. Opening every screen and every Help topic in a browser would be slow and
// would still miss whatever is one tap further on. So the class is guarded at the SOURCE: zero
// unguarded occurrences in the generated file, which reaches Help topics, FAQ answers, toasts and
// modal bodies alike without having to navigate to them. Comment lines are excluded -- a comment
// is not something a visitor reads -- and the rendered checks stay as the behavioural half.
{
  const PROMISE = /(stored|stays|stay|kept|keeps|lives|saved|backed up)[^.]{0,60}?(this|your)\s+(device|phone)|nothing is backed up anywhere else|Nothing is stored anywhere else|lives on this device only/i;
  const unguarded = [];
  DEMO_AT_START.split('\n').forEach((line, i) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) return;
    let m;
    const re = new RegExp(PROMISE.source, 'gi');
    while ((m = re.exec(line)) !== null) {
      if (!line.slice(Math.max(0, m.index - 500), m.index).includes('DEMO_MODE ?')) {
        unguarded.push((i + 1) + ': ' + line.slice(m.index, m.index + 70).trim());
      }
    }
  });
  ok('4j.0 no screen anywhere in the preview promises a visitor their data is kept',
    unguarded.length === 0, unguarded.slice(0, 4).join(' | ') || 'none');
  // and the positive case, so 4j.0 cannot pass on a file that lost all its copy
  ok('4j.0b the promise class is one this file could still contain',
    /DEMO_MODE \? "In the real app/.test(DEMO_AT_START),
    'the demo branches must be present for 4j.0 to mean anything');
}

{
  const KEPT = /(stored|stays|lives|kept|saved)\s+(on\s+)?(this|your)\s+(device|phone)|lives on this device only|Nothing is stored anywhere else/i;
  const ctx = await b.newContext({ viewport: { width: 390, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(ORIGIN + '/demo/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(1400);
  await skipTour(page);
  const drawer = async (item) => {
    const home = page.locator('button:has-text("Home")').first();
    if (await home.count()) { await home.click(); await page.waitForTimeout(350); }
    await page.locator('[data-tour="menu-btn"]').first().click();
    await page.waitForTimeout(450);
    const t = page.locator('button:has-text("' + item + '")').first();
    if (!(await t.count())) return false;
    await t.click(); await page.waitForTimeout(850); return true;
  };
  for (const [screen, open] of [
    ['Meds', async () => { const t = page.locator('button:has-text("Meds")').first();
      if (await t.count()) { await t.click(); await page.waitForTimeout(800); return true; } return false; }],
    ['Account', async () => await drawer('Account')],
    ['Settings', async () => await drawer('Settings')]
  ]) {
    const opened = await open();
    const txt = opened ? await page.locator('body').innerText() : '';
    const hit = (txt.match(KEPT) || [])[0];
    ok('4j.' + screen + ' does not tell a preview visitor their data is kept on their device',
      opened && !hit, opened ? (hit ? 'found: "' + hit + '"' : 'clean') : 'the screen did not open');
  }
  await ctx.close();
}

// 4k. OPEN EVERY DESTINATION AND REQUIRE SILENCE. This is the check whose absence let the Notes
//     crash reach audit round 5: the sample seeded a note with `ts` where the app's writer uses
//     `date`, so renderNotesView() threw on a sort, the screen never opened for a visitor who
//     tapped Notes in the menu, and Report a problem then showed them the stack trace. Ninety
//     checks passed. Not one of them had ever opened that screen.
//
//     The lesson is not "add a Notes check" -- it is that a seeded sample is only as good as the
//     screens that read it, and a demo has a dozen of those. So this walks every bottom-tab and
//     every menu destination, and requires each to render something and to raise NOTHING: no page
//     error, no console error. It is the cheapest possible guard against the whole class, and it
//     does not need to know what any individual screen is for.
{
  const ctx = await b.newContext({ viewport: { width: 390, height: 900 } });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.goto(ORIGIN + '/demo/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(1400);
  await skipTour(page);

  const goHome = async () => {
    const h = page.locator('button:has-text("Home")').first();
    if (await h.count()) { await h.click(); await page.waitForTimeout(300); }
  };
  const openTab = async (label) => {
    await goHome();
    const t = page.locator('button:has-text("' + label + '")').first();
    if (!(await t.count())) return false;
    await t.click(); await page.waitForTimeout(800); return true;
  };
  const openDrawer = async (label) => {
    await goHome();
    const m = page.locator('[data-tour="menu-btn"]').first();
    if (!(await m.count())) return false;
    await m.click(); await page.waitForTimeout(450);
    const t = page.locator('button:has-text("' + label + '")').first();
    if (!(await t.count())) return false;
    await t.click(); await page.waitForTimeout(850); return true;
  };

  // Every destination a visitor can reach without typing anything. 'What' matches the What's new
  // item without hard-coding its punctuation, which has changed twice.
  const TABS = ['Meds', 'Reports', 'In-Patient', 'Symptoms'];
  const DRAWER = ['Account', 'Calendar', 'Notes', 'What', 'Help', 'Report a problem', 'Settings'];
  let opened = 0;
  const silent = [];
  const noisy = [];
  const blank = [];
  for (const label of TABS.concat(DRAWER)) {
    const before = errs.length;
    const didOpen = TABS.includes(label) ? await openTab(label) : await openDrawer(label);
    if (!didOpen) { blank.push(label + ' (did not open)'); continue; }
    opened++;
    const txt = await page.locator('body').innerText().catch(() => '');
    if (txt.trim().length < 80) blank.push(label + ' (' + txt.trim().length + ' chars)');
    if (errs.length > before) noisy.push(label + ' -> ' + errs.slice(before).join(' / ').slice(0, 160));
    else silent.push(label);
  }
  ok('4k.1 every tab and menu destination opens', blank.length === 0 && opened === TABS.length + DRAWER.length,
    opened + '/' + (TABS.length + DRAWER.length) + ' opened' + (blank.length ? '; ' + blank.join(', ') : ''));
  ok('4k.2 and not one of them raises an error a visitor could be shown',
    noisy.length === 0, noisy.join(' | ') || 'all ' + silent.length + ' silent');
  // Report a problem is the screen that SHOWED the crash to the visitor, so it gets its own check:
  // a stack trace is recognisable whatever threw it.
  await openDrawer('Report a problem');
  const report = await page.locator('body').innerText().catch(() => '');
  // R5-7's guard. The first sample gave appointments a `where` and a `lead` that nothing in the app
  // reads, and omitted the note, reminder and colour it does. Nothing threw -- it degraded quietly,
  // which is why only reading the writer found it. This at least requires them to reach a screen.
  // The Calendar is a month grid: a title shows once its day is tapped, so tap the day the sample
  // puts the first appointment on. The day number is computed from the clock, never pinned.
  await openDrawer('Calendar');
  const apptDay = await page.evaluate(() => {
    const d = new Date(Date.now() + 3 * 86400000);
    return { day: String(d.getDate()), sameMonth: d.getMonth() === new Date().getMonth() };
  });
  let calText = await page.locator('body').innerText().catch(() => '');
  if (apptDay.sameMonth) {
    const cell = page.locator('button', { hasText: new RegExp('^' + apptDay.day + '$') }).first();
    if (await cell.count()) { await cell.click(); await page.waitForTimeout(700); }
    calText = await page.locator('body').innerText().catch(() => '');
  }
  // A ternary ending in `: true` is a check that stops checking, and in the last three days of a
  // month that is what this was. The appointment is three days out, so when that crosses into the
  // next month the grid genuinely cannot show it -- but then the right assertion is that the
  // Calendar still renders its own month, not a silent pass.
  ok('4k.4 a seeded appointment reaches the Calendar screen',
    apptDay.sameMonth ? /Oncology check-up/i.test(calText) : /Calendar/i.test(calText),
    apptDay.sameMonth
      ? 'tapped day ' + apptDay.day + '; found: ' + ((calText.match(/Oncology check-up/) || ['nothing'])[0])
      : 'the sample appointment falls in the next month, so the grid does not show it today');
  ok('4k.3 Report a problem is not showing the visitor a stack trace',
    !/\bat \w+ \(|TypeError:|ReferenceError:|Cannot read properties of/.test(report),
    (report.match(/TypeError:[^\n]{0,60}|Cannot read properties of[^\n]{0,40}/) || ['clean'])[0]);
  await ctx.close();
}

// 5. THE READ SIDE. Checks 1.x prove the demo does not WRITE real storage. They cannot see a shim
//    that FALLS BACK to real storage for a key it has not seeded -- which would hand a visitor
//    whatever the beta left on the same origin. The app uses no qualified storage form anywhere, so
//    requiring zero occurrences in the generated file is exact rather than approximate.
{
  // Read the bytes captured at startup, not the file now: these checks exist to catch a shim that
  // READS real storage, and a mutant must still be visible to them. When 4e rebuilt in place, the
  // mutant was gone by the time section 5 looked, so the read-side checks silently stopped working.
  const demoSrc = DEMO_AT_START;
  for (const form of ['window.localStorage', 'globalThis.localStorage', 'self.localStorage',
                      'window.sessionStorage', 'globalThis.sessionStorage', 'self.sessionStorage']) {
    ok('5.1 the demo never reaches the real storage via ' + form, !demoSrc.includes(form));
  }
  // R4-9. This is a grep for the declaration, and its old label ("the one the module actually
  // binds") claimed more than a grep can know. 5.5 below is the one that actually binds it.
  ok('5.2 the shim is DECLARED in the module (source check)',
    demoSrc.includes('const localStorage = {'));
  ok('5.3 sessionStorage is shadowed too, so the reset-on-reload promise is literally true',
    demoSrc.includes('const sessionStorage = {'));
  // and the positive case, so 5.1 cannot be vacuously true on a file that lost its shim entirely
  ok('5.4 the file really does contain storage calls for 5.1 to be about',
    (demoSrc.match(/localStorage\./g) || []).length > 10,
    (demoSrc.match(/localStorage\./g) || []).length + ' calls');
  // R4-5. EVERY CHECK ABOVE IS A GREP, and audit round 4 proved that is not enough: a mutant
  // reading through `top.localStorage` SURVIVED all 72, because 5.1's list named only window,
  // globalThis and self. `top`, `parent`, `frames`, `document.defaultView` and the bracket forms
  // were all unlisted, and a list of the forms somebody thought of is not a guard. The generator
  // now refuses the SHAPE at build time; this is the behavioural half, which does not care what
  // form the bypass takes. It plants a value in the REAL storage under a key the demo has never
  // seeded, then asks the demo to read that key. A shim that falls back -- by any route -- returns
  // it. A shim that shadows returns null.
  ok('5.5 the shim really is what the module reads through, whatever route a bypass might take',
    await (async () => {
      const ctx = await b.newContext({ viewport: { width: 390, height: 900 } });
      const page = await ctx.newPage();
      await page.goto(ORIGIN + '/index.html', { waitUntil: 'load' });
      // R5-6: the first version planted ONE canary, under a key shaped like nothing in the app --
      // so a fallback that forwarded only keys matching the app's own prefix survived it, as did
      // the same fallback reached through Reflect.get. Three of the auditor's nine route mutants
      // got through on exactly that. The canaries now include keys the beta really uses and the
      // demo never seeds, so an app-shaped filter forwards them and is caught.
      // The canaries must be keys the demo NEVER seeds -- a seeded key reads back the sample and
      // says nothing about a fallback -- and at least one must carry the demo's OWN profile prefix,
      // because that is what a prefix-scoped fallback filters on. The prefix is read off the shim
      // rather than typed, so this does not pin a profile id or a key version.
      const prefix = await (async () => {
        const probe = await ctx.newPage();
        await probe.goto(ORIGIN + '/demo/index.html', { waitUntil: 'load' });
        await probe.waitForTimeout(1000);
        const keys = await probe.evaluate(() => (typeof window.__demoShimKeys === 'function') ? window.__demoShimKeys() : []);
        await probe.close();
        const k = keys.find(x => /prefs-v1$/.test(x));
        return k ? k.slice(0, k.length - 'prefs-v1'.length) : null;
      })();
      if (!prefix) return false;
      const CANARIES = ['__r4_canary', prefix + 'bowel-v1', 'chemowell-app-support-v1'];
      await page.evaluate((keys) => {
        keys.forEach((k, i) => window.localStorage.setItem(k, 'REAL-STORAGE-LEAKED-' + i));
      }, CANARIES);
      await page.goto(ORIGIN + '/demo/index.html', { waitUntil: 'load' });
      await page.waitForTimeout(1200);
      // Resolved in MODULE scope by the demo itself -- the same binding every one of the app's own
      // storage calls uses. 'NO-HOOK' fails the check rather than passing it quietly.
      const seen = await page.evaluate((keys) => (typeof window.__demoShimRead === 'function')
        ? keys.map(k => window.__demoShimRead(k)) : ['NO-HOOK'], CANARIES);
      // A key the shim has never seeded must not appear in its own key list either: a fallback that
      // forwards reads usually forwards enumeration too, and that is a second way to the same data.
      const shimKeys = await page.evaluate(() => (typeof window.__demoShimKeys === 'function')
        ? window.__demoShimKeys() : null);
      const real = await page.evaluate(() => window.localStorage.getItem('__r4_canary'));
      await ctx.close();
      return seen.length === CANARIES.length && seen.every(v => v === null)
        && Array.isArray(shimKeys) && CANARIES.every(k => !shimKeys.includes(k))
        && real === 'REAL-STORAGE-LEAKED-0';
    })(),
    'three canaries, one of them shaped exactly like a key the beta really writes');
}

await b.close();
server.close();
console.log('');
console.log(checks + ' checks: ' + (checks - fails.length) + ' passed, ' + fails.length + ' failed');
if (fails.length) { console.log('\nFAILURES:'); fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
