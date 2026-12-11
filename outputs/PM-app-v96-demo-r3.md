# Project Manager sign-off — app-v96 gala demo, round 3 (after audit rounds 4 and 5)

AUDITED-COMMIT: a07248a09f7d34eadcc8355e726f40150256e0fd
VERDICT: SHIP

## Read this part first: my SHIP is NOT enough to let this release out

**The gate will still refuse after this file lands, and that is correct.** Worked out from
`release_check.sh` itself (lines 699 and 711), not inferred:

* The gate sorts chain reports into two stages **by filename**: `outputs/AUDIT*` is the AUDIT
  stage, everything else (`PM*`) is the PM stage.
* A refusal is cleared only by a report **from the same stage**, saying SHIP, at least 2000 bytes
  and 25 lines, naming a commit that is in this branch's history and is a **strict descendant** of
  the refusing report's commit.
* The scope is `outputs/AUDIT*app-v96*` and `outputs/PM*app-v96*`, because `APP_VERSION` in
  `index.html` is `app-v96`. `AUDIT-demo.md`, `AUDIT-demo-delta.md` and `PM-demo.md` are outside
  that glob and have no vote either way.

Standing refusals, with what clears each:

| Report | Stage | Examined | Superseded by | Still blocking? |
|---|---|---|---|---|
| `AUDIT-app-v96.md` | AUDIT | cdce3f8 | `AUDIT-app-v96-delta2.md` SHIP at 435d7ac | no |
| `AUDIT-app-v96-delta.md` | AUDIT | fdc9987 | `AUDIT-app-v96-delta2.md` SHIP at 435d7ac | no |
| `AUDIT-app-v96-demo.md` | AUDIT | ea60df7 | nothing | **YES** |
| `AUDIT-app-v96-demo-r4.md` | AUDIT | e219796 | nothing | **YES** |
| `AUDIT-app-v96-demo-r5.md` | AUDIT | f60e540 | nothing | **YES** |
| `PM-app-v96-demo.md` | PM | 5bae187 | **this file, SHIP at a07248a** | no, once this lands |

Verified with `git merge-base --is-ancestor`: 435d7ac is an **ancestor** of ea60df7, so the one
AUDIT-stage SHIP on record is *older* than all three demo refusals and cannot clear any of them.
5bae187 is an ancestor of a07248a, so this file does clear the PM-stage refusal.

**So, mechanically, exactly one thing is still missing: an `outputs/AUDIT*app-v96*` report saying
SHIP at `cb19c8c` or `a07248a`.** `a07248a` is the right target — it is HEAD. `cb19c8c` would also
work, because `git diff --name-only cb19c8c -- $RULE5_PATHS` is empty (a07248a touched only
`falsify/mutants-demo.sh`, which is not a Rule 5 path), so a report naming it passes the drift test
too. Anything at or before f60e540 does not, and would also fail the `CURRENT_AUDIT` check that
runs immediately after supersession.

**And it is warranted on substance, not only by the script.** `cb19c8c` is 917 insertions across
seven files, including 83 lines of the shipped `demo/index.html` and 189 of its generator, and it is
the answer to a BLOCK. No auditor has examined it. Round 4 fixed a seed written against an imagined
schema; round 5 then found the *next* member of that class in round 4's own fix, worse than the
original. Two consecutive rounds found a BLOCK in the previous round's repair. A sixth pass over
these two commits is not a formality.

What I am signing is narrower and I want it unambiguous: **at a07248a, the PM desk has no
objection** — every finding from rounds 4 and 5 that bears on a visitor is fixed and I verified
each against the current files rather than against a commit message, the suites are green, the
build reproduces byte-for-byte, the tree is clean and pushed, and the deliverable is what Aaron
asked for. Two documentation corrections are required before the push and are listed at the end.

## 1. Stage artifacts — all seven present

| File | Stage this represents | Verdict in it | Superseded by later work? |
|---|---|---|---|
| `outputs/AUDIT-demo.md` | audit, first build (f27883b) | SHIP | yes, entirely |
| `outputs/AUDIT-demo-delta.md` | audit, delta over the fixes (6dd6156) | SHIP | yes, entirely |
| `outputs/PM-demo.md` | PM, first pass (ac4d592) | DO NOT SHIP | yes — found the tour decision |
| `outputs/AUDIT-app-v96-demo.md` | audit round 3, renamed for the gate (ea60df7) | DO NOT SHIP | yes, answered in 5bae187 and after |
| `outputs/PM-app-v96-demo.md` | PM round 2 (5bae187) | DO NOT SHIP | yes, answered in 8debe46/223e8e3/e219796 |
| `outputs/AUDIT-app-v96-demo-r4.md` | audit round 4 (e219796) | DO NOT SHIP | yes, answered in c9cb732 |
| `outputs/AUDIT-app-v96-demo-r5.md` | audit round 5 (f60e540) | DO NOT SHIP | **its findings are answered in cb19c8c and a07248a, but its verdict has not been revisited by the stage that wrote it** |

