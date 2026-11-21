AUDITED-COMMIT: 43bb1b3146f015006a61c9e9f3cc12c0f175a38d
VERDICT: SHIP

# Project Manager sign-off — ChemoWell app-v95

I did not build this and I did not audit it. Three independent audit passes did. My job is the one
thing none of them does: confirm the process actually ran, that every finding is closed with a
measurement or carried with a number, that the thing delivered is the thing Aaron asked for and
nothing more, that the release mechanics are right, and then to run the mechanical gate and show
its output rather than describe it.

**This sign-off clears app-v95 to be OFFERED to Aaron. It does not push anything.** app-v93 and
app-v94 are live; app-v95 is not, and putting it live needs his word, which he has not given.
I pushed nothing to `main`.

**`care-tracker` is closed and I did not touch it.** I read nothing but its tracked files, ran
nothing against it, opened no live site and touched no Firestore. Its working tree is clean at
`afda678737e4849dd34e23d9ae14ae1d81be189a`, exactly as I found it.

---

## 1. The tree, as I measured it

Re-measured from scratch on resuming, a week after the chain finished, rather than taken from the
brief. Nothing had moved.

| | Measured | Expected |
|---|---|---|
| `git rev-parse HEAD` | `43bb1b3146f015006a61c9e9f3cc12c0f175a38d` | matches |
| branch | `claude/caretracker-team-review-i83ik2` | matches |
| `md5sum index.html` | `4b1c45ada973c2a4955d108b8eee19c3` | matches |
| `md5sum sw.js` | `19cc1c1af901f7e23ac4ef5a558c8a2d` | matches |
| `APP_VERSION` | `'app-v95'` | matches |
| `sw.js` CACHE | `'chemowell-app-v95-1'` | matches |
| working tree | clean — `git status --porcelain` empty | — |
| local vs remote branch | identical sha; nothing unpushed | — |
| `origin/main` | `7666092`, `APP_VERSION 'app-v94'`, CACHE `'chemowell-app-v94-1'` | both moved |
| `PUBLISHED.json` | `app-v94` / `chemowell-app-v94-1` | correct — it is updated AFTER a push |

## 2. The chain, stage by stage, with its artefact

| Stage | Artefact | Commit judged | Verdict |
|---|---|---|---|
| Builder | `87c03b4`, then three delta commits | — | — |
| Enhancer (before the build) | `outputs/ENHANCER-app-v95.md` | — | 4 proposals, none built |
| Designer | `outputs/DESIGN-app-v95.md` | — | nothing drawn differently |
| Zero Day Audit | `outputs/AUDIT-app-v95.md` | `9165522` | **DO NOT SHIP** — F1, F2 blocks, F3–F5 |
| Zero Day Audit, delta 2 | `outputs/AUDIT-app-v95-delta2.md` | `af3d19e` | **DO NOT SHIP** — G1 block, G2/G3, F3 and F5 not cleared |
| Zero Day Audit, delta 3 | `outputs/AUDIT-app-v95-delta3.md` | `2a4f94d` | **SHIP** — N1–N4, none a block |
| PM | this file | `43bb1b3` | **SHIP** |

Two refusals, both over measured instances of the defect the release exists to fix or over the
instrument meant to catch the next one. That is the chain working, not the chain being difficult.
Every one of the five commits named above is an ancestor of HEAD; I checked each with
`git merge-base --is-ancestor`.

## 3. The supersession question — is `2a4f94d..HEAD` production code?

**It is test and documentation only, and I did not decide that by reading the diff for correctness.
I decided it by identity.**

The app-v94 PM set the standard: a change to production code after a SHIP is a different thing from
a test or documentation change. Applying it:

```
$ git log --oneline 2a4f94d..HEAD
43bb1b3 v95 delta 3: a term must DO something, not merely be mentioned
cebffe1 Zero Day Audit app-v95 delta 3: SHIP — the completeness check now bites

$ git diff --name-only 2a4f94d..HEAD
README.md
falsify/mutants-v95-sheet.sh
outputs/AUDIT-app-v95-delta3.md
test/v95-sheet-stability.mjs
```

`index.html` and `sw.js` are **not in that list**, and I confirmed it the stronger way rather than
trusting the file list:

| | `2a4f94d` (the SHIP commit) | `43bb1b3` (HEAD) |
|---|---|---|
| `index.html` | `4b1c45ada973c2a4955d108b8eee19c3` | `4b1c45ada973c2a4955d108b8eee19c3` |
| `sw.js` | `19cc1c1af901f7e23ac4ef5a558c8a2d` | `19cc1c1af901f7e23ac4ef5a558c8a2d` |

Byte-identical. **The file that would serve to a phone is the file delta 3 said SHIP about.** No
part of my judgement here rests on my own reading of app logic, which is what Hard Rule 5 forbids a
PM from substituting for an audit.

And the change is not merely harmless, it is **the audit's own instruction.** Delta 3 closes with
*"To fold into this push (none of it touches `index.html`, none of it needs a re-audit)"* and lists
four items; `43bb1b3` is those four items and nothing else. An auditor that says SHIP and names the
test-side work to fold in has authorised that work. **No further audit pass is required.**

**And the boundary is not mine to draw — the repo already codifies it.** `release_check.sh` defines
`RULE5_PATHS="index.html sw.js .github/workflows sync-backend package.json package-lock.json
capacitor.config.ts"`, and that is the set it diffs an audited commit against to decide whether a
chain report has gone stale. `README.md`, `test/` and `falsify/` are deliberately not in it. So by
the repository's own written definition of production code — the same one the gate below applies
without being asked — `2a4f94d..HEAD` contains none. My reading and the mechanism agree, which is
the only form of agreement worth having here.

Had `index.html` moved by one byte, this sign-off would be DO NOT SHIP and would say so.

## 4. The deliverable against what Aaron asked for

> *"when I'm trying to log my medication and there's two in a row for example my 5:00 medication the
> first one I'm able to enter just fine but when I go to enter the second one and try to adjust the
> time it backs out and then I have to go back into the time part again and fill it out. check on
> that"*

**Did it fix what he reported?** Yes, and the mechanism matches his words exactly. The confirmation
message from the first dose expires 4.5 seconds later; clearing it rebuilds the entire page; the
rebuild destroys the time field he is standing in. On Android that field *is* the system clock
dialog, so destroying it dismisses the dialog — *"it backs out"*. The first dose is fine because
nothing is pending; the second is the one opened inside the first message's lifetime. The suite I
ran myself watches that exact sequence and the field survives it.

**Did it grow into work he did not ask for?** No. I read every hunk of the `index.html` diff against
`origin/main` — eleven hunks, 108 lines — and all of it is the same defect class:

* the guard list extracted into one function the tick *and* the cosmetic timers can ask
* five surfaces that were never in that list, found by the audit-mandated completeness check against
  the app's own registry of dismissible layers
* two timers made to defer (the In-Patient Undo and the treatment-date Clear), which is finding F1
* one leak fix, two `data-toast` test hooks, the version bump and the What's New entry
* three stale counts in comments corrected, which `BACKLOG` M50 required of the first commit to touch
  this file

**No new control, no new screen, no moved pixel, no change to how a dose is recorded.** The Designer
pass says the same and the Enhancer pass says the useful thing out loud: *"app-v95 adds no control
and moves none."*

**E11 and E13 were proposed and are NOT built — confirmed, not taken on trust.** E11 would put a
window label under the sheet heading; E13 would put the adjusted time in the confirmation message.
Neither string, nor anything of that shape, appears anywhere in the `index.html` diff. Both are
recorded for Aaron to pick in `REQUESTS.md` under his own request, and the Enhancer file states
plainly that nothing was built from the list. That is the right answer: widening a defect fix on a
medication path is what Rule 0.7 item 4 forbids.

## 5. Every finding, walked — F1–F5, G1–G3, N1–N4

Twelve findings. In app-v94 two were lost from both `BACKLOG.md` and `REQUESTS.md`, and in this
release the builder's own exclusion rationale in `BACKLOG` M52 was factually wrong and had to be
corrected at source, so I walked all twelve rather than counting them.

