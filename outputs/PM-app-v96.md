AUDITED-COMMIT: edc2c7d7f8a2d28a8c852a3dcb32ff03f4724b61
VERDICT: SHIP

# PM sign-off — ChemoWell app-v96

Branch `claude/caretracker-team-review-i83ik2`, pushed, working tree clean, nothing ahead of or
behind origin. I did not build this release. I did not edit `index.html`, `sw.js`, any suite, any
mutant corpus or any script, and I committed and pushed nothing. Everything below was established
by running something; where I only read a file, it says so.

## What shipped, in plain words

Three things a walkthrough found. Celine (a Grok instance on the team) used the live beta on a
browser and reported them.

1. **Blocked notifications had no way out, and Help named a button that is not there.** If a
   tester refused notifications, the Settings screen said "blocked" and offered nothing to press.
   A browser is not allowed to ask twice, so the honest control is not another prompt but a
   re-read of the answer. Settings now explains where the setting lives — "tap the padlock beside
   the web address" — and carries a **Check again** button. The Help entry used to tell everyone
   to tap **Try again**, which exists only in the installed app; it now gives the browser steps
   and the installed-app steps separately and names the real button on each.
2. **The Meds tab had no empty state.** Header, a sentence about where settings are stored, and a
   tiny **Add** in the corner. It matters more on this screen than anywhere else, because step 2
   of the welcome guide sends every brand-new person to exactly this screen — the first screen the
   app tells a new user to open was the one that looked broken. There is now a card reading
   "No medications yet" over one full-width button, and on that screen the corner button and the
   old sentence both go, so there is one obvious thing to press instead of two.
3. **The welcome guide could leave you with no way forward.** On a step that waits for a real tap,
   the only way on was an 11.5px underlined "Skip this step" sitting beside a bold "Skip" that
   ended the whole guide — near-identical words, opposite results. There is now a proper **Next**
   button, and the escape reads **Skip guide** so the two no longer share a word.

The welcome guide's Next button now also **does the step for you where it can**: on "tap Meds" it
goes to Meds, on "tap Add" it opens the form. That mattered, and the first audit is why — see
below.

The app **rename Aaron put on hold was not touched.** I diffed every changed line of the app
against the version that is live and the name "ChemoWell" is unchanged everywhere it appears.

Nothing was widened. The app file changed by 164 lines in total, and every one of them sits in
the Help entries, the welcome guide, the Meds screen, the notification settings block, the version
string and the test hooks. There is no change anywhere else.

**Nothing in this release writes, edits or deletes a record.** I checked the diff for every data
path and there is none.

## The gate, run with no sign-off on file

This is the raw output of `./release_check.sh` before I wrote this file, exit code 1:

    ℹ️  Suites will run against a clean export of HEAD at /tmp/tmp.3lalGZHvP8
       (not the working tree -- see the app-v82 note above).
    ℹ️  Baseline: PUBLISHED.json -> app-v95 (chemowell-app-v95-1) at 7ddae6f
       7 commit(s) have changed index.html since that record. This gate assumes NONE of
       them are live yet. If any were already pushed, run ./mark_published.sh <that commit>
       first -- otherwise the comparison below is against the wrong build.
    ❌ RELEASE CHECK FAILED: the quality chain has not run for app-v96.
       Changed under rule 5: index.html sw.js 
       missing: an outputs/PM*app-v96*.md sign-off
       AND a report on record REFUSES this release: outputs/AUDIT-app-v96-delta.md (examined fdc9987) says DO NOT SHIP.
       Fix what it found and re-run that stage against a later commit. A sign-off from a
       different desk does not answer it.
       AND a report on record REFUSES this release: outputs/AUDIT-app-v96.md (examined cdce3f8) says DO NOT SHIP.
       Fix what it found and re-run that stage against a later commit. A sign-off from a
       different desk does not answer it.
       Every suite passing is SELF-verification. CLAUDE.md rule 5 requires an independent
       Auditor pass and PM sign-off before this ships, with no size exception. Permission to
       push is not that gate.

    ⛔ STOPPED EARLY -- the checks after this point did NOT run.
       This is not the complete list of what is wrong with the release; it is the first thing
       that made the rest of the gate impossible to evaluate. Fix it and re-run.
    EXIT=1

**A note on those two refusal lines, because they look worse than they are and I checked rather
than assumed.** That branch of the gate prints every refusal sitting in `outputs/`, superseded or
not, on purpose — it was written after a run whose entire output was "missing: a PM sign-off"
while a live refusal went unmentioned. The branch that actually decides whether a refusal still
stands runs further down, and it is only reached once a sign-off exists. So the first run could
not tell me whether this release is cleared. The passing run below is the one that can.