Nothing is missing. Every stage ran and left an artifact. The latest audit verdict on record is
round 5's DO NOT SHIP, and it has been *answered* by later commits but not *withdrawn* by a later
audit — which is the whole of section 0 above.

## 2. Every audit finding, fixed or not, checked against the files as they are now

### Round 4

| # | What it was | Status | Evidence I checked myself |
|---|---|---|---|
| R4-1 | BLOCK — symptoms seeded in a shape `symptomEntries()` cannot see | **FIXED** | generator line 194 writes `medId: 'symptom_' + type` with `symptomType`; four `symptom()` calls across three real types; suite 4h.1/4h.2/4h.3 green; corpus mutant 31 CAUGHT in my own sweep |
| R4-2 | HIGH — every later-today row clamped to one instant | **FIXED** | generator lines 217-241 spread the rows and drop them when the day has no room; 4i.2 green at all four clocks (`no two of today's rows share a minute`) |
| R4-3 | MEDIUM — a notification button that did nothing | **FIXED** | `data-demo-notif-note` present exactly once in the build; 4d.5 (`no notification button for a visitor to tap in vain`) and 4d.6 green; mutant 33 is the regression guard |
| R4-4 | MEDIUM — four "stored on this device" surfaces | **FIXED**, and the class is now guarded at source | 4j.0 scans the whole generated file for the promise class with comment lines excluded, and 4j.0b stops it passing on a file that lost the copy; 4j.Meds/Account/Settings still read the rendered screens |
| R4-5 | MEDIUM (guard) — a `top.localStorage` fallback survived all 72 checks | **FIXED** | generator line 676 refuses the *shape* at build time (window/globalThis/self/top/parent/frames/opener/document.defaultView, dot, optional-chain and bracket forms); 5.5 is the behavioural half with three canaries; mutants 36 and 37 are the two routes that previously survived — I swept 36 myself, CAUGHT |
| R4-6 | LOW — a comment claiming the tour keeps a visitor's place | **FIXED** | round 5 measured it; the claim is gone from the generator |
| R4-7 | LOW — pinned version literals in the corpus | **FIXED** | mutant 10 now prefixes `stale-` rather than naming a version; mutant 21 was re-anchored off prose in a07248a and re-swept CAUGHT |
| R4-8 | LOW — the donation prompt, one placeholder URL away from asking strangers for money | **FIXED** | `demo/index.html:1580` reads `return !DEMO_MODE && SUPPORT_LINK_READY && …`; `index.html:1362` is unchanged, which is right — the real app keeps its prompt |
| R4-9 | LOW — check 5.2 overclaimed | **FIXED** | it now reads `5.2 the shim is DECLARED in the module (source check)` |

### Round 5

| # | What it was | Status | Evidence I checked myself |
|---|---|---|---|
| R5-1 | BLOCK — notes seeded with `ts`, so Notes threw and `Report a problem` showed the visitor a stack trace | **FIXED** | generator lines 271-273 seed `date: dayKey(-2)` / `dayKey(-5)`; 4k.1 opens all four tabs and all seven menu destinations, 4k.2 requires none of them to raise anything, 4k.3 requires `Report a problem` to be free of a stack trace — all green; corpus mutant 35 restores the crash and I swept it myself: **CAUGHT** |
| R5-2 | MEDIUM — five more promise surfaces | **FIXED** | the generator's patch list now includes `help: stored on a server`, `help: stored on this phone only`, `report: saved to this phone`, `report: stays on this phone`, `erase: nothing is backed up`, `help: a refresh loses nothing`; 4j.0 is the class guard; mutant 39 is the regression |
| R5-3 | MEDIUM — tour step 5 named pain and fever, which the picker does not offer | **FIXED** | the step's text is now built from `SELECTABLE_SYMPTOM_IDS.slice(0,3)` mapped through `SYMPTOM_TYPES`; 4f.17 holds the rendered words to the rendered control; mutant 38 drifts it back |
| R5-4 | MEDIUM (guard) — 4h.4 could not fail | **FIXED, and I proved it behaviourally** | the filter is now `/\b\d+\s+doses?\b/`, which the History blurb cannot satisfy, plus a new 4h.4a requiring the summaries to exist. Round 5 measured mutant 31 turning **4** checks red with 4h.4 green. I swept mutant 31 on the current tree: **5 failed**. The extra red is 4h.4 — 4h.4a stays green under that mutant because the day summaries still exist |
| R5-5 | MEDIUM (guard) — 4i's clocks sat outside the broken window; midnight regression | **FIXED** | the clock list is now `00:03 (expect empty) · 00:20 · 07:05 · 23:59`, straddling the window, and 4i.4 is the specific check for rows pushed back into the last minutes of yesterday — 16 of the 108 checks are these four at four clocks, all green |
| R5-6 | MEDIUM (guard) — three route mutants survived 5.5 | **FIXED** | 5.5 now plants three canaries, one carrying the demo's own profile prefix read off the shim rather than typed, and also requires them absent from the shim's key list. Mutants 36 and 37 are the two survivors; I swept 36: **CAUGHT** |
| R5-7 | LOW — appointment seed carried `where`/`lead` the app never reads | **FIXED** | generator lines 252-254 seed `{ id, title, note, reminder, ts, … }` matching `confirmApptModal()`; 4k.4 taps the sample's day on the Calendar and requires the appointment to appear; mutant 40 is the regression |
| R5-8 | LOW — a patch and check guarding a card that never renders | **FIXED** | 4f.6b's comment now says the notice is suppressed by the seeded flag and that the check is belt and braces. The patch is kept, described honestly |
| R5-9 | LOW — `DEMO.md` says the sample has "two symptoms" | **NOT FIXED** | `DEMO.md:65` still reads "two symptoms". The generator makes **four**, across three types (nausea twice, fatigue, headache). The only `DEMO.md` edit in cb19c8c was the check and mutant counts |
| R5-10 | LOW/INFO — the build guard missed `window?.localStorage` and fired fatally on prose | **FIXED** | the regex at generator line 676 carries `(?:\?\.|\.)`, and line 685 prints a comment match as a note instead of throwing |
| R5-11 | LOW/INFO — mutants 10 and 18 are caught by the suite aborting, not by a named assertion | **PARTLY — and I accept it** | the exit code is honest and the sweeper distinguishes CAUGHT from DID NOT APPLY, which is the property that matters. Mutant 21's re-anchor in a07248a is the same lesson acted on |
| R5-12 | LOW — tour copy: hard-coded "these five", blood pressure omitted | **FIXED** | step 3 now reads "the ones here belong to the sample patient"; step 4 lists "every dose, weight, temperature, blood pressure and symptom" |

