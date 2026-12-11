# Zero Day Audit — the gala demo, round 5 (delta pass over round 4)

AUDITED-COMMIT: f60e540f3445441cfa82bd8a644a86a4003aff91
VERDICT: DO NOT SHIP

## The headline, in one sentence

**A visitor who taps `Notes` in the menu gets nothing, and the preview then shows them the crash:**
the sample seeds notes with a `ts` field where the app's own `saveNote()` writes `date`, so
`renderNotesView()` throws `TypeError: Cannot read properties of undefined (reading 'localeCompare')`
at `demo/index.html:10126`, the screen never opens — and **Report a problem** renders the failure
back at the visitor under the heading *"WHAT THE APP NOTICED ON ITS OWN"* as a raw stack trace with
a file path and a line number.

Round 4's BLOCK was *"a seed written against an imagined schema, structurally valid, every gate
green, visible only by rendering it."* The symptoms were fixed. **The class was not swept**, and the
next member of it is worse than the one that blocked: it is an uncaught exception, on a drawer item
every visitor can reach in two taps, with a technical error report as the visible consequence.

The fix is one field in the generator's note seed, proven below, plus a check per seeded kind.

---

## Round 4's findings, one at a time

### R4-1 — the symptom seed — **FIXED for symptoms, NOT FIXED as a class**

**Fixed, measured by rendering.** Symptoms tab: `HOW OFTEN` bars reading *Nausea 2 · yesterday*,
*Fatigue 1 · 2 days ago*, *Headache 1 · 5 days ago*, then four named rows with real labels and the
two notes. History day summaries read **`3 doses · 1 symptom`**, `3 doses · 1 temp · 1 symptom`,
`3 doses · 1 BP · 1 symptom` — symptoms are no longer counted as doses. No row is labelled with an
internal id (`/\n\s*symptom\s*\n/` → false). Zero page errors on that path.

**Not fixed as a class.** I compared every other seeded kind, field for field, against the writer in
the app that produces it. Two are wrong — see **R5-1** (notes, BLOCK) and **R5-7** (appointments,
LOW). The ones that are right: `temp` matches `{medId,temp,unit,dose,mg,ts}`; `blood_pressure`
matches exactly; `chemo_date` matches `{medId,dose,mg,ts,loggedAt}`; medication doses match
`{medId,dose,mg,ts(,pills)}` apart from Senna omitting `mg`, which every consumer reads as `e.mg||0`
and which renders correctly. No `undefined`/`NaN` and no `.0 lbs` reaches any screen.

### R4-2 — the collapsed clamp — **FIXED BUT: it regresses for the first ~13 minutes after midnight**

Fixed and measured everywhere else. At 07:05 I reproduce the claim exactly — **6:06, 6:16, 6:25,
6:35, 6:44, 6:54** — and 06:00, 00:20, 01:30, noon, 14:35, 18:30, 20:00 and 23:59 are all clean: no
future row, a populated day, six distinct minutes, nothing absurd, no `Early`, no missed flag, no
`0m ago`. At gala time (evening) nothing is clamped at all, because today's evening rows are not
seeded, so the screen a visitor sees tomorrow is the plain sample.

But the lower bound does not do what its comment says. `lo = Math.min(Math.max(dayStart+5min,
hi-N*11min), hi-1000*N)` with `hi = now-90s`:

* **00:01** — `hi` is *before midnight*, so `Math.min` wins and all six of today's rows land on
  **yesterday at 11:59 PM**. Today is empty: `TODAY — No doses logged yet today.` and all three
  vital tiles read **"yesterday"**. The generator's own comment says *"the lower bound stops the
  rows crossing midnight backwards"* and *"the day must not look empty either"*. Both false.
* **00:03 / 00:06 / 00:07** — all six rows on **one minute** (12:01 AM, 12:04 AM, 12:05 AM), with
  **TEMP, WEIGHT and BP all reading "2m ago"**. That is round 4's screen, verbatim.