For the record, the gate ran three times for this sign-off: once before I wrote anything (above),
once after I wrote it, and once more after a commit appeared mid-verification (see the next
section). The passing output reproduced below is the last of the three, so it corresponds exactly
to the commit named at the top of this file rather than to an earlier state of the tree.

## The gate, run again with this sign-off on file — and once more after the stray commit

This is the final run, made against the exact commit this sign-off names. Raw output,
start to finish, exit code 0:

    ℹ️  Suites will run against a clean export of HEAD at /tmp/tmp.O24mDJNyG5
       (not the working tree -- see the app-v82 note above).
    ℹ️  Baseline: PUBLISHED.json -> app-v95 (chemowell-app-v95-1) at 7ddae6f
       7 commit(s) have changed index.html since that record. This gate assumes NONE of
       them are live yet. If any were already pushed, run ./mark_published.sh <that commit>
       first -- otherwise the comparison below is against the wrong build.
    ℹ️  Other reports present and not clearing this release:
         outputs/AUDIT-app-v96-delta.md — says DO NOT SHIP
         outputs/AUDIT-app-v96.md — says DO NOT SHIP
    ℹ️  Chain artifacts present for app-v96, and current against the working tree:
         outputs/AUDIT-app-v96-delta2.md
         outputs/PM-app-v96.md
    ℹ️  Suite server on 127.0.0.1:8897, serving /tmp/tmp.O24mDJNyG5 (md5 b21e6d89 verified).
    ✅ every test/*.mjs parses (73 suite(s), node --check)
    ℹ️  v96-stale-figures.mjs: green.
    ℹ️  v96-ux-gaps.mjs: green.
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
    EXIT=0

**This is the answer to the question the first run could not settle.** The two refusals have moved
from the blocking section to an informational line — *"Other reports present and not clearing this
release"* — and the gate names the third audit and this sign-off as the two current, clearing
reports. **So the gate agrees the refusals are superseded**, which it decides by its own rules and
not by what any report claims about itself: the clearing report has to come from the same desk, be
a real report rather than a placeholder, and name a commit that is strictly later than the refusal's
and still describes the tree being shipped. It does.

Every suite ran green on a clean export of the commit, with its checksum verified, rather than on
the working copy. That is the whole release gate, end to end, with nothing skipped.

## A commit appeared while I was verifying, and it was not mine

Worth writing down plainly, because it is the kind of thing that quietly invalidates a sign-off.

While the gate was running, a commit `edc2c7d` — "app-v96: PM sign-off on record" — was created,
committing the draft of this very file. **I did not make it.** I was asked not to commit or push
anything and I have not; I only wrote this file to disk.

**It does not change what is shipping, and I checked rather than assumed.** The entire commit is
one file, `outputs/PM-app-v96.md`. `index.html` and `sw.js` are byte-for-byte identical before and
after it — md5 `b21e6d89` for the app file, which is the same checksum the gate printed when it
verified its own clean copy. The audit that cleared this release is still an ancestor of what is
being shipped, and nothing under the quality rules has changed since it looked.

Two consequences, both handled:

* **This file names `edc2c7d`**, and it keeps naming it even though the branch tip has moved again
  since (`be7e141`, another snapshot of this same file). I am deliberately not chasing the tip:
  what matters is that the commit I name is an ancestor of what ships and that **nothing under the
  quality rules has changed since it** — both checked, both true, and the app file still hashes to
  `b21e6d89` at the tip. Re-pointing a sign-off at a moving target would only make it look precise.
* **Something in this session is committing this file while I am still writing it.** Two snapshots
  of it are already in the history. That is a hazard worth naming: a report captured mid-write
  reads like a finished one. The version to keep is the one on disk when I stop.
* **The version that got committed is an earlier draft** of this file — 251 lines, written before
  the gate had finished, so it does **not** contain the gate's passing output. That commit has also
  been **pushed**, so the copy on the server right now is a sign-off whose central piece of
  evidence is missing. The complete version is the one on disk. **It has to be committed and
  pushed over the draft before this release goes out.** A sign-off was refused on an earlier
  release here for exactly that shape, and I am not going to leave the same shape behind me.

## The audit trail, and whether it resolves

Read, then checked against git rather than taken on trust:

| Stage | File | Examined | Says |
|---|---|---|---|
| Audit 1 | `outputs/AUDIT-app-v96.md` | `cdce3f82` | refuses — four blocks |
| Audit 2 | `outputs/AUDIT-app-v96-delta.md` | `fdc9987` | refuses — D1 to D6 |
| Audit 3 | `outputs/AUDIT-app-v96-delta2.md` | `435d7ac` | clears it — six findings, none blocking |
| Enhancer | `outputs/ENHANCER-app-v96.md` | `44f54d8` | two proposals, logged |
| Designer | `outputs/DESIGN-app-v96.md` | `d18ee1a` | three fixes, taken |

`git merge-base --is-ancestor` confirms `cdce3f82` and `fdc9987` are both ancestors of `435d7ac`,
and that `435d7ac` is an ancestor of the commit I am signing. So the clearing report genuinely
looked at the code **after** both refusals, which is the only thing that retires one here.

**And the app has not moved since it was cleared.** `git diff --name-only 435d7ac..HEAD` over
`index.html` and `sw.js` is empty. Two commits landed after that audit and they touched only
`BACKLOG.md`, the falsification tool `falsify.sh`, its pre-flight `falsify/check-anchors.py`, and
the records in `outputs/`. **No suite and no mutant corpus moved either** — I checked that
specifically, because a suite quietly edited after an audit would not be caught by this gate.

## Every finding from all three audits

**Audit 1 — the four blocks. I re-checked each one by running something.**

* **Block 1 — the guide walked a new user through three instructions that could not be followed
  and then congratulated them on a medication they did not have.** This was the serious one and it
  was caregiver-facing: the release had made the forward button prominent without making it *do*
  the step. Fixed. I ran the guide suite: "Next on tap Meds actually goes to Meds", "and the step
  it lands on can be followed", and "Next on tap Add actually opens the medication editor" are all
  green, and the sweep's mutant 18 puts the old behaviour back and is caught by exactly those
  checks.
* **Block 2 — a suite already in the gate was failing on this build.** It was 98 of 100, exit 1.
  I ran it myself: **100 of 100, exit 0.** Crucially, the audit said not to fix this by editing the
  suite, and it was not: I diffed the suite and the locator it complained about is untouched. The
  two edits it did get both make it *stricter*.
* **Block 3 — an accessibility defect on the escape button**, where the spoken name did not contain
  the printed label, so voice control could not press it. Fixed by deleting the mismatched label;
  I grepped the file and it is gone.
* **Block 4 — Help told a stuck user to tap a button this release had deleted.** Fixed. The phrase
  now survives only in a code comment, and I read the rewritten entry: it names Next, More, Got it,
  Skip guide and Settings, all of which exist.

Audit 1's other findings (5 through 11) were all fixed in the same round: a tool that died
silently, a check that passed while finding nothing, a hook keyed on the wrong property, a wrong
figure in the gate's own prose, a changelog bullet naming a button the installed app does not have,
a status line that read as a reply to a tap nobody made, and a sentence printed over an empty
screen. The second audit confirmed each one and I spot-checked the changelog and the empty-screen
sentence directly in the file.

**Audit 2 — D1 to D6.** D1 (the new pre-flight refusing two healthy mutant sets), D2, D3, D4 and
D5 are fixed, and the third audit re-ran all eight sets and reproduced each fix. **D6 is the one
loose end and I am naming it rather than letting it pass:** opening the full guide card at step 5
and tapping Back lands on an instruction that cannot be followed. It is pre-existing, not caused
by this release, reachable only by that one detour, and one tap recovers from it — so it is not a
reason to hold the release. But the audit said it belonged on the backlog and **it is not on the
backlog.** I searched `BACKLOG.md` for it several ways and it is not there. It needs a line, or it
will be lost; that is exactly how this project's standing-exceptions list came to describe three
defects that had been fixed for weeks.

**Audit 3 — six findings, none blocking, and I agree they do not block.** Five are about blind
spots in a development tool that can no longer stop or distort a sweep, and one is about how far a
test check reaches. Two of them (F1 and F4) were fixed anyway in the commit after the audit. The
rest are logged as M55, M56, M57 and M58. The Enhancer's two proposals are logged as M54 and are
yours to decide; the gate's own prose figures are M53.

## Release mechanics

* `APP_VERSION` is `app-v96` and the service-worker cache is `chemowell-app-v96-1`. Both moved
  together from app-v95, which is what stops phones serving stale code.
* The in-app note obeys the three-line rule: title "Easier to get started" — four words — three
  bullets, **55 words**, no jargon, no version numbers, nothing about how it works.
* The README has its version-history row.
* **The date is right, and this is time-sensitive.** The note is dated Dec 8, 2026 and today is
  Dec 8, 2026, so `mark_published.sh` will accept the publish record. **If the push slips past
  today it will be refused** and the date has to be corrected first. That guard exists because
  app-v95 told people on a screen that an update had arrived eighteen days before it did.

## The falsification sweeps

Both ran and both caught everything. I read the records and checked the totals against the mutant
sets themselves rather than trusting the headline: the guide set holds **28** mutants and the
record says 28 caught, 0 survived, 0 stale anchors; the figures set holds **9** and the record says
9 caught, 0 stale. The counts match exactly.

There is a third file, `outputs/FALSIFY-app-v96-ux-corrupted-tail.txt`. That is a run the builder
broke by editing the sweep script while it was running. It is kept deliberately as a record, and it
is **not** the one anything relies on — it has no verdict line at all, it ends in a shell error, and
the clean run is a genuine re-run rather than a patched copy of it. I confirmed that by diffing the
two: the totals move from 25 to 28, three new mutants appear, and one detail string changes to
reflect a fix, which is what a real re-run looks like.

## Where I was sceptical, and what I found

The builder has had figures wrong twice today, so I re-measured rather than read. Three of the
numbers I checked are right: the guide suite's checks, the mutant counts, and the product-neutrality
ratchet, which reads 32 found against 32 allowed and reports itself as not slack.

**Two are wrong, both in the README's row for this release.** It says the guide suite has
**50 checks** and its mutant set **17 mutants**. I ran them: **67 checks** and **28 mutants**. Those
numbers were true when the row was written and the suite then grew through three audit rounds while
the row stood still. The row is exempt from the mechanical stale-figure check by an explicit written
decision, on the grounds that the history table records what was true when a row was written — so
this does not fail the gate, and I am not holding the release for it. But the exemption is meant for
rows about *past* releases, and this row is about the release going out today: it is stale on
arrival, in the release whose own headline is a stale-figure ratchet. **Correct those two numbers
before the push.** The README is not one of the files that would need a re-audit, so fixing them
costs nothing and invalidates nothing.

## Deliberately exempt, said out loud

* **Chromium only.** Everything was measured at 320, 360, 390 and 1280 pixels wide in a desktop
  browser. There is no iPhone and no real phone in this sandbox.
* **So the padlock wording is unverified on an iPhone.** The new "tap the padlock beside the web
  address" instruction is the right wording for Chrome. On an iPhone, Safari puts that control
  elsewhere, and web notifications there also require the app to be added to the Home Screen first.
* **The installed-app path is unverified**, because there is no installed build yet. The Help entry
  and the Settings screen both name "Try again" for that case, which is the button that genuinely
  exists in that build, but nobody has pressed it.
* **A toast is not a modal** and is still deliberately allowed to scroll.

## What needs your phone

1. **Refuse notifications in your browser, then look at Settings → Notifications.** You should see
   plain instructions and a **Check again** button. Allow them in the padlock menu, come back, tap
   it, and it should flip to "Notifications are on".
2. **The first two minutes on a clean install.** Start the walkthrough and get through it using
   only the **Next** button. It should take you to Meds, open the form for you, and never tell you
   a medication is in when it is not.
3. **The Meds tab with nothing in it.** You should see one card and one button, not a tiny Add in
   the corner.
4. **An iPhone, if you have one to hand**, for the padlock wording — that is the one thing on this
   list nothing here can check.

## Done / outstanding

**Done**

* The three defects Celine reported, all fixed and verified by running the app.
* Four blocks from the first audit, five from the second, closed and independently re-checked.
* Sixteen gate suites green on this commit; two falsification sweeps clean, 28 of 28 and 9 of 9.
* Version and cache moved together; changelog, README row and backlog updated.
* Product neutrality clean — no patient, no pronoun, no dose, no medication-id branch added.
* `care-tracker` was not touched, not read from, not run against, and nothing is proposed for it.

**Outstanding, in the order I would do them**

1. **Replace the pushed draft of this sign-off with the finished version on disk.** An incomplete
   copy was committed and pushed mid-run by something other than me; see the section above. The
   gate only refuses a dirty app file, so nothing would have caught this on its own.
2. **Correct the two README figures** for this release — 67 checks, 28 mutants.
3. **Push today**, or re-date the changelog entry first; the publish record will refuse a stale date.
4. **Run `./mark_published.sh <commit>` immediately after the push** and commit the result. The gate
   warned that seven commits have changed the app since the recorded baseline; that record is how
   the next release knows what is actually live.
5. **Add a backlog line for D6** — Back out of the guide card at step 5 landing on an instruction
   that cannot be followed. Pre-existing, minor, but currently written down nowhere.
6. **M55 to M58** — the tool blind spots and the test-reach findings, in their own commit, not
   inside a release.
7. **M54 is yours to decide**: a "send yourself a test notification" button, and a line on Home when
   notifications are blocked and a medication actually has scheduled times.

## Verdict

The three things this release was built to fix are fixed, and I checked each one by using the app
rather than by reading about it. The serious finding — a guide that lied to a first-time user — was
caught by an independent audit, fixed, and is now held down by checks that fail when the old
behaviour is put back. Nothing was widened, no record is written on any path this touches, and the
patient-facing words are true on the build the testers are on. The two problems I found are a
missing backlog line and two stale numbers in a documentation row, neither of which is in the app.
Clear to ship, with the README figures corrected and the publish record updated on the way out.
