AUDITED-COMMIT: 5bae187bce6ec91a9b39d54eb840ff721367f1b9
VERDICT: DO NOT SHIP

Project Manager — the gala preview, RE-CHECK at a head no auditor has read. Read-only: nothing in
the repository was edited, committed or pushed except this report. Every mutation below was done in
`git clone` copies under a scratch directory; `git status --porcelain` is empty at the end of this
pass and `demo/index.html` is still `3048910dd960940d6aab314bc658d6ac`, byte-identical to the
deterministic build of the committed `index.html`.

**The artifact is now in good shape, and the three things my predecessor and the third auditor
blocked on are genuinely fixed — I proved each one by breaking it, not by reading the claim.** The
falsification gate can report SURVIVED again, the notification gate it claimed to have is real, and
the tour button is gone from the shipped page. Requirements are met in full and nothing regressed.

**I am refusing anyway, for two reasons.**

1. **The same process failure, for the third round running.** Two commits — one of them 173 lines of
   generator and suite changes that removed a visitor-facing control and rewrote three
   visitor-facing sentences — have had no independent pass. `./release_check.sh` exits 1 on a live
   refusal that nothing supersedes, and every check below that gate has still never run for this
   release.
2. **One of the auditor's SERIOUS findings is recorded as closed and is still on the screen.** B2's
   Help half was never patched: in four taps a gala visitor reaches a step-by-step instruction to
   add the preview to their iPhone home screen, and a sentence telling them their log "stays on this
   device" — under a banner saying it all resets. The check that now guards B2 passes anyway, because
   it searches for one phrasing and the screen uses another.

Nothing is live. `origin/main` is at `93c303c`; the work sits on `claude/caretracker-team-review-i83ik2`.
The cost of clearing this is one audit round and one generator patch, before a merge rather than
after one.

---

## 1. WHAT I RAN, AND WHAT I DID NOT

    node test/demo-isolation.mjs                      59 checks: 59 passed, 0 failed    EXIT=0
    node test/v75-no-other-patient.mjs                37/37 checks passed               EXIT=0
    node test/v96-stale-figures.mjs                   22 checks: 22 passed, 0 failed    EXIT=0
    bash -n release_check.sh                                                            EXIT=0
    ./release_check.sh                                REFUSED at the chain gate         EXIT=1

Plus, in two isolated clones of HEAD: a **control mutant** of my own through `falsify/sweep-demo.py`;
the full 20-mutant sweep; four deliberate falsifications (the D11 gate deleted in the generator, the
D11 gate deleted *with* its build-time assertion, the tour-removal patch neutralised, the Settings
subtitle patch removed); a real drift case run twice; and two browser passes at 390×860 over Home,
Meds, Reports, Settings, Help and the Export section.

I did not run the remaining fifteen suites in `release_check.sh`'s loop. The gate stops before them
and I am not the stage that replaces it. Their risk here is low — `index.html`, `sw.js` and
`manifest.webmanifest` have not been touched since `4dc4a70`, confirmed — but **"low" is not
"measured", and the board below the chain gate is still unknown for this release.**

---

## 2. THE DECISIVE TEST: CAN THE SWEEP REPORT *SURVIVED*? — YES. A1 IS REALLY FIXED.

This was the one question that could have ended the pass, because a gate that cannot fail is worse
than no gate and this project has shipped a literal `|| true`.

I added my own 21st mutant to a scratch clone, changing **only a comment** that nothing asserts —
`// Generated from index.html by tools/build-demo.mjs. Edit the app or the generator, never this.`
→ `… never this one.` — and swept it:

      (BATCH=21: sweeping 1 mutant(s))
      SURVIVED 21: PM CONTROL MUTANT: changes only a comment nothing asserts   <-- THE SUITE DOES NOT CATCH THIS
      demo/index.html restored to the pre-sweep build
    mutants: 1   caught: 0   survived: 1   did not apply: 0     SWEEP EXIT=1

