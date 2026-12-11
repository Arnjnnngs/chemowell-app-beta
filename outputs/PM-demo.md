AUDITED-COMMIT: ac4d5928675fb85f278f414525452d4a6a7e4654
VERDICT: DO NOT SHIP

Project Manager — the gala demo preview. Read-only pass: nothing in the repo was edited, committed
or pushed. `git status` is clean and `demo/index.html` is byte-identical to the deterministic build
of the committed `index.html` (verified independently, in an isolated `git archive` copy, below).

**I am not refusing the demo. The demo is good, the requirements are met, and the one property that
could cost Aaron his own data holds under attack.** I am refusing the *release*, because this
project's own mandatory gate refuses it and nobody ran that gate, and because the commit that is
HEAD — the one that changed the sentence a stranger reads — has had no independent pass. The remedy
is hours, not days, and it is listed at the end.

---

## 1. REQUIREMENTS COVERAGE

Aaron's own words (2026-12-11) and the decisions relayed on 2026-12-10, one line at a time.

| # | What was asked | Status | Evidence |
|---|---|---|---|
| 1 | Preloaded, clearly-fake **patient** | PRESENT | `Sample Patient (Demo)` in the profile list and in prefs (`tools/build-demo.mjs:98,105`). On screen, asserted by `4c.4`. Unmistakably not a real person. |
| 2 | **Medications** | PRESENT | Five (`:110-126`): Ondansetron, Pantoprazole, Acetaminophen, Senna, Loperamide. Generic names, no care plan. Every id `demo-`prefixed and *parsed* — not pattern-matched — by `v75-no-other-patient.mjs` section 1b, which also requires that none is an id the app branches on. |
| 3 | **Appointments** | PRESENT | Two (`:165-169`): "Oncology check-up" in 3 days, Clinic 2nd floor, 60-min lead; "Bloods" in 9 days. |
| 4 | **Symptoms** | PRESENT | Two (`:155-156`): Tiredness — moderate (2 days ago), Nausea — mild (yesterday). |
| 5 | **Notes** | PRESENT | Two (`:167-170`), both in a caregiver's voice ("Ate better today. Ask the nurse about taking the evening tablet with food."). |
| 6 | Banner **on every screen** | PRESENT | In the sticky header, not on Home only. `4.1` asserts it on Home; `4.9` re-asserts it after navigating to Meds, to Reports and back to Home. |
| 7 | Banner says it is a **preview** | PRESENT | The word `PREVIEW` leads the banner, and the header pill reads `DEMO` not `BETA` (`4.7`). |
| 8 | Banner says **don't enter real information** | PRESENT | "Please don't enter real information" (`4.3`). |
| 9 | Banner says **data may be reset** | PRESENT | "it all resets when you reload" (`4.4`), and `4.4b` separately forbids the two earlier wordings that were false. |
| 10 | **Waitlist link** | PRESENT, EXACT | `https://card.apexdigitalprecision.com/#chemowell-waitlist` — compared character for character against Aaron's URL, in both the generator (`:57`) and the shipped file (`demo/index.html:104`). `target="_blank" rel="noopener noreferrer"`, so a visitor who taps it does not lose the demo (`4.5`, `4.6`). |
| 11 | **Wiped on reload** ("ideally") | PRESENT, and stronger than asked | Not a cleanup step that could be forgotten — the demo never writes to persistent storage at all. `localStorage` and `sessionStorage` are both shadowed by module-scoped in-memory Maps (`5.2`, `5.3`), so a reload returns to the clean sample as a consequence of the design (`3.3`). |
| 12 | **First-run setup not asking for real details** | PRESENT as to the requirement; the means is a silent decision — see below | `3.1` the demo opens on the sample with no setup screen; `3.2` nothing on screen asks a visitor for real details. |

**Everything Aaron asked for is there.** Item 12 is the one I want his eye on, and it is the only
dropped-requirement candidate I found.

### The one requirement resolved in a direction nobody recorded

The build suppresses the app's **guided tour** by seeding `tourDone: true`
(`tools/build-demo.mjs:105`). The app has a real tour — `TOUR_STEPS`, driven from
`index.html:5587` and `:14399`. The requirement was that the welcome guide must not ask for real
details; the build satisfied it by removing the guide outright.