* **00:10** — four distinct minutes for six rows. Clean from about **00:13** onward.

`4i` drives only 07:05 and 00:20 — the first is far outside the window and the second is seven
minutes past its edge. And `4i.2` demands `minutes.size >= Math.min(3, rows.length)`, i.e. three
distinct minutes out of six, so the 00:10 state would pass it.

### R4-3 — the dead notification control — **FIXED**, verified in all three permission states

With `Notification.permission` forced to `default`, `granted` and `denied` in turn: `Turn on
notifications` count 0, `Check again` count 0, `[data-demo-notif-note]` count 1, `Allow`/`Enable`
count 0, `requestPermission()` calls **0**, `Notification` constructions **0**, and no padlock /
browser-settings instruction in any state. The screen reads *"Reminders are off in this preview"* +
one explanatory sentence, identical in all three, with no `✓ Notifications are on` badge beside it
and nothing rendered twice. The section blurb is now true.

### R4-4 — "stored on this device" — **NOT FIXED as a class** (see R5-2)

The four named surfaces are fixed and I rendered each. But the sweep is still three screens wide
(`4j` reads Meds, Account, Settings) and the class is live on five more. **R5-2.**

### R4-5 — the guard hole — **FIXED BUT: substantially narrowed, not closed**

This is the item I attacked hardest. I wrote thirteen mutants and ran every one through the full
suite. Round 4's survivor is now caught, and so is every other *route* I could find:

| my mutant | build-time shape guard | suite | result |
|---|---|---|---|
| R5-A `window [ 'localStorage' ] .getItem` (odd spacing) | FIRES | 5.5 red | CAUGHT |
| R5-B `window['local'+'Storage']` (computed key) | misses | 5.5 red | CAUGHT |
| R5-C `document.defaultView.localStorage` | FIRES | 5.5 red | CAUGHT |
| R5-D `const __w = window; __w.localStorage` | misses | 5.5 red | CAUGHT |
| R5-E `Reflect.get(window,'localStorage')` | misses | 5.5 red | CAUGHT |
| R5-F `new Function('return window.local'+'Storage')()` | misses | 5.5 red | CAUGHT |
| R5-G `(0,eval)('localStorage')` | misses | 5.5 red | CAUGHT |
| R5-H `iframe.contentWindow.localStorage` | misses | 5.5 red | CAUGHT |
| R5-I `Object.getPrototypeOf(window).localStorage` | misses | threw | CAUGHT |
| **R5-J** prefix-scoped fallback (`top.` + only `chemowell-app-p-` keys) | FIRES | **90/90 green** | **SURVIVED** |
| **R5-L** prefix-scoped fallback via `Reflect.get` | **misses** | **90/90 green** | **SURVIVED** |
| **R5-K** a read that never goes through the shim at all | **misses** | **90/90 green** | **SURVIVED** |
| R5-prose a comment mentioning the alias, in `index.html` | FIRES (build refused, exit 1) | — | false positive |

**The route no longer matters — that part of the claim is true and is a real gain.** What still
matters is *which key* and *which code path*: `5.5` plants exactly one canary, `__r4_canary`, and
asks only the shim. A fallback that forwards only app-shaped keys reads `null` for that canary and
leaks everything else; a read placed anywhere other than `getItem` is never interrogated at all.
**R5-6.** Round 4 recommended the stronger probe — *"seed a beta key under a profile id the demo
never seeds, open the demo's Profiles screen, and require that nothing of it appears"* — and the
implemented check does not do that.