### Do I agree that R5-6 through R5-12 need not hold the release? Item by item

* **R5-6 — agree, and it is moot now.** It was a guard finding on a clean artifact; the guard is
  fixed and both surviving routes are in the corpus.
* **R5-7 — agree.** It degraded silently rather than throwing; fixed anyway, with a check.
* **R5-8 — agree.** Suppression is strictly safer than rendering; the defect was in the comment.
* **R5-9 — agree it does not block, but it is genuinely unfixed and must be corrected before the
  push.** See the end of this report. It is a one-word edit in the file that is the demo's record
  and its teardown instructions.
* **R5-10 — agree.** Both halves are fixed and falsified in both directions.
* **R5-11 — agree.** An informational note about how a kill is reported, not about the artifact.
* **R5-12 — agree.** Fixed regardless.

## 3. Does this deliver what Aaron asked for?

| His words | Met? | How I know |
|---|---|---|
| *"people to be able to check out the app through the website"* | **yes** | a self-contained `demo/index.html` served from `/chemowell-app-beta/demo/` on the existing Pages origin; no login, no setup screen (3.1), no install prompt (4g.1, 4g.2), and it renders with every off-origin request hanging (4c.3) — venue wifi cannot blank it |
| *"and not enter their real data"* | **yes** | the banner asks them not to, on every screen (4.1-4.4b, 4.9 across three tabs), and nothing they type can persist: `localStorage` and `sessionStorage` are module-scoped in-memory shims (5.2, 5.3), proven behaviourally by 1.3/1.4/1.5/2.1/3.4 and on the read side by 5.5 |
| his own test data untouched | **yes, measured not argued** | 1.1 seeds real beta data on the shared origin first; 1.3 requires not one real key to have changed, 1.4 the real entry byte-for-byte, 1.5 no new keys, 2.1 that a *completed* dose log wrote nothing, 3.4 that a fresh context still sees empty real storage |
| *"Guided tour needs to be on if it's not too much work"* | **yes** | its own six steps for the demo, on the other side of a ternary from the app's ten. 4f.10 (it starts on its own), 4f.11 (it is the demo tour, not the setup walkthrough), 4f.1b (no step tells a visitor to add a medication), 4f.1c (no step waits for a real tap, so nobody is stranded on a borrowed phone), 4f.13/4f.14 (it runs to the end and closes itself), 4f.16 (no page errors), 4f.17 (its symptom examples are ones the picker offers) |
| clearly a preview, not the real app | **yes** | persistent banner in the sticky header; header pill reads `DEMO` (4.7); on-screen version is `app-v96-demo` (4.10); the beta's date-override developer box is hidden (4.8) |
| *"This isn't a permanent thing"* | **yes** | `DEMO.md` "Taking it down after the gala" gives the complete teardown, and it is complete rather than just `git rm -r demo/` — it also names the three references in `release_check.sh` and `test/v75-no-other-patient.mjs` that would otherwise fail looking for deleted files |

**Scope drift: I looked for it and found none.** Everything in the diff serves one of the asks
above. The waitlist link is Aaron's own URL — an earlier PM pass compared it character for
character and recorded it as "the address you gave" — and it opens in a new tab so a visitor does
not lose the demo (4.5, 4.6). The only changes to `release_check.sh` **tighten** it: `demo` and
`tools/build-demo.mjs` were added to `RULE5_PATHS`, and `test/demo-isolation.mjs` to the suite
loop. Nothing was loosened to make this release pass.

