// Generates demo/index.html from the real index.html, for Aaron's gala preview.
//
// WHY A GENERATOR AND NOT A COPY. A hand-copied demo drifts from the app the moment the app moves,
// and then the thing shown to strangers at a gala is a version nobody is testing. This reads the
// live index.html and applies a small set of EXACTLY-ANCHORED patches. Every anchor is asserted, so
// if the app changes shape the build FAILS LOUDLY instead of silently producing a half-patched demo.
//
// WHY THE DEMO TOUCHES NO PERSISTENT STORAGE AT ALL. Every GitHub Pages URL on this account shares
// one browser origin (arnjnnngs.github.io), and localStorage is scoped per ORIGIN, not per folder.
// A demo at /chemowell-app-beta/demo/ therefore reads and writes the SAME storage as the live beta
// at /chemowell-app-beta/ -- so a demo that merely seeded its own sample data would overwrite
// Aaron's own test data on his own phone. The fix is not a cleverer key prefix; it is to make the
// demo incapable of reaching persistent storage: patch 1 shadows `localStorage` with an in-memory
// Map for the whole module. Nothing the demo does can be read or written by the real app, in either
// direction, and a reload starts from the clean sample for free because nothing was ever saved.
//
// Run: node tools/build-demo.mjs
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';

const SRC = path.join(process.cwd(), 'index.html');
const OUT_DIR = path.join(process.cwd(), 'demo');
// `--out <path>` writes the build somewhere else. This exists so a drift CHECK can rebuild and
// compare WITHOUT overwriting the shipped artifact: check 4e used to rebuild over demo/index.html
// mid-suite-run, which (a) made every mutant differ from "a fresh build" and so scored all 20
// CAUGHT by construction -- the falsification gate became a tautology that could never report
// SURVIVED -- (b) erased mutants before the read-side checks in section 5 could see them, and
// (c) meant running a test silently modified a tracked, shipped file and turned its own red check
// green on the second run.
const outArgIdx = process.argv.indexOf('--out');
const OUT = outArgIdx !== -1 && process.argv[outArgIdx + 1]
  ? path.resolve(process.argv[outArgIdx + 1])
  : path.join(OUT_DIR, 'index.html');

let src = fs.readFileSync(SRC, 'utf8');
const APP_VERSION = (src.match(/const APP_VERSION = '([^']+)'/) || [, ''])[1];
if (!APP_VERSION) throw new Error('could not read APP_VERSION from index.html');
// The demo renames the version (patch 5). Anything seeded that is COMPARED against APP_VERSION has
// to use the renamed one -- seeding the source version made the app treat the demo as an unseen
// release and put the What's New modal in front of every visitor. test/demo-isolation.mjs caught it.
const DEMO_VERSION = APP_VERSION + '-demo';

const patches = [];
const patch = (name, find, replace) => patches.push({ name, find, replace });