**The artifact itself is clean, and I checked that directly.** In the shipped `demo/index.html`:
`Reflect.get` 0, `new Function` 0, `eval(` 0, `<iframe` 0, `createElement('iframe'` 0,
`contentWindow` 0, `getPrototypeOf` 0, `defaultView` 0, `getOwnPropertyDescriptor` 0,
`Window.prototype` 0, `globalThis` 0, `self.` 0, `indexedDB` 0, `document.cookie` 0, `caches.` 0,
`new Worker` 0, `postMessage` 0, `XMLHttpRequest` 0, `sendBeacon` 0, `WebSocket` 0, `EventSource` 0,
dynamic `import(` 0, and **zero** qualified storage forms even in prose. The shim has no fallback
branch of any kind.

**On the new hook.** `window.__demoShimRead` resolves `localStorage` in module scope, which is the
shim, so it can return only the in-memory sample — I proved that nine different ways above.
`__demoShimKeys` lists that sample's key names. Neither can reach real storage, and both expose only
what is already on the screen. **Acceptable.** The cost is that a public page now carries two
permanent test hooks; worth a one-line note in `DEMO.md`, not a change.

**On the build-time regex.** Two things, both measured:
* **False positive, confirmed.** I put `// … window.localStorage …` in a comment in `index.html` and
  rebuilt: exit 1, *"the demo can reach the real storage through: window.localStorage"*. A harmless
  comment breaks the build with a message asserting a leak that does not exist. **R5-10.**
* **False negative, confirmed.** `const __probe = window?.localStorage;` in `index.html` rebuilds
  **exit 0** and the string ships in the output. `?.` is not `\s*\.`.

### R4-6 — the tour "keeps their place" comment — **FIXED**

Measured: start the tour, advance to step 2 (*Logging a dose* on screen = true), reload — the card
reads *A quick look around* (step 1) and not *Logging a dose*. The corrected comment is accurate.

### R4-7 — pinned version literals — **FIXED**

Mutants 10 and 18 both still CAUGHT on the clean tree. I bumped `APP_VERSION` in `index.html`,
rebuilt and ran the suite: the only red was `4e.2` — the committed-vs-fresh drift check, which
*should* fire until the rebuilt demo is committed. **No check failed because of a hard-coded version
string**, which is the property being claimed. Restored; both files byte-identical afterwards.
One caveat: 10 and 18 are scored CAUGHT on a suite that *aborts after 2 checks* rather than on a
named assertion. **R5-11.**

### R4-8 — the donation prompt — **FIXED**, verified behaviourally

`supportPromptDue()` (the single gate, single call site) now reads `!DEMO_MODE && …`. I set a
real-looking `SUPPORT_LINK` in a copy outside the repository and walked nine screens: no
*"Enjoying ChemoWell"*, no *"one-time gift"*, no *"Maybe later"*, nowhere. Every other mention of a
tip or Ko-fi in the file is a comment.

### R4-9 — check 5.2's label — **FIXED.** It now says *"the shim is DECLARED in the module (source check)"*.

---

## New findings

### R5-1 — BLOCK — the seeded notes are the wrong shape, so the Notes screen throws and never opens

**Severity: BLOCK.** Visitor-facing, two taps from the menu, ends in a stack trace on screen.

**Where.** `tools/build-demo.mjs` note seed → `demo/index.html:265–266`:

    { id: 'demo-n1', ts: now - 2 * DAY, text: '…' },
    { id: 'demo-n2', ts: now - 5 * DAY, text: '…' }

**The schema of record is the app's own writer,** `saveNote()` at `demo/index.html:1458`:

    list.push({ id: …, date: dateStr, text: trimmed, createdAt: …, updatedAt: … });

`date` is `'YYYY-MM-DD'` — the date the note is *for*. The seed has no `date` at all, so
`renderNotesView()` at **`demo/index.html:10126`** does `b.date.localeCompare(a.date)` on
`undefined` and throws. `noteRow()` would throw on `note.date.split('-')` immediately after.

