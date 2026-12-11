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
  ok('2.0 no modal is covering the demo on arrival',
    (await page.locator('[role="dialog"]').count()) === 0,
    'a visitor\'s first screen must be the app, not a changelog');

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
  const demoSrc = fs.readFileSync(DEMO, 'utf8');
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
  const demoSrc = fs.readFileSync(DEMO, 'utf8');
  ok('4d.1 the permission request is gated off in the demo build',
    demoSrc.includes('async function requestNotifPermission() {\n  if (DEMO_MODE) return false;'));
  ok('4d.2 sending a notification is gated off in the demo build',
    demoSrc.includes('function sendNotif(rawTitle, body, tag) {\n  if (DEMO_MODE) return;'));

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
  await ctx.close();
}

// 4e. THE DEMO MUST BE A CURRENT BUILD OF THE APP (delta audit D8). The whole argument for
//     generating the preview instead of copying it is that it "cannot drift from the app being
//     tested" -- and nothing checked that. Proven driftable: bump index.html's version, leave the
//     demo alone, and every suite stayed green while the demo served the old build. That matters
//     more than it sounds, because the DEMO_MODE safety gates live in the generator: an
//     un-regenerated demo is a demo whose safety fixes are however many releases old.
{
  const { execFileSync } = await import('node:child_process');
  const tmp = path.join(REPO_ROOT_TMP, 'demo-driftcheck.html');
  let built = null, buildErr = null;
  try {
    execFileSync('node', ['tools/build-demo.mjs'], { cwd: ROOT, stdio: 'pipe' });
    built = fs.readFileSync(DEMO, 'utf8');
  } catch (e) { buildErr = (e && e.message) || String(e); }
  ok('4e.1 the generator still runs against the current app', buildErr === null, buildErr || '');
  ok('4e.2 the committed demo IS a current build of index.html',
    built !== null && built === DEMO_AT_START,
    built === null ? 'could not rebuild'
      : 'demo/index.html differs from a fresh build — run `node tools/build-demo.mjs` and commit the result');
  try { fs.unlinkSync(tmp); } catch (e) {}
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
  ok('5.3 sessionStorage is shadowed too, so the reset-on-reload promise is literally true',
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