// ---------------------------------------------------------------------------
// 1. The in-memory storage shim, plus the sample the demo opens with.
//
// `const localStorage` at module top-level SHADOWS the global for every line of this module, and
// every one of the app's ~50 storage touches is inside this single <script type="module">. So this
// is total: there is no path from the demo to the real localStorage. It is deliberately NOT
// `window.localStorage = ...` -- patching a global would leak to anything else on the page.
//
// The sample is built relative to Date.now() rather than from fixed timestamps, because a preview
// whose newest entry is three weeks old looks broken to someone picking up a phone at a gala.
// ---------------------------------------------------------------------------
const SHIM = `
// ===================== DEMO BUILD -- GENERATED, DO NOT EDIT BY HAND =====================
// Generated from index.html by tools/build-demo.mjs. Edit the app or the generator, never this.
//
// This build is a PREVIEW for visitors. It writes NOTHING to this device. \`localStorage\` below is
// an in-memory Map that lives only as long as the tab, so (a) nothing a visitor types is kept, and
// (b) this page cannot see or damage anything the real ChemoWell beta stored on the same origin --
// which matters, because every arnjnnngs.github.io URL shares one origin and therefore one
// localStorage. Reloading returns to the clean sample because nothing was ever saved.
const DEMO_MODE = true;
const DEMO_WAITLIST_URL = 'https://card.apexdigitalprecision.com/#chemowell-waitlist';
const __demoMem = new Map();
const localStorage = {
  getItem: (k) => (__demoMem.has(String(k)) ? __demoMem.get(String(k)) : null),
  setItem: (k, v) => { __demoMem.set(String(k), String(v)); },
  removeItem: (k) => { __demoMem.delete(String(k)); },
  clear: () => { __demoMem.clear(); },
  key: (i) => { const ks = Array.from(__demoMem.keys()); return (i >= 0 && i < ks.length) ? ks[i] : null; },
  get length() { return __demoMem.size; }
};
// sessionStorage too. The app only keeps the last-open tab there, which is harmless -- but "this
// page writes nothing to your device" has to be literally true to be worth printing on a banner,
// and shadowing it also means a reload lands on Home with the clean sample rather than wherever
// the previous visitor left off.
const __demoSessionMem = new Map();
const sessionStorage = {
  getItem: (k) => (__demoSessionMem.has(String(k)) ? __demoSessionMem.get(String(k)) : null),
  setItem: (k, v) => { __demoSessionMem.set(String(k), String(v)); },
  removeItem: (k) => { __demoSessionMem.delete(String(k)); },
  clear: () => { __demoSessionMem.clear(); },
  key: (i) => { const ks = Array.from(__demoSessionMem.keys()); return (i >= 0 && i < ks.length) ? ks[i] : null; },
  get length() { return __demoSessionMem.size; }
};

// A SINGLE HANDLE FOR THE BEHAVIOURAL READ CHECK (R4-5). Everything protecting the read side was a
// grep until audit round 4 wrote a mutant that reached real storage through one of the window's own
// aliases, and it survived all 72 checks. The generator now refuses that SHAPE at build time --
// including in prose, which is why this comment does not spell the alias out -- but a grep is
// still a grep. test/demo-isolation.mjs 5.5 plants a value in the REAL storage under a key the demo
// has never seeded and then calls this, which resolves localStorage in MODULE scope exactly as
// every one of the app's own ~50 call sites does. A shim that falls back to the real storage by any
// route returns the planted value; a shim that shadows returns null. It exposes nothing a visitor
// could not already read -- the in-memory sample is on the screen in front of them.
window.__demoShimRead = (k) => localStorage.getItem(k);
window.__demoShimKeys = () => [...__demoMem.keys()];
// The tour's own step table, so a check can hold the rendered words to the rendered control rather
// than re-deriving either (R5-3: step 5 named two symptoms the picker does not offer). Declared
// here and reading TOUR_STEPS, which is defined further down the same module -- fine, because
// nothing calls this until the module has finished evaluating.
window.__demoTourSteps = () => TOUR_STEPS.map((s) => ({ title: s.title, text: s.text }));

// ---- the sample this preview opens with --------------------------------------------------------
// Generic, obviously-fake, and demo-prefixed on every id. The app still carries id-keyed branches
// written for one specific person's care plan (med.id === 'dexamethasone', .id === 'tylenol'); a
// demo- id matches neither, and this page is shown to strangers.
// CORRECTION: this comment used to cite RESERVED_LEGACY_MED_IDS as "the thirteen reserved ids".
// That fence was REMOVED in app-v78 and has ZERO occurrences in app-v96 -- checked, not assumed.
// A note describing a guard that no longer exists is how this project has twice sent real work at
// a solved problem; demo-prefixing is still right, but it is belt with no braces behind it.
(function seedDemo() {
  const DAY = 86400000;
  const now = Date.now();
  const d0 = new Date(now); d0.setHours(0, 0, 0, 0);
  const midnight = d0.getTime();
  const at = (dayOffset, hour, min) => midnight + dayOffset * DAY + hour * 3600000 + (min || 0) * 60000;
  const put = (k, v) => __demoMem.set(k, JSON.stringify(v));
  const P = 'chemowell-app-p-demo1-';

  put('chemowell-app-profiles-v1', { list: [{ id: 'demo1', name: 'Sample Patient (Demo)', createdAt: now - 30 * DAY }], activeId: 'demo1' });
  put('chemowell-app-license-v1', { tier: 'free' });
  __demoMem.set('chemowell-app-install-id-v1', 'demo-install');
  // Marking the release as already seen keeps the What's New modal off a visitor's first screen.
  __demoMem.set('chemowell-app-seen-version', ${JSON.stringify(DEMO_VERSION)});

  put(P + 'prefs-v1', {
    patientName: 'Sample Patient (Demo)', onboarded: true, tourDone: false,
    treatmentType: 'chemo', sex: 'other', tempUnit: 'Fahrenheit', weightUnit: 'lbs',
    browserNoticeSeen: true
  });

  const meds = [
    { id: 'demo-nausea', name: 'Ondansetron', sub: 'Nausea', quickLog: true, gapH: 8,
      doses: [{ label: '8 mg', mg: 8 }] },
    { id: 'demo-acid', name: 'Pantoprazole', sub: 'Stomach acid', alerts: true, quickLog: true,
      doses: [{ label: '40 mg', mg: 40 }],
      windows: [{ start: 7, end: 11, name: 'Morning' }, { start: 18, end: 22, name: 'Evening' }] },
    { id: 'demo-pain', name: 'Acetaminophen', sub: 'Pain and fever', quickLog: true, gapH: 6,
      ceiling: true, ceilingMax: 3000, ceilingUnit: 'mg',
      doses: [{ label: '500 mg', mg: 500 }, { label: '1,000 mg', mg: 1000 }] },
    { id: 'demo-bowel', name: 'Senna', sub: 'Constipation', alerts: true, quickLog: true,
      doses: [{ label: '1 tablet', pills: 1 }],
      windows: [{ start: 19, end: 23, name: 'Evening' }] },
    // Deliberately NOT a paused medication. One was here, and it put "Still pausing Loperamide?"
    // at the top of Home -- the first thing a visitor sees was a prompt about an edge case rather
    // than the app doing its job. Caught by looking at a screenshot, not by any check.
    { id: 'demo-bowel2', name: 'Loperamide', sub: 'Diarrhea', quickLog: true, gapH: 8,
      doses: [{ label: '2 mg', mg: 2 }] }
  ];
  put(P + 'med-v1', { version: 2, archivedMeds: {}, meds: meds });

  // Ten days of plausible history, so History, Reports and every chart have something real to draw.
  const entries = [];
  let n = 0;
  const add = (e) => { entries.push({ id: 'demo-e' + (++n), ...e }); };
  for (let d = -10; d <= 0; d++) {
    // the two scheduled medications, taken most days -- with a couple of genuine gaps, because a
    // sample with a perfect record shows none of what the app is actually for
    if (d !== -6) add({ medId: 'demo-acid', dose: '40 mg', mg: 40, ts: at(d, 8, 10 + (d % 5)) });
    if (d !== -3 && d !== 0) add({ medId: 'demo-acid', dose: '40 mg', mg: 40, ts: at(d, 19, 25) });
    if (d !== -7 && d !== 0) add({ medId: 'demo-bowel', dose: '1 tablet', pills: 1, ts: at(d, 20, 40) });
    // as-needed, on the days it was needed
    if (d % 3 === 0) add({ medId: 'demo-nausea', dose: '8 mg', mg: 8, ts: at(d, 11, 5) });
    if (d % 4 === 0) add({ medId: 'demo-pain', dose: '500 mg', mg: 500, ts: at(d, 14, 30) });
    // vitals
    // THE UNIT STRINGS ARE THE APP'S OWN ENUM, NOT AN ABBREVIATION. entryTempUnit/entryWeightUnit
    // compare against 'Celsius'/'Fahrenheit' and 'kg'/'lbs'; seeding 'F' and 'lb' matched neither,
    // so dispTemp/dispWeight CONVERTED every reading and Home showed "36.6 °F" and "76.2 lbs" --
    // arithmetically correct, clinically nonsense, and the kind of thing only a screenshot catches.
    if (d % 2 === 0) add({ medId: 'temp', temp: +(97.8 + (d % 3) * 0.4).toFixed(1), unit: 'Fahrenheit',
      dose: (97.8 + (d % 3) * 0.4).toFixed(1) + ' \\u00b0F', mg: 0, ts: at(d, 9, 0) });
    if (d % 3 === 0) add({ medId: 'weight', weight: +(168 - d * 0.3).toFixed(1), unit: 'lbs',
      dose: (168 - d * 0.3).toFixed(1) + ' lbs', mg: 0, ts: at(d, 7, 45) });
    if (d % 5 === 0) add({ medId: 'blood_pressure', sys: 118 + (d % 3), dia: 74 + (d % 2),
      dose: (118 + (d % 3)) + '/' + (74 + (d % 2)) + ' mmHg', mg: 0, ts: at(d, 9, 10) });
  }
  // SYMPTOMS MUST BE WRITTEN IN THE SHAPE THE APP READS, which the first version of this sample was
  // not, and audit round 4 caught it by rendering the screen the new tour navigates to. The old seed
  // used medId:'symptom' with a symptomId and a numeric severity. The app's own writer logSymptom()
  // produces medId:'symptom_<type>' with symptomType, and symptomEntries() filters on
  // medId.indexOf('symptom_') === 0 -- so the rows were invisible to the Symptoms screen, showed up
  // in History under the raw internal name "symptom", and were COUNTED AS DOSES in the day totals.
  // 'tiredness' is not a type either: the app's enum calls it 'fatigue'. And severity is a word
  // ('mild'/'moderate'/'severe') that only skin reactions carry, not a 1-10 number on everything.
  // The lesson is the one the 'F'/'lb' unit bug already taught: a seed that does not go through the
  // app's own writer has to match it field for field, and only rendering the screen proves it does.
  const symptom = (type, ts, note) => add({ medId: 'symptom_' + type, symptomType: type, ts,
    note: note || '', dose: null, mg: 0 });
  symptom('nausea', at(-1, 10, 30), 'Worse on an empty stomach. Settled after the anti-sickness tablet.');
  symptom('nausea', at(-4, 13, 15), '');
  symptom('fatigue', at(-2, 16, 0), 'Tiredness worst mid-afternoon.');
  symptom('headache', at(-5, 20, 10), '');
  add({ medId: 'chemo_date', dose: 'Treatment scheduled', mg: 0, ts: at(-7, 9, 0), loggedAt: now - 8 * DAY });
  // NOTHING IN THE SAMPLE MAY BE DATED IN THE FUTURE (auditor C6), the day must not look empty
  // either, and -- audit round 4 -- the fix for the first two must not make the day absurd.
  //
  // Today's rows sit at fixed clock hours (07:45 … 20:40), so a visitor opening the preview in the
  // morning saw entries stamped LATER today, with Home reading "just now" for them. Dropping those
  // rows was the first fix and it was worse: before 07:45 the day had nothing in it at all, and the
  // suite's own write-path check went blind because there was no count to move. Clamping them all
  // to one instant was the second, and round 4 measured what that looks like at 07:05 -- six rows
  // all reading 7:03 AM: three different medications, a temperature, a weight and a blood pressure,
  // every one in the same minute, with all three vital tiles saying "2m ago". Correct by the letter
  // of the rule and nonsense on the screen, in the exact case the comment claimed to have fixed.
  //
  // So spread them, keeping their original order, across what is left of today. The lower bound
  // stops the rows crossing midnight backwards into yesterday, and the hi - 1000 * late.length term
  // guarantees the window is wide enough that no two rows can land on the same millisecond.
  {
    const late = entries.filter(e => typeof e.ts === 'number' && e.ts > now - 60000).sort((a, b) => a.ts - b.ts);
    if (late.length) {
      const dayStart = new Date(now); dayStart.setHours(0, 0, 0, 0);
      const hi = now - 90000;
      const floor = dayStart.getTime() + 300000;
      // THE THIRD ATTEMPT AT THIS, and the previous two failed in the same place: the first dropped
      // the rows, the second stamped them all alike, and the spread that replaced it had a lower
      // bound that did not do what its comment claimed. Audit round 5 measured it just after
      // midnight: at 00:01 all six rows landed on YESTERDAY 11:59 PM, and from 00:03 to 00:07 all
      // six sat on a single minute -- round 4's screen exactly, reintroduced either side of
      // midnight. The arithmetic reason is simple: hi is 90 seconds before now, so before about
      // 00:06 there is no room left in the day at all, and squeezing six rows into what remains
      // either collapses them or pushes them onto yesterday.
      //
      // So ask first whether the day HAS room -- 90 seconds per row, which guarantees that no two
      // rows can land in the same minute -- and if it does not, drop the rows rather than force
      // them. An empty "today" at five past midnight is not a defect; it is what a real record
      // looks like at five past midnight. At an evening gala nothing is moved at all.
      if (hi - floor >= late.length * 90000) {
        const lo = Math.max(floor, hi - late.length * 660000);
        late.forEach((e, i) => { e.ts = Math.round(lo + ((hi - lo) * (i + 1)) / (late.length + 1)); });
      } else {
        const drop = new Set(late);
        for (let i = entries.length - 1; i >= 0; i--) if (drop.has(entries[i])) entries.splice(i, 1);
      }
    }
  }
  entries.sort((a, b) => a.ts - b.ts);
  put(P + 'entries-v1', entries);

  // Same comparison as the notes above. confirmApptModal() writes { title, note, reminder, ts,
  // color, reminded }; the first sample invented lead and where, which nothing in the app reads, and
  // omitted note, reminder and color, which it does. Nothing crashed -- it degraded quietly, which
  // is why only reading the writer finds it. 'coral' is DEFAULT_APPT_COLOR.
  put(P + 'appts-v1', [
    { id: 'demo-a1', title: 'Oncology check-up', note: 'Clinic, 2nd floor. Bring the symptom list.',
      reminder: 'none', ts: at(3, 10, 30), color: 'coral', reminded: false },
    { id: 'demo-a2', title: 'Bloods', note: '', reminder: 'none', ts: at(9, 8, 15),
      color: 'coral', reminded: false }
  ]);

  // A NOTE IS KEYED BY DATE, NOT BY TIMESTAMP, and seeding it wrong CRASHED the screen. saveNote()
  // writes { id, date: 'YYYY-MM-DD', text, createdAt, updatedAt } and renderNotesView() sorts on
  // b.date.localeCompare(a.date). The first sample seeded ts instead, so date was undefined, the
  // sort threw a TypeError, the Notes screen never opened for a visitor who tapped it in the menu
  // -- and Report a problem then showed them the stack trace, with file path and line number, under
  // "WHAT THE APP NOTICED ON ITS OWN". Found by audit round 5 as the unswept remainder of round 4's
  // symptom finding: the symptoms were fixed and the other seeded kinds were never compared to
  // their writers. Hence dayKey() below, and check 4k, which opens every destination in the menu.
  const dayKey = (d) => {
    const t = new Date(now + d * DAY);
    return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0');
  };
  put(P + 'notes-v1', [
    { id: 'demo-n1', date: dayKey(-2), text: 'Ate better today. Ask the nurse about taking the evening tablet with food.',
      createdAt: now - 2 * DAY, updatedAt: now - 2 * DAY },
    { id: 'demo-n2', date: dayKey(-5), text: 'Tiredness worst mid-afternoon. Resting after lunch helped.',
      createdAt: now - 5 * DAY, updatedAt: now - 5 * DAY }
  ]);
})();
// =================== END DEMO BUILD HEADER ===================
`;

