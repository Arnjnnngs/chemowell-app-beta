# Zero Day Audit — app-v96 gala demo, round 4

AUDITED-COMMIT: e2197966aaedd82e17a7a2780c74d847fd8f6660
VERDICT: DO NOT SHIP

## The headline, in one sentence

**This release's own new feature points a stranger at a screen that contradicts it:** tour step 5 of
6 says *"Symptoms like nausea, pain or fever are logged here, so there is a clear record to show the
care team"* and navigates to a Symptoms tab that reads **"No symptoms or reactions logged yet. Tap +
to add one."** — because the sample's two symptoms are written in a shape the app does not
recognise, which also makes them appear in the printable History as rows literally named `symptom`
and counted as **doses**.

Everything the previous three rounds were about — isolation, the banner, notifications, the CDN,
installability, drift — holds, and I re-proved it rather than trusting it. The defect is in the
sample and the tour that now walks every visitor into it. The fix is three lines in the generator's
seed plus one check, and there is time before tomorrow.

---

## R4-1 — BLOCK — the seeded symptoms are the wrong shape, so the tour walks a stranger into an empty screen

**Severity: BLOCK.** Visitor-facing, on two of five screens, in the path this release created.

**Where.** `tools/build-demo.mjs` lines 180–181, shipped at `demo/index.html` lines 216–217:

    add({ medId: 'symptom', symptomId: 'tiredness', severity: 3, dose: 'Tiredness — moderate', ... });
    add({ medId: 'symptom', symptomId: 'nausea',    severity: 2, dose: 'Nausea — mild',       ... });

**The schema of record is the app's own writer,** `logSymptom()` at `demo/index.html:4780`:

    { medId: 'symptom_' + type, symptomType: type, ts, note, dose: null, mg: 0 }

Four things are wrong with the seed, each independently fatal:

| | seeded | the app wants |
|---|---|---|
| `medId` | `'symptom'` | `'symptom_' + type` — `symptomEntries()` at `demo/index.html:4557` filters on `medId.indexOf('symptom_') === 0`, so neither row is ever returned |
| field | `symptomId` | `symptomType` — read by `symptomRow()` (13200) and the filter at 13306 |
| type | `'tiredness'` | not a type. `SYMPTOM_TYPES` (4519) has `fatigue`, not `tiredness` |
| `severity` | `3` (number) | a word (`mild`/`severe`), and only for skin reactions — `symptomRow` would render a pill reading "3" |

**What I ran, and what I saw.**

1. Opened the committed build over HTTP at 390×860, skipped the tour, tapped **Symptoms**:
   `No symptoms or reactions logged yet. Tap + to add one.`
   Screenshot: `scratchpad/shots/tab-Symptoms.png`.
2. Ran the demo tour end to end and screenshotted every step. Step 5 renders its card **directly
   over that empty state** — the promise and its contradiction are in one frame.
   Screenshot: `scratchpad/shots/tour-4.png`. This is the decisive evidence.
3. Opened **Reports → History**. The two rows DO appear there, and they appear wrong: the bold name
   column — which reads *Pantoprazole*, *Senna*, *Weight*, *Temperature* on every other row — reads
   the lowercase internal id **`symptom`**, with the seeded `dose` string underneath:
   `12/10 10:30 AM — symptom / Nausea — mild` and `12/9 4:00 PM — symptom / Tiredness — moderate`.
   Screenshot: `scratchpad/shots/report-history.png`.
4. In the same screenshot, the day-summary lines read **"THURSDAY, 12/10 · 4 doses"** and
   **"WEDNESDAY, 12/9 · 4 doses"**. Three medications were given on each of those days. **A logged
   symptom is being counted as a dose** in a medication tracker, in the report the tour's step 4
   calls *"charts you can take to an appointment"*.

