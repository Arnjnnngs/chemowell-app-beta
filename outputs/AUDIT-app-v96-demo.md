AUDITED-COMMIT: ea60df762d2ca73683c6095148c894da6918f20e
VERDICT: DO NOT SHIP

Zero Day Auditor — the gala preview, at a head no auditor has read. Scope `git diff 6dd6156..HEAD`
(`ac4d592` + `ea60df7`). Read-only: nothing in the repo was edited, committed or pushed; every
mutation below was done in an isolated `git archive` export under a scratch directory. The repo tree
is clean at the end of this pass and `demo/index.html` is still `c2bf483d3ef4d3b770a8a32517ed695e`.

**The banner sentence is true. I could not falsify it, and I tried hard.** That was the single most
important question in my brief and it is the one thing in this diff that is unambiguously right.
I am refusing anyway, on three things nobody has looked at:

* the falsification apparatus became a **tautology** in this commit — `sweep-demo.py` can no longer
  report SURVIVED for any mutant, and the release's own record already contains one false claim that
  this hid;
* the read-side storage checks, which exist to stop a visitor being shown Aaron's own data, **used to
  be falsifiable and are not any more** — a regression caused by new check 4e;
* the demo's own **guided tour is one tap from Settings** and opens by inviting a stranger to add
  their first medication, directly under a banner asking them not to enter real information — and
  Settings tells them, in the same screenshot, that everything is "stored on this device".

---

## WHAT I RAN

    node test/demo-isolation.mjs                     50 checks: 50 passed, 0 failed   EXIT=0
    node test/v75-no-other-patient.mjs               37/37 checks passed              EXIT=0
    node tools/build-demo.mjs                        deterministic; rebuild md5 == committed md5
                                                     (c2bf483d3ef4d3b770a8a32517ed695e, tree clean)
    bash -n release_check.sh                         EXIT=0

Plus, in an isolated export of HEAD: an anchor audit of all 20 mutants; nine full suite runs under
deliberate mutation (mutants 2, 10, 14, 16, 17, 20 applied to the shipped file; the generator
deprived of the D11 patch; the generator's banner sentence reverted; the app's version bumped with
the demo left stale); one `BATCH=19` run of `sweep-demo.py` with the generator deliberately broken;
three falsifications of `v75` section 1b; a browser pass as a visitor at 390×860 with screenshots;
and a Download CSV captured and read on the bytes.

I did **not** run `falsify/sweep-demo.py` over the corpus (it mutates the shipped file in place and I
am read-only) and did **not** run `./release_check.sh` end to end — it stops at the Quality Chain
gate before any suite, and the only change to that file in this diff is a comment (`38 checks` →
`50 checks`, which is P3 and is now correct). I reproduced the sweep's inner loop by hand instead,
which is strictly more informative than the sweep's own output: the sweeper prints
`50 checks: 49 passed, 1 failed` and never says **which** check failed.

---

## FINDINGS

### A1 — BLOCKER. `falsify/sweep-demo.py` can no longer report SURVIVED. The gate is a tautology.

New check **4e.1** (`test/demo-isolation.mjs:420`) runs `node tools/build-demo.mjs`, and the
generator writes to exactly one place — `demo/index.html` (`tools/build-demo.mjs:23,372`, no output
override). So the suite now **rebuilds the shipped artifact over the top of itself, mid-run.**

The sweeper's method is: write a mutant into `demo/index.html`, run the suite, require a non-zero
exit (`sweep-demo.py:90-99`). Every one of the 20 mutants targets that file. Any mutation of it
necessarily differs from a fresh rebuild, so **4e.2 fails for every mutant**, the suite exits
non-zero, and the mutant is scored CAUGHT — whether or not the check it was written to falsify did
anything at all. `survived` can never be non-empty. DEMO.md's `# 20 mutants, all CAUGHT` is now
guaranteed by construction rather than earned.

This project's own rule: *"A check that cannot fail is worse than no check (a literal `|| true`
shipped here)."* And it is **D6 recurring inside the release that fixed D6** — D6 was "mutants
scored CAUGHT by a 30-second click timeout, so no check named the defect." The mechanism changed;
the defect is identical.