That is defensible — a tour that highlights controls over somebody else's seeded sample can confuse
more than it helps — but **it is written down nowhere.** `DEMO.md` has no occurrence of "tour",
"setup", "welcome" or "onboard"; neither audit mentions it; neither commit message mentions it. The
generator's only comment on the subject covers the *What's New* modal, which is a different flag.
So the single most load-bearing fact about a gala visitor's first ten seconds — that they land on a
populated Home with no orientation at all, holding a stranger's phone — was decided in passing.
**That is Aaron's call, not mine, and it is in the decision list at the end.**

### Scope drift — the release touched three things outside the demo. I judged each.

| Touched | Verdict | Why |
|---|---|---|
| `release_check.sh` (+15/-3) | **NECESSARY. Not drift.** | Two real changes: `demo` and `tools/build-demo.mjs` added to the Rule 5 path set, and `demo-isolation.mjs` added to the suite list. Without the first, the demo could be changed and shipped with no audit and no PM at all — a pathspec of `index.html` never matches `demo/index.html`. This is Rule 5's own lesson applied to Rule 5's own list, and it is the change that now refuses this release, which is the guard doing its job. |
| `test/v75-no-other-patient.mjs` (+40/-?) | **NECESSARY. Not drift.** | The demo is the only ChemoWell page a member of the public has ever been handed, and it was outside the Rule 0 guard entirely. It is now in the shipped-file list and its sample is parsed. Leaving the most exposed file in the repo unguarded would have been the finding. |
| `falsify/sweep-demo.py` + `falsify/mutants-demo.sh` | **NECESSARY. Not drift**, with self-inflicted churn inside it. | Rule 5's falsification duty — every new check broken once and watched to go red. 20 mutants. The churn is D1: hardening that made the sweeper's failure case worse, then had to be fixed. Found by the second auditor, fixed, and verified by me below. |
| `index.html`, `sw.js`, `manifest.webmanifest` | **UNTOUCHED — confirmed** | `git diff --name-only 4dc4a70..HEAD -- index.html sw.js manifest.webmanifest` is empty. The live beta's own files were never opened. `DEMO.md`'s claim that "the live beta is not modified by any of this" is true. |

**No drift found.** Nothing was delivered that was not asked for or not needed to make the ask safe.

---

## 2. AARON'S REAL QUESTION: "is this going to mess up everything?"

**No. His test data is not at risk, and I checked this rather than taking it on trust.**

Here is the thing that made it a fair question, in plain words. Every web address on his GitHub
account — the beta, the demo, and `care-tracker` — is one *site* as far as a browser is concerned.
Browsers keep saved data per site, not per page. So a demo sitting in a folder under the beta would
normally be reading and writing the same box of saved data that his own test entries live in, and a
single bug would be enough to overwrite them. A demo in a separate repository would have been no
safer, because it would still be the same site. That is the trap, and it was correctly identified
before a line was written.

What was built avoids it completely rather than tiptoeing around it: **the demo cannot reach saved
storage at all, in either direction.** The page is handed a fake, in-memory notepad at the very
first line it runs, and every one of the app's fifty-odd save-and-load calls talks to that notepad
instead of the real one. Nothing it does survives the tab. That is also why the reload-wipes-it
behaviour Aaron asked for comes free — there is nothing to wipe.

It was attacked, not assumed. An independent auditor seeded real beta data on the same site across
five different kinds of browser storage, with the beta's background worker live and in control —
which is the state on Aaron's own phone — opened the demo, logged a dose, and then deliberately
triggered the app's own factory-erase from inside the demo. **Nothing changed: not one key, not one
entry, not a cookie, not a database.** I re-ran the fifty-check isolation suite myself at the exact
code that would ship: fifty passed, zero failed, including the two checks that confirm the real data
was really there to be damaged in the first place — so the green is about a hazard that existed, not
about an empty box.

Three residual traces, all small, none of them his data: the beta's background worker quietly keeps
a copy of the demo *page* in its own cache, which clears itself on the next release; the demo's
"Download CSV" button really does save a file of made-up sample rows to the visitor's own phone; and
if a visitor taps "Turn on notifications" — they can't, both doors are now bolted shut and each has
its own test — nothing would have reached Aaron either way.

**One thing cannot be answered from here and is genuinely his: nobody has opened this page on a real
iPhone.** This sandbox has Chromium only. Both auditors flagged it, and I am repeating it because
the gala will happen on real phones in a room with bad wifi, and it is the only check left that no
script can do.