**Correctly SURVIVED.** Before `5d1935c` that same mutant was scored CAUGHT. The tautology is gone,
and the three-part fix is why: the generator takes `--out`, sections 4c/4d/5 read the bytes captured
at suite start, and 4e.2 compares `git show HEAD:demo/index.html` against a fresh build rather than
comparing the working tree to itself. The backup was cleaned up and the file restored byte-identical.

**And the two mutants that previously reached no named check now each reach one.** Measured by
applying the mutant and reading which check failed, rather than by the sweep's own summary line:

| Mutant | Previously | Now |
|---|---|---|
| 2 — the shim reads real `localStorage` for an unseeded key (the mutation that would show a visitor the beta's data) | only `4e.2`, the drift check | **`FAIL 5.1 the demo never reaches the real storage via window.localStorage`** |
| 20 — `retryNotifPermission` ungated, the second notification door | only `4e.2` | **`FAIL 4d.2b the native permission retry is gated off too`** |

**A3 is fixed with them** — section 5 sees the mutant again — and **A4 is fixed**: I bumped
`APP_VERSION` to `app-v97` in a clone, left the demo alone, and ran the suite twice.

    ---- run 1 ----  FAIL 4e.2 … differs from a fresh build     59 checks: 58 passed, 1 failed  EXIT=1
    ---- run 2 ----  FAIL 4e.2 … differs from a fresh build     59 checks: 58 passed, 1 failed  EXIT=1
    md5 of demo/index.html: unchanged by either run

Red, red again, and the suite no longer rewrites the shipped file. The "run it again and it turns
green" trap is closed.

### A2 — the gate the record claimed. Fixed, two ways, both falsified.

Deleting the `patch('no native permission retry', …)` block from the generator in a clone:

    Error: the demo build lost its retryNotifPermission gate
        at tools/build-demo.mjs:413
    BUILD_EXIT=1

The build now refuses, loudly, in the direction that matters — the demo is regenerated on every
build, so the generator is the only place the gate can really be lost. And when I removed the
build-time assertion *as well*, so the build succeeded with the gate missing:

    async function retryNotifPermission() {
      if (notifActionBusy) return;        <-- gate gone
      FAIL  4d.2b the native permission retry is gated off too
    59 checks: 57 passed, 2 failed   EXIT=1

Both doors held. The generator also now asserts `SYNC_API_BASE` is still `''`, which closes the
residual the third auditor could only name.

### B1 — the tour. Fixed, measured in a browser.

`Replay the walkthrough` buttons on the demo's Settings screen: **0**. `startTour()` has exactly one
call site in the shipped file and it is wrapped in `DEMO_MODE ? null : …`. Every other path is shut
by the seeded `tourDone: true`, including a newly created profile, which the app seeds `tourDone:
true` itself. And the check bites: neutralising the generator's tour patch produced
`FAIL 4f.1 a visitor cannot start the guided tour from Settings`.

### C1 — closed as to the meta, still over-claimed as to the device.

`<meta name="apple-mobile-web-app-capable">` is gone (0 occurrences) and `4g.2` pins it. But iOS
Safari offers **Add to Home Screen for any page**; that meta governs whether the icon launches
standalone, not whether the icon can be made. So "a preview must not be installable" — still the
wording in `DEMO.md`'s table — remains false on the one device the gala will involve, and the
generator's new comment asserting that iOS "keys off these two metas" is not how that feature works.
`4g.2`'s own label is honest about this ("so Add to Home Screen does not make it an app"); the two
documents around it are not. See Q2 — this is the half of C1 that still has a visitor-facing edge.

---

## 3. EVERY FINDING, EVERY ROUND

F1–F7 (first audit), D1–D11 (delta), P1–P6 (previous PM), A1–A4 / B1–B2 / C1–C6 (third audit).
"Verified by me" means I reproduced it at this head; "inherited" means two desks verified it at
`ac4d592` and I spot-checked that it had not regressed.

| # | Status | Evidence |
|---|---|---|
| F1 vacuous write-path check | FIXED (inherited; 2.2 passes in my run) | entry count moves across the click-through |
| F2 demo outside the Rule 0 guard | FIXED (verified) | `v75` reads `demo/index.html`, parses the sample: 5 meds, all `demo-`prefixed, none an id the app branches on |
| F3 check 4.10 could not fail | FIXED (verified) | 4.10 reads the version off the screen; passes in my run |
| F4 notification permission reachable | FIXED (verified) | 4d.1/4d.2/4d.2b + behavioural 4d.3; mutants 16, 17, 20 all CAUGHT by name |
| F5 "nothing is saved" was untrue | FIXED by rewording; export residue accepted | banner reads "it all resets when you reload" — true whether or not they export |
| F6 British "Diarrhoea" | FIXED (verified) | 0 occurrences; `Diarrhea` ×6 |
| F7 beta's cache gains the demo document | ACCEPTED, named | distinct key, clears on the next release |
| D1 sweeper stranded a mutant and exited 0 | FIXED (verified) | my control sweep restored the file byte-identically and kept nothing stranded |
| D2 dose/ceiling regex near-decorative | FIXED by reframing (verified) | the sample is parsed on ids; see C3 for the honest statement of what is still uncovered |
| D3 check 4.4 widened to accept false copy | FIXED (verified) | 4.4 pinned, 4.4b forbids both retired wordings, mutant 19 CAUGHT |
| D4 the reword was worse | FIXED | superseded by the current sentence |
| D5 4d.4 vacuous | CONSCIOUSLY ACCEPTED | still labelled "(smoke, not proof)" verbatim in my run |
| D6 mutants caught by a click timeout | FIXED (verified) | 2.0 names the defect; mutant 10 CAUGHT |
| D7 checks printed the wrong text on success | FIXED (verified) | 4c.3 and 4d.3 both report the outcome |
| D8 nothing checked the demo was current | FIXED and rebuilt (verified) | 4e.1/4e.2/4e.3; falsified twice above |
| D9 comment describing a vanished guard | PARTLY RECURRED — see Q5 | the CDN comment was fixed; its neighbour is still stale |
| D10 `BATCH` typo stranded a backup | FIXED (inherited; code unchanged) | parsed before the backup is written |
| D11 second notification door | FIXED (verified) | gate + build assertion + 4d.2b + mutant 20 |
| P1 nobody ran `./release_check.sh` | FIXED as to running it; **the gate still refuses** | I ran it; EXIT=1 — see section 6 |
| P2 HEAD unaudited | **OPEN, WORSE** | two further unaudited commits — see Q1 |
| P3 "38 checks" stale in the gate script | FIXED, then **stale again at 59** — see Q4 | `release_check.sh:982` now says "50 checks" |
| P4 wrong F2 row in `DEMO.md` | FIXED (verified) | row rewritten; C3 then sharpened it further |
| P5 tour decision unrecorded | FIXED (verified) | `DEMO.md` has the section, rewritten after being wrong twice |
| P6 no teardown note | FIXED (verified) | the full teardown, including the three references `git rm -r demo/` alone would break |
| A1 sweep became a tautology | **FIXED — control mutant SURVIVED** | section 2 |
| A2 D11 gate unchecked, two documents claimed otherwise | **FIXED** | build throws; 4d.2b names it |
| A3 read-side checks no longer falsifiable | **FIXED** | mutant 2 → 5.1 |
| A4 4e.2 repaired what it reported | **FIXED** | red twice, file untouched |
| B1 tour two taps away | **FIXED** | 0 buttons in a browser |
| B2 screens contradicting the banner | **PARTLY FIXED, recorded as closed — see Q2** | three Settings subtitles patched; the Help topic the auditor named was not |
| C1 "must not be installable" false on iOS | PARTLY FIXED | meta gone; the claim in DEMO.md and the Help advice remain — section 2 and Q2 |
| C2 dead `window.synapse` shim | PARTLY FIXED — see Q5 | the `<script>` is gone; the ten-line comment about it is not |
| C3 `DEMO.md` implied a dose guard | FIXED (verified) | now states plainly that a `Tylenol` with `ceilingMax: 2500` would pass today |
| C4 two further export routes unnamed | **OPEN** | "Save backup file" and "Printable report" both present and visible in my browser pass; neither appears anywhere in `DEMO.md` |
| C5 "no external request at all" | FIXED (verified) | comment now says "ON LOAD" |
| C6 sample rows dated in the future | **OPEN, pre-existing, reproducing right now** | at 00:18 America/Chicago, Home read "just now" for the 07:45, 09:00 and 09:10 rows and the Journal listed 8:10 AM / 9:00 AM / 11:05 entries for a day that has barely started |

**Open or only partly closed: B2 (serious), C1, C2, C4, C6.** Accepted with reasons: D5, F7.
C4 and C6 being unfixed is defensible — C6 is harmless at an evening event and C4 is a naming job —
but **neither is written down where the next reader will meet it**, and `5d1935c`'s own commit
message promised they would be "named rather than counted".

---

## 4. MY OWN FINDINGS

| # | Finding | Severity |
|---|---|---|
| Q1 | **Two commits of visitor-facing change have had no independent pass, and the mandatory gate refuses the release.** `5d1935c` is +102 lines of suite, +71 of generator, and in the shipped page it removes a control a visitor could tap and rewrites three sentences a visitor reads; `5bae187` changes the shipped page again. Rule 5 in this repo's own `CLAUDE.md` allows no exception for size or obviousness. This is the third consecutive round in which fixes to an auditor's findings were shipped unread — the shape the gate was made mechanical to prevent. | **BLOCKER** |
| Q2 | **B2 is closed in the record and open on the screen.** The auditor named "two Settings subtitles and one Help topic". Three subtitles were patched; the Help topic was not. Measured in a browser on the shipped file: menu → Help → search "home screen" → *"I'm using ChemoWell in a web browser"* → **"Add it to your Home Screen. On iPhone, tap Share, then Add to Home Screen… your log is stored nowhere else"**, with *"Nothing you log is sent anywhere in either version. It stays on this device."* beneath it. That is the exact harm C1 described — a guest left with a permanent icon pointing at a folder the teardown deletes — and it is four taps from the banner that says the opposite. `5d1935c`'s "still open" list names C2–C6 and omits this. | **SERIOUS** |
| Q3 | **The check `4f.3` passes on a screen that still makes the claim its label denies.** Its label is "Settings does not claim the visitor's data is stored on this device". The Settings screen's About & legal block reads **"All data stays on this device — no cloud, no accounts, no tracking"** and "everything lives on this one device". 4f.3 greps for `all stored on this device`; the screen says *stays*. The builder's own commit message diagnosed this failure mode one commit earlier — "searched for WORDS when what must not survive is the PROMISE" — and then shipped it again. The check is real (I falsified it: removing the subtitle patch gives `FAIL 4f.3`), it is just scoped to one sentence while its name covers the screen. | **SERIOUS** |
| Q4 | **Stale figures, reintroduced by the commit after the one that fixed them.** `release_check.sh:982` says the isolation suite is "50 checks, ~2m" and `DEMO.md:84` says "# 50 checks". It is **59**. P3 was precisely this defect at "38 checks"; it was corrected in `ea60df7` and made wrong again in `5d1935c`, which added the nine checks. The repo even has a stale-figure ratchet (`test/v96-stale-figures.mjs`, 22/22 green) and the demo work added none of its own numbers to it. | MINOR |
| Q5 | **C2 fixed the code and left the comment.** The dead `<script>window.synapse = …</script>` is gone, but the ten-line comment above it still ends *"This shim must load BEFORE the filesystem script below"* — a comment about a shim that is gone, above a comment saying both are gone. C2 was itself the finding that D9 "corrected one stale comment and walked past its neighbour". This is the neighbour's neighbour. | MINOR |
| Q6 | **Nine new checks, no new mutants.** The corpus is still 20. `4d.2b` is pinned by mutant 20; `4f.1` and `4f.3` I falsified myself in a clone and both go red by name; `4e.2`/`4e.3` are falsified by the drift case above. `4f.4` and `4g.2` were each seen failing once — the builder's commit records both, honestly, as its own mistakes — but **no mutant re-proves any of the new checks except `4d.2b`, and `4f.2`, `4f.5` and `4g.1` have neither a mutant nor a recorded falsification.** Rule 5 says every new check is broken once and watched to go red; four of the nine rest on my clone or on a one-off observation that nothing will repeat. | MINOR |

**Falsified before reporting it.** I thought a visitor tapping "+ Add profile" would create a
profile, hit `location.reload()`, and watch the whole demo reset in front of them — which would read
as a crash at a gala. It cannot happen: `tierLimit('free')` is 1, so `createProfile` refuses before
the reload and the visitor gets the plans sheet instead. Worth saying, because it is the kind of
thing that gets filed as a defect from a code read.

---

## 5. REQUIREMENTS — RE-CHECKED, NOTHING REGRESSED BY THIS ROUND

| What was asked | Status at this head |
|---|---|
| Sample patient | `Sample Patient (Demo)` on screen (4c.4, 1.6, and my browser pass) |
| Medications | 5, generic, all ids `demo-`prefixed and parsed by `v75` |
| Appointments | 2 — "Oncology check-up" in 3 days, "Bloods" in 9 |
| Symptoms | 2 — Tiredness (moderate), Nausea (mild) |
| Notes | 2, in a caregiver's voice |
| Banner on every screen | In the sticky header; 4.1 on Home and 4.9 re-asserted on Meds, Reports and back |
| Says preview | Reads `PREVIEW`; header pill reads `DEMO` (4.7) |
| Don't enter real info | "Please don't enter real information" (4.3) |
| Resets | "it all resets when you reload" (4.4), with 4.4b forbidding both false predecessors |
| Waitlist link | `https://card.apexdigitalprecision.com/#chemowell-waitlist` — exact, 1 occurrence, `target="_blank" rel="noopener noreferrer"`; I read the live `href` out of the rendered banner |
| Resets on reload | Structural: both storages are module-scoped in-memory Maps (5.2, 5.3), reload returns to the clean sample (3.3) |
| No first-run asking for real details | 3.1 / 3.2; and the tour is now gone as well (4f.1) |

Isolation — the one property that could cost Aaron his own data — holds at this head: 59/59 with the
fixture proving the beta's data was really there to damage (1.1, 1.4), and 0 console errors in my
browser pass.

---

## 6. THE GATES — RAW OUTPUT AND EXIT CODES

### `node test/demo-isolation.mjs` — **59 checks: 59 passed, 0 failed · EXIT=0**

    ok  2.0 no modal is covering the demo on arrival
    ok  4.4 it tells the visitor the preview resets, which is true whether or not they export
    ok  4d.2b the native permission retry is gated off too
    ok  4e.2 the committed demo IS a current build of index.html
    ok  4e.3 and running this check did not modify the file on disk
    ok  4f.1 a visitor cannot start the guided tour from Settings
    ok  4f.3 Settings does not claim the visitor's data is stored on this device
    ok  4g.2 no iOS standalone meta, so Add to Home Screen does not make it an app
    [... 51 further checks, all ok ...]
    59 checks: 59 passed, 0 failed
    EXIT=0
    md5 before and after: 3048910dd960940d6aab314bc658d6ac — unchanged; git status clean

### `node test/v75-no-other-patient.mjs` — **37/37 · EXIT=0**

    PASS  no owner name in demo/index.html  |  0 occurrence(s)
    PASS  the demo's seeded medication list could be parsed
    PASS  every medication id in the demo is demo-prefixed  |  demo-nausea, demo-acid, demo-pain, demo-bowel, demo-bowel2
    PASS  no demo medication uses an id the app has a rule for
    37/37 checks passed
    EXIT=0

### `bash -n release_check.sh` — clean, **EXIT=0**

### `./release_check.sh` — **EXIT 1. THE RELEASE IS REFUSED.**

    ℹ️  Suites will run against a clean export of HEAD at /tmp/tmp.J1qL1SQ0Jc
    ℹ️  Baseline: PUBLISHED.json -> app-v96 (chemowell-app-v96-1) at cdb4cc0
    ❌ RELEASE CHECK FAILED: a chain report refuses this release, and nothing supersedes it.
       These say DO NOT SHIP:
         outputs/AUDIT-app-v96-demo.md — examined ea60df7
       A refusal is cleared by re-running that stage against a LATER commit and it saying
       SHIP — not by adding another file beside it.

    ⛔ STOPPED EARLY -- the checks after this point did NOT run.
       This is not the complete list of what is wrong with the release; it is the first thing
       that made the rest of the gate impossible to evaluate. Fix it and re-run.
    RELEASE_CHECK_EXIT=1

Re-run after this report was written, to confirm the gate reads it rather than skipping it — an
unreadable report is the failure that once made two live refusals disappear from this output:

         outputs/AUDIT-app-v96-demo.md — examined ea60df7
         outputs/PM-app-v96-demo.md — examined 5bae187
    RELEASE_CHECK_EXIT=1

**The failure has changed since the last pass, and for the better.** My predecessor hit "no CURRENT
chain report"; the gate now hits something stronger — a standing refusal. `outputs/AUDIT-app-v96-demo.md`
exists, is named so the gate can see it, and says the release must not ship.

**What is actually required, stated plainly:**

1. **A fresh Zero Day Auditor pass**, named to match `outputs/AUDIT*app-v96*`, opening with
   `AUDITED-COMMIT:` a commit that is **strictly later than `ea60df7`** and in this history, with a
   verdict of SHIP on its own line, at least 2,000 bytes and 25 lines. Only an AUDIT-stage report can
   clear an AUDIT-stage refusal — a PM sign-off cannot, by design.
2. **A PM sign-off** named to match `outputs/PM*app-v96*` with a verdict of SHIP, current against the
   tree. **This file is that slot and it refuses**, so it too must be superseded by a later PM pass
   at a later commit. That is the correct sequence, not an obstacle: fix, commit, audit the fix, sign
   the audited commit.
3. Both reports must be **current** — no change to `index.html`, `sw.js`, `.github/workflows`,
   `sync-backend`, `package.json`, `package-lock.json`, `capacitor.config.ts`, `demo` or
   `tools/build-demo.mjs` after the commit each examined.

**Is any of this a filename trick? No.** The gate checks the stage a report came from, that its
commit is in this history, that an approval is strictly later than the refusal it clears, that
nothing in the Rule 5 path set moved afterwards, and a thinness floor on bytes and lines. The one
thing it cannot check is whether an independent pass really happened — which is the whole reason I
am refusing rather than renaming. The three earlier demo reports (`AUDIT-demo.md`,
`AUDIT-demo-delta.md`, `PM-demo.md`) are invisible to it because of their names; that is worth
knowing, and it is not an argument for renaming them, because the newest of them examined `6dd6156`
and four commits have landed since.

### The 20-mutant sweep, run by me in an isolated clone

Batched as `DEMO.md` documents. Result in section 2 for the control mutant; the corpus itself:

    ===== BATCH 1-5 =====    mutants: 5   caught: 5   survived: 0   did not apply: 0   BATCH_EXIT=0
    ===== BATCH 6-10 =====   mutants: 5   caught: 5   survived: 0   did not apply: 0   BATCH_EXIT=0
    ===== BATCH 11-15 =====  mutants: 5   caught: 5   survived: 0   did not apply: 0   BATCH_EXIT=0
    ===== BATCH 16-20 =====  mutants: 5   caught: 5   survived: 0   did not apply: 0   BATCH_EXIT=0

    20 CAUGHT · 0 SURVIVED · 0 DID NOT APPLY
    demo/index.html restored to the pre-sweep build after every batch; clone tree clean;
    md5 3048910dd960940d6aab314bc658d6ac throughout.

**So `DEMO.md`'s "20 mutants, all CAUGHT" is accurate — and for the first time it is earned rather
than guaranteed, because the control mutant above proves the sweep can still say SURVIVED.** Every
one reaches a NAMED check, not the drift check: I read the failing line for 2 (`5.1`), 20 (`4d.2b`),
10 and 18 (both `2.0 no modal is covering the demo on arrival`), and the third auditor measured 14
(`4b.5`), 16 (`4d.1`+`4d.3`), 17 (`4d.2`) and 19 (`4.4`+`4.4b`).

One residue, named rather than counted: mutants 10 and 18 fire `2.0` and then the run dies on a
30-second `locator.click` timeout at check 8, so the checks after it never report. The defect is
named first, which is what D6 asked for; the suite is still brittle behind it. D6 is reduced, not
removed — the third auditor said the same and was right.

---

## 7. TREE, RECORD AND DOCUMENTATION

* **Tree clean.** `git status --porcelain` empty before and after everything above.
* **Everything pushed.** `git rev-list --count origin/claude/caretracker-team-review-i83ik2..HEAD` = **0**.
* **Not live.** `origin/main` is at `93c303c` (app-v96). No visitor can reach the demo.
* **Scope.** The whole demo release touches twelve files; `index.html`, `sw.js` and
  `manifest.webmanifest` are **untouched** since `4dc4a70` — `git diff --name-only 4dc4a70..HEAD --`
  on those three is empty. `demo/` contains exactly one file. `app-v96` / `app-v96-demo` are in step.
* **Commit messages spot-checked against their diffs — two, both accurate.** `ea60df7` claims P3–P6;
  its diff is `DEMO.md` +32, the new PM report, and exactly the one-line `38 checks` → `50 checks`
  edit in `release_check.sh`. `5bae187` claims C2, C3, C5 and a rewritten tour section; the diff is
  those four things and nothing else. Both are unusually honest — `5d1935c` opens by naming its own
  blocker as "MINE".
* **`DEMO.md`'s figures: one right, one right, one wrong.** 37 checks ✓. 20 mutants ✓. **"# 50 checks"
  for a 59-check suite ✗** — Q4.

---

## 8. WHAT AARON HAS TO DO OR DECIDE

**Not his — the team's, before this goes anywhere:**

1. One independent audit pass over this head, named for the version, and a PM sign-off after it, so
   `./release_check.sh` reaches a verdict for the first time in this release and the fifteen suites
   below the chain gate actually run.
2. The Help topic (Q2) — one generator patch in the style of the three already there.
3. `4f.3` widened from one phrasing to the promise (Q3), the two "50 checks" figures (Q4), and the
   stale shim comment (Q5). Minutes, all three.

**His, and only his:**

4. **Open it on a real iPhone before the gala.** Four passes have now said this and it has not
   changed: this sandbox is Chromium only. Tap Home, Meds and Reports, check the orange strip is on
   all three, reload and check it comes back to the sample. It also settles C1: see whether Safari
   lets you add it to the home screen, and whether that matters to him for one evening.
5. **The tour.** Still off, now deliberately and recorded. Either answer is fine; it should be his.
6. **When it comes down.** The teardown is written out now. He should say when it runs.

---

## WHY DO NOT SHIP

The engineering is right. The three blockers I was sent to re-test are genuinely closed, and I
closed them by breaking things rather than by reading claims: a mutant that changes only a comment is
now correctly reported as SURVIVED, the notification gate the record boasted about throws the build
when it is removed, the read-side checks see a mutant again, and the drift check stays red on a
second run without rewriting the file it is judging. The isolation property — the only one that
could cost Aaron his own data — holds at this head.

But the process still did not happen. Two commits changed the page a stranger will hold, including
the removal of a control and the rewriting of three sentences, and no independent desk has read
them. The gate built to make that impossible refuses the release, and everything below it has still
never run. And the auditor's own SERIOUS finding about the screens around the banner is marked
closed while four taps still take a visitor to an instruction to install the preview on their phone
and a sentence saying their data stays on the device — guarded by a check whose name says the screen
is clean and whose body searches for one word it no longer uses.

This release has now corrected a stale or over-claiming record four times, each time in a commit
that moralised about the last one. **The fix for that is not more care; it is the round of
independent reading this release keeps skipping.** Nothing is live, so that round costs hours and no
rollback.

---

## FOR AARON — THE SHORT VERSION

**What you are getting.** A separate preview page of ChemoWell you can hand to anybody at the gala.
It opens already filled in with an obviously made-up patient — five medications, two appointments,
a couple of symptoms, two notes and ten days of history, so the charts and reports have something
real to show. An orange PREVIEW strip sits at the top of every screen: it says the data is a sample,
asks them not to type anything real, tells them it all resets when they reload, and carries a Join
the waitlist link to the address you gave. Since the last time you heard about it, the little guided
walkthrough that used to invite a stranger to add their first medication has been taken out of the
preview, and the Settings screen no longer tells them their information is being stored.

**What it cost you in risk — still effectively nothing, and I re-proved it rather than trusting it.**
Your test data was the real question, because everything on your web address counts as one site to a
browser, so a preview sitting next to your beta would normally share the same saved data. It cannot:
the preview is handed a fake, in-memory notepad and cannot reach saved data at all, in either
direction. Fifty-nine safety checks pass on the exact code that would go out, and this time I also
checked the checks themselves — the last review found that the machine meant to catch a broken
safety check had quietly stopped being able to fail, and I confirmed it can fail again by breaking
something on purpose and watching it get reported. Your beta's own files were never opened.

**Why I am still not signing it off.** The last two rounds of fixes were made and sent out without
anyone independent reading them — that is the third time in a row on this one piece of work, and the
release gate we built for exactly that reason is refusing it. Because the gate stops at the first
problem, most of the checks after it have never run for this preview at all. And one of the problems
the last reviewer found is written down as fixed but is still on the screen: a visitor who opens Help
and searches is told to add the preview to their iPhone home screen, and told their log stays on
their phone, which is the opposite of what the orange strip says. Four taps, and a guest could walk
away with a permanent icon pointing at a page that gets deleted after the event.

**What I need from you — one thing to do and two to decide.**

1. **Open it on your iPhone** before the event. Everything here was tested on a desktop browser; the
   gala will be on real phones on venue wifi, and it is the one check no script of ours can do. Tap
   through the three main screens, check the orange strip is on all of them, reload and check it
   comes back clean. While you are there, try adding it to your home screen — if your phone lets you,
   that is the one loose end above, and it tells us whether it is worth another patch for one evening.
2. **Do you want the little guided tour on or off for visitors?** It is off, and now deliberately so.
   Either answer is fine; it should be yours rather than inherited.
3. **Tell us when it comes down.** You said it is not permanent. The removal is one command and it is
   written down; it just needs a date.

None of this is live, nobody can reach it yet, and the preview itself looks good. What is left is one
round of someone else reading the work, one sentence in the help screen, and three small corrections.