Reproduction: A2 and A3 below are two measured instances.

### A2 — BLOCKER. The D11 fix has no check, and two documents say it has one.

`DEMO.md`: *"Gated directly, with its own mutant."* `outputs/PM-demo.md`, D11 row: *"Gate read at
HEAD, mutant 20 pins it."* Both are false.

Measured, two ways:

1. **Mutant 20 applied to `demo/index.html`** (what the sweeper does):

       ---- A-mutant20-on-demo-file ----
         FAIL  4e.2 the committed demo IS a current build of index.html
       50 checks: 49 passed, 1 failed     EXIT=1

   One failure, and it is the drift check. No notification check fires. The sweep calls this CAUGHT.

2. **The way the gate would actually be lost** — deleted the `patch('no native permission retry', …)`
   block from `tools/build-demo.mjs` and rebuilt:

       $ grep -A1 'async function retryNotifPermission' demo/index.html
       async function retryNotifPermission() {
         if (notifActionBusy) return;          <-- the gate is gone

       ---- C-generator-lost-D11-gate ----
       50 checks: 50 passed, 0 failed     EXIT=0

   The generator is the source of truth and the demo is regenerated on every build, so this is the
   only direction that matters. **Nothing in the suite asserts this gate.** 4d.1 asserts
   `requestNotifPermission`; 4d.2 asserts `sendNotif`; neither mentions `retryNotifPermission`.

   The generator's own comment predicted exactly this — *"that door reopens with every 4d check still
   green, because none of them touches this function"* — and then the patch was added without the
   check that sentence calls for.

**I have moderated this myself** (see "findings I falsified"): the control that calls
`retryNotifPermission` is `btn('Turn on notifications', retryNotifPermission)` at `demo/index.html:10483`,
inside `renderNativeNotifStatusCard()`, which renders only when `isNativeApp()` — false in a web
preview. So losing the gate is not reachable by a gala visitor today. It is a BLOCKER because the
*record claims a guard that does not exist*, which is the failure mode this repo's Rule 7 and its
whole audit history are about, not because a visitor can be prompted tomorrow.

### A3 — SERIOUS. The read-side checks (5.1–5.4) were falsifiable before this commit and are not now.

Section 5 re-reads the file at `test/demo-isolation.mjs:436` — **after** 4e.1 rebuilt it at line 420.
So any mutant to the shipped file is erased before the read-side checks look.

Measured with **mutant 2** — the shim falling back to real `localStorage` for a key it has not
seeded, i.e. precisely the mutation that would hand a visitor whatever the beta left on the shared
origin:

    ---- B-mutant2-on-demo-file ----
      FAIL  4e.2 the committed demo IS a current build of index.html
    50 checks: 49 passed, 1 failed     EXIT=1

All six `5.1` checks **passed** with the mutant on disk. That they would have caught it is not a
guess — the mutated file contains the string they test for:

    mutant-2 file contains window.localStorage: True
    => check 5.1 as written (!demoSrc.includes(form)) would be: False

Nothing else catches mutant 2 either: it only falls through on an *unseeded* key, and the demo seeds
its own profile, so `1.3`/`1.6` stay green. Before `ac4d592` this mutant hit a named check. After
it, the suite's only word on the read side is "the file differs from a rebuild".

The same applies to `5.2`, `5.3`, `5.4` and to mutants 1, 3 and 11 as source assertions.

**This is the answer to "did any of this break something that previously worked?" — yes.**

### A4 — SERIOUS. 4e.2 repairs the condition it reports, then passes. It can fail only once.

The real drift case: bumped `APP_VERSION` in `index.html` to `app-v97` and left `demo/index.html`
alone.

    demo md5 before run1: c2bf483d3ef4d3b770a8a32517ed695e
    ---- F1-stale-demo-first-run ----
      FAIL  4e.2 … run `node tools/build-demo.mjs` and commit the result
    50 checks: 49 passed, 1 failed     EXIT=1
    demo md5 after run1:  2b3f7e04b13558d6defd3114179c4445     <-- the SUITE rewrote the shipped file
    ---- F2-stale-demo-second-run ----
    50 checks: 50 passed, 0 failed     EXIT=0

Running a test silently modified a tracked, shipped artifact, and the ordinary human response to a
red check — run it again — turns it green. The failure message tells you to do the thing that has
already been done to your working tree without being asked.

The safer design is still sitting in the file, abandoned: `const tmp = path.join(REPO_ROOT_TMP,
'demo-driftcheck.html')` at line 417, never written to, `unlinkSync`-ed at line 428. Building to that
path and diffing fixes **A1, A3 and A4 in one change.**

Scope note in fairness: `release_check.sh` runs suites inside a `mktemp -d` `git archive` export
(lines 79-80, 1023), so the gate itself is not corrupted by this. The damage lands on the command
`DEMO.md` tells a human to run.

### B1 — SERIOUS. The guided tour is two taps away and tells a stranger to add their first medication.

`tourDone: true` suppresses the **auto-start only**. `startTour()` is wired to a visible button —
`'Replay the walkthrough'`, `demo/index.html:11340`, inside the Settings screen. Measured in the
demo: `Replay the walkthrough reachable: 1 visible: true`. Tapped it. Step 1 of 10, over five
already-seeded medications, under the PREVIEW banner (screenshot `04-tour-step1.png`):

> **Welcome — let's set up together.** ChemoWell works best once your medications are in. This quick
> guide walks you through adding your first medication and shows you where everything lives. It takes
> about two minutes.

Steps 3 and 4 are *"Add your first medication"* / *"Fill in the details"*, targeting `meds-add` and
`med-editor`. So the demo's own guide walks a stranger into the medication editor to type a drug
name and a dose, two inches below a banner that asks them not to enter real information. That is the
Voice's question 1 and question 2 failing at once, on the one surface in this repo that a member of
the public touches in person.

**And the documentation this commit added about it is wrong twice.** `DEMO.md`'s new section — the
answer to the PM's P5 — says the tour *"is switched off for visitors"* (it is not; it is merely not
auto-started) and that it can be reversed *"in one line (`tourDone: false`)"*. Setting that would
auto-start **this same card** on every visitor's first screen. The documented remedy makes the first
ten seconds worse, not better, and it is the only new documentation in the commit.