---

## 3. DID THE CHAIN ACTUALLY RUN? — partly, and the gap is at the end

Both audit artifacts are real, substantial, independent work. Neither is a stub.

| Report | Bytes | Lines | Header | Commit examined | Real commit? |
|---|---|---|---|---|---|
| `outputs/AUDIT-demo.md` | 18,649 | 267 | flush-left, one header, then a SHIP verdict | `f27883b` | yes — in this branch's history |
| `outputs/AUDIT-demo-delta.md` | 21,609 | 329 | flush-left, one header, then a SHIP verdict | `6dd6156` | yes — in this branch's history |

Both clear the 2,000-byte / 25-line floor many times over, and both are the opposite of a rubber
stamp: the first found seven defects including two vacuous checks, the second found eleven more
including one the builder's own hardening had caused. Several findings are reproduced with scripts
and measured output. This is a chain that bit.

### HEAD HAS MOVED PAST THE NEWEST AUDIT, AND WHAT MOVED IS NOT COSMETIC

`6dd6156..HEAD` is one commit, `ac4d592`, and it changes eight files — 547 insertions:

```
DEMO.md  58 | demo/index.html  10 | falsify/mutants-demo.sh  17 | falsify/sweep-demo.py  43
test/demo-isolation.mjs  71 | test/v75-no-other-patient.mjs  34 | tools/build-demo.mjs  20
```

`demo/index.html` **is the artifact that ships**, and inside those ten lines are:

1. **The visitor-facing banner sentence was rewritten** — from "nothing you enter is kept" to
   "it all resets when you reload". That is the Voice's remit exactly, it is the third attempt at a
   sentence that has been demonstrably false twice, and **no independent reader has checked the
   third one.** (I checked it myself: it is true, and it is the first one that is. But a PM
   confirming copy is not an independent pass; it is the same desk twice.)
2. **A new functional gate** — `if (DEMO_MODE) return;` added to `retryNotifPermission()`, closing
   a second notification door that was previously inert only by accident of another patch.
3. The sweeper's recovery path rewritten, four checks added, two mutants added, the generator
   changed.

**This needs another pass.** Rule 5 in this repo's own `CLAUDE.md` says every change to application
code gets an independent Zero Day Auditor pass and a PM sign-off, with "zero exceptions and zero
Lead-Developer discretion to waive it", and names size and obviousness as explicitly not a basis for
skipping. The builder received eleven findings from an independent desk, fixed them well, and then
shipped the fixes unread. The repo already carries the scar for this precise shape: app-v68 was
gated by an audit of one commit while a later one shipped, and that is *why* the gate checks
currency rather than filenames.

### AND THE MANDATORY GATE REFUSES THIS RELEASE. Nobody ran it.

`./release_check.sh` **exits 1.** Raw output in section 5. It stops on its Quality Chain gate: there
is no current audit report and no current PM sign-off for the version being released.

I checked whether this is a pre-existing condition being blamed on the demo. **It is not.** At
`4dc4a70`, immediately before the demo work, nothing in the Rule 5 path set had changed since the
app-v96 sign-off, so the gate passed. The demo work is precisely what trips it — because the demo
work itself, correctly, added `demo` and `tools/build-demo.mjs` to that path set.

**And renaming the reports will not fix it.** Two separate reasons:

* The gate looks for `outputs/AUDIT*app-v96*` and `outputs/PM*app-v96*`. `AUDIT-demo.md` does not
  match that pattern, so **both demo audits are invisible to it** — and so is this file,
  `outputs/PM-demo.md`, which my brief required me to name this way. I am stating that plainly
  rather than quietly producing a sign-off that the gate cannot see.
* Even renamed, the newest audit examined `6dd6156`, and `demo/index.html` changed after it. The
  gate's currency test would still, correctly, call it stale.

So the path to green is real work: one audit pass at `ac4d592`, named for the version, plus a PM
sign-off named for the version. Not a filename trick.

**Nothing is live, which is why this is cheap.** The work sits on
`claude/caretracker-team-review-i83ik2`; `origin/main` is still at `93c303c`. No visitor can reach
the demo yet. Fixing this costs one audit pass before a merge, not a rollback after one.

---