**And the live beta is untouched, which is the thing he was actually worried about.**
`git diff --name-only 4dc4a70..HEAD -- index.html sw.js manifest.webmanifest` is empty. The whole
demo series touches only `demo/`, the generator, the demo suite, the demo corpus, `DEMO.md`,
`release_check.sh`, `test/v75-no-other-patient.mjs` and `outputs/`.

## 4. Release mechanics — raw output

### `node test/demo-isolation.mjs`

```
# demo isolation — the preview must not reach the real app's data

  ok    1.1 the fixture really put beta data on this origin
  ok    1.2 the demo loaded and rendered
  ok    1.3 NOT ONE real key changed after opening the demo
  ok    1.4 the real entry is still there, byte for byte
  ok    1.5 the demo added no keys of its own to real storage
  ok    1.6 the demo shows its OWN sample, not the real profile
  ok    2.0 the What's New changelog is not covering the demo on arrival
  ok    2.1 a visitor logging a dose in the demo writes nothing to real storage
  ok    2.2 and the dose REALLY WAS logged, so 2.1 is about a write that happened
  ok    3.1 the demo opens on the sample profile, with no setup screen
  ok    3.2 the demo is not asking a visitor for real details
  ok    3.3 after a reload the sample is still exactly the sample
  ok    3.4 real storage is STILL empty on this fresh context — the demo never wrote at all
  ok    4.1 the banner is on Home
  ok    4.2 it says the data is a sample
  ok    4.3 it asks them not to enter real information
  ok    4.4 it tells the visitor the preview resets, which is true whether or not they export
  ok    4.4b and it does NOT make the two claims that were false
  ok    4.5 the waitlist link points where Aaron said
  ok    4.6 the waitlist link opens away from the demo rather than navigating it away
  ok    4.7 the header pill reads DEMO, not BETA
  ok    4.8 the beta date-override box is NOT on a visitor screen
  ok    4.9 the banner survives navigation to Meds
  ok    4.9 the banner survives navigation to Reports
  ok    4.9 the banner survives navigation to Home
  ok    4.10 the version ON SCREEN identifies this as the demo build
  ok    4b.1 Home shows a temperature at all
  ok    4b.2 the temperature is a plausible human reading in the unit it is labelled with
  ok    4b.3 Home shows a weight at all
  ok    4b.4 the weight is a plausible human reading in the unit it is labelled with
  ok    4b.5 the first thing a visitor sees is not a prompt about a paused medication
  ok    4c.1 the demo loads no external scripts
  ok    4c.2 specifically, no CDN bundles remain
  ok    4c.3 the demo renders with every off-origin request hanging
  ok    4c.4 and the sample is actually on screen, not an empty shell
  ok    4d.1 the permission request is gated off in the demo build
  ok    4d.2 sending a notification is gated off in the demo build
  ok    4d.2b the native permission retry is gated off too
  ok    4d.3 tapping the demo's own notification control never asks the browser for permission
  ok    4d.4 (smoke, not proof) no notification was constructed during the session
  ok    4d.5 the demo offers no notification button for a visitor to tap in vain
  ok    4d.6 and the preview says plainly that reminders are off
  ok    4e.1 the generator still runs against the current app
  ok    4e.2 the committed demo IS a current build of index.html
  ok    4e.3 and running this check did not modify the file on disk
  ok    4f.1 the demo ships its own tour, not the app's setup walkthrough
  ok    4f.1b no demo tour step tells a visitor to add a medication
  ok    4f.1c no demo tour step WAITS for a real tap, so nobody can be stranded mid-guide
  ok    4f.3 Settings makes no unqualified claim that the visitor's data is kept on the device
  ok    4f.4 any "are all kept" promise is attributed to the real app, not the preview
  ok    4f.5 Settings still explains what the real app does, rather than going silent
  ok    4f.6 the Help topic tells a visitor NOT to install the preview
  ok    4f.6b and the browser notice card says the same, without them going looking
  ok    4f.7 the Help note no longer promises unconditionally that their log stays on the device
  ok    4f.9 the sample spreads its later-today rows into the past rather than stamping them alike
  ok    4f.8 and Help still says what the preview DOES do, rather than going silent
  ok    4f.10 the tour starts on its own when a visitor opens the preview
  ok    4f.11 and it is the demo tour, not the app's ten-step setup walkthrough
  ok    4f.12 the preview banner is visible behind the tour card
  ok    4f.13 every step has a way forward and the tour runs to the end
  ok    4f.14 the tour closes itself at the end
  ok    4f.15 and the preview banner is still there afterwards
  ok    4f.16 no page errors while running the tour
  ok    4f.17 the tour's symptom examples are ones the picker offers
  ok    4g.1 no web manifest
  ok    4g.2 no iOS standalone meta, so Add to Home Screen does not make it an app
  ok    4h.1 the Symptoms screen is not empty for a visitor the tour sends there
  ok    4h.2 the seeded symptoms render under their real names, not an internal id
  ok    4h.3 every seeded symptom is a type the app actually has a name for
  ok    4h.4a there are day summaries to read at all
  ok    4h.4 History counts symptoms as symptoms, not as doses
  ok    4h.5 and no History row is labelled with a raw internal id
  ok    4h.6 no page errors while reading the sample
  ok    4i.1 at 00:03 the day holds what it should (empty)
  ok    4i.2 at 00:03 no two of today's rows share a minute
  ok    4i.3 at 00:03 no row is in the future
  ok    4i.4 at 00:03 nothing was pushed back into the last minutes of yesterday
  ok    4i.1 at 00:20 the day holds what it should (populated)
  ok    4i.2 at 00:20 no two of today's rows share a minute
  ok    4i.3 at 00:20 no row is in the future
  ok    4i.4 at 00:20 nothing was pushed back into the last minutes of yesterday
  ok    4i.1 at 07:05 the day holds what it should (populated)
  ok    4i.2 at 07:05 no two of today's rows share a minute
  ok    4i.3 at 07:05 no row is in the future
  ok    4i.4 at 07:05 nothing was pushed back into the last minutes of yesterday
  ok    4i.1 at 23:59 the day holds what it should (populated)
  ok    4i.2 at 23:59 no two of today's rows share a minute
  ok    4i.3 at 23:59 no row is in the future
  ok    4i.4 at 23:59 nothing was pushed back into the last minutes of yesterday
  ok    4j.0 no screen anywhere in the preview promises a visitor their data is kept
  ok    4j.0b the promise class is one this file could still contain
  ok    4j.Meds does not tell a preview visitor their data is kept on their device
  ok    4j.Account does not tell a preview visitor their data is kept on their device
  ok    4j.Settings does not tell a preview visitor their data is kept on their device
  ok    4k.1 every tab and menu destination opens
  ok    4k.2 and not one of them raises an error a visitor could be shown
  ok    4k.4 a seeded appointment reaches the Calendar screen
  ok    4k.3 Report a problem is not showing the visitor a stack trace
  ok    5.1 the demo never reaches the real storage via window.localStorage
  ok    5.1 the demo never reaches the real storage via globalThis.localStorage
  ok    5.1 the demo never reaches the real storage via self.localStorage
  ok    5.1 the demo never reaches the real storage via window.sessionStorage
  ok    5.1 the demo never reaches the real storage via globalThis.sessionStorage
  ok    5.1 the demo never reaches the real storage via self.sessionStorage
  ok    5.2 the shim is DECLARED in the module (source check)
  ok    5.3 sessionStorage is shadowed too, so the reset-on-reload promise is literally true
  ok    5.4 the file really does contain storage calls for 5.1 to be about
  ok    5.5 the shim really is what the module reads through, whatever route a bypass might take

108 checks: 108 passed, 0 failed
EXIT=0
```