| # | What it was | Where it stands | Who measured it |
|---|---|---|---|
| **F1** | Two tap-to-arm timers still undeferred; the stated rationale was factually wrong for both | **FIXED.** `_undoInpatientTimer` and the inline treatment-date timer both defer now. The wrong rationale corrected **at source** in `BACKLOG` M52 and in the README row | delta 2, measured independently |
| **F2** | `whatsNewOpen` never in the guard — the one modal every user sees on every update | **FIXED.** In the guard, and `mutant_8` reddens both a behavioural and a structural check | delta 2, measured |
| **F3** | The exclusion rationale wrong in two documents | **CLEARED at source** in M52 and the README row. I re-derived both corrected counts myself: six coverage definitions with five wrong, and four `medWindowDueAt` call sites (5 occurrences minus the definition) | delta 3; re-checked here |
| **F4** | `clearToast` had no "nothing to clear" bail | **FIXED.** Bail present, and `navigateTo` now cancels the handle as well — both halves, because either alone leaves the other reachable | delta 2 |
| **F5** | The suite crashed instead of failing under `--file` | **FIXED.** Crash handlers print a tally and a FAILURES list and exit 1 | delta 3, measured on a missing asset |
| **G1** | The completeness check was **vacuous for the one term that hides** — `state.confirmRemove` matched inside `state.confirmRemovePara`, so a full suite passed 26/26 with the guard broken | **FIXED.** The guard is parsed into `\|\|` arms now, `mutant_9` is repointed at the hiding term, and seven mutations were measured red | delta 3, seven mutations |
| **G2** | Nothing ever watched the What's New modal survive a tick | **FIXED.** A behavioural check that fails on `mutant_8` independently of the text check | delta 3 |
| **G3** | The registry is of *Back-dismissible* layers, not of all surfaces | **CLEARED.** Stated in the check's own comment so it is not read as broader than it is | delta 3 |
| **N1** | The matcher proved a term was *mentioned*, not that it *guards* — `\|\| !state.addingProfile` is one character and leaves the suite 29/29 green while a sheet with a name field in it is rebuilt every second | **FIXED in `43bb1b3`.** Each arm must now be exactly `state.<key>`; `mutant_10` is that character. Red-then-green measured by the auditor before the fix was written | delta 3, then folded in |
| **N2** | A late rejection could print a second, contradictory tally under PASS and exit 1 — a false red the gate would read as a failure | **FIXED in `43bb1b3`.** Handlers dropped and an explicit `process.exit(0)` after the tally. I checked it cannot mask a real failure: the `fails.length` exit 1 runs first, and the suite is sequential top-level `await`, so every check has reported by then | delta 3 |
| **N3** | The README row said 26 checks when it was 29, and recorded nothing of the delta-2 block | **FIXED in `43bb1b3`.** Row now reads **29 checks** and **10 mutants**, and carries the delta-2 account in full | delta 3 |
| **N4** | A check label false of its own fixture ("on first run" for an update fixture) | **FIXED in `43bb1b3`.** Reads *"after an update"*; I saw the new label in my own run | delta 3 |

**Nothing is unaccounted for.** All twelve are fixed and measured. Two have residue I am carrying
forward rather than closing, below — neither is a defect in the release.

### Carried forward, as PM findings with numbers

**P1 — the What's New date will be wrong on the day he installs it, and this is the second release
in a row.** `BACKLOG` M50 item 3 is this exact field: app-v94 carried `date: 'Nov 10, 2026'` and
reached Aaron on the **13th**, and he read "Nov 10" on a screen on the 13th. This release did
correct that retroactively — `Nov 10` → `Nov 13` in `87c03b4`, exactly as M50 prescribed — and then
wrote its own entry as `Nov 14, 2026`. **The release has since sat in the chain for a week.** On any
ship day after the 14th that date is wrong again, by a growing margin.

I am **not** asking for it to be changed now, and the reason is the one M50 itself gives: editing
`index.html` would break the byte-identity that section 3 rests on and cost a full extra
audit-and-PM cycle for a date field. The established handling — set by M50, endorsed by the auditor,
and performed by this very release for app-v94 — is to correct it to the real ship day in the first
commit of the next touch. **So it is corrected in app-v96, not here.** What I am asking for is that
M50's own proposed ratchet (the newest `CHANGELOG` date must agree with `PUBLISHED.json`'s
`published_at` once a release is live) is actually built in app-v96, because this is now twice.