patch('storage shim + sample', '<script type="module">\n', '<script type="module">\n' + SHIM);

// ---------------------------------------------------------------------------
// 2. No service worker. The live beta's SW is registered at /chemowell-app-beta/sw.js and its scope
//    therefore covers this /demo/ subfolder. That is SAFE for navigation -- the beta's SW is
//    network-first for documents, so a visit to /demo/ fetches the demo, not the beta -- but two
//    things still had to go:
//      * registering a SECOND worker here would be pointless (the demo is meant to be ephemeral)
//        and would fight the beta's over cache names on a shared origin;
//      * the app reloads the page when a new worker takes control. At a gala, mid-conversation,
//        a spontaneous reload reads as the app crashing. Removed.
// ---------------------------------------------------------------------------
const SW_START = "// Service worker registration\nif ('serviceWorker' in navigator) {";
const swIdx = src.indexOf(SW_START);
if (swIdx === -1) throw new Error('anchor missing: service worker registration block');
// take the whole block up to the line that closes it
const swEnd = src.indexOf('\n}\n', src.indexOf("navigator.serviceWorker.addEventListener('controllerchange'", swIdx));
if (swEnd === -1) throw new Error('anchor missing: end of service worker block');
const swBlock = src.slice(swIdx, swEnd + 3);
patch('service worker disabled', swBlock,
  `// Service worker registration -- DELIBERATELY DISABLED IN THE DEMO BUILD.
// The live beta's worker already has scope over this folder and is network-first for documents, so
// this page is served fresh from the network. Registering another worker here would only fight it
// over cache names on a shared origin, and the app's reload-on-controllerchange would reload the
// page out from under whoever is holding the phone. See tools/build-demo.mjs.
`);