**What I RAN.** Opened the committed build over HTTP at 390 wide, skipped the tour, opened the
drawer, tapped **Notes**: three uncaught `TypeError`s, and the screen **stays on Home** — the menu
item silently does nothing. Then tapped **Report a problem**, which rendered:

    WHAT THE APP NOTICED ON ITS OWN
    THE APP NOTICED · 2 TIMES
    Uncaught TypeError: Cannot read properties of undefined (reading 'localeCompare')
    TypeError: … at …/demo/index.html:10126:65  at Arr…        index.html:10126

That is the decisive evidence. Screenshots: `notes.png`, `report-a-problem.png` in my scratch dir.

**I proved the fix rather than guessing it.** I copied the committed `demo/index.html` to a
directory **outside the repository**, changed only the two note objects to carry
`date: new Date(…).toISOString().slice(0,10)` plus `createdAt`/`updatedAt`, served that copy and
opened Notes: it renders perfectly — *DEC 9 Wednesday* and *DEC 6 Sunday* with both note texts,
zero errors. The repository was not touched; `git status --porcelain` is empty and
`demo/index.html` still matches `git show HEAD:demo/index.html` byte for byte.

**Why nothing caught it.** The 90 checks contain no assertion about Notes, Calendar or any drawer
screen; `4h.6` watches for page errors only on the Symptoms/History walk; nothing opens the drawer
except `4j`, which opens Account and Settings and never Notes. `DEMO.md` says the sample has "two
notes" — it has two the app cannot read.

**The fix, named.** Seed through the app's own field names; add a check that opens **every** drawer
destination and requires zero page errors; add a mutant that reverts `date` to `ts`.

### R5-2 — MEDIUM — five more live surfaces still promise the visitor their data is kept

**Where, all rendered, not grepped:**

1. **Help → *"Is my information stored on a server somewhere?"*** (`demo/index.html:4804`) —
   *"No. Everything you enter stays on this device."* and *"Your medication list, your history, your
   notes and your appointments are stored on this phone only."* Two taps from the drawer. Ungated.
2. **Help → *"The screen is blank or the app won't load"*** (`4811`) — step 3 tells the visitor to
   *"pull down to refresh the page"*, and the note reassures them *"Your data isn't lost by any of
   this — it's stored on the device separately from the app screen."* In the preview that refresh is
   precisely what wipes everything they typed.
3. **Account → Erase all data… → the confirmation body** (`12317`) — *"Because everything lives only
   on this device — nothing is backed up anywhere else — there is no way to bring it back once it's
   gone."* Two taps under the subtitle this release corrected to *"This preview stores nothing, so
   there is nothing to erase."* The two sentences contradict each other on one screen, and the scare
   one is on the destructive control.
4. **Report a problem** — *"Everything here stays on this phone until you choose to send it."*
5. **Help → *"I was told something was fixed…"*** (`4808`) — *"The app keeps a copy of itself on the
   phone so it works offline."* The demo registers no worker. LOW within this group.

**Deliberately exempt, and said out loud:** `demo/index.html:5792` carries the same promise inside
`renderSetup()`, which the demo never reaches (the sample seeds `onboarded: true` with a patient
name). `6771` carries it inside the browser-notice card, which never renders — see R5-8.

### R5-3 — MEDIUM — tour step 5 names two symptoms the screen it opens cannot log

Step 5 of 6: *"Symptoms like **nausea, pain or fever** are logged here…"*, and the step navigates
straight to Symptoms. **What I RAN:** opened the symptom picker and read its options —
`Nausea, Vomiting, Fatigue, Mouth Sores, Neuropathy (Numbness/Tingling), Headache, Dizziness, Skin
Reaction/Rash, Other`. **No Pain. No Fever.** Two of the three examples in the sentence are absent,
and the screen's own blurb, one line below the tour card, lists a *different* set (*"Nausea,
fatigue, mouth sores, and other reactions… for bowel changes, use the Bowel Movement tracker"*).