## 4. EVERY AUDIT FINDING — CLOSED, ACCEPTED, OR OPEN

F1–F7 from the first pass, D1–D11 from the delta. I verified these against the code at HEAD rather
than reading the builder's claims.

| Finding | Status | Evidence I checked |
|---|---|---|
| F1 — check 2.1 vacuous; the dose it claims to log is never logged | **FIXED** | 2.2 now reports the demo's own entry count moving (6→7) over two clicks; the delta auditor built a write-through-after-first-touch shim and 2.1 was the only check that caught it. That is the hole closing on the exact case. |
| F2 — the demo was outside the Rule 0 product-neutrality guard | **FIXED**, and more than asked | `demo/index.html` is read by name, and the delta's residue (D2) is closed by *parsing* the sample rather than widening a regex. My run shows section 1b: five medications, every id demo-prefixed, none an id the app branches on. |
| F3 — check 4.10 could not fail (a tautology, plus a source-text match) | **FIXED** | 4.10 now reads the version off the screen: my run prints the About line. D6's complaint that no mutant reached it is closed by new check 2.0. |
| F4 — a visitor could be prompted for, and grant, notification permission for the shared site | **FIXED** | Both doors gated; 4d.1/4d.3 behavioural, falsified by mutant 16. D11's second door (`retryNotifPermission`) gated at HEAD — I read the line — with mutant 20 pinning it. |
| F5 — "nothing is saved" was untrue, because CSV export writes a file | **FIXED by rewording**, residue accepted | D4 showed the first rewrite was *worse*. HEAD says "it all resets when you reload", which is true whether or not they export. The export still writes a sample-data file on an explicit tap; the banner no longer contradicts it. |
| F6 — British spelling "Diarrhoea" on a visitor-facing card | **FIXED** | `Diarrhoea`: 0 occurrences in the demo, the generator and the corpus. `Diarrhea`: 6 in the demo. |
| F7 — the beta's cache gains a copy of the demo document | **ACCEPTED**, correctly | Distinct cache key, no cross-serving, clears on the next release. Named rather than skipped, which is the right handling. |
| D1 — the sweeper's hardening made its failure case worse: backup deleted unconditionally, mutant stranded, exit 0, next run certifies the mutant as baseline | **FIXED — the most important fix in the release** | I read the code: it regenerates, falls back to the pre-sweep content when that does not reproduce, **keeps** the backup when it cannot recover, sets a `dirty` flag, and exits non-zero on a dirty tree. The failure mode is genuinely inverted. |
| D2 — "no hardcoded dose or ceiling" is near-decorative, and for the demo it was the only guard | **FIXED** | Replaced with a parse, not a wider regex (which had lost this race four times). Falsified with `zofran`. |
| D3 — check 4.4 was widened to accept the wording the Voice ruled false | **FIXED** | 4.4 is pinned to the exact sentence; 4.4b separately forbids *both* retired claims; mutant 19 attempts the revert. I read all three. |
| D4 — F5 not closed; the reword moved the claim closer to what was false | **FIXED** | See F5. |
| D5 — check 4d.4 is vacuous with respect to the only mutant targeting it | **CONSCIOUSLY ACCEPTED — and the call is defensible** | Relabelled "(smoke, not proof)" in the output, which my run shows verbatim, and the send gate is held by 4d.2. Two independent auditors failed to make a reminder fire; building a reminder-firing harness to rescue one smoke check is not proportionate. **The thing that makes this acceptable is that it stopped being counted as proof.** A check renamed to match what it actually does is the honest outcome; a check left claiming more than it proves is the failure this project has repeatedly paid for. |
| D6 — mutants scored CAUGHT by a 30-second click timeout, so no check named the defect | **FIXED** | New check 2.0 — "no modal is covering the demo on arrival" — passes in my run, and that is the defect itself rather than a proxy for it. |
| D7 — two checks printed their failure text on success; one printed the opposite of what happened | **FIXED** | I read both. 4c.3's detail now describes the failure condition; 4d.3 reports "the browser WAS asked" / "was not asked" from the outcome. A log that contradicted its own verdict is gone. |
| D8 — nothing checked that the shipped demo is a CURRENT build of the app | **FIXED, and I verified it independently** | New check 4e. I also proved it myself the hard way: exported HEAD to a clean directory, ran the generator there, and compared bytes. Committed, rebuilt and repo copies are all `c2bf483d3ef4d3b770a8a32517ed695e`. The thing that ships is the deterministic build of the committed app, and the repo copy is not a mutant. |
| D9 — a comment describing a guard that no longer exists; a documented command sweeping 5 of 18 mutants | **FIXED** | Comment replaced at `demo/index.html:12-14`; the documented command is now all four batches. |
| D10 — a `BATCH` typo stranded a backup and made the next run report a lie | **FIXED** | `BATCH` is parsed before the backup is written, with a clean exit on a bad value. I read it. |
| D11 — a second notification path ungated, inert only because of a different patch | **FIXED** | Gate read at HEAD, mutant 20 pins it. |