// ---------------------------------------------------------------------------
// 3. The persistent preview banner, inside the sticky header, so it is on EVERY screen rather than
//    only Home. It carries the one thing Aaron asked for in plain words -- don't enter real
//    information -- and the waitlist link. Styled as a notice, not as an error: this is an
//    invitation to look around, not a warning that something is wrong.
// ---------------------------------------------------------------------------
const HEADER_ANCHOR = "    TEST_MODE ? h('div', { style: { maxWidth: '720px', margin: '8px auto 0' } }, ...renderTestingControls()) : null,";
if (!src.includes(HEADER_ANCHOR)) throw new Error('anchor missing: header testing-controls row');
patch('preview banner + date controls hidden', HEADER_ANCHOR,
`    // DEMO BUILD: the beta's date-override box is hidden -- it is a developer tool and reads as
    // clutter to a visitor -- and the preview banner takes its place in the same row of the sticky
    // header, so it appears on every screen.
    (TEST_MODE && !DEMO_MODE) ? h('div', { style: { maxWidth: '720px', margin: '8px auto 0' } }, ...renderTestingControls()) : null,
    DEMO_MODE ? h('div', { 'data-demo-banner': 'true', style: { maxWidth: '720px', margin: '10px auto 0', background: '#FFF3E2', border: '1px solid #E8C9A0', borderRadius: '12px', padding: '9px 12px', display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '4px 8px' } },
      h('span', { style: { fontSize: '12.5px', fontWeight: '800', color: '#8C5900', letterSpacing: '0.04em' } }, 'PREVIEW'),
      h('span', { style: { fontSize: '12.5px', color: '#6A4433', fontWeight: '600', minWidth: '0', flex: '1' } },
        'Sample data. Please don\\u2019t enter real information \\u2014 it all resets when you reload.'),
      h('a', { href: DEMO_WAITLIST_URL, target: '_blank', rel: 'noopener noreferrer', style: { fontSize: '12.5px', fontWeight: '800', color: '#A83D0F', textDecoration: 'underline', flexShrink: '0' } }, 'Join the waitlist')
    ) : null,`);

// ---------------------------------------------------------------------------
// 4. The header pill reads DEMO, not BETA. Same gate, same styling -- one word, so nobody mistakes
//    the preview for the beta they were told about.
// ---------------------------------------------------------------------------
const PILL = "letterSpacing: '0.05em' } }, 'BETA') : null";
if (!src.includes(PILL)) throw new Error('anchor missing: BETA pill');
patch('BETA pill -> DEMO', PILL, "letterSpacing: '0.05em' } }, DEMO_MODE ? 'DEMO' : 'BETA') : null");

// ---------------------------------------------------------------------------
// 5. The version line identifies the build, so a bug reported from the gala is traceable to the
//    demo rather than being chased in the beta.
// ---------------------------------------------------------------------------
patch('version string', `const APP_VERSION = '${APP_VERSION}';`, `const APP_VERSION = '${DEMO_VERSION}';`);

// ---------------------------------------------------------------------------
// 6. No manifest, so a visitor cannot install the PREVIEW to their home screen and end up with a
//    permanent icon for a throwaway page that shares an origin with the real app.
// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// 6b. The demo lives one folder deeper than the app, so every RELATIVE asset reference resolves
//     against /demo/ and 404s. The icon is the visible one: a broken favicon in the browser tab,
//     in front of a guest holding the phone. Point it at the parent rather than duplicating the
//     file, so there is one icon to change and the demo folder stays deletable in one command.
// ---------------------------------------------------------------------------
patch('apple-touch-icon path', '<link rel="apple-touch-icon" href="icon-192.png">',
  '<link rel="apple-touch-icon" href="../icon-192.png">');
patch('favicon path', '<link rel="icon" type="image/png" href="icon-192.png">',
  '<link rel="icon" type="image/png" href="../icon-192.png">');
patch('notification icon paths (Notification)', "new Notification(title, { body, icon: 'icon-192.png'",
  "new Notification(title, { body, icon: '../icon-192.png'");
patch('notification icon paths (showNotification)', "reg.showNotification(title, { body, icon: 'icon-192.png'",
  "reg.showNotification(title, { body, icon: '../icon-192.png'");

// ---------------------------------------------------------------------------
// 6c. NO EXTERNAL SCRIPTS. The app loads four Capacitor bundles from cdn.jsdelivr.net. The comment
//     beside them in index.html says that if they are "blocked or offline, window.Capacitor stays
//     undefined and every call site already guards for that" -- true, and it is only half the
//     failure. Measured both halves:
//
//       CDN unreachable (request FAILS fast)  -> demo renders fine, no errors.
//       CDN HANGS (never responds)            -> BLANK PAGE. The tags are synchronous and
//                                                render-blocking, so parsing never resumes.
//
//     A hang is not the exotic case at a venue: a captive portal or blackholed DNS does exactly
//     that. A guest would be handed a blank white screen. And the demo is a WEB preview that can
//     never be the native app, so these four bundles buy it nothing at all. Removing them deletes
//     the whole failure mode and every external request the page makes.
// ---------------------------------------------------------------------------
for (const [name, tag] of [
  ['capacitor core', '<script src="https://cdn.jsdelivr.net/npm/@capacitor/core@8.4.2/dist/capacitor.js"></script>'],
  ['local-notifications', '<script src="https://cdn.jsdelivr.net/npm/@capacitor/local-notifications@8.2.1/dist/plugin.js"></script>'],
  ['filesystem', '<script src="https://cdn.jsdelivr.net/npm/@capacitor/filesystem@8.1.2/dist/plugin.js"></script>'],
  ['share', '<script src="https://cdn.jsdelivr.net/npm/@capacitor/share@8.0.1/dist/plugin.js"></script>']
]) {
  patch('CDN script removed: ' + name, tag,
    '<!-- ' + name + ' bundle omitted in the demo build: render-blocking, useless to a web preview, '
    + 'and a hanging CDN turns the page blank. See tools/build-demo.mjs. -->');
}

// ---------------------------------------------------------------------------
// 6d. NO NOTIFICATION PERMISSION, AND NO NOTIFICATIONS (auditor F4). Permission is granted per
//     ORIGIN and PERSISTS on the visitor's device after the tab closes -- the one thing the banner
//     promises cannot happen. The auditor proved the prompt reachable from the demo's own Settings
//     and could NOT prove a reminder would fire; an unproven firing is a reason to close the door,
//     not to leave it open. Both the request and the send return early.
// ---------------------------------------------------------------------------
patch('no notification permission prompt', 'async function requestNotifPermission() {',
  'async function requestNotifPermission() {\n  if (DEMO_MODE) return false; // see tools/build-demo.mjs 6d');
patch('no notifications sent', 'function sendNotif(rawTitle, body, tag) {',
  'function sendNotif(rawTitle, body, tag) {\n  if (DEMO_MODE) return; // see tools/build-demo.mjs 6d');