### B2 — SERIOUS. The banner is true; three screens around it contradict it.

Three passes have now examined one sentence. Nothing has read the rest of what a visitor can see.
On the **Settings** screen, in the same screenshot as the banner (`03-settings.png`):

| Line | Source |
|---|---|
| "Profiles, plans, home screen, units, and app data — **all stored on this device**." | `demo/index.html:11196` |
| "Each profile keeps its own medications and history, fully separate, **on this device**." | `:11204` |
| "Change this if your treatment plan changes … Your medications, doses and history **are all kept**." | `:11248` |

In **Help**, reachable from the drawer: *"Nothing you log is sent anywhere in either version. **It
stays on this device.**"* and, aimed at iPhone users specifically:

> **Add it to your Home Screen.** On iPhone, tap Share, then **Add to Home Screen**. This matters most
> on iPhone: Safari deletes a website's saved data after **7 days without a visit**, and your log is
> stored nowhere else. A Home Screen app is not treated as a website, so it is not cleared.

Followed at the gala, that advice leaves a guest with a permanent icon pointing at a folder `DEMO.md`
says will be deleted after the event. `"on this device"` occurs **23 times** in the shipped file.

The banner is true. The page is not. Cheapest honest fix is a generator patch over the two Settings
subtitles and that one Help topic, in the same style as every other DEMO_MODE patch.

### C1 — MINOR. "A preview must not be installable" is false on the one device that matters.