This is the failure the file's own comment at `SELECTABLE_SYMPTOM_IDS` was written to stop — two
Help topics once enumerated the choices in prose and both were wrong, which is why
`symptomChoiceSentence()` generates that sentence from the data. The new tour step hand-wrote a
fresh prose list anyway, in the step that drives every visitor to the picker. A button's label and
the text describing it must match; so must a promise and the control behind it.

### R5-4 — MEDIUM (guard) — check `4h.4` cannot fail

`4h.4` is the guard for the most vivid half of round 4's BLOCK — a logged symptom counted as a dose
in a medication tracker. It is:

    const dayLines = hist.split('\n').filter(l => /\bdoses?\b/.test(l) && /·|dose/.test(l));
    ok('4h.4 …', dayLines.some(l => /symptom/.test(l)));

**What I RAN:** reproduced the computation against the shipped build and printed `dayLines`. The
first entry is the History screen's own navigation blurb — **`"Review dose, symptom, and vital logs
by day."`** — which contains `dose` and contains `symptom`, so `some()` is true before any day
summary is examined. Then I applied corpus mutant 31, which restores the exact broken seed: `4h.1`,
`4h.2`, `4h.3` and `4h.5` all go **red** and **`4h.4` stays green**. Fix: filter on `/·/` and a
leading count, or assert the count arithmetic directly.

### R5-5 — MEDIUM (guard) — `4i` is pointed away from the hours where the spread is wrong

Both clocks it drives (07:05, 00:20) are outside the defective window measured in R4-2 above, and
`4i.2`'s threshold passes on four distinct minutes out of six. The checks *can* fail — I falsified
all three — but as aimed they cannot see the state the build is actually in just after midnight.
Add 00:01 and 00:05, and require `minutes.size === rows.length`.

### R5-6 — MEDIUM (guard) — three of my mutants survive all 90 checks

R5-J, R5-L and R5-K above. Reachable in practice? Not today — the shipped shim has no conditional
and no off-shim read exists (greps above). These are guard findings, exactly as round 4's R4-5 was.
Fix: plant a **second** canary under a realistic app key for a profile the demo never seeds, and
assert the demo's Profiles screen never shows the beta's profile name — the probe round 4 asked for.

### R5-7 — LOW — the appointment seed carries two fields the app reads nowhere

`demo/index.html:258–262` seeds `{id,title,ts,reminded,lead,where}`. `confirmApptModal()` writes
`{title,note,reminder,ts,color}`. `.lead` has **0** occurrences in the file and `.where` has three,
none of them about appointments (they belong to the error log). So *"Clinic, 2nd floor"* is written
into the sample and can never appear on any screen, and `reminder`/`note`/`color` are absent.
It degrades safely — `apptColorHex(undefined)` falls back and the label reads *"No reminder"* — and
the Calendar renders with no error, which I confirmed. Same class as R5-1, no visible damage.

### R5-8 — LOW — a patch and a check guarding a card that never renders

Patch `6i` rewrites `homeScreenPoint` for the demo and `4f.6b` greps for it, with the comment
*"homeScreenPoint fires for every web visitor, which is every gala visitor."* **It fires for none:**
the sample seeds `browserNoticeSeen: true` and `shouldShowBrowserNotice()` (`demo/index.html:1588`)
requires `!state.browserNoticeSeen`. I walked every tab and every drawer screen and the card is
never on screen. Suppression is strictly safer, so this is a record defect, not a safety one — and
it is the same shape as the dead tour-start patch deleted in `e219796`. The ungated
*"Everything you log stays on this device."* line lives inside that card.

### R5-9 — LOW — `DEMO.md` still says the sample has "two symptoms". It has four, across three types.

### R5-10 — LOW/INFO — the build-time shape guard: a confirmed false positive and a confirmed miss

Both measured, above. The false positive is a trap for the next person: the failure message asserts
a leak. Reword it to *"a qualified storage reference appears in the output (including in a comment)"*
and add `\?\.` to the alternation.

### R5-11 — LOW/INFO — mutants 10 and 18 are caught by the suite dying, not by an assertion