### `node test/v75-no-other-patient.mjs`

```

1. NO NAME, IN ANYTHING A USER RECEIVES
  PASS  every shipped file was found  |  index.html, sw.js, manifest.webmanifest, reset.html, demo/index.html
  PASS  no owner name in index.html  |  0 occurrence(s)
  PASS  no owner name in sw.js  |  0 occurrence(s)
  PASS  no owner name in manifest.webmanifest  |  0 occurrence(s)
  PASS  no owner name in reset.html  |  0 occurrence(s)
  PASS  no owner name in demo/index.html  |  0 occurrence(s)

1b. THE DEMO’S SAMPLE IS PARSED, NOT PATTERN-MATCHED
  PASS  the demo build is present to be checked
  PASS  the demo’s seeded medication list could be parsed
  PASS  the demo seeds at least one medication  |  5 found
  PASS  every medication id in the demo is demo-prefixed  |  demo-nausea, demo-acid, demo-pain, demo-bowel, demo-bowel2
  PASS  no demo medication uses an id the app has a rule for

2. NO PRONOUN THAT DECIDES WHO THE PATIENT IS
  PASS  no gendered pronoun in a user-facing string in index.html
  PASS  no gendered pronoun in a user-facing string in sw.js
  PASS  no gendered pronoun in a user-facing string in manifest.webmanifest
  PASS  no gendered pronoun in a user-facing string in reset.html
  PASS  no gendered pronoun in a user-facing string in demo/index.html

3. NO DOSE, CEILING OR SCHEDULE FROM ONE CARE PLAN
  PASS  no hardcoded dose or ceiling in index.html
  PASS  no hardcoded dose or ceiling in sw.js
  PASS  no hardcoded dose or ceiling in manifest.webmanifest
  PASS  no hardcoded dose or ceiling in reset.html
  PASS  no hardcoded dose or ceiling in demo/index.html
  PASS  the rule table was lifted and parsed as a real object  |  object
  PASS  the rule table sets no prototype, so nothing can hide behind one  |  []
  PASS  no medication in the rule table that is not a known legacy id  |  9 entries
  PASS  and the table is not growing  |  9 of at most 14
  PASS  no dose, ceiling or limit anywhere in the rule table, at any depth or in any type  |  11 number(s), all schedule fields
  PASS  and the schedule numbers have not multiplied  |  9 of at most 9
  PASS  and the two legacy spacing intervals have not multiplied  |  minGapH: 2 | minGapH: 2

4. THE RATCHET: BEHAVIOUR KEYED TO ONE PERSON'S PRESCRIPTION
  PASS  no NEW place in the app knows one patient's medication  |  0 outside the resolvers, ceiling 0
  PASS  and the migration scaffold is not growing  |  0 fallbacks inside resolvers, ceiling 0
  PASS  no NEW helper that exists only for one patient's regimen  |  0 helper(s), ceiling 0 -- 
  PASS  and no ceiling is stale -- lower it when a phase lands  |  found 0/0/0, pinned at 0/0/0
  PASS  the fence is gone, so a customer can use their medication's real name
  PASS  and the legacy migration is gated on a per-medication stamp, not on the id
  PASS  which the medication editor writes on every medication it creates
  PASS  no NEW gendered pronoun has been added to the file (Rule 0 shape 2)  |  32 found, ratchet allows 32
  PASS  and the ratchet is not slack -- lower it when the debt is cleared  |  32 found, ratchet set at 32

37/37 checks passed
exit=0
```