// THE SECOND DOOR (delta audit D11). retryNotifPermission() is the handler behind the OTHER
// "Turn on notifications" control and calls ln.requestPermissions() directly. It is inert today
// only because patch 6c removed the Capacitor bundles, so lnPlugin() returns null -- which means
// 6d's safety silently depended on 6c. If a bundle is ever re-added, that door reopens with every
// 4d check still green, because none of them touches this function. Gated on its own merits.
patch('no native permission retry', 'async function retryNotifPermission() {',
  'async function retryNotifPermission() {\n  if (DEMO_MODE) return; // see tools/build-demo.mjs 6d');

// D9: the comment that used to explain what happens when these bundles are blocked now sits above
// four lines saying they are gone. Replace it rather than leave a note about a guard with nothing
// left to guard -- this release already corrected one such comment of mine.
patch('stale CDN comment', `<!-- Capacitor bridge (native APK build only). On the web/PWA build these load a no-op JS-only
     fallback (Capacitor.isNativePlatform() === false) so nothing here changes web behavior at all
     \u2014 see isNativeApp() below. If blocked or offline, window.Capacitor stays undefined and every
     call site already guards for that, so the app degrades to normal web behavior either way. -->`,
  '<!-- Capacitor bridge REMOVED in the demo build. A web preview can never be the native app, and\n'
  + '     the tags were render-blocking: a CDN that HANGS (captive portal, blackholed DNS) left the\n'
  + '     page blank. The demo makes no external request ON LOAD (the waitlist link is one the visitor chooses). See tools/build-demo.mjs 6c. -->');

// ---------------------------------------------------------------------------
// 6e. THE GUIDED TOUR IS REPLACED FOR THE DEMO, NOT REMOVED. Aaron, 2026-12-11: "Guided tour needs
//     to be on if it's not too much work." It was removed in the previous round for a good reason
//     (auditor B1) and that reason has not gone away: the app's real tour opens with "Welcome -
//     let's set up together... this quick guide walks you through adding your first medication",
//     and its steps 3 and 4 drive a stranger into the medication editor to type a drug name and a
//     dose, two inches under a banner asking them not to enter real information.
//
//     So the demo gets its OWN six steps. They are all read-only: every one either sits on Home or
//     uses navTarget to drive itself to the tab it describes, so none of them WAITS for the visitor
//     to tap something real, and none of them can strand someone mid-guide on a borrowed phone.
//     The app's own ten steps are kept intact for the real app, on the other side of the ternary.
// ---------------------------------------------------------------------------
patch('demo tour replaces the setup walkthrough', 'const TOUR_STEPS = [', "const TOUR_STEPS = DEMO_MODE ? [\n  { target: null, title: 'A quick look around',\n    text: 'This is a preview of ChemoWell, already filled in with a made-up patient so you can see it working. Nothing you tap is saved, and it all resets when you reload \\u2014 so have a proper look.',\n    next: 'Show me' },\n  { target: 'quick-log', title: 'Logging a dose',\n    text: 'Every medication gets a card. When a dose is given you tap its button, and ChemoWell records the time, watches the gap since the last one, and warns before a daily limit is passed.',\n    next: 'Next', navTarget: 'home' },\n  { target: 'nav-meds', title: 'The Meds tab',\n    text: 'Every medication lives here with its dose, its schedule and its daily limit. In the real app this is where you would add your own \\u2014 the ones here belong to the sample patient.',\n    next: 'Next', navTarget: 'meds' },\n  { target: 'nav-reports', title: 'Reports',\n    text: 'The full history \\u2014 every dose, weight, temperature, blood pressure and symptom, day by day, with charts you can take to an appointment.',\n    next: 'Next', navTarget: 'reports' },\n  { target: 'nav-symptoms', title: 'Symptoms',\n    text: 'Symptoms like ' + SELECTABLE_SYMPTOM_IDS.slice(0, 3).map(function (id) { return (SYMPTOM_TYPES[id] || id).toLowerCase(); }).join(', ') + ' are logged here, so there is a clear record to show the care team rather than trying to remember.',\n    next: 'Next', navTarget: 'symptoms' },\n  { target: null, title: 'That\\u2019s the tour',\n    text: 'Everything you have seen is sample data and disappears when you reload. If you would like to know when the real app is ready, tap Join the waitlist at the top of any screen.',\n    next: 'Finish' }\n] : [");

// The tour must also actually START, which means NOT marking it done in the seeded prefs.
// ---------------------------------------------------------------------------
// 6f. COPY THAT CONTRADICTS THE BANNER (auditor B2). Three passes examined one sentence and nobody
//     read the screens around it. Settings tells a visitor their data is "all stored on this
//     device" and "are all kept", in the same screenshot as a banner saying it all resets. The
//     banner is true; the page was not.
// ---------------------------------------------------------------------------
// THE TOUR NEEDS NO PATCH TO START, and a patch that said it did sat here until a mutant proved it
// dead. The app already has a module-level line that opens the tour whenever prefs carry a patient
// name and tourDone is false -- originally for the end of the welcome setup, but it runs on every
// load, and the demo seeds exactly that pair. The patch that used to live here injected a second,
// redundant start into the prefs subscription; mutant 28 removed it, the tour still started, and
// the mutant correctly SURVIVED. Dead code that looks load-bearing is worse than no code, so it is
// gone. What is left is the real dependency, asserted rather than assumed: if the app ever stops
// restoring the tour at load, this build fails instead of quietly shipping a demo with no guide.
// It fires once in the sense that matters: endTour() writes tourDone: true to the in-memory prefs,
// so finishing or skipping does not re-enter the tour. It does NOT survive a reload -- the shim is
// memory-backed, so a reload restarts the tour at step 0, which is what a preview should do. An
// earlier version of this comment claimed a visitor mid-tour "keeps their place" across a reload;
// audit round 4 measured that and it is false.
// The guard itself lives with the other build-time assertions, where `out` exists.

// R4-3. In the state every visitor's phone is in (Notification.permission === 'default') the
// Settings control "Turn on notifications" did nothing at all -- the permission request is gated in
// DEMO_MODE, correctly, so the button called a function that returns immediately and the screen did
// not change. In the 'denied' state it was worse than useless: it told the visitor to go into their
// browser settings and grant notifications for this ORIGIN, which is the whole origin, shared with
// the real beta. A dead control and a door, on one screen. Both replaced with what is true here.
patch('demo says plainly that reminders are off, instead of offering a dead button',
  "function notifPermissionStatusBlock() {",
  "function notifPermissionStatusBlock() {\n  if (DEMO_MODE) return h('div', { style: { marginTop: '10px' } },\n    h('div', { style: { fontSize: '12.5px', fontWeight: '700', color: '#9A6419' } }, 'Reminders are off in this preview'),\n    h('div', { 'data-demo-notif-note': 'true', style: { fontSize: '12px', color: '#6D5247', marginTop: '3px', lineHeight: '1.4' } }, 'The preview never sends a notification and never asks your browser for permission. In the real app this is where dose and appointment reminders are switched on.')\n  );");
patch('demo notifications blurb tells the truth',
  "isNativeApp() ? 'Dose and appointment reminders are pre-scheduled with your phone",
  "DEMO_MODE ? 'The preview does not send reminders. In the real app, dose and appointment reminders arrive on your phone.' : isNativeApp() ? 'Dose and appointment reminders are pre-scheduled with your phone");