**Every finding is closed or consciously accepted. None is open.** On the quality of the work itself
I have no reservation: this is the most thorough demo build I have reviewed on this project, and the
builder's own commit message naming D1 as self-inflicted — "I wrote that hardening to stop a
stranded mutant and shipped one that stranded mutants more quietly" — is the standard this project
has been trying to reach.

### My own findings, which are mine because nobody else's gate catches them

| # | Finding | Severity |
|---|---|---|
| P1 | **`./release_check.sh` exits 1 and no artifact anywhere mentions it.** Neither audit ran it (not their stage), and no PM report existed before this one. The release was prepared as finished without the one gate Rule 6 made mechanical ever reaching a verdict. | **BLOCKER** |
| P2 | **HEAD is unaudited and changes the shipped artifact**, including the visitor-facing sentence and a new functional gate. | **BLOCKER** |
| P3 | **A stale figure in a file this release touched.** `release_check.sh:982` describes the isolation suite as "38 checks, ~50s". It has 50. The comment was written at the 38-check stage and survived 46 and 50. Stale figures in docs are a documented repeat failure here, and this one is inside the gate script itself. | MINOR |
| P4 | **`DEMO.md:118` still records the conclusion the delta audit said was wrong** — "that regex cannot cross a comma — so no allowance was needed", which reads as though the check inspected the sample's doses and passed them. It did not look at them. The correction exists seventy lines further down the same file, but a reader meets the wrong version first. This is the "a note describing a guard that no longer exists" class, and that sentence is in this very file. | MINOR |
| P5 | **The guided tour is suppressed and the decision is recorded nowhere** — see section 1. A requirement Aaron named, resolved silently. | Needs Aaron |
| P6 | **No teardown note.** Aaron said "this isn't a permanent thing." `DEMO.md` says the demo "is meant to be deleted afterwards" but never says how. It is one command — the demo is one folder and one generator, deliberately so — but after the gala nobody should have to work that out from the commit history. | MINOR |

---

## 5. THE GATES — raw output, run by me

### `node test/demo-isolation.mjs` — **50 checks: 50 passed, 0 failed** (exit 0)

```
  ok    1.3 NOT ONE real key changed after opening the demo
  ok    1.4 the real entry is still there, byte for byte
  ok    2.1 a visitor logging a dose in the demo writes nothing to real storage
  ok    2.2 and the dose REALLY WAS logged, so 2.1 is about a write that happened
  ok    3.3 after a reload the sample is still exactly the sample
  ok    3.4 real storage is STILL empty on this fresh context — the demo never wrote at all
  ok    4.4 it tells the visitor the preview resets, which is true whether or not they export
  ok    4.4b and it does NOT make the two claims that were false
  ok    4.5 the waitlist link points where Aaron said
  ok    4d.4 (smoke, not proof) no notification was constructed during the session
  ok    4e.2 the committed demo IS a current build of index.html
  ok    5.3 sessionStorage is shadowed too, so the reset-on-reload promise is literally true
  [... 38 further checks, all ok ...]

50 checks: 50 passed, 0 failed
EXIT=0
```

### `node test/v75-no-other-patient.mjs` — **37/37 checks passed** (exit 0)

```
  PASS  no owner name in demo/index.html  |  0 occurrence(s)
  PASS  the demo’s seeded medication list could be parsed
  PASS  every medication id in the demo is demo-prefixed  |  demo-nausea, demo-acid, demo-pain, demo-bowel, demo-bowel2
  PASS  no demo medication uses an id the app has a rule for
  PASS  no gendered pronoun in a user-facing string in demo/index.html
  PASS  no hardcoded dose or ceiling in demo/index.html
  PASS  the fence is gone, so a customer can use their medication's real name
37/37 checks passed
EXIT=0
```