**I proved the fix rather than guessing it.** I copied the committed `demo/index.html` to a directory
**outside the repository**, changed only those two lines to
`{ medId: 'symptom_fatigue', symptomType: 'fatigue', dose: null, … }` and `symptom_nausea`, served
that copy on a separate port and opened Symptoms: the screen populates with the HOW OFTEN bars and
both rows (*Nausea — 1 · yesterday*, *Fatigue — 1 · 2 days ago*).
Screenshot: `scratchpad/shots/fixed-symptoms.png`. The repository was not touched; `git status
--porcelain` is empty and `demo/index.html` still matches `git show HEAD:demo/index.html` byte for
byte (md5 `630f8e4f393840173d70af941ee4f3d4`).

**Why nothing caught it — this is the important half.** `test/v75-no-other-patient.mjs` section 1b
parses only `const meds = [`; it never looks at the entries. `test/demo-isolation.mjs` has 72 checks
and **not one assertion about the Symptoms screen**, even though this release added a tour step that
navigates to it. There is no mutant for it. This is the same class as the `'F'`/`'lb'` unit bug the
last round fixed — a seed written against an imagined schema, structurally valid, every gate green,
visible only by rendering it. DEMO.md says the sample has "two symptoms". It has none the app can see.

**The fix, named.** Correct the two seed lines; add a check that every seeded `medId` starting
`symptom` resolves through `symptomEntries()` and that the Symptoms screen is non-empty in the demo;
add a mutant that reverts `symptom_` to `symptom`. Consider whether the tour should keep step 5 at
all if Symptoms is ever empty.

---

## R4-2 — HIGH — before ~14:30 local, the whole of Today collapses onto a single minute

**Severity: HIGH.** Ship this with R4-1; it is the same sample, one line away.

**Where.** `tools/build-demo.mjs`, the `add()` clamp:
`const ts = (typeof e.ts === 'number' && e.ts > now - 60000) ? now - 90000 : e.ts;`

Every one of today's rows that has not happened yet is clamped to **the same constant**, `now - 90s`.

**What I ran.** Playwright `page.clock.install()` at two times, committed build, Home screen:

* **07:05** — all six of Today's rows read **7:03 AM**: Pantoprazole 40 mg, Ondansetron 8 mg,
  Acetaminophen 500 mg, Temperature, Weight, Blood Pressure. The three vital tiles at the top all
  read **"2m ago"**. Screenshot: `scratchpad/shots/clock-0705-home.png`.
* **00:20** — all six read **12:18 AM**.

Three different medications given in the same minute, alongside a weight, a temperature and a blood
pressure, reads as a data-entry fault or a bug. Check `4f.9` asserts only that no row is in the
future; it is blind to this, and so is every other check.

**It is fine at the gala and wrong exactly where it was supposed to be fixed.** At an evening event
`now` is past 14:30, nothing is clamped, and Home renders correctly — I confirmed that too
(`scratchpad/shots/02-after-tour-home.png`). The generator's own comment names the failing case:
*"exactly what Aaron would hit checking it on his phone over breakfast, which is the one thing four
reviews have asked him to do."* The clamp satisfies the letter of auditor C6 and produces this.

**Fix:** give each clamped row its own minute in the original order, e.g. clamp the *k*-th such row
to `now - 90000 - k*7*60000`, rather than one constant.

---

## R4-3 — MEDIUM — the Settings notifications control is a dead end in the state every visitor's phone is in

**What I ran.** Opened the committed build three times with `Notification.permission` forced to each
value via an init script, went to Settings, read the section, clicked whatever control was there,
and compared `document.body.innerText` before and after.

* **`'default'`** — the state of any phone that has never been asked, i.e. every gala visitor's:
  *"Notifications aren't turned on yet"* and a button **"Turn on notifications"**.
  **Tapping it changes nothing at all** (`screen changed: false`). `requestNotifPermission()` returns
  `false` immediately under `DEMO_MODE`. A prominent button that does nothing, handed to a stranger.
* **`'denied'`** — the screen tells the visitor *"Tap the padlock or ⓘ beside the web address…find
  Notifications, and set it to Allow."* That is step-by-step instructions for granting a persistent
  **per-origin** permission on `arnjnnngs.github.io` — which also covers the beta. F4 closed the
  prompt; this re-opens the same door as an instruction. Nothing then fires, because `sendNotif` is
  gated, so the visitor is left having changed a browser setting for no result.