// R4-4. B2's "stored on this device" sweep covered Settings, About and Help and MISSED four more
// surfaces, one of which (Meds) is visible behind tour step 3. Every one of them promises a
// stranger that what they do is kept, in an app whose own banner says it all resets on reload.
patch('meds blurb does not promise the sample is kept',
  ", 'Review, add, edit, or remove the active medication list.",
  ", DEMO_MODE ? 'Review, add, edit, or remove the sample medication list \\u2014 nothing you change here is saved.' : 'Review, add, edit, or remove the active medication list.");
patch('account blurb does not promise the sample is kept',
  ", 'Plan, patient profiles, and data export",
  ", DEMO_MODE ? 'Plan, patient profiles, and data export. Nothing in this preview is stored \\u2014 it all resets when you reload.' : 'Plan, patient profiles, and data export");
patch('start over does not claim the sample is stored',
  ", 'Erase everything stored on this device",
  ", DEMO_MODE ? 'This preview stores nothing, so there is nothing to erase \\u2014 reloading the page already puts the sample back as it was.' : 'Erase everything stored on this device");
patch('backup blurb does not urge a visitor to save the sample',
  "'A backup holds everything for this profile",
  "DEMO_MODE ? 'In the real app a backup holds the whole profile and is how you move to a new phone. Here it only writes out the sample patient, so there is nothing of yours in it.' : 'A backup holds everything for this profile");

// R4-8. A LATENT HAZARD rather than a live defect, and worth closing now because the day it fires
// is a day nobody is looking at the demo. The "Send a gift" card is kept off the preview only by
// SUPPORT_LINK still containing the word REPLACE; the sample seeds far more than the 20 entries the
// prompt waits for, so the first time a real donation link is set, the demo starts asking strangers
// at a gala for money. Gate it on DEMO_MODE so the link's state stops being what protects us.
patch('no donation prompt in the preview',
  "return SUPPORT_LINK_READY && !state.supportOptOut",
  "return !DEMO_MODE && SUPPORT_LINK_READY && !state.supportOptOut");

patch('settings storage subtitle',
  "'Profiles, plans, home screen, units, and app data \\u2014 all stored on this device.'",
  "(DEMO_MODE ? 'Preview only \\u2014 nothing here is stored. Everything resets when you reload.' : 'Profiles, plans, home screen, units, and app data \\u2014 all stored on this device.')");
patch('settings profiles subtitle',
  "'Each profile keeps its own medications and history, fully separate, on this device.'",
  "(DEMO_MODE ? 'In the real app each profile keeps its own medications and history, fully separate, on the phone. This preview keeps nothing.' : 'Each profile keeps its own medications and history, fully separate, on this device.')");
patch('settings treatment subtitle',
  "'Change this if your treatment plan changes \\u2014 moving from chemo to radiation, for example. Your medications, doses and history are all kept.'",
  "(DEMO_MODE ? 'Change this if your treatment plan changes \\u2014 moving from chemo to radiation, for example. In the real app your medications, doses and history are all kept.' : 'Change this if your treatment plan changes \\u2014 moving from chemo to radiation, for example. Your medications, doses and history are all kept.')");

// Dropping the manifest only suppresses Chrome/Android's install prompt. iOS Safari's Add to Home
// Screen has never needed one -- it keys off these two metas -- so without removing them the claim
// "a preview must not be installable" was false on the one device the gala will actually involve,
// and a guest could be left with a permanent icon pointing at a folder that gets deleted after the
// event. The app's Help even tells iPhone users to do exactly that.
// C2: the synapse shim exists ONLY so @capacitor/filesystem's UMD bundle can parse. Patch 6c
// deleted that bundle, so the shim is dead code and its ten-line comment explains a guard for a
// script that is no longer in the file. D9 corrected one such comment in this release and walked
// past its neighbour eleven lines down; this is that neighbour.
patch('stale synapse comment removed',
  "This shim must load BEFORE the filesystem script below. It's a no-op:",
  "(This comment is left only as history: both the shim and the filesystem script it guarded are removed from the demo build.) It was a no-op:");
patch('dead synapse shim removed',
  '<script>window.synapse = { exposeSynapse: function(){} };</script>',
  '<!-- the synapse shim is gone too: it existed only so the filesystem bundle above could parse, '
  + 'and that bundle is not in this build. See tools/build-demo.mjs 6c. -->');

// ---------------------------------------------------------------------------
// 6g. THE HELP SCREEN, which three passes walked past (auditor B2, PM Q2). The banner was fixed and
//     Settings was fixed and NOBODY OPENED HELP. Four taps from a banner saying it all resets, the
//     demo was giving a visitor step-by-step instructions to ADD THE PREVIEW TO THEIR iPHONE HOME
//     SCREEN -- leaving a guest with a permanent icon pointing at a page the teardown deletes --
//     and telling them their log "stays on this device". Both replaced.
// ---------------------------------------------------------------------------
patch('help: do not install the preview', "\"**Add it to your Home Screen.** On iPhone, tap Share, then **Add to Home Screen**. On Android, open the browser menu, then **Add to Home screen**. This matters most on iPhone: Safari deletes a website's saved data after **7 days without a visit**, and your log is stored nowhere else. A Home Screen app is not treated as a website, so it is not cleared.\"", "\"**This is a preview.** It is here to be looked at, not installed. Don\\u2019t add it to your Home Screen \\u2014 it is a temporary page and it will be taken down after the event. The real app is the one to install, and the waitlist link at the top of every screen is how to hear when it is ready.\"");
patch('help: the preview keeps nothing',
  'note: "Nothing you log is sent anywhere in either version. It stays on this device."',
  'note: (DEMO_MODE ? "This preview keeps nothing at all \\u2014 everything resets when you reload. In the real app, nothing you log is sent anywhere either; it stays on your own phone." : "Nothing you log is sent anywhere in either version. It stays on this device.")');

// 6h. The two About & legal paragraphs, same class (PM Q3). The check guarding this searched for
//     one phrasing -- "all stored on this device" -- while the screen said "All data STAYS on this
//     device". Fixed here; the check that failed to catch it is now written against the PROMISE.
patch('about: data location',
  "'ChemoWell ' + APP_VERSION + ' (beta). All data stays on this device \\u2014 no cloud, no accounts, no tracking, and the app never sends your information anywhere.",
  "'ChemoWell ' + APP_VERSION + (DEMO_MODE ? ' \\u2014 a preview. Nothing you enter here is kept: it all resets when you reload. In the real app, all data stays on your own phone \\u2014 no cloud, no accounts, no tracking, and the app never sends your information anywhere.' : ' (beta). All data stays on this device \\u2014 no cloud, no accounts, no tracking, and the app never sends your information anywhere.')  + '");
patch('about: no organization storage',
  "ChemoWell stores no information for any organization; everything lives on this one device.'",
  "ChemoWell stores no information for any organization.' + (DEMO_MODE ? ' This preview stores nothing at all.' : ' Everything lives on this one device.')");