The generator removes `rel="manifest"` with the comment *"the demo must not be installable"*;
`DEMO.md` repeats it. The demo still ships `<meta name="apple-mobile-web-app-capable" content="yes">`
and `<link rel="apple-touch-icon" href="../icon-192.png">` (lines 7 and 10), and iOS Safari's Add to
Home Screen has never needed a manifest. On an iPhone — the device Aaron is being asked to test on,
and the likely gala device — the preview installs and launches standalone with an icon. Dropping the
manifest suppresses Chrome/Android's install prompt and nothing else. Say that, or add the iOS metas
to the patch list.

### C2 — MINOR. D9 corrected one stale comment and walked past its neighbour, eleven lines later.

`ac4d592` replaced the Capacitor-bridge comment because it described a guard that no longer exists.
Directly beneath it the demo still carries a ten-line comment ending *"This shim must load BEFORE the
filesystem script below"*, followed by a live `<script>window.synapse = { exposeSynapse: function(){} };</script>`
— and the filesystem script below is `<!-- filesystem bundle omitted in the demo build… -->`, removed
by this release's own patch 6c. Dead code plus a comment about a guard that is gone: the exact class
D9 named, in the same file, in the same commit that fixed D9.

### C3 — MINOR. The demo still has no working dose/ceiling guard, and DEMO.md implies it does.

The corrected F2 row says of the near-decorative regex: *"The real guard is the parsed check below."*
The parsed check (`v75` section 1b) inspects medication **ids** only. I planted the exact historical
leak — `name: 'Tylenol'` with `ceilingMax: 2500`, keeping the `demo-pain` id — and
`test/v75-no-other-patient.mjs` reported **37/37 checks passed**. Reframing the risk onto id-keyed
behaviour is defensible and I would not change it; the sentence claiming the old gap is covered is
not. Today's sample is clean; the stated risk is the next person making the preview look richer.

### C4 — MINOR. A second and third export route, in nobody's record.

F5 and D4 discuss "Download CSV". The demo's Export section also offers **"Save backup file"**
(measured present and visible) and a **Printable report**, with Help copy promising *"Everything
comes back, if you saved a backup file."* Whatever is accepted about the CSV applies to these; they
should be named rather than discovered by the next auditor. I captured the CSV route on bytes to be
sure it is real: `chemowell-sample-patient--demo--2026-12-11.csv`, 2,029 bytes, 51 lines, and it
survives the reload that clears everything else.

### C5 — MINOR. "The demo makes no external request at all" is one word too strong.

New comment, `demo/index.html:12-14`. True of page load — zero external `src`/`href` in the markup,
and the generator asserts it (`:330-335`). The banner's own "Join the waitlist" link is an external
navigation the visitor is explicitly invited to make. *"makes no external request on load"* is exact.

### C6 — MINOR, pre-existing, not a regression. The sample can be dated in the future.

The seed places today's rows at fixed clock hours (07:45, 08:10, 09:00, 09:10, 11:05, 14:30). Opened
before those times, Home reads "Last taken … just now" for readings stamped later today. Measured at
~05:40 UTC: TEMP, WEIGHT and BP all read "just now" for 07:45–09:10 stamps. Someone half-saw this —
`tools/build-demo.mjs:138,139` already exclude the 19:25 and 20:40 rows for `d === 0`. Not in my
diff, and harmless at an evening event; it will look wrong if Aaron checks it on his phone in the
morning, which is the one thing everyone is asking him to do.

### Observation, not a finding — 2.0 works, and the suite still dies behind it.

Mutant 10 (seen-version drift): `FAIL 2.0 no modal is covering the demo on arrival — a visitor's
first screen must be the app, not a changelog`. The check names the defect, which is exactly what D6
asked for and is a real improvement. The run then still aborted on a 30-second click timeout after
8 of 50 checks. D6 is reduced, not removed.

---

## WHAT HELD UP UNDER ATTACK

**The banner sentence — "it all resets when you reload".** I could not falsify it. I looked for
anything a visitor can do that survives a reload or outlives the tab:

| Vector | Result in the shipped demo |
|---|---|
| `localStorage` / `sessionStorage` | Both shadowed by module-scoped `const` Maps. Re-derived independently: the file has exactly two real `<script>` elements, the non-module one is `window.synapse = {…}` with no storage use, and **0** of the ~60 storage references fall outside the module the shim heads. 0 occurrences of `window./globalThis./self.` qualified forms. |
| IndexedDB · cookies · Cache Storage | 0 · 0 · 0 |
| clipboard · `window.print` · `showSaveFilePicker` | 0 · 0 · 0 |
| geolocation · getUserMedia · `sendBeacon` · XHR | 0 each |
| service worker | None registered; generator asserts `navigator.serviceWorker.register` absent |
| notification permission (persists per origin) | Both doors return early in DEMO_MODE |
| the sync backend | `const SYNC_API_BASE = ''` → `syncApiCall` throws `sync_backend_not_configured` before any `fetch`. See the residual-risk note below. |
| `history.pushState` | `{ cwBack: 1 }` only — no entered data |
| Download CSV / backup / printable | **The one thing that survives**, and only on an explicit tap |

The downloaded file is not "it". The two previous sentences were false because they made an absolute
claim about the *data* — "nothing here is saved", "nothing you enter is kept" — that the export
flatly contradicted. This one makes a claim about the *preview's state*, and I reloaded after
interacting and got the clean sample back. **It is the first of the three that is true, and it should
not be touched again.** Check 4.4 pins the exact sentence and 4.4b forbids both retired wordings;
reverting the sentence in the generator and rebuilding fails both, by name:

    ---- D-generator-banner-reverted ----
      FAIL  4.4 it tells the visitor the preview resets …
      FAIL  4.4b and it does NOT make the two claims that were false
    50 checks: 48 passed, 2 failed     EXIT=1

**D1's fix is real, and I reproduced D1's exact scenario rather than reading the code.** Broke a
generator anchor so `node tools/build-demo.mjs` throws — the ordinary case the moment an app change
moves a patch — and swept mutant 19:

      CAUGHT   19: the banner reverts to a claim the Voice already ruled false
      !! REGENERATION FAILED -- demo/index.html may be left mutated: … anchor missing: BETA pill
      !! regeneration did not reproduce the pre-sweep build -- restoring from the backup
      demo/index.html restored to the pre-sweep build
    mutants: 1   caught: 1   survived: 0   did not apply: 0     SWEEP EXIT=0
    md5 after:  c2bf483d3ef4d3b770a8a32517ed695e
    (no stranded backup file)

Byte-identical recovery, backup cleaned up, nothing stranded. The failure mode is genuinely inverted.
The only remaining path to `dirty` is a failed write, which is the right shape.

**The mutant corpus is correctly anchored.** All 20 anchors occur **exactly once** in the shipped
file and all 20 produce a different file — the re-anchored 5, 14 and 17 included. Mutants that reach
a **named** check, measured: 14 → `4b.5`; 16 → `4d.1` **and** `4d.3`; 17 → `4d.2`; 19 → `4.4` + `4.4b`.
Mutant 5 I verified by inspection only (my shell quoting failed to apply it; the corpus is fine —
the anchor audit scores it 1) and its replacement text defeats `4.2`, `4.3` and `4.4` by construction.
Mutants **2 and 20 reach no named check at all** — findings A2 and A3.

**D7's fix works.** The 4d.3 detail string now reports what happened: under mutant 16 it printed
*"the browser WAS asked for permission (the control was found and tapped)"*. A log that used to
contradict its own verdict now does not — and it also proves 4d.3 is not passing vacuously.

**`v75` section 1b is genuinely falsifiable**, three ways: a non-`demo-` id → `FAIL every medication
id in the demo is demo-prefixed | NOT demo-prefixed: nausea-med`; `Zofran` → that **plus** `FAIL no
demo medication uses an id the app has a rule for`; renaming `const meds = [` → `FAIL the demo's
seeded medication list could be parsed — the sample moved, this check is now blind, which is worse
than absent`. That last one is the right instinct and is rare in this repo.

**The central safety property holds at THIS head, re-derived rather than inherited.** 50/50 and 37/37
green; the static analysis above; and the suite run left the repo tree clean with `demo/index.html`
md5-identical to both the committed bytes and the deterministic rebuild.