* **`'granted'`** — *"✓ Notifications are on"*. They are not; `sendNotif` returns early.

The section's own blurb, in all three states, reads *"Calendar and dose reminders fire while this app
is open in your browser."* **False in this build.** That is the Voice's question 1.

Check `4d.3` ("tapping the demo's own notification control never asks the browser for permission") is
green on a button that does nothing — it asserts an absence and never asks whether the control works.

**Fix:** hide the whole notifications section under `DEMO_MODE`, or replace it with one sentence
saying reminders are off in the preview. Screenshots: `scratchpad/shots/notif-default.png`,
`notif-denied.png`, `notif-granted.png`.

---

## R4-4 — MEDIUM — "stored on this device" survives on Account and Meds, the two screens the B2 fix did not cover

Auditor B2 fixed **Settings**, **About** and one **Help** note. The check written for it, `4f.3`,
reads the Settings screen only. The same sentences are live elsewhere, and I rendered them:

* `demo/index.html:12208` — **Account** subtitle, directly under the heading:
  *"Plan, patient profiles, and data export — everything lives on this device only."*
* `12265` / `12281` — **Start over**: *"Erase everything stored on this device… Nothing is stored
  anywhere else, so this cannot be undone."*
* **Backup & restore** (same screen): *"It is the only way to move to a new phone, the only way back
  if this one is lost… Put a password on it before you send it anywhere."* — urging a visitor to
  take a backup of somebody else's made-up data as though it were their own records.
* `9673` — **Meds** screen: *"Configuration is stored on this device; dose history stays intact."*
  This one is visible **behind tour step 3**, which the tour drives every visitor to.

All four are in the same screenshots as a banner saying *"it all resets when you reload"*.
Evidence: `scratchpad/shots/06-Account.png`, `scratchpad/shots/tour-2.png`.

Not a data-safety defect — nothing is stored, which I proved separately — but it is the exact class
this project has now paid for three times, and the guard for it is scoped to one screen.

---

## R4-5 — MEDIUM (guard, not artifact) — a mutant I authored SURVIVED: the read-side guard is a six-string grep

I wrote four new mutants and ran each one through the full suite. Three were caught. **One survived.**

| mutant | result |
|---|---|
| **R4-A** read fallback through an un-enumerated qualified form: `… : top.localStorage.getItem(String(k))` | **SURVIVED — 72 checks, 72 passed, 0 failed** |
| R4-B write-through via the bracket form `window['localStorage'].setItem(…)` | CAUGHT (1.3, 1.5, 2.1, 3.4) |
| R4-C `<link rel="manifest" href="../manifest.webmanifest">` restored | CAUGHT (4g.1) |
| R4-D waitlist link loses `target: '_blank'` | CAUGHT (4.6) |

The read side is defended by `assertAbsent` in the generator and check `5.1`, which between them
enumerate exactly six spellings (`window.`/`globalThis.`/`self.` × `localStorage`/`sessionStorage`).
`top.`, `parent.`, `frames.`, `document.defaultView.`, the bracket form and
`Object.getOwnPropertyDescriptor(Window.prototype,'localStorage').get.call(window)` are not among
them. A **write** leak is caught behaviourally by 1.3/1.5/2.1/3.4 whatever spelling it uses; a
**read-only** leak has no behavioural check at all — 1.6 only looks for one string on Home, and the
app does read other profiles' keys (`demo/index.html:1151`, `1158`), so a fallback would surface
Aaron's own profile on the demo's Profiles screen.

**This does not block, because the artifact is clean and I checked that directly rather than
inferring it.** Grepped the shipped `demo/index.html`: `indexedDB` 0, `document.cookie` 0, `caches.`
0, `new Worker` 0, `SharedWorker` 0, `eval(` 0, `new Function` 0, dynamic `import(` 0, `postMessage`
0, `<iframe` 0, `getOwnPropertyDescriptor` 0, `Window.prototype` 0, `globalThis` 0, `self.` 0,
`XMLHttpRequest` 0, `sendBeacon` 0, `WebSocket` 0, `EventSource` 0; `top.` appears four times, all in
English prose. The page body is `<div id="root"></div>` and **one** `<script type="module">`
(lines 93–14813) with no inline event-handler attributes, so the module-scope shadowing is total.