### `./release_check.sh` — verbatim, and it refuses

```
ℹ️  Suites will run against a clean export of HEAD at /tmp/tmp.8nqo6NJyqM
   (not the working tree -- see the app-v82 note above).
ℹ️  Baseline: PUBLISHED.json -> app-v96 (chemowell-app-v96-1) at cdb4cc0
❌ RELEASE CHECK FAILED: a chain report refuses this release, and nothing supersedes it.
   These say DO NOT SHIP:
     outputs/AUDIT-app-v96-demo-r4.md — examined e219796
     outputs/AUDIT-app-v96-demo-r5.md — examined f60e540
     outputs/AUDIT-app-v96-demo.md — examined ea60df7
     outputs/PM-app-v96-demo.md — examined 5bae187
   A refusal is cleared by re-running that stage against a LATER commit and it saying
   SHIP — not by adding another file beside it.

⛔ STOPPED EARLY -- the checks after this point did NOT run.
   This is not the complete list of what is wrong with the release; it is the first thing
   that made the rest of the gate impossible to evaluate. Fix it and re-run.
exit=1
```

**Reading it.** The gate stops at the first thing that makes the rest unevaluable, and says so. The
four reports it names are exactly the four I tabulated in section 0: three AUDIT-stage refusals with
nothing later from that stage, and the one PM-stage refusal that this file supersedes. Note that
`AUDIT-app-v96.md` and `AUDIT-app-v96-delta.md` also say DO NOT SHIP and are correctly **absent**
from that list, because `AUDIT-app-v96-delta2.md` says SHIP at 435d7ac, a strict descendant of both.
The gate's stage and ancestry logic is working as written.

**Then I proved section 0's claim instead of arguing it.** This report is in `outputs/` while the
gate reads that directory by glob, untracked files included, so I re-ran the gate with this file in
place:

    ❌ RELEASE CHECK FAILED: a chain report refuses this release, and nothing supersedes it.
       These say DO NOT SHIP:
         outputs/AUDIT-app-v96-demo-r4.md — examined e219796
         outputs/AUDIT-app-v96-demo-r5.md — examined f60e540
         outputs/AUDIT-app-v96-demo.md — examined ea60df7
       A refusal is cleared by re-running that stage against a LATER commit and it saying
       SHIP — not by adding another file beside it.

`PM-app-v96-demo.md` has dropped off the list — this file supersedes it, and the gate agrees. The
three that remain are all AUDIT stage. **So the answer to the question I was asked is measured, not
inferred: one AUDIT-stage report saying SHIP at a07248a is the single remaining mechanical
requirement, and my SHIP alone cannot and does not clear this gate.**

### Working tree, and HEAD against the remote

    $ git status
    On branch claude/caretracker-team-review-i83ik2
    Your branch is up to date with 'origin/claude/caretracker-team-review-i83ik2'.

    nothing to commit, working tree clean

    $ git log --oneline origin/claude/caretracker-team-review-i83ik2..HEAD
    (no output — HEAD is pushed)

    $ git rev-parse HEAD
    a07248a09f7d34eadcc8355e726f40150256e0fd

### `demo/index.html` is a current build of `index.html`

    $ node tools/build-demo.mjs --out /tmp/pm-check.html
    demo/index.html written from app-v96 -> app-v96-demo
    patches applied: storage shim + sample, service worker disabled, preview banner + date
    controls hidden, BETA pill -> DEMO, version string, ... help: a refresh loses nothing
    bytes: 1220269

    $ diff -q /tmp/pm-check.html demo/index.html
    (no output — identical)

    $ md5sum /tmp/pm-check.html demo/index.html
    b208796e157fb443a9027c9723c6cf33  /tmp/pm-check.html
    b208796e157fb443a9027c9723c6cf33  demo/index.html

47 patches applied, every one asserting its anchor, and the build now also hands the module body to
`node --check` so a patch that lands mid-literal can no longer produce a blank white page that the
suite only notices three checks later as a missing banner. I wrote to a path outside the repository,
so this check could not have modified the artifact it was checking.

## 5. Mutant spot-checks — what I ran, in the main repo