---

## FINDINGS I FALSIFIED BEFORE REPORTING THEM

1. **"The tour is broken in the demo."** `TOUR_STEPS` targets `nav-meds`, `meds-add`, `med-editor`,
   `quick-log`; `grep 'data-tour="nav-meds"' demo/index.html` returns **0**. I nearly filed it. It is
   wrong, and wrong for the reason this repo keeps writing down: the app is an `h()` renderer, so
   those are object keys (`'data-tour': 'nav-' + …`), not literal HTML. At runtime the page carries 7
   `[data-tour]` elements and the highlights work. The tell I should have taken first: the same grep
   returns 0 against the beta's own `index.html`, so the "defect" would have been in production for
   months. **Presence checks pass on nonsense here as everywhere — and absence checks fail on it.**
2. **"4d.3 passes vacuously because its button is native-only."** The native card's
   "Turn on notifications" is indeed unreachable on web, but the web branch's button
   (`demo/index.html:13622`) carries the *same label* and calls the gated `requestNotifPermission`.
   4d.3 taps a real control; mutant 16 proves it fails when the gate goes.
3. **"The banner is false because of the CSV."** Argued in full above and rejected. The export
   defeated the previous two sentences; it does not defeat this one.

---

## WHAT I COULD NOT CHECK, AND WHY

* **A real iPhone.** Chromium only here. This bears directly on C1 (Add to Home Screen is an iOS
  behaviour), on the Web Share route in `deliverFile` (`navigator.share({files})`,
  `demo/index.html:11574` and `:11743` — on iOS that hands the CSV to another app, which is the
  clearest case of a visitor's data outliving the tab, and I can only read the code for it), and on
  the banner's four-line wrap at 390px. Three passes have now flagged this; it is still the only
  check no script here can do.
* **`./release_check.sh` end to end.** It stops at the Quality Chain gate before any suite, and that
  gate's state is unchanged by this diff. Once this file lands it will match `outputs/AUDIT*app-v96*`
  — and with `VERDICT: DO NOT SHIP` the gate will still refuse, correctly.
* **The sweep over the full corpus.** Read-only, and it mutates the shipped file. Reproduced its
  inner loop in an isolated copy instead, which is what produced A1–A3.
* **The venue's network.** 4c covers the hanging-CDN case synthetically and the bundles are gone.
* **One residual I can only name:** the demo's safety against a network write depends on
  `SYNC_API_BASE` staying `''` in `index.html`. Nothing in the generator asserts it and no check
  covers it. That is D11's shape exactly — one patch's safety silently resting on an unrelated
  constant — and it should get an `assertAbsent`-style guard in the generator when A2 is fixed.

---

## WHAT HAS TO HAPPEN BEFORE THIS SHIPS

1. **Make 4e build to a temp path and diff**, instead of rebuilding over `demo/index.html`. One
   change; it closes A1, A3 and A4 together, and the abandoned `tmp` variable shows it was the
   intended design.
2. **Assert the `retryNotifPermission` gate** the way 4d.1 and 4d.2 assert theirs — one line — or
   strike *"with its own mutant"* from `DEMO.md` and *"mutant 20 pins it"* from `outputs/PM-demo.md`.
   Then re-run the sweep and confirm a mutant can still be scored SURVIVED.
3. **Decide the tour.** Patch `startTour`'s entry point out of the demo build, or rewrite step 1 for
   DEMO_MODE. **Do not set `tourDone: false`** — and correct the `DEMO.md` section that recommends it.
4. **Decide what to do about "all stored on this device"**, "are all kept", and the Add-to-Home-Screen
   advice. Two Settings subtitles and one Help topic, patchable in the generator.
5. **C1, C2, C3, C5** — sentences and a dead `<script>`. Minutes.

Nothing is live; `origin/main` is elsewhere and no visitor can reach this. The artifact is safe, the
isolation property holds, and the banner is finally honest. The cost of fixing all of the above is
one working session, and it is a great deal cheaper than handing a stranger a phone that invites them
to type their medication in.