### `bash -n release_check.sh` — clean, **exit 0**

### `./release_check.sh` — **EXIT 1. BLOCKER.**

```
ℹ️  Suites will run against a clean export of HEAD at /tmp/tmp.0kbdVssYfQ
ℹ️  Baseline: PUBLISHED.json -> app-v96 (chemowell-app-v96-1) at cdb4cc0
❌ RELEASE CHECK FAILED: no CURRENT chain report for app-v96.
   Finding a filename is not reading a report. app-v68 was gated by an audit of 51ba75f
   while the head being shipped was 68d3dd6 — 67 further lines of index.html, a rewritten
   treatmentActiveOn among them, that no auditor had ever seen. The report was NAMED for
   v68, and the name was all this gate checked.
   missing: a CURRENT outputs/AUDIT*app-v96* report saying VERDICT: SHIP
   missing: a CURRENT outputs/PM*app-v96* sign-off saying VERDICT: SHIP
   Reports found, and why each is not current:
     outputs/AUDIT-app-v96-delta.md — says DO NOT SHIP
     outputs/AUDIT-app-v96-delta2.md — examined 435d7ac; changed since: demo/index.html tools/build-demo.mjs
     outputs/AUDIT-app-v96.md — says DO NOT SHIP
     outputs/PM-app-v96.md — examined edc2c7d; changed since: demo/index.html tools/build-demo.mjs
   Re-run that stage against the current tree, or drop the unaudited work to a later
   version. Code that ships must be code someone read.

⛔ STOPPED EARLY -- the checks after this point did NOT run.
RELEASE_CHECK_EXIT=1
```

**Note what the gate's own message says**, because it is the clearest statement of my verdict and it
was written by this project after being burned: *"Code that ships must be code someone read."* The
code at HEAD has not been read by an independent desk.

**And note what "STOPPED EARLY" means:** every check after the chain gate — the suites, the overflow
and contrast scans, the cache-version checks — **did not run.** So this is not "one paperwork item
on an otherwise green board". The board is unknown below this line. I am not able to tell Aaron the
release is clean, because the gate never got far enough to look.

I did **not** run the mutant sweep. I am read-only, the sweeper mutates the shipped file in place,
and D1 is the finding that it once stranded a mutant and reported success. Instead I verified the
corpus statically and non-destructively: **all 20 anchors appear exactly once in the shipped file,
and all 20 produce a file different from the clean build** — so no mutant can be scored SURVIVED or
DID NOT APPLY misleadingly. That is the property the sweep's score depends on.

---

## 6. WORKING TREE AND RECORD

* **Tree clean.** `git status --porcelain` is empty.
* **Everything pushed.** The branch is level with `origin/claude/caretracker-team-review-i83ik2` —
  nothing ahead, nothing unpushed. Rule 0's thirty-minute rule is satisfied.
* **Not live.** `origin/main` is at `93c303c` (app-v96). The demo is not reachable by anyone.
* **Commit messages — two spot-checked against their diffs, both accurate.**
  `f27883b` ("relative asset paths, which 404 one folder deeper") describes rewriting
  same-directory asset references to `../` and adding a build-time guard; the diff is exactly four
  such rewrites plus 25 lines of generator guard. `ac4d592` describes D1/D2/D3/D4/D6/D7/D8/D9/D10/D11
  and names D5 as deliberately not fixed; every claim I sampled is in the diff, including the banner
  sentence, the `retryNotifPermission` gate and the sweeper's recovery path. **These messages are
  unusually honest** — the D1 paragraph is the author recording that their own previous commit made
  things worse.
* **Docs accurate on the numbers that matter.** `DEMO.md` states 50 checks (measured: 50), 37 checks
  (measured: 37) and 20 mutants (measured: 20), with the sweep command corrected to all four
  batches. Two documentation defects stand: P3 (the stale "38 checks" inside `release_check.sh`) and
  P4 (the uncorrected F2 row at `DEMO.md:118`).

---

## 7. WHAT AARON HAS TO DO OR DECIDE

**Blocking, and not his — the team's, before this can go anywhere:**

1. One independent audit pass over `ac4d592`, and both that report and a PM sign-off named so the
   gate can see them for the version being released. Then `./release_check.sh` to exit 0, with the
   checks below the chain gate actually running for the first time.