I did not re-sweep the corpus; another sweep is in flight elsewhere and a full pass is about a
minute a mutant. I picked three, chosen to test the two BLOCKs and the guard that round 5 proved
toothless, rather than three cheap ones.

    $ BATCH=35-36 python3 falsify/sweep-demo.py
      (BATCH=35-36: sweeping 2 mutant(s))
      CAUGHT   35: a seeded note is keyed by timestamp again, so the Notes screen throws   (108 checks: 106 passed, 2 failed)
      CAUGHT   36: the shim forwards app-shaped keys to real storage, which the single canary missed   (108 checks: 106 passed, 2 failed)

      demo/index.html restored to the pre-sweep build

    mutants: 2   caught: 2   survived: 0   did not apply: 0

    $ BATCH=31-31 python3 falsify/sweep-demo.py
      (BATCH=31-31: sweeping 1 mutant(s))
      CAUGHT   31: the sample's symptoms go back to a shape the app cannot read   (108 checks: 103 passed, 5 failed)

      demo/index.html restored to the pre-sweep build

    mutants: 1   caught: 1   survived: 0   did not apply: 0

* **35** is round 5's BLOCK — it reverts the note seed to `ts` and the Notes screen throws. CAUGHT.
* **36** is one of the two fallback routes that survived all 90 checks when round 5 wrote its report.
  CAUGHT by the three-canary 5.5.
* **31** is the most useful one, and the reason I chose it. Round 5 measured this exact mutant
  turning **four** checks red while 4h.4 stayed green, and wrote R5-4 about it. On the current tree
  the same mutant turns **five** red. 4h.4a cannot be the extra one, because the day summaries still
  exist under this mutant and 4h.4a only requires them to exist — so the new red is 4h.4 itself.
  That is R5-4 closed by measurement rather than by reading the new regex.

**The sweeper restores byte-for-byte**, which I checked rather than trusted: `demo/index.html` was
md5 `b208796e157fb443a9027c9723c6cf33` before the first sweep and after the last one, and
`git status --porcelain` is empty between and after every run. No `.falsify-backup` left behind.

No mutant SURVIVED and none reported DID NOT APPLY.

## 6. Still open — two documentation corrections, required before the push

Both are in `DEMO.md`. Neither is visitor-facing, neither is code, and neither disturbs a Rule 5
path — so fixing them will not invalidate this sign-off or a round-6 audit at a07248a.

**(a) R5-9, unfixed: `DEMO.md:65` says the sample has "two symptoms". It has four, across three
types.** Round 5 asked for this and it was not done.

**(b) New, mine, and the worse of the two: `DEMO.md` lines 107-133 state that the guided tour is
REMOVED from the demo build, and that "a visitor lands on a populated Home with no orientation at
all."** That was true when the section was rewritten in `5bae187`. It stopped being true one commit
later, in `8debe46`, which built the demo its own six steps because Aaron asked for the tour by
name. The section has not been touched since, so the demo's own record now asserts the opposite of
the release's headline feature — the one thing he asked for in his last message about this work. If
he opens that file he will conclude his request was dropped.

