// v96-ux-gaps.mjs — THE THREE DEFECTS CELINE'S WALKTHROUGH FOUND, PLUS THE TWO THAT DID NOT
// REPRODUCE, SO THEY CANNOT START.
//
// Celine (Grok) walked the live beta on 2026-12-07/08 with placeholder data and reported seven
// things. Three were real. Two were not, and the measurements that showed they were not are
// written here as standing checks rather than left in a note, because "I measured it once and it
// was fine" is how app-v94's Rule 7 list ended up describing three defects that had been fixed for
// weeks. A measurement in a suite stays true or goes red; a measurement in prose just ages.
//
// WHAT THIS SUITE ASSERTS THAT THE OTHERS CANNOT:
//
// 1. THE GUIDE'S FORWARD CONTROL, FOR THE WHOLE CLASS. The reported symptom was "stalls at step
//    two", and step two is not the bug -- the bug is that any step which waits for a real tap had
//    no visible way on. So this reads `guideWaitSteps` out of the shipped TOUR_STEPS and requires
//    the Next button on EVERY one of them. A check written against step 2 alone would pass the day
//    somebody adds a tenth step that waits for a tap and forgets.
//
// 2. THE MEDS EMPTY STATE, AND ITS THREE SUPPRESSIONS. An empty state is easy to add and easy to
//    show in the wrong place. The interesting assertions are the negative ones: not while the
//    editor is open, not when the list is empty only because everything was removed, not when
//    there is a medication. Each of those is a sentence the app would otherwise be printing about
//    something that is not true.
//
// 3. THE NOTIFICATION BLOCKED STATE, TIED TO ITS OWN HELP TEXT. The defect was not only a missing
//    control -- it was Help naming a control that did not exist on the surface the reader was on.
//    So check 3.6 requires the FAQ's browser step and the real button to carry the SAME WORDS. A
//    copy check that reads only the FAQ, or only the button, cannot see a disagreement between
//    them, and a disagreement between them is the defect.
//
// Run: env -u HTTPS_PROXY -u https_proxy -u HTTP_PROXY -u http_proxy node test/v96-ux-gaps.mjs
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

const argv = process.argv.slice(2);
const arg = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
const BASE_IN = process.env.FALSIFY_BASE || arg('--base');
const APP_FILE = arg('--file') || new URL('../index.html', import.meta.url).pathname;

const FROZEN = Date.UTC(2026, 11, 8, 17, 3, 0);
const freeze = `(() => { const F = ${FROZEN}; const R = Date;
  function D(...a) { return a.length ? new R(...a) : new R(F); }
  D.prototype = R.prototype; D.now = () => F; D.UTC = R.UTC; D.parse = R.parse;
  Object.setPrototypeOf(D, R); window.Date = D; })()`;

const ONE_MED = [{ id: 'bp1', name: 'Blood pressure dose', type: 'win', schemaV: 2, quickLog: true,
  doses: [{ label: '10 mg', mg: 10 }], windows: [{ start: 17, end: 21, name: 'Daily' }] }];

let server = null, BASE = BASE_IN;
if (!BASE) {
  const root = path.dirname(APP_FILE);
  server = http.createServer((req, res) => {
    const f = path.join(root, decodeURIComponent(req.url.split('?')[0]) === '/' ? 'index.html' : decodeURIComponent(req.url.split('?')[0]));
    fs.readFile(f, (e, data) => {
      if (e) { res.writeHead(404); res.end('no'); return; }
      const ext = path.extname(f);
      res.writeHead(200, { 'Content-Type': ext === '.html' ? 'text/html' : ext === '.js' ? 'text/javascript' : 'application/octet-stream' });
      res.end(data);
    });
  }).listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  BASE = 'http://127.0.0.1:' + server.address().port + '/index.html';
}