**P2 — `release_check.sh` line 949 states a wrong number about this release's own verification.**
Its comment reads *"12 checks, ~31s."* It is **29 checks**, and I timed the run at **78 seconds**.
Both wrong. Non-blocking — it is a comment, nothing computes from it, and the authoritative record
in the README row is correct at 29 — but this is the fifth wrong hand-written count in two releases
and precisely the class M50 exists for. The gate file was the one that was *right* when app-v94's
equivalent was found; now it is the one that is wrong. It belongs in M50's ratchet with the others.

**P3 — "It stays open now" is a promise whose last step cannot be measured here, and Aaron is the
only one who can close it.** The suite measures node identity: the time field is not destroyed. That
is the *cause*. The *effect* Aaron reported — Android's system clock dialog being dismissed — cannot
be reproduced in Chromium, which renders that input inline. The inference from one to the other is
tight rather than hopeful, and all three audits said so explicitly. But this project has shipped a
What's New note promising a fix that was not fixed twice before (v64 and v65, on the flickering), so
I am naming it rather than letting it pass: **the only confirmation that will ever exist for this is
his own phone.** It is in his summary below as the one thing to check, and nothing reaches a phone
until he says so.

Neither P1, P2 nor P3 blocks the release. None is in app code.

## 6. Release mechanics

| Check | Result |
|---|---|
| `APP_VERSION` moved against `origin/main` | `app-v94` → `app-v95` ✓ |
| `sw.js` CACHE moved against `origin/main` | `chemowell-app-v94-1` → `chemowell-app-v95-1` ✓ |
| the two agree | both say `v95` ✓ |
| `CHANGELOG` has an entry for exactly this version | yes, one, at the head of the array ✓ |
| Rule 0.9 — title 3–6 words | *"The time field stays open"* — 5 ✓ |
| Rule 0.9 — 2–4 bullets | 2 ✓ |
| Rule 0.9 — under ~70 words | **39** ✓ |
| Rule 0.9 — no mechanism, version, function or seat named | none ✓ |
| every statement in it true of the shipped file | the two sentences, yes — see P1 for the date field and P3 for the promise ✓ |
| `README.md` app-v95 row exists and its figures match | **29 checks**, **10 mutants**, *9 caught, 0 unexpected survivors, 0 stale anchors, 1 over-block control green, 0 declared holes* — matches what I measured ✓ |
| no `26 checks` left anywhere in the row | confirmed ✓ |
| `PUBLISHED.json` still records app-v94 | yes — `app-v94` / `chemowell-app-v94-1` ✓ |
| working tree clean | ✓ |
| everything pushed | local and remote branch at the same sha ✓ |
| `BACKLOG` / `REQUESTS` carry the request and the unbuilt proposals | M52 corrected; the request logged in his own words; E11 and E13 named as not built ✓ |
| no patient-identifying content added | the release adds no name, pronoun, dose, ceiling or schedule; `test/v75-no-other-patient.mjs` runs in the gate below ✓ |

## 7. What I measured myself, and what I took from the gate

Six checks in this release looked green while measuring nothing — a text match on the dose ring's
label, a mutant anchor stale twice, a block with no reachable check, a selector that clicked the
wrong control, the substring trap, and a token match that proved mention rather than effect. A PM
who accepts "29/29" as a sentence in a report has learnt nothing from that, so I ran it.

**Measured by me, on this exact tree:**

* `test/v95-sheet-stability.mjs` — **29 checks: 29 passed, 0 failed**, exit 0, 78 seconds. Run twice,
  a week apart, same result. I read the per-check lines rather than the tally: the ones that carry
  the release are *"the time field is NOT destroyed while the second sheet is open"*, *"and it still
  has focus at the end"*, *"and it clears once the sheet closes"* (so the fix is not simply "never
  redraw"), and *"the guard parses into plain `state.<key>` disjuncts"*.