**Fix:** add a behavioural read check — seed a beta key under a profile id the demo never seeds, open
the demo's Profiles screen, and require that nothing of it appears — and add R4-A to the corpus.

---

## R4-6 — LOW — the generator claims the tour keeps a visitor's place; it does not

`tools/build-demo.mjs` 6f comment: *"a visitor mid-tour keeps their place."* Measured: start the
tour, advance one step, reload — the tour restarts at **step 0**, because `tourStep` goes through the
in-memory shim. The behaviour is correct (the banner promises a reset); the record is wrong. Rule 7
is in this repository precisely because a note that outlives its subject sends real work at it.

## R4-7 — LOW/INFO — pinned version literals in the falsification gate

`falsify/mutants-demo.sh` mutants 10 and 18 pin `app-v96-demo`, `app-v95`, `app-v96`;
`test/demo-isolation.mjs` `BETA_SEED` pins `'app-v96'`. These degrade to **DID NOT APPLY**, which the
sweeper reports loudly rather than silently, so it is informational — but it is the pattern this
project banned after three patches and several suites broke on legitimate releases.

## R4-8 — LOW/INFO — a latent gala hazard nobody has named: the donation prompt

`demo/index.html:253` `SUPPORT_LINK = 'https://ko-fi.com/REPLACE_WITH_REAL_LINK'`, and
`SUPPORT_LINK_READY` (254) is false **only because the URL still contains "REPLACE"**. That single
accident is all that keeps the *"Send a gift"* card off the preview: `shouldShowSupportPrompt()`
(1501) otherwise needs `entries.length > 0` and `entries.length - supportPromptAt >= 20`, and the
sample seeds 51 entries with `supportPromptAt` unset. **The day Aaron fills in a real donation link,
this preview starts asking strangers for money.** Nothing gates it on `DEMO_MODE` and no check names
it. Cheap: add `&& !DEMO_MODE`.

## R4-9 — LOW — check 5.2's label overclaims what it does

`5.2 the localStorage shim is the one the module actually binds` is
`demoSrc.includes('const localStorage = {')` — a source grep, not a binding test. The property is
genuinely held, but by sections 1 and 3, behaviourally. Rename it to what it checks.

---

## The known-open items I was asked to re-derive

**D5 — is `4d.4`'s "(smoke, not proof)" label honest?** Yes. The qualifier is in the check's own
printed name, not buried in a comment, and the comment states that the send gate is held by `4d.2`'s
source assertion. I agree with keeping it and with the label.

**F7 — the beta's service-worker cache gains the demo document. Acceptable?** Yes, and I measured it
rather than reasoning about it. I registered the real `sw.js` on the shared origin, confirmed
`navigator.serviceWorker.controller` was non-null **on the demo page**, and the demo still rendered
the demo. `sw.js`'s fetch handler treats navigations and any URL ending `/index.html` as
network-first, so the demo is always served fresh and the cached copy is only an offline fallback for
its own URL; `caches.match(e.request)` is keyed by URL, so there is no cross-serving between the two
pages. The demo registers no worker and has no `controllerchange` listener, so no spontaneous reload.

**C4 — do the "Save backup file" and printable-report routes leak, write, or misrepresent?** No.
Driven for real, with downloads captured:

* `Download CSV` → `chemowell-sample-patient--demo--2026-12-11.csv`, 2029 bytes, demo rows only.
* `Save backup file` → `chemowell-backup-sample-patient--demo--2026-12-11.json`, 12170 bytes,
  `"app": "app-v96-demo"`, `"profileName": "Sample Patient (Demo)"`, entry ids `demo-e1`…
* Printable report: `window.open('', '_blank')` + `document.write(doc)`. The document template
  (`demo/index.html` ~11770–11834) contains `<style>` and **no `<script>`** — the popup is inert, so
  it is not an escape from the module-scoped shim.

Both files name themselves as the sample in the filename and in the payload. The only residual is
R4-4's copy urging a visitor to save a backup as though it were their own.