// A CRASH MUST READ AS A FAILURE, NOT AS NOTHING -- v94's and v95's lesson both. A suite that dies
// with an uncaught timeout prints no checks line and no failure list, which looks far more like
// "did not run" than like "found a defect", and the v93 corpus lost a mutant to exactly that.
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
// `perm` seeds a MUTABLE getter so a scenario can flip the browser's answer mid-run, which is the
// only way to test the "they fixed it in site settings, does the app notice" path -- the actual
// reason the Check again control exists.
async function open({ meds = ONE_MED, archived = {}, tourDone = true, perm = null, width = 390, profiles = 1 } = {}) {
  const ctx = await b.newContext({ viewport: { width, height: 860 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, timezoneId: 'UTC' });
  await ctx.route('**/*', (route) => {
    const u = route.request().url();
    if (u.startsWith('http://127.0.0.1')) return route.continue();
    if (u.includes('cdn.jsdelivr.net')) return route.fulfill({ status: 200, contentType: 'application/javascript', body: '/* stubbed */' });
    return route.abort();
  });
  await ctx.addInitScript(freeze);
  const page = await ctx.newPage();
  const list = profiles === 2
    ? [{ id: 'p1', name: 'Aaron', createdAt: 1 }, { id: 'p2', name: 'Sam', createdAt: 2 }]
    : [{ id: 'p1', name: 'Aaron', createdAt: 1 }];
  await page.addInitScript(`(() => {
    const P = 'chemowell-app-p-p1-';
    localStorage.setItem('chemowell-app-profiles-v1', JSON.stringify({ list: ${JSON.stringify(list)}, activeId: 'p1' }));
    localStorage.setItem('chemowell-app-license-v1', JSON.stringify({ tier: 'free' }));
    // A 'sex' value is not optional in a fixture: without it needsProfileCompletion() puts a card on
    // Home that swallows navigation, and every nav-driven check below silently tests nothing.
    // v95 lost a mutant to that exact omission.
    localStorage.setItem(P + 'prefs-v1', JSON.stringify({ patientName: 'Aaron', onboarded: true, treatmentType: 'chemo', sex: 'other', tourDone: ${tourDone} }));
    localStorage.setItem(P + 'med-v1', JSON.stringify({ version: 2, archivedMeds: ${JSON.stringify(archived)}, meds: ${JSON.stringify(meds)} }));
    localStorage.setItem(P + 'entries-v1', '[]');
    ${perm ? `window.__perm = ${JSON.stringify(perm)};
    try { Object.defineProperty(Notification, 'permission', { configurable: true, get: () => window.__perm }); } catch (e) {}` : ''}
  })()`);
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForTimeout(1100);
  for (const label of ['Got it', 'Close']) {
    const btn = page.locator(`button:has-text("${label}")`).first();
    if (await btn.count() && await btn.isVisible().catch(() => false)) { await btn.click(); await page.waitForTimeout(250); break; }
  }
  return { ctx, page };
}
const step = (page) => page.evaluate(() => window.__v96Test.tourStepNow());
const minH = (page, sel) => page.evaluate((s) => {
  const el = document.querySelector(s);
  return el ? Math.round(el.getBoundingClientRect().height) : -1;
}, sel);
const gotoTab = (page, name) => page.getByRole('button', { name, exact: true }).click();
// The drawer deliberately refuses to open during the guide (openDrawer bails when tourStep is
// set, so the drawer cannot bury the tour card). Any check that needs a real screen has to leave
// the guide first, or it measures an empty string and passes on nothing.
const endGuide = async (page) => {
  for (const sel of ['#tour-banner button:has-text("Skip guide")', '#tour-card button:has-text("Skip guide")']) {
    const b = page.locator(sel).first();
    if (await b.count() && await b.isVisible().catch(() => false)) { await b.click(); await page.waitForTimeout(350); return; }
  }
};
const settings = async (page) => {
  await page.locator('[data-tour="menu-btn"]').click();
  await page.waitForTimeout(350);
  await page.locator('#app-drawer button:has-text("Settings")').first().click();
  await page.waitForTimeout(550);
};

// ---- 1. THE GUIDE'S FORWARD CONTROL ----------------------------------------------------------
console.log('\n1. The welcome guide: a visible way forward on every step that waits for a tap');
{
  const { ctx, page } = await open({ meds: [], tourDone: false });
  const total = await page.evaluate(() => window.__v96Test.tourStepCount());
  const waitSteps = await page.evaluate(() => window.__v96Test.waitSteps());
  ok('1.1 the guide opens on the first step', (await step(page)) === 0, 'step index ' + (await step(page)));
  ok('1.2 the shipped guide has steps that wait for a real tap', waitSteps.length >= 1, JSON.stringify(waitSteps));

  // THE CLASS ASSERTION. Walk the guide from the top, and at every wait step require the forward
  // button. Driving it forward rather than setting the index by hand, so the step the user would
  // actually be looking at is the one measured.
  const missing = [];
  const tooSmall = [];
  let guard = 0;
  while ((await step(page)) !== null && guard++ < total + 4) {
    const i = await step(page);
    if (waitSteps.includes(i)) {
      const next = page.locator('[data-tour-next]');
      if (!(await next.count()) || !(await next.first().isVisible().catch(() => false))) { missing.push(i); }
      else {
        const hh = await minH(page, '[data-tour-next]');
        if (hh < 44) tooSmall.push(i + ':' + hh + 'px');
      }
    }
    // Advance by whatever the step offers, exactly as a person would.
    const next = page.locator('[data-tour-next]').first();
    const named = page.locator('#tour-card button:has-text("Show me"), #tour-card button:has-text("Next"), #tour-card button:has-text("Finish")').first();
    if (await next.count() && await next.isVisible().catch(() => false)) await next.click();
    else if (await named.count() && await named.isVisible().catch(() => false)) await named.click();
    else break;
    await page.waitForTimeout(260);
  }
  ok('1.3 EVERY wait-for-a-tap step offers the forward button', missing.length === 0, 'steps without one: ' + JSON.stringify(missing));
  ok('1.4 the forward button clears the 44px touch floor on every such step', tooSmall.length === 0, JSON.stringify(tooSmall));
  ok('1.5 walking it with that button alone reaches the end', (await step(page)) === null, 'left on step ' + (await step(page)));
  await ctx.close();
}
{
  const { ctx, page } = await open({ meds: [], tourDone: false });
  { const sm = page.locator('#tour-card button:has-text("Show me")').first();
    if (await sm.count()) { await sm.click(); await page.waitForTimeout(300); } }
  const at = await step(page);
  ok('1.6 the step Celine reported is reached', at === 1, 'step index ' + at);
  ok('1.7 that step carries the forward button', (await page.locator('[data-tour-next]').count()) === 1);

  // THE AMBIGUITY, which is half the defect: the old banner put an 11.5px underlined "Skip this
  // step" a few pixels from a bold "Skip" that ended the whole guide. Same word, opposite results.
  const labels = await page.evaluate(() => [...document.querySelectorAll('#tour-banner button')].map(x => x.textContent.trim()));
  ok('1.8 no control in the banner is labelled bare "Skip"', !labels.includes('Skip'), JSON.stringify(labels));
  ok('1.9 the 11.5px underlined "Skip this step" link is gone', !labels.includes('Skip this step'), JSON.stringify(labels));
  ok('1.10 the whole-guide escape is still there, named differently', labels.includes('Skip guide'), JSON.stringify(labels));
  const nextLoc = page.locator('[data-tour-next]').first();
  const nextName = (await nextLoc.count()) ? ((await nextLoc.textContent()) || '').trim() : '';
  ok('1.11 the forward control and the escape do not share a label', !!nextName && nextName !== 'Skip guide', JSON.stringify(nextName));

  // AND THE ORIGINAL PATH MUST NOT REGRESS. Tapping the real tab is still how the guide is meant
  // to be driven; the button is the way out for someone who cannot find it.
  await gotoTab(page, 'Meds');
  await page.waitForTimeout(450);
  ok('1.12 tapping the real Meds tab still advances the guide', (await step(page)) === 2, 'step index ' + (await step(page)));
  ok('1.12b and the step it lands on has something to highlight on an EMPTY Meds screen',
    (await page.locator('[data-tour="meds-add"]').count()) === 1,
    'this is the brand-new-user path: no medications, step 3 points at the Add control');
  await ctx.close();
}
{
  const { ctx, page } = await open({ meds: [], tourDone: false });
  { const sm = page.locator('#tour-card button:has-text("Show me")').first();
    if (await sm.count()) { await sm.click(); await page.waitForTimeout(300); } }
  const before = await step(page);
  await page.locator('[data-tour-next]').first().click();
  await page.waitForTimeout(350);
  ok('1.13 the forward button advances exactly one step', (await step(page)) === before + 1, before + ' -> ' + (await step(page)));
  await ctx.close();
}

// ---- THE AUDIT'S BLOCK 1: THE BUTTON MUST NOT WALK SOMEBODY INTO INSTRUCTIONS THAT CANNOT BE
// ---- FOLLOWED, AND MUST NOT THEN CONGRATULATE THEM ON SOMETHING THAT DID NOT HAPPEN.
//
// The first build of this release added the forward button and nothing else: advanceTour() only
// increments the step. So three taps from the start reached "Tap Add to create your first
// medication" with no Add on screen, then "Fill out the form" with no form, then -- with an empty
// medication list -- "Nice work! Your first medication is in."
//
// Checks 1.3 and 1.5 walk that exact path and did not see it, because they only ask whether the
// button EXISTS and whether the walk TERMINATES. A guide can satisfy both while lying.
{
  const { ctx, page } = await open({ meds: [], tourDone: false });
  { const sm = page.locator('#tour-card button:has-text("Show me")').first();
    if (await sm.count()) { await sm.click(); await page.waitForTimeout(300); } }
  const n1 = page.locator('[data-tour-next]').first();
  if (await n1.count()) { await n1.click(); await page.waitForTimeout(500); }
  // `!== false` FAILED OPEN: delete the hook and the expression is null, which is not false, so
  // the check passed with nothing measured. It requires the hook AND the answer now.
  const viewNow = await page.evaluate(() => (window.__v96Test && window.__v96Test.view) ? window.__v96Test.view() : null);
  ok('1.14 Next on "tap Meds" actually goes to Meds', viewNow === 'meds',
    'view is ' + JSON.stringify(viewNow) + ' - the instruction the step gave must be what the button does');
  ok('1.14b and the step it lands on can be followed', (await page.locator('[data-tour="meds-add"]').count()) === 1,
    'step says "tap Add"; Add must be on screen');
  const n2 = page.locator('[data-tour-next]').first();
  if (await n2.count()) { await n2.click(); await page.waitForTimeout(500); }
  ok('1.15 Next on "tap Add" actually opens the medication editor', (await page.locator('[data-tour="med-editor"]').count()) === 1);
  await ctx.close();
}
{
  // THE SENTENCE ITSELF, on the path that reaches it with nothing added.
  const { ctx, page } = await open({ meds: [], tourDone: false });
  { const sm = page.locator('#tour-card button:has-text("Show me")').first();
    if (await sm.count()) { await sm.click(); await page.waitForTimeout(300); } }
  const seen = [];
  let guard = 0;
  while ((await step(page)) !== null && guard++ < 14) {
    seen.push(await page.evaluate(() => {
      const b = document.getElementById('tour-banner'), c = document.getElementById('tour-card');
      return ((b && b.innerText) || '') + ' ' + ((c && c.innerText) || '');
    }));
    const next = page.locator('[data-tour-next]').first();
    const named = page.locator('#tour-card button:has-text("Next"), #tour-card button:has-text("Finish")').first();
    if (await next.count() && await next.isVisible().catch(() => false)) await next.click();
    else if (await named.count() && await named.isVisible().catch(() => false)) await named.click();
    else break;
    await page.waitForTimeout(280);
  }
  const all = seen.join(' \n ');
  const medCount = await page.evaluate(() => (window.__v96Test.medCount ? window.__v96Test.medCount() : -1));
  ok('1.16 no medication was added by walking with the button alone', medCount === 0, 'meds: ' + medCount);
  ok('1.17 AND THE GUIDE NEVER SAYS ONE WAS', !/first medication is in/i.test(all),
    'the guide claimed a medication exists on a run that added none');
  ok('1.17b nor congratulates them for it', !/Nice work/i.test(all), 'same sentence, its title');
  ok('1.17c nor says one was saved, which is how the BANNER words it',
    !/Medication saved/i.test(all),
    'the banner and the card word this claim differently and the banner is what renders here');
  await ctx.close();
}
{
  // THE POSITIVE CASE, so 1.17 is not passing because the branch is simply never true. A
  // conditional that is always false satisfies every check about what it must not say.
  const { ctx, page } = await open({ meds: ONE_MED, tourDone: false });
  await page.evaluate(() => window.__v96Test.setStep(4));
  await page.waitForTimeout(350);
  const words = await page.evaluate(() => {
    const b = document.getElementById('tour-banner'), c = document.getElementById('tour-card');
    return ((b && b.innerText) || '') + ' ' + ((c && c.innerText) || '');
  });
  ok('1.18 with a medication actually saved, the guide DOES say so', /Nice work|first medication is in|Medication saved/i.test(words),
    'otherwise 1.17 passes on a branch that can never fire: ' + words.slice(0, 120));
  await ctx.close();
}
{
  // THE AUDIT'S BLOCK 3 -- WCAG 2.5.3 "Label in Name". The accessible name must CONTAIN the
  // visible label, or voice control cannot activate the control by what it says. It read
  // "Skip the rest of the guide" over a button saying "Skip guide". The same edit also un-broke
  // test/v84-whatsnew.mjs, which resolves that control by its visible name and found zero.
  const { ctx, page } = await open({ meds: [], tourDone: false });
  { const sm = page.locator('#tour-card button:has-text("Show me")').first();
    if (await sm.count()) { await sm.click(); await page.waitForTimeout(300); } }
  const names = await page.evaluate(() => [...document.querySelectorAll('#tour-banner button')].map(b => ({
    visible: (b.textContent || '').trim(), accessible: (b.getAttribute('aria-label') || b.textContent || '').trim() })));
  const bad = names.filter(n => n.visible && !n.accessible.toLowerCase().includes(n.visible.toLowerCase()));
  ok('1.19 every banner control\u2019s accessible name contains its visible label (WCAG 2.5.3)',
    bad.length === 0, JSON.stringify(bad));
  await ctx.close();
}

// ---- 2. THE MEDS EMPTY STATE -----------------------------------------------------------------
console.log('\n2. The Meds tab tells a new user what to do');
{
  const { ctx, page } = await open({ meds: [] });
  await gotoTab(page, 'Meds');
  await page.waitForTimeout(600);
  ok('2.1 with no medications the Meds tab has an empty state', (await page.locator('[data-meds-empty]').count()) === 1);
  const h = await minH(page, '[data-meds-empty] button');
  ok('2.2 its button clears the 44px touch floor', h >= 44, h + 'px');
  // ONE Add control on an empty screen, not two. The first build of this release left the corner
  // "+ Add" in place beside the empty state's "+ Add your first medication": two solid-orange
  // buttons an inch apart doing the same thing, which the 320px screenshot showed and no numeric
  // check could.
  ok('2.8 exactly one control carries the guide\u2019s Add target', (await page.locator('[data-tour="meds-add"]').count()) === 1,
    String(await page.locator('[data-tour="meds-add"]').count()));
  // AND THAT CONTROL IS THE BIG ONE. The guide's step 3 highlights whatever carries this hook, and
  // on a brand-new phone that is this screen. Highlighting a 12.5px corner button when a
  // full-width one is on the same screen is the worse of the two.
  ok('2.9 and it is the empty state\u2019s own button', (await page.locator('[data-meds-empty] [data-tour="meds-add"]').count()) === 1);
  // "Review, add, edit, or remove the active medication list ... dose history stays intact" is
  // false in every clause on a screen with no medications and no history. The v72 audit's finding
  // about a notice printed over nothing, which this file already carries twice.
  ok('2.10 the screen does not describe managing a list that does not exist',
    (await page.locator('[data-meds-blurb]').count()) === 0);
  const emptyBtn = page.locator('[data-meds-empty] button').first();
  if (await emptyBtn.count()) { await emptyBtn.click(); await page.waitForTimeout(450); }
  ok('2.3 its button opens the medication editor', (await page.locator('[data-tour="med-editor"]').count()) === 1);
  ok('2.4 the empty state steps aside once the editor is open', (await page.locator('[data-meds-empty]').count()) === 0);
  await ctx.close();
}
{
  const { ctx, page } = await open({ meds: ONE_MED });
  await gotoTab(page, 'Meds');
  await page.waitForTimeout(600);
  ok('2.5 with a medication there is no empty state', (await page.locator('[data-meds-empty]').count()) === 0);
  ok('2.5b and the description comes back, because now it is true', (await page.locator('[data-meds-blurb]').count()) === 1);
  ok('2.5c with the Add target still unambiguous', (await page.locator('[data-tour="meds-add"]').count()) === 1,
    String(await page.locator('[data-tour="meds-add"]').count()));
  await ctx.close();
}
{
  // Empty ONLY because everything was removed. That screen carries "Removed medications", so it is
  // not bare and "No medications yet" would be false on it -- the v72 audit's finding about a
  // heading printed over nothing, in the other direction.
  const { ctx, page } = await open({ meds: [], archived: { bp1: { id: 'bp1', name: 'Blood pressure dose', removedAt: FROZEN - 86400000, config: null } } });
  await gotoTab(page, 'Meds');
  await page.waitForTimeout(600);
  const arch = await page.locator('[data-archived-meds]').count();
  ok('2.6 a removed medication puts the Removed section on screen', arch === 1);
  ok('2.7 and the empty state stays away, because the screen is not bare', (await page.locator('[data-meds-empty]').count()) === 0);
  await ctx.close();
}

// ---- 3. NOTIFICATIONS, AND THE HELP TEXT THAT DESCRIBES THEM ---------------------------------
console.log('\n3. Blocked notifications have a way out, and Help names it correctly');
{
  const { ctx, page } = await open({ perm: 'denied' });
  await settings(page);
  ok('3.1 the blocked state offers a control at all', (await page.locator('[data-notif-recheck]').count()) === 1);
  const h = await minH(page, '[data-notif-recheck]');
  ok('3.2 it clears the 44px touch floor', h >= 44, h + 'px');
  ok('3.3 nothing claims success yet', (await page.locator('[data-notif-recheck-result]').count()) === 0);
  const recheck = page.locator('[data-notif-recheck]');
  if (await recheck.count()) { await recheck.click(); await page.waitForTimeout(300); }
  ok('3.4 tapping it while still blocked says so rather than looking dead', (await page.locator('[data-notif-recheck-result]').count()) === 1);

  // THE PATH THE CONTROL EXISTS FOR: they allowed it in site settings, and the app has to notice.
  await page.evaluate(() => { window.__perm = 'granted'; });
  if (await recheck.count()) { await recheck.click(); await page.waitForTimeout(350); }
  ok('3.5 once the browser allows it, the control is replaced by the settled state',
    (await page.locator('[data-notif-recheck]').count()) === 0);
  const txt = await page.evaluate(() => document.getElementById('root').innerText);
  ok('3.6 and the screen says notifications are on', /Notifications are on/.test(txt));
  await ctx.close();
}
{
  // The recheck belongs to the BLOCKED state only. On 'default' the app can still ask properly,
  // and offering "Check again" there would be a control for a question nobody has answered.
  const { ctx, page } = await open({ perm: 'default' });
  await settings(page);
  ok('3.7 before the browser is asked, the app offers to ask', (await page.locator('button:has-text("Turn on notifications")').count()) >= 1);
  ok('3.8 and does not offer the blocked-state recheck', (await page.locator('[data-notif-recheck]').count()) === 0);
  await ctx.close();
}
{
  // THE COPY AND THE CONTROL, READ TOGETHER. This is the defect: Help said to tap "Try again",
  // which exists only in the native status card, while the browser -- where every tester is --
  // had no control at all. Reading either side alone cannot see the disagreement.
  const { ctx, page } = await open({ perm: 'denied' });
  const faq = await page.evaluate(() => {
    const e = (window.__v86Test && window.__v86Test.helpEntries) ? window.__v86Test.helpEntries() : null;
    return e || null;
  });
  await settings(page);
  const btnText = (await page.locator('[data-notif-recheck]').first().textContent()).trim();
  const src = await page.evaluate(() => document.documentElement.outerHTML);
  const remBlocked = src.slice(src.indexOf('id: "rem-blocked"'));
  const entry = remBlocked.slice(0, remBlocked.indexOf('},') + 1);
  ok('3.9 the blocked-notifications Help entry was found', entry.includes('rem-blocked') && entry.length > 200, entry.length + ' chars');
  ok('3.10 Help names the control the browser actually has, by the same words', entry.includes(btnText), 'button says "' + btnText + '"');
  ok('3.11 Help no longer tells a browser user to tap a native-only button',
    !/In a web browser:[^"]*Try again/.test(entry), 'browser step still names Try again');
  ok('3.12 Help still covers the installed app, which does have that button', /installed app/.test(entry));
  // The "still blocked" line is module-level state. Its words are true whenever it renders -- that
  // branch only exists while permission is denied -- but it reappearing with no tap reads as a
  // reply to a question nobody just asked.
  const rc2 = page.locator('[data-notif-recheck]');
  if (await rc2.count()) { await rc2.click(); await page.waitForTimeout(250); }
  ok('3.13 tapping it leaves a result', (await page.locator('[data-notif-recheck-result]').count()) === 1);
  await gotoTab(page, 'Home');
  await page.waitForTimeout(350);
  await settings(page);
  ok('3.14 and that result does not survive leaving the screen and coming back',
    (await page.locator('[data-notif-recheck-result]').count()) === 0);
  await ctx.close();
}
{
  // The blurb describes the ACTIVE list, so a screen whose medications have all been archived is
  // one more place its every clause is false. Same defect as the empty screen, one state over.
  const { ctx, page } = await open({ meds: [], archived: { bp1: { id: 'bp1', name: 'Blood pressure dose', removedAt: FROZEN - 86400000, config: null } } });
  await gotoTab(page, 'Meds');
  await page.waitForTimeout(600);
  ok('2.11 a fully archived list does not get the active-list description either',
    (await page.locator('[data-meds-blurb]').count()) === 0);
  ok('2.12 and the Add target is still unambiguous there', (await page.locator('[data-tour="meds-add"]').count()) === 1,
    String(await page.locator('[data-tour="meds-add"]').count()));
  await ctx.close();
}

// ---- THE AUDIT'S BLOCK 4: HELP MUST NAME CONTROLS THAT EXIST -- FOR THE WHOLE CLASS ----------
//
// Check 3.10 ties ONE Help entry to ONE button. The defect was never one entry: the release that
// fixed Help for naming a notifications button the reader's build does not have shipped with the
// Help entry for THE GUIDE still telling people to tap "Skip this step", a control the same
// release deleted, and to read a line at the bottom of a banner the same release moved to the top.
//
// So this reads every control the guide's Help entries name in bold and requires each to be a
// control the guide actually renders. It collects the real labels by DRIVING the guide -- banner
// and expanded card, on a step that waits and on one that does not -- rather than by matching
// source text, because matching source text proves a string exists somewhere, not that it is a
// button a person can find.
{
  const { ctx, page } = await open({ meds: [], tourDone: false });
  const labels = new Set();
  const collect = async () => {
    for (const l of await page.evaluate(() => [...document.querySelectorAll('#tour-banner button, #tour-card button')].map(b => (b.textContent || '').trim())))
      if (l) labels.add(l);
  };
  await collect();                                                   // step 1, the card
  { const sm = page.locator('#tour-card button:has-text("Show me")').first();
    if (await sm.count()) { await sm.click(); await page.waitForTimeout(300); } }
  await collect();                                                   // step 2, the banner
  const bannerText = await page.evaluate(() => (document.getElementById('tour-banner') || {}).innerText || '');
  await page.locator('#tour-banner button:has-text("More")').first().click();
  await page.waitForTimeout(300);
  const cardText = await page.evaluate(() => (document.getElementById('tour-card') || {}).innerText || '');
  await collect();                                                   // step 2, expanded card

  // Names the guide's Help entries may use that are NOT guide controls, each with a reason.
  // Named here are the things the guide's Help may mention that are not BUTTONS on the guide.
  // Every one of them still has to be text a person can actually see somewhere -- checked below.
  // Things the guide's Help may mention that are not BUTTONS on the guide -- each named with the
  // ONE SURFACE it has to appear on.
  //
  // A pooled blob of every screen's text was not good enough and a mutant proved it: renaming the
  // banner's own "GUIDE" label left this green, because Settings carries a heading reading
  // "HOW-TO GUIDE" and the pooled text therefore still contained "guide". That is the substring
  // trap this repo has now been caught by three times -- confirmRemove inside confirmRemovePara
  // in v95, and twice here. Word boundaries would not have saved it: "guide" is a whole word
  // inside "how-to guide". Naming the surface is also the more honest claim.
  // Each exemption: the surface it must appear on, and -- where the FAQ's word is too generic to
  // search for on its own -- the exact text that proves it.
  //
  // THE SUBSTRING TRAP BIT THIS CHECK THREE TIMES, each time one layer narrower. First the whole
  // app's source contained "How-to guide" because the FAQ naming it is in the source. Then the
  // pooled screen text contained "guide" because Settings has a heading reading "HOW-TO GUIDE".
  // Then the BANNER's own text contained "guide" because one of its buttons is "Skip guide" --
  // so renaming the banner's label still left this green. Matching a word inside other words
  // proves nothing; the banner's label renders as "GUIDE ·" and that is what is checked.
  const NOT_A_GUIDE_CONTROL = {
    'Settings':                { where: 'drawer' },              // a destination in the menu
    'Replay the walkthrough':  { where: 'settings' },            // a Settings control
    'How-to guide':            { where: 'settings' },            // the Settings section holding it
    'GUIDE':                   { where: 'banner', text: 'GUIDE \u00b7' },  // the banner's own label
    'Got it':                  { where: 'card' }                 // the expanded card's way back
  };
  const src = await page.evaluate(() => document.documentElement.outerHTML);
  const tourEntries = [...src.matchAll(/\{ id: "(tour-[a-z0-9-]+)"[\s\S]*?\n/g)];
  const tourIds = tourEntries.map(m => m[1]);
  // NAMED, not counted. These are the guide's Help entries as they stand; if one is renamed or
  // removed, that is a deliberate act and this check should be updated in the same commit rather
  // than quietly passing on whatever is left.
  const EXPECTED_TOUR_IDS = ['tour-blocking', 'tour-replay', 'tour-stuck'];
  const missingIds = EXPECTED_TOUR_IDS.filter(id => !tourIds.includes(id));
  ok('4.0 every guide Help entry this check knows about is still there',
    missingIds.length === 0, 'missing: ' + JSON.stringify(missingIds) + ' | found: ' + JSON.stringify(tourIds));
  const named = new Set();
  for (const e of tourEntries) for (const m of e[0].matchAll(/\*\*([^*]+)\*\*/g)) named.add(m[1].trim());
  ok('4.0b and they name controls to check', named.size >= 1, JSON.stringify([...named]));
  const ghosts = [...named].filter(n => !labels.has(n) && !(n in NOT_A_GUIDE_CONTROL));
  ok('4.0c EVERY control the guide\u2019s Help names is one the guide really shows',
    ghosts.length === 0,
    'named but not on the guide: ' + JSON.stringify(ghosts) + ' | real labels: ' + JSON.stringify([...labels]));
  // ANTI-ROT, the half that keeps the allowlist honest -- AND THE FIRST VERSION OF IT WAS
  // CIRCULAR, which the corpus caught and no amount of reading would have.
  //
  // It asked whether each excused name appears in the page SOURCE. The page source contains the
  // Help entry that names it. So "How-to guide" was present because the FAQ mentioning it was
  // present: the check confirmed itself. Mutant 25 renames the real Settings heading to
  // "Walkthrough" and the check stayed green over a genuinely dead exemption -- precisely the
  // failure this half exists to prevent, inside the half that exists to prevent it.
  //
  // It reads RENDERED SCREENS now. A name is excused only if a person can actually find it: in
  // the menu drawer, or on the Settings screen the guide's Help sends them to.
  await endGuide(page);
  await page.locator('[data-tour="menu-btn"]').click();
  await page.waitForTimeout(350);
  const drawerText = await page.evaluate(() => (document.getElementById('app-drawer') || {}).innerText || '');
  await page.locator('#app-drawer button:has-text("Settings")').first().click();
  await page.waitForTimeout(600);
  const settingsText = await page.evaluate(() => document.getElementById('root').innerText);
  // CASE-INSENSITIVE, because secLabel renders a section heading in capitals: the Settings screen
  // says "HOW-TO GUIDE" where the Help entry writes "How-to guide". Comparing exactly made this
  // check fail on a healthy build, which is the other way for a check to be useless.
  const surfaces = { banner: bannerText, card: cardText, drawer: drawerText, settings: settingsText };
  // 'GUIDE' USED TO BE EXCLUDED BY HAND HERE, and it was the one exemption naming text the guide
  // itself renders -- so renaming the banner's label made the Help entry's first step false with
  // this check still green. A dead exemption, inside the half written to catch dead exemptions.
  // The banner's text joins the reachable set instead, so every exemption is checked the same way.
  const deadExemptions = Object.entries(NOT_A_GUIDE_CONTROL)
    .filter(([n, spec]) => !(surfaces[spec.where] || '').toLowerCase().includes((spec.text || n).toLowerCase()))
    .map(([n, spec]) => n + ' (expected "' + (spec.text || n) + '" on the ' + spec.where + ')');
  ok('4.0d and nothing is excused that a person can no longer find on a real screen',
    deadExemptions.length === 0,
    'excused but not rendered where it should be: ' + JSON.stringify(deadExemptions));
  await ctx.close();
}

// ---- 4. THE TWO THAT DID NOT REPRODUCE, PINNED SO THEY CANNOT START --------------------------
console.log('\n4. The side menu and the menu button: measured, not assumed');
for (const width of [320, 360, 390]) {
  const { ctx, page } = await open({ width });
  await page.locator('[data-tour="menu-btn"]').click();
  await page.waitForTimeout(600);   // past the 260ms drawerIn slide
  const m = await page.evaluate(() => {
    const d = document.getElementById('app-drawer');
    if (!d) return null;
    const r = d.getBoundingClientRect();
    return { left: Math.round(r.left), width: Math.round(r.width), vw: window.innerWidth,
      bodyScrollW: document.body.scrollWidth, docW: document.documentElement.clientWidth };
  });
  ok('4.1@' + width + ' the drawer sits flush to the left edge once settled', m && m.left === 0, JSON.stringify(m));
  ok('4.2@' + width + ' the drawer fits on the screen', m && m.width <= m.vw, JSON.stringify(m));
  ok('4.3@' + width + ' opening it causes no sideways page scroll', m && m.bodyScrollW <= m.docW + 1, JSON.stringify(m));
  await ctx.close();
}
{
  const { ctx, page } = await open({});
  const a = await page.evaluate(() => {
    const el = document.querySelector('[data-tour="menu-btn"]');
    const svg = el && el.querySelector('svg');
    return { label: el && el.getAttribute('aria-label'), text: el && el.innerText.trim(),
      iconHidden: !!(svg && svg.getAttribute('aria-hidden') === 'true') };
  });
  ok('4.4 the menu button has an accessible name', !!(a.label && a.label.trim().length), JSON.stringify(a));
  ok('4.5 its icon is hidden from screen readers, so the name is announced once', a.iconHidden, JSON.stringify(a));
  ok('4.6 it has no visible text to double up on that name', a.text === '', JSON.stringify(a));
  await ctx.close();
}

await b.close();
if (server) server.close();
console.log('');
console.log(checks + ' checks: ' + (checks - fails.length) + ' passed, ' + fails.length + ' failed');
if (fails.length) { console.log('\nFAILURES:'); fails.forEach(f => console.log('  - ' + f)); }
process.removeAllListeners('uncaughtException');
process.removeAllListeners('unhandledRejection');
process.exit(fails.length ? 1 : 0);