* The completeness check's own shape — I read it rather than trusting its comment. It slices from
  `return !!(` to the matching parenthesis, splits on `||`, and requires each arm to match
  `^state\.\w+$`. A negated arm, a parenthesised arm or a `false &&` arm no longer counts as cover,
  which is N1 closed. If the `return !!(` anchor ever disappears the arm count collapses and its own
  `> 15` check reddens, so it fails loudly rather than matching nothing.
* The `EXEMPT` list — each entry is a decision with a reason, and the two that matter are consistent
  with the shipped code: `confirmClearChemo` is exempt *because* it defers by its own timer (guarding
  it would mean its disarm never runs), and `confirmRemove` is in the guard, which is exactly why
  M52 leaves its 6-second disarm open and says so.
* The full mutant sweep, on my own port, from a throwaway clone of HEAD — output below.
* The tree, the hashes, the versions, the diff, the ancestry, `PUBLISHED.json`, the README figures,
  the changelog word count, and both of F3's corrected counts.

**Taken from the gate, not from a report:** the other thirteen gated suites. The brief and the audits
all state that all fourteen were green on this exact `index.html` and that nothing has touched it
since, which the md5 confirms — but a PM should not take fourteen suites on anybody's word when the
gate re-runs them, so the raw output below is where that claim is settled.

**Taken on trust, and named as such:** nothing else.

### The sweep, run by me — `FALSIFY_PORT=8961 ./falsify.sh test/v95-sheet-stability.mjs falsify/mutants-v95-sheet.sh`

A throwaway clone of HEAD, my own port, the real working tree never touched. It reproduces the
builder's record and the auditor's independent re-run exactly:

```
=== 9 mutant(s) caught, 0 survived unexpectedly, 0 could not be measured, 0 anchor(s) stale
=== 1 over-block control(s) correctly stayed green, 0 over-block(s) fired, 0 known open hole(s)
```