2. The two documentation fixes, P3 and P4 — minutes.

**His, and genuinely only his:**

3. **Open the demo on a real iPhone before the gala.** The sandbox is Chromium-only. Both auditors
   and I flag the same gap, and it is the only remaining check no script here can do. Tap through
   Home, Meds and Reports, confirm the preview banner is on all three, and reload to confirm it
   comes back to the sample.
4. **Decide on the guided tour.** It is currently switched off for visitors, and that was never a
   recorded decision. At an event, a stranger holding his phone for ninety seconds may be better
   served by a three-step tour than by a populated screen with no explanation. Either answer is
   fine; it should be chosen rather than inherited.
5. **Say when it comes down.** He said it is not permanent. Someone should write the one-command
   teardown into the record now, while it is obvious, rather than after the event.

**For his information, not his action:** the beta's background worker clears every other cached
bundle on that site when it updates. The demo does not trigger it and this release does not change
it, but it is the one genuinely destructive cross-app mechanism on that address and he should know
it exists.

---

## WHY DO NOT SHIP

The artifact is sound and I could not fault it. The requirements are met in full, the waitlist link
is exact, the sample has the appointments, symptoms and notes that were asked for, the reset-on-
reload behaviour is structural rather than best-effort, and the isolation property — the only one
that could cost Aaron his own data — held against a determined attack and holds at the code that
would ship, verified by me in an isolated copy rather than taken on trust.

**I am refusing on process, and the process failure is not a technicality.** The commit that is HEAD
changes the sentence a stranger reads and adds a functional safety gate, and no independent desk has
read it. The gate that exists to make exactly that impossible — added to this repo after a release
went out with every suite green and no review — refuses this release, and no one ran it. Every check
below that gate therefore did not run at all, so nobody can currently say the release is clean.

This project's whole written history is one argument: a rule enforced only by the person it
constrains is the one that gets skipped at the end of a long day. The gate is not confused. It is
right, and the fix is one audit pass and two edited sentences — before a merge, not after.

---

## FOR AARON — the short version

**What you are getting.** A separate preview page of ChemoWell you can hand to anyone at the gala.
It opens already filled in with an obviously made-up patient — five medications, two appointments,
a couple of logged symptoms, two notes, and ten days of history so the charts and reports have
something real to show. An orange PREVIEW strip sits at the top of every screen, not just the first
one: it says the data is a sample, asks them not to type in anything real, tells them it all resets
when they reload, and carries a Join the waitlist link straight to the address you gave. Anything a
visitor taps in is gone the moment the page reloads.

**What it cost you in risk — effectively nothing, and that was the hard part.** Your test data was
the real question, because everything on your web address counts as one site to a browser, so a
preview sitting next to your beta would normally share the same saved data. It does not. The
preview cannot reach saved data at all, in either direction. An independent reviewer planted your
kind of data there, turned the preview loose on it, logged a dose, and then deliberately fired the
app's own wipe-everything button from inside the preview. Nothing moved. I re-ran the full
fifty-check safety suite on the exact code that would go out and all fifty passed. Your beta's own
files were never even opened.

**Why I am not signing it off yet.** The last change made to it — the wording on that orange strip,
and a switch that stops the preview asking anyone for notification permission — went in after the
independent reviewer had finished, so nobody checked it but the person who wrote it. That sentence
has already been wrong twice. On top of that, the release gate we built for exactly this reason
refuses the release, and because it stops at the first problem, none of the checks after it have
run at all. Nothing is live yet, so this costs one more review round and a couple of corrected
sentences — not a rollback. It is hours of work, and the preview looks good at the end of it.

**What I need from you — two decisions and one thing only you can do.**

1. **Open it on your iPhone** before the event. Everything here was tested on a desktop browser; the
   gala will be on real phones in a room with bad wifi, and that is the one check no script of ours
   can do. Tap through the three main screens, check the orange strip is on all of them, reload and
   check it comes back clean.
2. **Do you want the little guided tour on or off for visitors?** It is off right now, so a stranger
   lands on a full screen with nothing explaining it. That was never actually put to you. Either
   answer is fine — it just should be your answer.
3. **Tell us when it comes down.** You said it is not permanent. It is one folder and one command to
   remove, and that should be written down now rather than worked out after the gala.
