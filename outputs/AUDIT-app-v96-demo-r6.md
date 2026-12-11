# Zero Day Audit — the gala demo, round 6 (narrow delta pass over round 5)

AUDITED-COMMIT: cda88e0484b324c34527c3b7b0364025bc518d9c
VERDICT: SHIP

## The headline, in one sentence

**Round 5's BLOCK is dead and it was killed as a class, not as an instance:** every one of the
twelve screens a guest can reach now opens clean at both phone widths with zero page and zero
console errors, Notes renders both seeded notes, Report a problem shows no stack trace, and the
new check `4k` catches not only the Notes crash that caused the BLOCK but also a break I invented
on a different screen it had never been told about. All nine delta items are FIXED. I found three
new things, all minor, none of them visitor-facing enough to hold a release: one inert seeded field
with no reader, one guard whose failure *message* is misleading while its assertion is correct, and
one copy nit in a tour sentence.

This was a scoped pass, as instructed: I did not re-derive the storage-isolation claim from
scratch (round 4 proved it with an independent probe and said it needs no re-auditing), and I did
not re-walk every earlier round's findings.

---

## The delta, item by item

### 1. R5-1, the BLOCK — the seeded kinds versus their writers — **FIXED, and swept as a class**

**What I RAN.** Served the committed build over HTTP and walked every destination at 360 and 390.

* **Notes renders.** `DEC 10 Thursday — "Ate better today. Ask the nurse about taking the evening
  tablet with food."` and `DEC 7 Monday — "Tiredness worst mid-afternoon. Resting after lunch
  helped."` Zero errors.
* **Eleven-plus screens, zero errors.** Five bottom tabs (Home, Meds, Reports, In-Patient,
  Symptoms) and seven menu destinations (Account, Calendar, Notes, What's new, Help & FAQ, Report a
  problem, Settings). At **360** and **390**: `scrollWidth - clientWidth === 0` on every one, no
  clipping, no overlap, and **zero** page errors and **zero** console errors across the whole run.
* **Report a problem is clean.** It reads *"Nothing so far…"* under *WHAT THE APP NOTICED ON ITS
  OWN*, and my regex for `TypeError` / `at …index.html:NN` / `Uncaught` found nothing on it.

**The class, which is what round 5 actually asked for.** I compared every seeded kind against the
writer that produces it, by reading the writer rather than the generator's comment about it:

| seeded kind | the app's own writer | verdict |
|---|---|---|
| notes | `saveNote()` → `{id, date:'YYYY-MM-DD', text, createdAt, updatedAt}` | **matches** (`dayKey()`) |
| appointments | `confirmApptModal()` → `{title, note, reminder, ts, color}` + `reminded` | **matches**; invented `lead`/`where` are gone (`.lead` now 0 occurrences) |
| profiles | `ps.list.push({id, name, createdAt})` + `activeId` | matches |
| entries: `temp`, `weight`, `blood_pressure`, `chemo_date`, doses | as round 5 verified | matches; units are the app's own enum |
| symptoms | `logSymptom()` → `medId:'symptom_<type>'` + `symptomType` | matches; renders under real names |
| medication config | every field (`quickLog`, `gapH`, `ceilingMax`, `ceilingUnit`, `windows`, `pills`, `sub`, `alerts`, `doses`) is read by the app | matches |
| prefs | all read **except `onboarded`** | **see R6-1** |