| Mutant | Result | What it proves |
|---|---|---|
| baseline | 29/29 pass | the checks mean something before any of them is read |
| 1 — Aaron's reported bug restored | **24/29**, five reds, *"replaced at ~4000ms"* | the suite detects the actual reported defect, reachable through the real UI |
| 2 — card flash undeferred | 28/29 | |
| 3 — guard forgets the log sheet | 27/29, the check **names `timeModal`** | the recurring v11/v22/v27/v45/v55 omission is caught by name, not by a count |
| 4 — OVER-BLOCK, the toast never clears | 27/29 | *"never re-render"* is not allowed to pass as a fix |
| 5 — guard stops caring about a focused field | 28/29 | |
| 6 — OVER-BLOCK CONTROL, the toast is restyled | **29/29 green, correctly** | the suite is not merely allergic to change |
| 7 — In-Patient Undo undeferred (**F1**) | 28/29 | the first audit's block cannot come back silently |
| 8 — `whatsNewOpen` out of the guard (**F2**) | 27/29, **names `whatsNewOpen`** | behavioural and structural checks both red, independently |
| 9 — `confirmRemove` out of the guard (**G1's substring trap**) | 28/29, **names `confirmRemove`** | **this is the line delta 2 could not get** — the hole that passed 26/26 is shut |
| 10 — a guard term NEGATED, one character (**N1**) | **26/29**, **names `addingProfile`** | the fix folded in after the SHIP genuinely bites; this mutant left the suite 29/29 green before it |

Three things in that table are worth stating plainly, because they are the difference between a
corpus and a decoration:

* **`0 anchor(s) stale.`** Two mutants in this release silently stopped applying, twice, and a sweep
  that treated a stale anchor as a pass would have scored full marks with the mutant never running.
  None is stale now, and I watched each one apply.
* **Mutant 9 is the one delta 2 refused the release over.** It now reddens and names the term. That
  is G1 closed by measurement rather than by reading the new code.
* **Mutant 10 is the one that did not exist when delta 3 said SHIP.** Before `43bb1b3`, negating a
  guard term left all 29 checks green. It now takes three of them down. That is why *"0 known open
  holes"* is true in this run and was only *nearly* true in the one the auditor did.

## 8. The mechanical gate — `./release_check.sh`

Run after this sign-off was written, because the gate refuses to proceed without a PM artefact and
would otherwise have stopped on the missing file rather than on the release. Complete raw output and
exit code:

**`./release_check.sh` — exit code 0.**

```
ℹ️  Suites will run against a clean export of HEAD at /tmp/tmp.0teUK8jyII
   (not the working tree -- see the app-v82 note above).
ℹ️  Baseline: PUBLISHED.json -> app-v94 (chemowell-app-v94-1) at b8eb524
   2 commit(s) have changed index.html since that record. This gate assumes NONE of
   them are live yet. If any were already pushed, run ./mark_published.sh <that commit>
   first -- otherwise the comparison below is against the wrong build.
ℹ️  Other reports present and not clearing this release:
     outputs/AUDIT-app-v95-delta2.md — says DO NOT SHIP
     outputs/AUDIT-app-v95.md — says DO NOT SHIP
ℹ️  Chain artifacts present for app-v95, and current against the working tree:
     outputs/AUDIT-app-v95-delta3.md
     outputs/PM-app-v95.md
ℹ️  Suite server on 127.0.0.1:8897, serving /tmp/tmp.0teUK8jyII (md5 4b1c45ad verified).
✅ every test/*.mjs parses (71 suite(s), node --check)
ℹ️  v76-properties-equivalence.mjs: green.
ℹ️  v76-empty-window-render.mjs: green.
ℹ️  v89-everything-free.mjs: green.
ℹ️  v84-whatsnew.mjs: green.
ℹ️  contrast-scan.mjs: green.
ℹ️  overflow-scan.mjs: green.
ℹ️  v90-chart-axes.mjs: green.
ℹ️  v92-pill-clearance.mjs: green.
ℹ️  v92-text-collisions.mjs: green.
ℹ️  v93-profile-notifications.mjs: green.
ℹ️  v94-window-coverage.mjs: green.
ℹ️  v85-profile-reminders.mjs: green.
ℹ️  v95-sheet-stability.mjs: green.
ℹ️  No-other-patient check: clean.
✅ Release check passed.
   index.html changed and sw.js's CACHE constant changed with it -- installed
   copies of the app will pick this up automatically on next open.
```

**Exit code: `0`.**

### What the gate settles, and what I checked in its output rather than assuming

* **It names the current pair, and it is the right pair.** *"Chain artifacts present for app-v95,
  and current against the working tree: `outputs/AUDIT-app-v95-delta3.md`, `outputs/PM-app-v95.md`."*
  The SHIP audit and this sign-off, nothing else.
* **Both earlier refusals are named and accounted for, not silently dropped.** *"Other reports
  present and not clearing this release: `AUDIT-app-v95-delta2.md` — says DO NOT SHIP;
  `AUDIT-app-v95.md` — says DO NOT SHIP."* The gate clears a refusal only when the SAME stage says
  SHIP at a strictly later commit, and `2a4f94d` is a descendant of both `9165522` and `af3d19e`.
  It printed them rather than hiding them, which is the behaviour a past version of this gate got
  wrong.
* **The suites ran against the file I measured, not against the working tree.** *"Suite server on
  127.0.0.1:8897, serving /tmp/tmp.0teUK8jyII (md5 `4b1c45ad` verified)."* That is a clean export of
  HEAD and its md5 is the one in section 1. So the fourteen suites are green on the exact bytes that
  would serve to a phone.
* **All fourteen gated suites green**: the thirteen named, plus *"No-other-patient check: clean"* —
  the product-neutrality guard, which I also ran myself (29/29, exit 0). 71 suite files parse.
* **The cache bump is confirmed mechanically**: *"index.html changed and sw.js's CACHE constant
  changed with it."* That is the app-v40 silent-stale-cache failure checked rather than remembered.
* **The baseline is the committed record, not a stale remote**: *"Baseline: PUBLISHED.json ->
  app-v94 (chemowell-app-v94-1) at b8eb524"*, and it correctly assumes the two commits that have
  changed `index.html` since are not live. They are not.

**Exit 0 means the release mechanics are sound. It does not mean the app is right** — that is what
the three audits are for, and `pm.py`-style mechanics have never once looked at whether the code is
correct. I am relying on the audits for correctness and on the gate for mechanics, which is the
division this process is built on.

## 9. For Aaron — what this is, in plain words

**The problem you reported.** When you logged two doses in a row, the second one's time picker
closed itself while you were still setting it. You were right that the first one was always fine and
the second one was not, and the reason is exactly that: the confirmation message from the first dose
disappears about four and a half seconds later, and the app was redrawing the whole screen to make
it go. That redraw threw away the time field you were standing in. On your phone that field is the
system clock dialog, so throwing it away closes it — *"it backs out"*.

**What was done.** The app already had a rule saying "don't redraw while something is open." It had
been extended five separate times over five releases. The rule was attached to the wrong thing: the
once-a-second clock refresh asked it, and the countdown timers that do the same redraw could not.
There is one rule now and everything asks it. Five more panels that were never on the list are on it
now, including the one with a name field in it.

**It was stopped twice on the way, and both times for a good reason.** The first review found two
more places the same thing still happened, one of them on the first screen you see after every
update. The second review found that the new safety check meant to catch the next one of these was
not actually working — it would have passed a test while the bug was back. Both are fixed and both
were measured, not argued about.

**Nothing else was changed.** No new buttons, no moved buttons, nothing different about how a dose
is recorded. Two suggestions came out of the review and were deliberately **not** built, because
widening a fix on the medication path is how new mistakes get in. They are waiting for you to pick:

* the log sheet does not say **which** of two doses it is confirming — your report is about exactly
  that ambiguity. Small.
* the confirmation says what was logged but not the **time** it was logged at, which is the one
  moment you would want to see that your adjustment took. Small.

**The one thing only you can check.** Everything here was tested in a desktop browser, and a desktop
browser shows a time field inline instead of opening the clock dialog your phone opens. So what was
measured is the cause — the field is no longer thrown away — and not the last step, the dialog
staying put. **Please log two doses in a row and adjust the time on the second one.** That is the
whole test. If it still backs out, the fix is in the wrong place and I want to know rather than
guess.

**One thing that will look wrong and is not worth a re-run.** The What's New note inside the app is
dated 14 November, because that is when it was written, and it has been waiting for your go-ahead
since. If you install it later than that, the date will read earlier than the day you got it — the
same thing you spotted on the last release. Changing it now means re-running the whole review for a
date, which is not worth it. It gets corrected to the real day in the next release, and a check is
queued so it stops happening at all.

**Nothing is live.** app-v95 is built, reviewed three times, checked, and pushed to its own branch
only. Putting it on your phone needs you to say so. **Your decision: say the word and it goes.**

**And the other app has not been touched.** Brandi's tracker is frozen, as you asked. I read some of
its notes and nothing else — no changes, nothing run against it, nothing opened, no data touched.

## 10. Done / outstanding

| # | App | Task | Status |
|---|---|---|---|
| 1 | ChemoWell app | app-v95 — the log sheet closing its own time field | DONE — pushed, awaiting your word |
| 2 | ChemoWell app | Three independent audit passes; two refusals, both fixed and measured | DONE — pushed, awaiting your word |
| 3 | ChemoWell app | All twelve findings closed; the request and both unbuilt proposals logged | DONE — pushed, awaiting your word |
| 4 | ChemoWell app | PM verification: tree, suite, sweep, mechanics, gate | DONE — pushed, awaiting your word |
| 5 | ChemoWell app | Put app-v95 live | BLOCKED — needs you: your go-ahead to push to `main` |
| 6 | ChemoWell app | Check on your phone: log two doses in a row, adjust the time on the second | BLOCKED — needs you: only a real phone can test this |
| 7 | ChemoWell app | Enhancer E11 — say which dose the sheet is confirming (S) | QUEUED — your pick |
| 8 | ChemoWell app | Enhancer E13 — put the adjusted time in the confirmation (S) | QUEUED — your pick |
| 9 | ChemoWell app | app-v96 first commit: correct the What's New date to the real ship day, and build the date/count ratchet M50 proposes | QUEUED |
| 10 | ChemoWell app | app-v96: fix the wrong check count in the gate's own comment (says 12, is 29) | QUEUED |
| 11 | ChemoWell app | Later release: let the completeness check call the live guard instead of parsing its source | QUEUED |

*Your decision: whether app-v95 goes live.* Nothing else is waiting on you.