// 6i. AND THE NOTICE CARD, which is worse than the Help topic because nobody has to go looking for
//     it: `homeScreenPoint` tells a web visitor -- which every gala visitor is -- to add the page
//     to their Home Screen, with iOS-specific steps. Same harm as 6g, on the way in rather than
//     four taps down. Three reviews fixed the banner and Settings and nobody rendered this.
patch('browser notice: do not install the preview',
  "const homeScreenPoint = installed",
  "const homeScreenPoint = DEMO_MODE ? ['This is a preview', 'Don\\u2019t add it to your Home Screen \\u2014 it is a temporary page and will be taken down after the event. Tap Join the waitlist at the top of the screen to hear when the real app is ready.'] : installed");

patch('manifest link removed',
  '<link rel="manifest" href="manifest.webmanifest">',
  '<!-- manifest deliberately omitted in the demo build: a preview must not be installable -->');
patch('ios standalone meta removed',
  '<meta name="apple-mobile-web-app-capable" content="yes">',
  '<!-- apple-mobile-web-app-capable omitted in the demo build: see the manifest note above -->');


// ---------------------------------------------------------------------------
// patchLiteral -- replace a WHOLE string literal, found by an ASCII needle inside it
// ---------------------------------------------------------------------------
// Audit round 5 found five more caregiver-facing strings promising a visitor their data is kept on
// their device, on top of the four round 4 found and the three before that. Twelve strings, patched
// one at a time, is how a class gets missed three times over -- and the mechanical reason it kept
// happening is that these sentences are full of em dashes and curly apostrophes, so hand-typing an
// anchor for each one failed repeatedly in this very session. This reads the literal out of the
// file instead: the needle is plain ASCII, the quoting and punctuation are whatever the file says.
// It asserts the needle is unique, so a drifting string fails the BUILD rather than shipping.

// ---------------------------------------------------------------------------
// apply, asserting every anchor
// ---------------------------------------------------------------------------
let out = src;
const literalPatches = [];
const appliedLiterals = [];
const patchLiteral = (name, needle, demoText) => literalPatches.push({ name, needle, demoText });

const applyLiteralPatches = () => {
  for (const { name, needle, demoText } of literalPatches) {
    const first = out.indexOf(needle);
    if (first === -1) throw new Error('patchLiteral "' + name + '": needle not found: ' + needle);
    if (out.indexOf(needle, first + 1) !== -1) throw new Error('patchLiteral "' + name + '": needle is not unique');
    // AN APOSTROPHE INSIDE A WORD IS NOT A QUOTE, and taking it for one is what broke the first
    // version of this: the needle 'lost by any of this' sits in "Your data isn't lost by any of
    // this", so scanning left for the nearest quote character stopped on the apostrophe in "isn't"
    // and the replacement landed in the middle of the string. The demo then failed to parse at all
    // -- a blank page, caught only because the suite could not find the banner. A quote between two
    // letters is part of a word; a real opener has punctuation or whitespace in front of it.
    const wordChar = (c) => !!c && /[A-Za-z]/.test(c);
    const isQuote = (i) => (out[i] === '"') || (out[i] === "'" && !(wordChar(out[i - 1]) && wordChar(out[i + 1])));
    let start = first;
    while (start > 0 && !isQuote(start)) start--;
    if (!isQuote(start)) throw new Error('patchLiteral "' + name + '": no opening quote found');
    const q = out[start];
    let end = first + needle.length;
    while (end < out.length && !(out[end] === q && out[end - 1] !== '\\' && isQuote(end))) end++;
    if (out[end] !== q) throw new Error('patchLiteral "' + name + '": unterminated literal');
    const literal = out.slice(start, end + 1);
    out = out.slice(0, start) + '(DEMO_MODE ? ' + JSON.stringify(demoText) + ' : ' + literal + ')' + out.slice(end + 1);
    appliedLiterals.push(name);
  }
};

// R5-2 / R4-4 / B2, the same class for the third time. Every one of these is read by a stranger at
// a gala in an app whose own banner says everything resets when they reload.
patchLiteral('faq: data private',
  'Yes. Everything you enter stays on this device in local storage',
  'In the real app everything you enter stays on your own device — no cloud, no account, and the app never sends your information anywhere. This preview keeps nothing at all: it resets when you reload.');
patchLiteral('faq: profiles separate',
  'Each profile keeps its own medications and history completely separate on this device.',
  'In the real app each profile keeps its own medications and history, completely separate, on your own device. Nothing in this preview is kept.');
patchLiteral('help: stored on a server',
  'No. Everything you enter stays on this device.',
  'No. In the real app everything you enter stays on your own device — no account, no cloud, nothing sent anywhere. This preview stores nothing at all and resets when you reload.');
patchLiteral('help: stored on this phone only',
  'Your medication list, your history, your notes and your appointments are stored on this phone only.',
  'In the real app your medication list, history, notes and appointments are held on your own phone only. In this preview they are a made-up sample and are not stored.');
patchLiteral('about: everything you log',
  'Everything you log stays on this device ',
  'In the real app everything you log stays on your own device — nothing is sent to the cloud. This preview keeps nothing: it resets when you reload.');
patchLiteral('upgrade: everything you log',
  'Everything you log stays on this device.',
  'In the real app everything you log stays on your own device. This preview keeps nothing.');
patchLiteral('report: saved to this phone',
  'Saved to this phone. It stays here until you send the file',
  'Nothing was saved — this is a preview, so the note is gone when you reload.');
patchLiteral('report: stays on this phone',
  'Everything here stays on this phone until you choose to send it.',
  'This is a preview, so nothing typed here is stored or sent anywhere.');
patchLiteral('erase: nothing is backed up',
  'nothing is backed up anywhere else',
  'This preview stores nothing, so there is nothing to erase — reloading the page already puts the sample back exactly as it was.');
// Its own advice is the thing that wipes a preview, so this one is not merely over-promising.
// Unreachable in the demo -- the shim's writes go to a Map and cannot fail -- but a failure toast
// that talks about saving on a device is wrong copy wherever it sits, and it costs one line.
patchLiteral('toast: could not be saved',
  'Medication changes are active for this session but could not be saved on this device.',
  'Medication changes are active for this session. Nothing is saved in the preview.');
patchLiteral('help: a refresh loses nothing',
  'lost by any of this',
  'In the real app none of this loses your data. In this preview a refresh starts the sample over, which is what a preview is for.');


for (const p of patches) {
  const count = out.split(p.find).length - 1;
  if (count !== 1) throw new Error(`patch "${p.name}": expected exactly 1 match, found ${count}`);
  out = out.replace(p.find, () => p.replace);
}
applyLiteralPatches();