This is the same failure the last two audit rounds each found once — R4-6 (a comment claiming the
tour keeps a visitor's place) and R5-8 (a check comment asserting the opposite of what it checks).
Third time in three rounds, in a document whose other job is the teardown instructions. It does not
endanger a visitor, so it does not block; it does need fixing before this goes out, because the
teardown is the part of this release somebody will read cold in six months.

**One guard weakness, noted, not blocking:** `4k.4` is written
`apptDay.sameMonth ? /Oncology check-up/.test(calText) : true`, so on the last three days of any
month it passes without asserting anything, and says so in its own message. Active today (12 Dec is
this month) and therefore active for the gala. Worth tightening to seed within the month or to walk
to the next month, whenever `demo/` is next touched.

## 7. What I RAN, separated from what I REASONED about

**Ran, in `/home/user/chemowell-app-beta`:** `test/demo-isolation.mjs` (108/108); 
`test/v75-no-other-patient.mjs` (37/37); `release_check.sh`, twice, and read its stage and ancestry
logic line by line; `node tools/build-demo.mjs --out` to a path outside the repo and diffed it;
`git status`, `git log` against the remote, and `git merge-base --is-ancestor` for all seven relevant
commits; `git diff --name-only` for Rule 5 drift from cb19c8c, f60e540 and 435d7ac; mutant batches
35-36 and 31 with md5 before and after; and I read the current `tools/build-demo.mjs`,
`test/demo-isolation.mjs`, `falsify/mutants-demo.sh`, `DEMO.md`, `release_check.sh` and the relevant
regions of `demo/index.html` and `index.html` to check each finding against the file rather than
against its commit message.

**Reasoned about, not measured:**

* That the fifth red under mutant 31 is 4h.4 rather than another check. The sweeper prints counts,
  not names; the inference rests on round 5's measurement of four reds on the same mutant and on
  4h.4a being insensitive to it. Strong, but it is an inference.
* That a round-6 AUDIT SHIP at cb19c8c would pass the drift test as well as a07248a would. Derived
  from `git diff --name-only cb19c8c -- $RULE5_PATHS` being empty, which I ran; the gate behaviour on
  that input I read rather than executed.
* I did not re-derive rounds 4 and 5's own browser measurements — the twelve-clock sweeps, the three
  forced notification permission states, the five-surface storage probe, the download byte
  assertions. Those are the audit stage's work and re-running them is not the PM's job.

## 8. What I could NOT test, written down rather than skipped

* **No iPhone and no iOS Safari. This sandbox has Chromium only.** iPhone rendering, Add to Home
  Screen behaviour, the iOS notification permission UI, Safari's seven-day site-data eviction and
  iOS Safari's handling of module-scope `const` shadowing cannot be reproduced here. Module-scope
  shadowing is spec behaviour and iOS Safari has had ES modules since 10.3, but that is an argument,
  not a measurement. **This exemption has been carried unchanged since round 1 and nobody has
  discharged it.** Aaron uses Android, so the person most likely to check it is not the person who
  can close it.
* **No real venue network.** A hanging CDN is simulated by 4c.3 and is moot anyway, because the demo
  makes zero off-origin requests. A captive portal is not simulated.
* **No projector, and no check of how any of this reads across a room.**
* **Nothing was pointed at the live GitHub Pages site**, and `/home/user/care-tracker` was read only
  — `git status --porcelain` there is empty, nothing in it was opened for writing, served or
  executed, and there was no Firestore access of any kind.
* I did not enter the mutant-sweep worktree under `scratchpad/wt` and did not read from it.

## 9. The completion summary for Aaron

| # | App | Task | Status |
|---|---|---|---|
| 41 | ChemoWell app | Gala demo built as a separate preview page | DONE — pushed, awaiting your word |
| 42 | ChemoWell app | Guided tour switched on, as its own six steps | DONE — pushed, awaiting your word |
| 43 | ChemoWell app | Audit round 4 — one blocker and eight others, all fixed | DONE — pushed, awaiting your word |
| 44 | ChemoWell app | Audit round 5 — one blocker and eleven others, all fixed but one | DONE — pushed, awaiting your word |
| 45 | ChemoWell app | PM sign-off on the preview | DONE — this report, SHIP |
| 46 | ChemoWell app | Audit round 6 over the last two commits | QUEUED — the release gate will not pass without it |
| 47 | ChemoWell app | DEMO.md: correct the symptom count and the tour paragraph | QUEUED — documentation only |
| 48 | ChemoWell app | Open the preview on a real iPhone | BLOCKED — needs you; this sandbox has no iPhone |

**What you are getting.** One extra page at the end of your web address —
`arnjnnngs.github.io/chemowell-app-beta/demo/` — that you can hand to anybody at the gala. It opens
already filled in with an obviously made-up patient: five medications, ten days of doses, weights,
temperatures, blood pressures, four symptoms, two appointments and two notes, so the reports and
charts have something real to show. An orange PREVIEW strip sits at the top of every screen. It says
the data is a sample, asks them not to type anything real, tells them it all resets when they
reload, and carries a Join the waitlist link to the address you gave.

**The guided tour is on**, which you asked for. It is not the app's setup walkthrough — that one
opens by inviting the person to type in a medication and a dose, which is the last thing you want
two inches under a banner asking them not to enter anything real. So the preview has its own six
steps instead: a look around, logging a dose, the Meds tab, Reports, Symptoms, and a close that
points at the waitlist. None of them waits for the visitor to tap a real control, so nobody can get
stuck halfway through while holding your phone.

**Your own test data cannot be touched, and that was the real question.** Everything on your web
address counts as one site to a browser, so a preview sitting beside your beta would normally share
the same saved data. This one cannot reach saved data at all, in either direction — it is handed a
fake in-memory notepad instead. We seeded real beta data on that address first and required it to
come back byte for byte after a visitor logged a dose: it does. 108 safety checks pass on the exact
file that would go out, and 40 deliberately broken versions of it were all caught by those checks.

**What I need from you, in one line: nothing yet — one more review has to run first.** The release
gate is refusing, correctly, because the last two rounds of fixes have not been looked at by the
independent reviewer. That is being done next and does not need you.

**What will need you, after that:** open the preview on your phone before you hand it to anyone.
Everything above was measured in a Chromium browser in a sandbox. Nobody has opened this page on an
iPhone, and a gala is held on real phones. You use Android, so if an iPhone matters tomorrow,
somebody with one has to look.

**Deliberately exempt, said out loud rather than quietly skipped:** iPhone and iOS Safari entirely
(no device here); the venue's wifi captive portal (simulated hanging, not a real portal — and moot,
because the preview makes no outside requests at all); how it reads on a projector. And one
pre-existing thing this release neither causes nor fixes: your `sw.js` deletes other offline caches
on that web address when it updates. It is written down because it is real, not because this touches
it.

**Done:** the preview page, the isolation proof, the six-step tour, the sample rewritten to the
app's own field names twice over, 108 checks, 40 mutants, the teardown instructions.
**Outstanding:** the sixth review round; two sentences in `DEMO.md`; and your phone.