Behaviourally confirmed too: History's day summary reads **`4 doses · 1 temp · 1 wt · 1 BP · 1
symptom`** — symptoms counted as symptoms, which was the vivid half of round 4's BLOCK.

### 2. New check `4k`, the class guard — **FIXED, and I made it fail twice**

* **Corpus mutant 35** (a note keyed by timestamp again): `4k.2` goes **RED** naming the screen and
  the error — *"Notes -> pageerror: Cannot read properties of undefined (reading 'localeCompare')"* —
  and `4k.3` goes RED too. That is round 5's exact BLOCK, now caught by a check.
* **My own mutant, on a screen `4k` was never told about.** I injected
  `__r6_boom_undefined_fn();` into `renderInPatient()`. `4k.2` went **RED**: *"In-Patient ->
  pageerror: __r6_boom_undefined_fn is not defined"*. The guard is the class, not the instance.

Both restored by regenerating; `demo/index.html` md5 identical afterwards.

### 3. R5-2, "your data is kept on this device" — **FIXED, and I swept it myself**

I did not trust `4j.0`. Two independent passes:

* **Rendered.** My own promise regex over the Help landing, every Help category I could reach, the
  Help topics, Account, the **erase-all-data confirmation modal**, Report a problem, Settings,
  What's new, Calendar and Notes: **zero hits.** The erase modal — round 5's worst case, where the
  scare sentence sat on the destructive control — now reads *"This preview stores nothing, so there
  is nothing to erase — reloading the page already puts the sample back exactly as it was."* The
  self-contradiction round 5 named is gone.
* **Source.** The phrases still exist in the file, so I checked whether `4j.0`'s notion of
  "guarded" is real. It requires `DEMO_MODE ?` on the same line within 500 chars. I then read the
  five lines round 5 named individually and confirmed the **demo branch carries the safe text** and
  the promise sits on the non-demo branch, e.g. `DEMO_MODE ? "This is a preview, so nothing typed
  here is stored or sent anywhere."` and `DEMO_MODE ? "In the real app none of this loses your
  data. In this preview a refresh starts the sample over…"`.

### 4. R5-5, the midnight window, third attempt — **FIXED**, measured at all nine clocks

Driven with `page.clock.install()` on Sat 12 Dec 2026, reading the sample back through the demo's
own hook and then reading the rendered Home:

| clock | rows today | future | pushed into yesterday | distinct minutes |
|---|---|---|---|---|
| 00:01 | 0 (dropped by design) | 0 | **0** | — |
| 00:03 | 0 | 0 | **0** | — |
| 00:07 | 0 | 0 | **0** | — |
| 00:13 | 0 | 0 | **0** | — |
| 00:20 | 6 | 0 | 0 | **6** |
| 06:00 | 6 | 0 | 0 | **6** |
| 12:00 | 6 | 0 | 0 | **6** |
| **19:30 (gala)** | **6** | **0** | **0** | **6** |
| 23:59 | 6 | 0 | 0 | **6** |

Round 5's two defects are both gone: no row lands on *yesterday 11:59 PM* at 00:01, and no two of
today's rows share a minute anywhere. Zero console errors at every clock.

**19:30, the real look.** Today's rows keep their natural clock hours — 07:45, 08:10, 09:00, 09:10,
11:05, 14:30 — because at gala time nothing is clamped at all. Vitals read *TEMP 97.8°F 11h ago ·
WEIGHT 168 lbs 12h ago · BP 118/74 10h ago*. Nothing says "just now", nothing says "0m ago", no
missed-dose banner, no `Early` flag. This is the screen a guest will actually see and it is the
calmest of the nine.

### 5. R5-4, check `4h.4` could not fail — **FIXED**, confirmed by name

Applied corpus **mutant 31**. Round 5 measured four `4h` checks red with `4h.4` staying green.
Now **five** go red and `4h.4` is named among them:

    FAIL  4h.4 History counts symptoms as symptoms, not as doses — day summaries:
          3 doses · 1 temp · 1 wt · 1 BP / 4 doses / 4 doses · 1 temp / 3 doses · …

The diagnostic now prints real day summaries rather than matching the History screen's own blurb,
which is the proof that the digit-before-the-noun repair did what it claims.

### 6. R5-6, the single canary — **FIXED**, and the residual risk assessed honestly

**Mutant 36** (the shim forwards app-shaped keys to real storage) and **mutant 37** (the same
fallback reached through `Reflect.get`) are both **CAUGHT**. Those are two of round 5's three
survivors.

**The third route — a read that bypasses the shim entirely rather than falling back through it —
is still open by construction, and I think the build-time shape guard is sufficient for tomorrow.**
Reasoning stated separately from measurement:

* **What I RAN.** The guard's regex now covers `window|globalThis|self|top|parent|frames|opener|
  document.defaultView` with dotted, **optional-chained** and **bracket** forms, plus a separate
  `getOwnPropertyDescriptor` check on `Window.prototype`/`window`; comment-line matches are
  reported, not fatal. I then counted the dynamic routes the regex cannot see, in the shipped
  artifact: `Reflect.get` **0**, `new Function` **0**, `eval(` **0**, `<iframe` **0**,
  `contentWindow` **0**, `getPrototypeOf` **0**, `defaultView` **0**, `globalThis` **0**,
  `getOwnPropertyDescriptor` **0**, `Window.prototype` **0**, `indexedDB` **0**,
  `document.cookie` **0**, `caches.` **0**, `new Worker` **0**, `postMessage` **0**,
  `XMLHttpRequest` **0**, `sendBeacon` **0**, `WebSocket` **0**, `EventSource` **0**, dynamic
  `import(` **0**, `top.localStorage` **0**, `parent.localStorage` **0**. I also read the shim
  itself: two plain `Map`s, every accessor in-memory, **no fallback branch of any kind**.
* **What I REASONED.** An off-shim read has to name a storage object somehow. The static forms are
  refused at build time; the dynamic forms that would evade that refusal are all absent from the
  file, and absence measured by grep is a stronger claim than a probe for a negative. The artifact
  is generated deterministically from `index.html` by asserted patches and is frozen for tomorrow.
  So the residual is **not a risk for the gala**. It would become one if someone hand-edited the
  demo later and introduced a dynamic form — the guard is a shape guard, not a semantic one, and it
  should not be described as closing that route.

### 7. R5-3, tour step 5 naming symptoms the picker lacks — **FIXED**, verified in a browser

Step 5 now reads *"Symptoms like **nausea, vomiting, fatigue** are logged here…"*. I opened the
picker and read its options: `Select…, Nausea, Vomiting, Fatigue, Mouth Sores, Neuropathy
(Numbness/Tingling), Headache, Dizziness, Skin Reaction/Rash, Other`. **All three named examples
are offered.** See R6-3 for a copy nit in that same sentence.

### 8. The build refuses a file that cannot parse — **FIXED**, falsified

Tested **outside the repository**: mirrored `index.html` into a scratch directory and ran the
generator there with that as cwd, so nothing tracked was touched. Control build: exit **0**, 47
patches, 1,220,269 bytes. Then I injected `const __r6_bad_syntax = ;` immediately after the module
tag — leaving every patch anchor intact — and rebuilt: **exit 1**, thrown from the parse-guard
block, naming the syntax error. The guard fires.

### 9. `cda88e0` — `DEMO.md` matches what ships — **FIXED**

* The tour section now describes the six steps that ship, why the app's own setup walkthrough was
  wrong for a stranger, and both earlier half-fixes. No remaining claim that the tour is removed.
  (Line 118's *"left a visitor landing on a populated Home with no orientation"* is past-tense
  history of the second half-fix, not a current claim — correct as written.)
* The sample is now described as *"four logged symptoms across three types, a treatment date, two
  upcoming appointments and two notes"*, which is exactly what I measured
  (`symptom_nausea`×2, `symptom_fatigue`×1, `symptom_headache`×1; 1 `chemo_date`; 2 appts; 2 notes).
* `4k.4`'s `: true` branch is replaced by an assertion that the Calendar still renders.
* The stated numbers — 108 checks, 40 mutants — match what I ran.

---

## New findings

### R6-1 — LOW — a seeded pref with no reader: the last member of the R5-7 class

**File:** `tools/build-demo.mjs:134` → `demo/index.html:169`. The prefs seed carries
`onboarded: true`, and **`onboarded` has zero occurrences anywhere in `index.html`** — the app never
reads it. `renderSetup()` is gated on `patientName`, which the sample does seed, so the welcome
screen is correctly suppressed either way.

**Reproduction:** `grep -n onboarded index.html` → no matches; the only hits are the generator and
its output.

**Why it is a finding at all:** this is precisely the class round 5 raised as R5-7 and this release
swept — `lead` and `where` were removed from the appointment seed for exactly this reason. One
member of the class was left behind. **Impact: none.** It is inert data that no code path reads and
nothing renders. It should be deleted the next time the generator is touched, not tomorrow.

### R6-2 — LOW/INFO (guard diagnostic) — `4k.3` reports "clean" on the run where it fails

**File:** `test/demo-isolation.mjs:963`. The assertion is correct and bites; the **message** is
wrong. The assertion tests
`!/\bat \w+ \(|TypeError:|ReferenceError:|Cannot read properties of/`, but the diagnostic string is
built from `report.match(/TypeError:…|Cannot read properties of…/) || ['clean']` — which omits
`ReferenceError:` and `\bat \w+ (`.

**What I RAN:** my In-Patient mutant raises a `ReferenceError`. The suite printed:

    FAIL  4k.3 Report a problem is not showing the visitor a stack trace — clean

A check that fails while printing *"clean"* is the kind of thing that sends the next session looking
in the wrong place — the same category as round 5's R5-11. Fix: widen the message regex to the
alternation the assertion already uses. **No visitor impact; it does not weaken the gate**, which
exited non-zero correctly.

Worth saying plainly, because it is also good news: that run proves the Report a problem screen
genuinely *does* surface a thrown error to a visitor, so `4k.3` is a real guard rather than a
decorative one.

### R6-3 — LOW (copy) — tour step 5's generated list has no conjunction

The sentence reads *"Symptoms like nausea, vomiting, fatigue are logged here"*. Every example is
true and offered by the picker (item 7 above), so this is not the R5-3 defect returning — but the
generated list is joined with commas only, so it reads like a sentence that was cut off. *"nausea,
vomiting or fatigue"* is one word of change in the joiner. Cosmetic.

---

## The gala walkthrough, in plain words

I served the demo over HTTP and used it the way a stranger at a gala would, at 360 and 390 wide,
with the clock set to 19:30 on Saturday 12 December.

**The tour.** It starts by itself. Six steps, labelled *GUIDE · STEP n OF 6*, each one rendering
properly at both widths, each with a way forward (*Show me*, then *Next*, then *Finish*) and a
*Skip guide* always available. The PREVIEW banner and *Join the waitlist* stay visible behind all
six steps. It closes itself at the end and the marker is gone. Zero errors. The six steps read
plainly and truthfully: a look around, logging a dose, the Meds tab, Reports, Symptoms, and a close
that points at the waitlist. Nothing in it asks a visitor to type a detail or opens an editor.

**Logging.** I tapped Ondansetron *8 mg*; a confirm sheet appeared and I confirmed. The sample went
from 53 entries to 54 — exactly one write — and Home immediately updated to *"Last taken ·
Saturday 12/12 · 8 mg"* with *"Next dose at 3:30 AM"*, the 8-hour gap applied correctly. I then
logged a **Dizziness** symptom from the picker: 54 to 55, and it appeared on the Symptoms screen
both in the *HOW OFTEN* summary (*Dizziness · 1 · today*) and as a dated row (*12/12/2026 7:30 PM*).
History's day summary counted it as a symptom, separately from doses.

**Reports.** The hub lists History, Weight, Temperature, Blood Pressure, Bowel Movement and
Appetite, each with a real latest value (*168 lbs latest*, *97.8°F latest*, *118/74 mmHg latest*).
The Weight report draws a labelled trend chart with a sensible axis (166→173) and dated ticks. Two
reports read *No entries yet* / *Not yet logged for today*, which is honest rather than broken.

**Settings, Help, reload.** Both open clean. Help offers sixteen categories and a search. Reloading
returns the sample to 53 entries with my dizziness gone and the tour starting again — the reset
promise on the banner is literally true.

**Nothing to report on layout.** No horizontal scroll anywhere (`scrollWidth - clientWidth === 0` on
every screen at both widths), no clipped or overlapping text, no dead end, no console error, and
nothing that would make a stranger think the product is unfinished.

**The Voice's three questions.**
1. **Is it true?** Yes, on everything I could reach. The banner, the erase modal, the Report a
   problem note and the notifications note all describe a preview that keeps nothing, which is what
   it does. The persistence promises that would have been false here are all on the non-demo branch.
2. **Would a tired non-technical person understand it?** Yes. The tour is in plain words and the
   screen subtitles say what the screen is for.
3. **Does any number on screen belong there?** I looked for the *"5.6 L per procedure"* class
   specifically and there is none: no `avg`, `average`, `per day`, `per dose`, `per procedure` or
   `rate` anywhere on Reports. Every number I found is either a reading, a latest value, a count, or
   a dated trend — all of which a clinician would actually use. One thing I checked and cleared: the
   Reports hub says *"53 recorded entries"* while storage held 54, a consistent −1 because the
   `chemo_date` treatment date is not a log entry. That is defensible and I am not raising it.

---

## The iPhone / iOS-Safari exemption — written down, because nobody can discharge it before tomorrow

**This sandbox has Chromium only, and Aaron uses Android.** Everything above was measured in
headless Chromium at 360 and 390 CSS pixels. None of the following has been verified on an iPhone
and none of it can be before the gala:

* **Rendering.** iOS Safari's font metrics, safe-area insets, bottom-bar overlap and rubber-band
  scrolling differ from Chromium. My `scrollWidth - clientWidth === 0` result does not transfer.
* **Module-scope `const` shadowing of `localStorage`.** This is the whole isolation mechanism. It is
  correct per spec and Chromium honours it; that it behaves identically on JavaScriptCore is
  **reasoned, not measured**.
* **Add to Home Screen**, the notification permission UI, and iOS's 7-day site-data eviction.
* **Also not tested:** a real venue network or captive portal (moot for data — the demo makes no
  off-origin request at all, and `SYNC_API_BASE` is still the empty string), and how any of this
  reads on a projector or at a distance.

**This exemption has been carried unchanged since round 1 and nobody has discharged it.** The
practical mitigation is unchanged and cheap: open the demo once on an iPhone before the doors open,
and if anything looks wrong, hand guests an Android phone.

---

## What I RAN versus what I REASONED about

**RAN:** both suites (`test/demo-isolation.mjs` → **108 checks, 108 passed, 0 failed**;
`test/v75-no-other-patient.mjs` → **37/37**); the corpus batch 31–37 (**7 mutants, 7 CAUGHT, 0
survived, 0 did not apply**, `demo/index.html` restored byte-for-byte); mutants 31 and 35
individually for their named red checks; one mutant of my own on `renderInPatient`; the demo at nine
clock times through `page.clock.install()`, reading the sample through the demo's own hook and the
rendered Home; all twelve reachable screens at 360 and 390; the six tour steps at both widths; a
dose and a symptom logged and confirmed in Today, Symptoms, History and Reports; a reload; my own
rendered sweep for persistence promises over Help, the erase modal, Report a problem, Settings,
What's new, Calendar and Notes; the seed-versus-writer comparison for every seeded kind; the
twenty-two escape-route greps; the shim read directly; and the build's parse guard falsified in a
mirror directory outside the repository.

**REASONED, not measured:** that module-scope `const` shadowing behaves identically on iOS Safari
(spec, not a measurement); that the absence of every dynamic escape route from the shipped file is
total — that is a grep, which for an absence claim is stronger than a probe but is still static;
that `4j.0`'s same-line `DEMO_MODE ?` lookback cannot be satisfied by a promise sitting *inside* the
demo branch — I checked the five lines round 5 named by hand and all five put the safe text on the
demo side, but I did not hand-verify all twenty-odd.

## Repository state on exit

`git status --porcelain` is **empty in both repositories**. `demo/index.html` md5
`b208796e157fb443a9027c9723c6cf33`, `index.html` md5 `b21e6d891f6147adc1cda760f0fbba24`, `sw.js`
md5 `a134de8d227ea565ca029d3c3b749487` — **all three identical to the start of this pass**. No
`.falsify-backup` left behind. The HTTP server on 8099 was killed with the safe form from constraint
2 and is confirmed down. Nothing was committed or pushed, and this report is the only file written.

**`/home/user/care-tracker` was never touched.** I read nothing from it in this pass, opened nothing
in it for writing, executed nothing in it, served nothing from it, pointed no browser at
`arnjnnngs.github.io/care-tracker/`, and made no Firestore access of any kind. Its working tree is
clean.

## Why SHIP

A stranger at the gala opens a populated, calm Home screen behind a banner that tells them the
truth, is walked through six orientation steps that name only things the app actually offers, can
tap every tab and every menu item without hitting an error or a dead end, can log a dose and a
symptom and watch them land in Today, Symptoms, History and Reports, and gets the clean sample back
when the next guest reloads. Nothing on screen promises them their data is kept, no number on screen
misleads them, and nothing the page runs can read or write the owner's own data on the shared
origin. The three findings above are a dead field, a misleading error message in a test, and a
missing "or". None belongs in a verdict.