Both report `2 checks: 1 passed, 1 failed`. Non-zero exit, so the gate is honest; but no check names
what went wrong, which is how a re-anchoring goes unnoticed.

### R5-12 — LOW — two small things in the tour copy

Step 3 hard-codes *"these five belong to the sample patient"* with nothing tying it to the seed
length. Step 4 lists *"every dose, weight, temperature and symptom"* and omits blood pressure, which
the sample seeds and Reports displays. Also: the fatigue symptom's note and the second seeded note
are the same sentence (*"Tiredness worst mid-afternoon"*), which reads like a copy-paste.

---

## Falsification of the new checks — one at a time, each broken and watched

| check | went RED | how |
|---|---|---|
| 4d.5 | yes | corpus 33 (the demo block removed) |
| 4d.6 | yes | corpus 33, and alone by removing the `data-demo-notif-note` hook |
| 4h.1 | yes | corpus 31 |
| 4h.2 | yes | corpus 31; also by a thrown error on the path |
| 4h.3 | yes | corpus 31; alone by seeding a type the app has no name for |
| **4h.4** | **NO — see R5-4** | corpus 31 leaves it green; satisfied by the History blurb |
| 4h.5 | yes | corpus 31 |
| 4h.6 | yes | injecting an undefined call into `renderSymptoms` |
| 4i.1 (×2 clocks) | yes | pushing today's rows back before midnight; also corpus 26 |
| 4i.2 (×2 clocks) | yes | corpus 32 |
| 4i.3 (×2 clocks) | yes | corpus 26 |
| 4j.Meds | yes | reverting the Meds blurb's demo branch |
| 4j.Account | yes | corpus 34 |
| 4j.Settings | yes | corpus 22 (red on 4f.3 and 4j.Settings) |
| 5.5 | yes | corpus 30 |
| 4f.9 (re-pinned) | yes | corpus 26 and corpus 32 |

Method note, stated rather than buried: I ran these in a lean working copy with no `.git`, so
`4e.2` falls back to comparing a fresh build against the on-disk file and goes red on **every**
mutation. That is the tautology `4e.2`'s own comment predicts in that situation. I read only the
*other* named failures as evidence, and each one above is a check whose own text names the defect.

## The numbers, re-derived rather than accepted

* `test/demo-isolation.mjs` → **90 checks, 90 passed, 0 failed.** Confirmed.
* `test/v75-no-other-patient.mjs` → **37/37.** Confirmed.
* `falsify/` → I re-swept **all 34** mutants myself, in four batches (1-10, 11-20, 21-29, 30-34):
  **34 CAUGHT, 0 SURVIVED, 0 DID NOT APPLY**, and the sweeper regenerated `demo/index.html` to the
  identical md5 after every batch. Plus thirteen mutants of my own (R5-A…R5-L, R5-prose).
* `./release_check.sh` → refuses, by design, naming the three standing DO-NOT-SHIP reports.

## Still open and consciously accepted — I re-read these and I still agree

**D5** (`4d.4`'s *"(smoke, not proof)"* label), **F7** (the beta service worker's cache gains the
demo document), **C4** (the backup and printable-report routes), and the informational `sw.js`
`activate`-deletes-all-caches behaviour. Round 4 measured all four; nothing in these two commits
touches `sw.js`, `manifest.webmanifest` or the export paths (md5 of `sw.js` unchanged), so its
measurements stand and I did not re-derive them at length. I agree with keeping all four as they are.

Also re-confirmed cheaply: **zero off-origin requests** across a full session (load, tour, dose log,
every tab, drawer screens, widths) and `SYNC_API_BASE` still empty with a build-time assertion.

## The gala walkthrough