// Belt and braces: the generated file must not be able to reach real storage or register a worker.
const assertAbsent = (needle, why) => {
  if (out.includes(needle)) throw new Error(`generated demo still contains ${needle} -- ${why}`);
};
assertAbsent("navigator.serviceWorker.register", 'the demo must register no service worker');
assertAbsent('cdn.jsdelivr.net', 'the demo must make no external requests: a hanging CDN blanks the page');
// Any NEW external script the app gains must be considered too, not just the four known ones.
{
  const ext = [...out.matchAll(/<script[^>]+src="(https?:)?\/\/[^"]+"/g)].map(m => m[0]);
  if (ext.length) throw new Error('demo still loads external script(s): ' + ext.join(' | '));
}
// THE READ SIDE, which the first version of the suite missed entirely. A shim that merely does not
// WRITE through is not enough: one that falls back to the real storage on a key it has not seeded
// would surface the beta's data -- on a shared origin, somebody else's data -- to a visitor. The
// app itself never uses these qualified forms (0 occurrences), so requiring zero is exact, not
// approximate, and falsify/mutants-demo.sh mutant 2 is what keeps this honest.
// ENUMERATING THE FORMS WAS NOT ENOUGH. Audit round 4 wrote a mutant that read through
// `top.localStorage` and it SURVIVED all 72 checks, because the list here named only window/
// globalThis/self. `top`, `parent`, `frames`, `document.defaultView`, the bracket forms and
// getOwnPropertyDescriptor were all unlisted. A list of the ways you thought of is not a guard; the
// SHAPE is "any qualified reference to a storage object at all", and the app's own code uses none,
// so requiring zero of the shape is still exact rather than approximate.
{
  // Two corrections from audit round 5. (1) OPTIONAL CHAINING was missing, so `window?.localStorage`
  // sailed through -- confirmed: the build exited 0 and the string shipped. (2) The regex matched
  // PROSE, so a comment that merely spelled an alias out broke the build with a message announcing
  // a leak that did not exist. A guard that cries leak at its own documentation is a trap for
  // whoever reads it next, so a match on a comment line is reported and skipped rather than fatal.
  const RE = /(?:window|globalThis|self|top|parent|frames|opener|document\s*(?:\?\.|\.)\s*defaultView)\s*(?:(?:\?\.|\.)\s*(?:localStorage|sessionStorage)\b|\[\s*['"`](?:localStorage|sessionStorage)['"`]\s*\])/g;
  const inCode = [];
  const inProse = [];
  out.split('\n').forEach((line, i) => {
    const trimmed = line.trim();
    const isComment = trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*');
    for (const m of line.matchAll(RE)) (isComment ? inProse : inCode).push((i + 1) + ': ' + m[0].replace(/\s+/g, ''));
  });
  if (inProse.length) {
    console.log('note: a comment mentions a qualified storage form (not a leak, not fatal): ' + inProse.join(' | '));
  }
  if (inCode.length) {
    throw new Error('the demo can reach the real storage through: ' + [...new Set(inCode)].join(', ')
      + ' -- the shim only shadows the BARE names, so a qualified reference bypasses it');
  }
  if (/getOwnPropertyDescriptor\s*\(\s*(?:Window\.prototype|window)/.test(out)) {
    throw new Error('the demo reads a storage property descriptor off Window -- that bypasses the shim');
  }
}
if (!out.includes('const sessionStorage = {')) throw new Error('the sessionStorage shim is missing from the output');
// ALL THREE notification doors, asserted at build time. D11 added the third gate and no check
// asserted it, while two documents claimed one did -- so the record described a guard that was not
// there, which is the failure this repo's Rule 7 exists for.
for (const [what, needle] of [
  ['requestNotifPermission', 'async function requestNotifPermission() {\n  if (DEMO_MODE) return false;'],
  ['sendNotif', 'function sendNotif(rawTitle, body, tag) {\n  if (DEMO_MODE) return;'],
  ['retryNotifPermission', 'async function retryNotifPermission() {\n  if (DEMO_MODE) return;']
]) {
  if (!out.includes(needle)) throw new Error('the demo build lost its ' + what + ' gate');
}
// The demo makes no network write only because the app's sync backend is unconfigured. Nothing
// asserted that, which is D11's shape again: one patch's safety resting on an unrelated constant.
if (!/const SYNC_API_BASE = '';/.test(out)) {
  throw new Error('SYNC_API_BASE is no longer empty -- the demo could reach a network backend; '
    + 'gate syncApiCall in DEMO_MODE before shipping this');
}
// EVERY relative asset reference 404s from /demo/. Catch a new one at build time rather than as a
// broken image in front of a guest. Only same-directory refs matter: ../ and absolute URLs are fine.
{
  const bad = [...out.matchAll(/(?:href|src)="(?!https?:|\/\/|\.\.\/|#)([^"]+\.(?:png|jpg|jpeg|svg|ico|webmanifest|css|js))"/g)]
    .map(m => m[1]);
  if (bad.length) {
    throw new Error('demo would 404 on relative asset(s) from /demo/: ' + [...new Set(bad)].join(', ') +
      ' -- add a patch rewriting them to ../');
  }
}
assertAbsent('rel="manifest"', 'the demo must not be installable');
if (!out.includes("if (!getPrefsDB().tourDone && (getPrefsDB().patientName || '').trim()) { const savedStep = getPrefsDB().tourStep;")) {
  throw new Error('the app no longer opens the tour at load from prefs, so the demo tour would '
    + 'never start -- re-add a demo start patch in the prefs subscription before shipping this');
}
if (!out.includes('const localStorage = {')) throw new Error('the storage shim is missing from the output');
if (!out.includes("'data-demo-banner'")) throw new Error('the preview banner is missing from the output');
// THE CHECK THAT STOPS THE WHAT'S-NEW MODAL COMING BACK. The seeded "already seen" version and the
// build's own APP_VERSION are two separate strings in two separate patches; the first build got them
// out of step and greeted every visitor with a changelog. Compare them rather than remember to.
{
  // JSON.stringify emits double quotes, so accept either quoting rather than assuming one.
  const seeded = (out.match(/chemowell-app-seen-version',\s*["']([^"']+)["']/) || [, ''])[1];
  const declared = (out.match(/const APP_VERSION = '([^']+)'/) || [, ''])[1];
  if (!seeded || seeded !== declared) {
    throw new Error('seeded seen-version (' + seeded + ') != APP_VERSION (' + declared + ') -- the What\'s New modal would show on first open');
  }
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, out, 'utf8');
console.log('demo/index.html written from ' + APP_VERSION + ' -> ' + APP_VERSION + '-demo');
// THE BUILD MUST REFUSE A FILE THAT CANNOT PARSE. A patch landing mid-literal produced a demo
// whose single module threw "Unexpected identifier" on load -- a blank white page, which the suite
// only noticed three checks later as a missing banner. Every patch asserts its anchor, and not one
// of them could tell whether the RESULT was still JavaScript. This extracts the module body and
// hands it to node --check, which is the same parser that will run it.
{
  const open = out.indexOf('<script type="module">');
  const close = out.indexOf('</script>', open);
  if (open === -1 || close === -1) throw new Error('could not find the module script to syntax-check');
  const body = out.slice(open + '<script type="module">'.length, close);
  const tmp = path.join(os.tmpdir(), 'demo-syntax-check-' + process.pid + '.mjs');
  fs.writeFileSync(tmp, body);
  const res = spawnSync(process.execPath, ['--check', tmp], { encoding: 'utf8' });
  fs.unlinkSync(tmp);
  if (res.status !== 0) {
    throw new Error('the generated demo does not parse as JavaScript -- a patch landed somewhere it '
      + 'should not have:\n' + String(res.stderr).split('\n').slice(0, 8).join('\n'));
  }
}

console.log('patches applied: ' + patches.map(p => p.name).concat(appliedLiterals).join(', '));
console.log('bytes: ' + out.length);