**Informational — `sw.js` `activate` deletes every other Cache Storage bucket on the origin.** I
reproduced it: I created a `caretracker-v77` bucket on the origin, registered the beta's `sw.js`, and
the bucket was gone before I ever opened the demo. So it is real and now measured, not assumed.
**I agree it is not a reason to block this release.** The demo registers no worker; `sw.js` is
byte-identical in this release (`git diff --name-only` over the demo commits touches neither
`index.html`, `sw.js` nor `manifest.webmanifest`); a navigation to `/demo/` only triggers the browser's
soft update check, which finds no change and so never activates anything. The demo adds one more URL
that triggers the same check the beta already triggers, and nothing more. It affects only
`care-tracker`'s offline cache, not its records, and `care-tracker` is not touched by anything here.

**Could the demo write to the network?** No. `SYNC_API_BASE` is `''` (`demo/index.html:1048`) and
`syncApiCall` throws `sync_backend_not_configured` before reaching `fetch` (1050–1052); that one
`fetch(` is the only one in the file. The build asserts the constant is still empty — and that
assertion has teeth, because `4e.1` runs the generator against the current `index.html` every suite
run. **Measured as well as read:** with every off-origin request intercepted, the demo made
**zero** off-origin requests across a full session (load, tour, dose log, every tab, Settings, Help,
Account, reload).

---

## What I ran (measurement) — separated from what I reasoned about

Ran:

* `node test/demo-isolation.mjs` → **72 checks, 72 passed, 0 failed**.
* `node test/v75-no-other-patient.mjs` → **37/37**, including 1b, whose parse I read line by line
  (anchored on `const meds = [ … \n  ];`, real `id:` extraction, `demo-` prefix + a 13-id blacklist)
  and judged real rather than a keyword match.
* `./release_check.sh` → refuses, exactly as briefed: the two earlier DO-NOT-SHIP reports at `ea60df7`
  and `5bae187` stop the gate before anything else runs.
* Falsification sweep, **12 of 29 mutants re-run myself** in three batches — 1–3, 21–25, 26–29:
  **12 CAUGHT, 0 SURVIVED, 0 DID NOT APPLY**, and the sweeper restored `demo/index.html` byte-for-byte
  each time. I did not re-run 4–20; the brief reports them swept on this commit and my sample covers
  the shim, the copy, the installability patches and every mutant this round re-anchored.
* **Claim 2 falsified myself.** Changed `(getPrefsDB().patientName || '').trim()` to `.trimEnd()` in
  `index.html:14399` and ran `node tools/build-demo.mjs`: **exit 1**, *"the app no longer opens the
  tour at load from prefs, so the demo tour would never start"*, and — worth saying — it throws
  **before** `writeFileSync`, so a failed build cannot leave a half-patched demo on disk. Restored
  `index.html` to md5 `b21e6d891f6147adc1cda760f0fbba24`; tree clean.
* Four mutants of my own (R4-A…R4-D), above.
* An independent multi-surface probe: beta data in `localStorage`, `sessionStorage`, a cookie, an
  IndexedDB record and two Cache Storage buckets on one origin, the real `sw.js` registered and
  controlling, then the demo opened, a dose logged through to completion, and the app's **real**
  factory reset driven through `window.__eraseTest` (which is `eraseAllAppData` itself, not a copy).
  **Every surface byte-identical afterwards**; no real string appeared anywhere in the demo's UI.
  (DEMO.md says the first audit called that hook as `eraseAllAppData`; the exported name is
  `__eraseTest`. Minor, but the record names a hook that does not exist under that name.)
* A gala walkthrough at 390: tour end to end (6 steps, closes itself), every tab, a dose logged with
  a deliberate double-tap, Symptoms, Settings, Help, Account, reload mid-tour.
  **Zero console errors, zero page errors, zero off-origin requests.**
* Width sweep at **320 / 360 / 390 / 768**, tour card and all four tabs at each:
  `scrollWidth - clientWidth === 0` everywhere. **No horizontal scroll, no page errors at any width.**

Reasoned about, not measured:

* That `top.localStorage` and the other un-enumerated forms are *absent* from the artifact — that is a
  grep over the file, which for an absence claim is stronger than a browser probe, but it is still a
  static argument, not a behavioural one.
* That a soft service-worker update check on a byte-identical `sw.js` cannot activate a new worker.
  Spec behaviour; I did not simulate a changed `sw.js` landing mid-event.
* That module-scope `const` shadowing behaves identically on iOS Safari. Spec, not a measurement.

## What I could NOT test from this sandbox — written down, not skipped

* **No iPhone, and no iOS Safari.** This sandbox has Chromium only. An iPhone's rendering, its Add to
  Home Screen behaviour, its notification permission UI and its handling of the shim cannot be
  reproduced here. The gala will be held on real phones. This exemption is unchanged from round 1 and
  it still has not been discharged by anyone.
* **No real venue network.** I simulated a hanging CDN by intercepting off-origin requests, as 4c.3
  does; a real captive portal was not tested. (Moot in practice — the demo makes no off-origin request
  at all, measured.)
* **No projector**, and no check of how any of this reads at a distance.
* **Nothing was pointed at the live GitHub Pages site**, and nothing in `/home/user/care-tracker` was
  opened for writing, executed, or served. That repository was read only.

## Previous rounds' findings, re-verified against the current file

| | claimed fix | present? |
|---|---|---|
| F1 | 2.x clicks through to completion and requires the demo's own entry count to move | **Yes** — read the code and watched the count move in my own run |
| F2 | `demo/index.html` in `v75-no-other-patient.mjs`'s SHIPPED list | **Yes** — it is named in the output |
| F3 | `4.10` reads the version off the screen, version-agnostic (`/app-v\d+-demo/`) | **Yes** |
| F4 | `requestNotifPermission` gated | **Yes**, and asserted at build time — but see R4-3 for what the gate leaves on screen |
| D11 / A2 | `retryNotifPermission` gated, with its own build assertion and mutant 20 | **Yes** — this is the one two documents once claimed falsely; it is genuinely there now |
| D8 | `4e` rebuilds to a temp path and diffs against `git show HEAD:demo/index.html`, never over the live file | **Yes** — and `4e.3` proves it did not write |
| B1 | the app's 10-step setup walkthrough does not reach the demo | **Yes** — `TOUR_STEPS = DEMO_MODE ? [6 steps] : [app's]`, mutants 21/27/28/29 all caught |
| B2 | Settings / About / Help copy qualified for the preview | **Partly** — Settings, About and the Help note are correct; **Account and Meds are not** (R4-4) |
| C1 | `apple-mobile-web-app-capable` meta removed | **Yes** — 4g.2 matches the tag, not the comment; mutant 23 caught |
| C6 | no sample row dated in the future | **Yes**, and it is the cause of R4-2 |
| Q2 / Q3 | Help topic and About paragraphs rewritten for the preview | **Yes** |
| — | commit `e219796`'s three claims (dead patch deleted, build assertion added, mutants 21/28 re-aimed) | **All three verified**, the assertion falsified by hand |

## Repository state on exit

`git status --porcelain` empty. `demo/index.html` md5 `630f8e4f393840173d70af941ee4f3d4`, identical to
`git show HEAD:demo/index.html`. `index.html` md5 `b21e6d891f6147adc1cda760f0fbba24`. No
`.falsify-backup` left behind. No HTTP server left running. Nothing committed, nothing pushed, and
this is the only file written.

## What would turn this into SHIP

1. **R4-1** — correct the two seed lines to the app's own symptom shape, plus a check that the demo's
   Symptoms screen is non-empty and a mutant that reverts it. (Blocking.)
2. **R4-2** — stagger the clamped timestamps. (Ship with 1; one line.)
3. **R4-3** — hide or rewrite the Settings notifications section under `DEMO_MODE`.
4. **R4-4** — qualify the Account and Meds copy, and widen `4f.3` past the Settings screen.

R4-5 through R4-9 are worth doing and none of them needs to hold the release. A delta pass over
1–4 is enough; I do not need to re-audit the isolation claim, which I consider proven.