Tour: six steps, every one renders, the preview banner and `Join the waitlist` visible behind all
six, closes itself after step 6, zero errors. Dose logged with a deliberate double-tap: entries
53 → 54, so exactly one write. Symptom modal opens and cancels. Waitlist link →
`https://card.apexdigitalprecision.com/#chemowell-waitlist`, `target="_blank"`,
`rel="noopener noreferrer"`; I did not submit anything. Reports, History, Symptoms, In-Patient,
Calendar, Account, Settings, Help, What's new, Report a problem all open. **Notes does not — R5-1.**
Widths **320 / 360 / 390 / 768**, five tabs at each: `scrollWidth - clientWidth === 0` everywhere, no
clipping, no overlap, no page errors. No meaningless average anywhere on Reports — nothing matching
`avg|average|per day|per procedure|rate` is on the screen, so the *"5.6 L per procedure"* class is
clean. Informational: Bowel Movement and Appetite are the only two empty reports in the sample.

## What I could NOT test from this sandbox — written down, not skipped

* **No iPhone and no iOS Safari. This sandbox has Chromium only.** An iPhone's rendering, its Add to
  Home Screen behaviour, its notification permission UI, its 7-day site-data eviction and its
  handling of module-scope `const` shadowing cannot be reproduced here. The gala will be held on real
  phones. **This exemption has been carried unchanged since round 1 and nobody has discharged it.**
* **No real venue network** — a hanging CDN is simulated (moot: the demo makes no off-origin request
  at all, measured), a captive portal is not.
* **No projector**, and no check of how any of this reads at a distance.
* **Nothing was pointed at the live GitHub Pages site.** `/home/user/care-tracker` was read only —
  nothing in it was opened for writing, executed or served, and `git status --porcelain` there is
  empty. No Firestore access of any kind.

## What I RAN versus what I REASONED about

**Ran:** the two suites; `release_check.sh`; all 34 corpus mutants plus thirteen of my own; the demo
at twelve clock times through `page.clock.install()`, reading the sample back through the demo's own
read hook and reading the rendered Home; the notification section in three forced permission states;
a rendered copy sweep over five tabs, six drawer screens, five searched Help topics, the erase
confirmation and the backup region; the six tour steps and a reload mid-tour; a dose logged with a
double-tap; the symptom picker's options; four widths; the donation gate with a real support link;
the build guard against prose and against optional chaining; and the two shape-proofs (notes fixed,
and nothing else) on copies **outside** the repository.

**Reasoned about, not measured:** that module-scope `const` shadowing behaves identically on iOS
Safari (spec, not a measurement); that the absence of every escape route from the shipped file is
total — that is a grep, which for an absence claim is stronger than a probe but is still static;
that a soft service-worker update check on a byte-identical worker cannot activate anything.

## Repository state on exit

`git status --porcelain` empty in both repositories. `index.html` md5 `b21e6d89…`, `demo/index.html`
md5 `d0cb5e79…` (identical to `git show HEAD:demo/index.html`), `sw.js` md5 `a134de8d…` — all three
unchanged from the start of this pass. No `.falsify-backup` left behind. No HTTP server left running.
Nothing committed, nothing pushed, and this is the only file written.

## What would turn this into SHIP

1. **R5-1** — seed the notes through the app's own field names, and add a check that opens every
   drawer destination requiring zero page errors, plus a mutant. **Blocking.**
2. **R5-2** — qualify the three Help topics, the erase-confirmation body and the Report-a-problem
   line, and widen `4j` past three screens to the class.
3. **R5-3** — make tour step 5's examples come from `SELECTABLE_SYMPTOM_IDS`, or name three the
   picker actually offers.
4. **R5-4** — repair `4h.4` so it can fail, and **R5-5** — point `4i` at the hours that are wrong.
5. **R4-2's remainder** — fix the lower bound so the first thirteen minutes of the day behave like
   the rest of it, and correct the comment that claims it already does.

R5-6 through R5-12 are worth doing and none of them needs to hold the release. A delta pass over
1–5 is enough; the isolation claim I consider proven and it does not need re-auditing again.
