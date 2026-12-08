AUDITED-COMMIT: cdce3f827272e5210f4941e0050147c84a5eb405
VERDICT: DO NOT SHIP

Zero Day Audit — ChemoWell app-v96
Branch `claude/caretracker-team-review-i83ik2`, pushed. Audited 2026-12-08.

Three blocks and one high finding. Everything below was RUN, not reasoned about; where I only
reasoned, it says PLAUSIBLE. Probes live in the session scratchpad and are reproduced here as
steps a person can follow.

THE HEADLINE, FIRST
-------------------
The new primary "Next" button walks a brand-new user through three instructions that cannot be
followed and ends by telling them "Your first medication is in" when they have none. The release
fixed a control nobody could find by promoting it to the most prominent control on the banner --
without making it DO what the step says. And `test/v84-whatsnew.mjs`, which is already in this
gate's own suite loop, goes RED on this build. The gate never reached it, because it stopped
early on the missing chain artefacts, so nobody has seen it.

=================================================================================================
BLOCK 1 (CONFIRMED) -- the forward button makes the guide lie to a first-time user
=================================================================================================
Severity: HIGH. File: index.html:5895 (the `step.wait ? h('button', { onClick: advanceTour,
'data-tour-next': 'true' ... }, 'Next')` branch in `renderTourLayer`), together with TOUR_STEPS at
index.html:5751-5768 and `advanceTour`/`setTourStep` at index.html:5779-5798.

`advanceTour()` only increments `state.tourStep`. Steps 1-4 ("Tap Meds", "Tap Add", "Fill out the
form", "Now tap Home") carry `advanceOn`, not `navTarget`, so `setTourStep` performs no navigation
and no action for them -- only the trailing informational steps 5-8 have `navTarget`. The old
affordance for this was an 11.5px underlined "Skip this step", which the builder's own comment
describes as "the smaller and fainter of the two". This release makes it a 44px gradient-filled
primary button in the bottom-right thumb position, labelled with the word that means "the normal
way forward".

The damage is in steps 4 and 5; step 3 is survivable. Reproduction (measured, 390x844, zero
medications, `tourDone: false`):
  1. Start the app for the first time. Tap "Show me".
  2. You are on Home, step 2 of 10, "Tap Meds at the bottom of the screen." Tap **Next**.
  3. Step 3 of 10 reads "Tap Add to create your first medication."
     MEASURED: still on Home. `[data-tour="meds-add"]` count = **0**. Nothing highlighted
     (`window.__tourHighlighted` is null), so the guide is pointing at nothing. This step is the
     RECOVERABLE one: Home's own zero-medication card (index.html:7273-7277) renders a lookalike
     "+ Add your first medication" button which does `navigateTo('meds'); openMedicationEditor(null)`
     and would fire `tourEvent('medEditor:open')`, so a user who spots it gets back on the rails.
     It just is not the control the guide highlights, and the guide's pointer is dead here.
  4. Tap **Next**. Step 4 of 10: "Fill out the form, then tap Add medication at the bottom."
     MEASURED: no form exists. Nothing highlighted.
  5. Tap **Next**. Step 5 of 10. Tap "More" to open the full card. It reads, verbatim:
        Nice work!
        Your first medication is in -- add the rest the same way any time. Now tap Home to see
        your daily view.
        (and the hint) Tap Home to continue
     MEASURED: the medication list is empty. Nothing has been added or saved.

Why it matters to a caregiver: this is the app's first two minutes. A tired person following the
most prominent button on the screen is told to fill in a form that is not on the screen, and is
then congratulated on having set up a medication they do not have. Rule 2.7's first question is "Is it
true?" -- "Your first medication is in" is false on the single most likely path through the new
control. Rule 2.7 exists because four consecutive releases shipped copy that said something untrue;
this is the fifth, and the one place it lands is onboarding.

IS IT NEW? The falsehood is not -- the skip-the-step path has existed since v28, and v28's own
comment says why it was wanted: replaying the tour to show somebody else around must not force you
to add a second medication. On a REPLAY the copy is true, because a medication really is in, which
is how it survived. What this release changes is who takes the path. It was an 11.5px underlined
link that, by the builder's own account, nobody found; it is now the largest, highest-contrast,
thumb-nearest control on the banner, carrying the word a person taps when they want to proceed
normally. A latent falsehood on a path nobody walked is now a falsehood on the default route
through onboarding. That is a v96 consequence even though the v96 diff did not write the sentence.

Why no gate caught it: `test/v96-ux-gaps.mjs` check 1.3 and 1.5 drive exactly this path -- the walk
loop clicks `[data-tour-next]` at every wait step -- and assert only that the button EXISTS and
that the walk terminates. Neither asks whether the step it lands on can be acted on, or whether
what the step then says is true. The suite's own preamble says a check "written against step 2
alone would pass the day somebody adds a tenth step that waits for a tap and forgets"; the hole is
one level up from that.

What would fix it (builder's call, not mine): make the button perform the step's own action rather
than only incrementing. By TOUR_STEPS index: 1 ("The Meds tab") should navigate to Meds, 2 ("Add
your first medication") should open the medication editor, 4 ("Nice work!") should navigate Home.
Index 3 ("Fill in the details", `advanceOn: 'med:saved'`) cannot be faked -- nobody should have a
medication written on their behalf -- so for that one the COPY has to change instead: index 4's
title "Nice work!" and text "Your first medication is in" must not assert a save that did not
happen. A conditional on `state.meds.length` would do it, and is the honest version.

=================================================================================================
BLOCK 2 (CONFIRMED) -- a suite already in the gate goes RED on this build
=================================================================================================
Severity: BLOCKER (mechanical). Files: index.html:5891 (`'aria-label': 'Skip the rest of the
guide'`), test/v84-whatsnew.mjs:523.

Run:
  nohup python3 -m http.server 8899 --directory /home/user/chemowell-app-beta &
  cd /home/user/chemowell-app-beta && env -u HTTPS_PROXY -u https_proxy -u HTTP_PROXY \
    -u http_proxy node test/v84-whatsnew.mjs ; echo $?

MEASURED: `100 checks: 98 passed, 2 failed`, exit **1**. The two reds, both in section 7d:
  FAIL  the guide still offers a way out  |  0 control(s)
  FAIL  and tapping it really does end the guide  |  1

Root cause. This release changed the banner escape control from
  OLD: h('button', { onClick: endTour, 'aria-label': 'Skip guide', ... }, 'Skip')
  NEW: h('button', { onClick: endTour, 'aria-label': 'Skip the rest of the guide', ... }, 'Skip guide')
`test/v84-whatsnew.mjs:523` resolves that control with
`page.getByRole('button', { name: 'Skip guide' })`. An `aria-label` wins over text content for the
accessible name, and "Skip the rest of the guide" does not contain "Skip guide", so the locator
now matches **0** elements at a banner step. Measured directly:
  banner controls -> [ {visible:"More",       accName:"Show the full guide step"},
                       {visible:"Skip guide", accName:"Skip the rest of the guide"},
                       {visible:"Next",       accName:"Next"} ]
  getByRole('button', {name:'Skip guide'})            -> 0
  getByRole('button', {name:'Skip the rest of the guide'}) -> 1
It still matches inside the EXPANDED card (that button has no aria-label) -- measured: 1 there, 0
in the banner. `grep -rn "name: 'Skip guide'" test/` finds that locator in roughly 30 suites. Most
dismiss the guide at step 1, where the CARD renders (step 1 has no `short`, so `formStep` is false),
so they should be unaffected; I confirmed that for the gate-loop member v76-empty-window-render
(13/13 green) but did NOT run the whole corpus. PLAUSIBLE, and worth a sweep: any suite that reaches
a banner step before escaping has the same breakage as v84-whatsnew.
`release_check.sh` runs `test/v84-whatsnew.mjs` in its suite loop (line 975), so the gate is red as
committed. It has not been observed because the chain gate at line 418 stopped the run on the
missing `outputs/AUDIT*app-v96*` and `outputs/PM*app-v96*` artefacts before the loop was reached.

Why it matters to a caregiver: see BLOCK 3 -- the same line is a real accessibility defect, not
only a broken selector.

=================================================================================================
BLOCK 3 (CONFIRMED) -- WCAG 2.5.3 "Label in Name" violation on the renamed escape control
=================================================================================================
Severity: HIGH. File: index.html:5891.

The visible label is "Skip guide"; the accessible name is "Skip the rest of the guide". WCAG 2.5.3
(Level A) requires the accessible name to CONTAIN the visible label text. It does not. A person
driving the app with voice control -- which is a real input method for someone with neuropathy or
a line in their arm, i.e. this app's users -- says "tap Skip guide" and nothing happens, because
the voice layer matches the accessible name.

Measured: `labelInName` false for this control (and, pre-existing and unchanged by this release,
false for "More"/"Show the full guide step" -- worth fixing in the same pass but NOT a v96
regression). "Next" is clean.

One edit closes BLOCK 2 and BLOCK 3 together: delete the `aria-label` (the text already reads
"Skip guide"), or make it begin with the visible label, e.g. 'Skip guide — leave the walkthrough'.
Do not fix this by editing `test/v84-whatsnew.mjs`; the suite is right and the markup is wrong.

=================================================================================================
BLOCK 4 (CONFIRMED) -- Help names a control this release DELETED. The same defect it exists to fix.
=================================================================================================
Severity: MEDIUM-HIGH. File: index.html:4627, HELP_TOPICS entry `id: "tour-stuck"`.

That entry's question is literally "The guide is waiting for me to do something and I'm stuck" --
Celine's report. Its steps still read:
  1. "Read the small line at the bottom of the guide banner — it says exactly what to tap ..."
  3. "If you'd rather move on, tap **Skip this step**."
This release removed the "Skip this step" control entirely (the old 11.5px link; `grep -n "Skip
this step" index.html` now returns the FAQ entry and one code comment, nothing rendered). And the
banner was reflowed into two rows this release, so the instruction line is now at the TOP of the
banner and the BOTTOM is the button row -- step 1 of that entry is wrong too.

Reproduction (rendered, not read from source): menu -> Help -> search "stuck" -> open "The guide is
waiting for me to do something and I'm stuck". Measured output, step 3: "If you'd rather move on,
tap Skip this step."

Why it matters: this is precisely the shape of the defect the release was built to fix. The
rem-blocked entry told a browser user to tap native-only "Try again"; `test/v96-ux-gaps.mjs` check
3.10 now requires the FAQ and the real button to carry THE SAME WORDS. That test was written for
one entry and not for the class. The guide FAQ is the one a stuck user reaches, and it now names a
button that does not exist. Rule 5.5: write the case for the class, not the instance.

=================================================================================================
FINDING 5 (CONFIRMED) -- mark_published.sh: a second silent-death path, in the guard above the one
that was fixed
=================================================================================================
Severity: MEDIUM (operator tool, not the app). File: mark_published.sh:33-41.

  VERSION=$(git show "$SHA":index.html | grep -o "APP_VERSION = '[^']*'" | head -1 | sed ...)
  CACHE=$(git show "$SHA":sw.js | grep -o "CACHE = '[^']*'" | head -1 | sed ...)
  if [ -z "$VERSION" ] || [ -z "$CACHE" ]; then
    echo "❌ Could not read APP_VERSION and/or CACHE out of commit $SHA. Nothing written."

Under `set -euo pipefail` a non-matching `grep` makes the pipeline non-zero, which makes the
command substitution non-zero, which makes the ASSIGNMENT non-zero, which aborts the script. The
`if` below is unreachable: both of its conditions kill the script before it is evaluated. This is
the identical bug the file's own comment (lines ~68-76) says was found and fixed for the changelog
path in e24d0ba -- fixed for one instance, not for the class.

Reproduction, both measured in a throwaway clone (the real tree was never touched):
  git clone --no-hardlinks /home/user/chemowell-app-beta /tmp/probe && cd /tmp/probe
  # A: rename the APP_VERSION line, commit, then
  bash mark_published.sh $(git rev-parse HEAD)   ->  prints NOTHING, exit 1
  # C: rename the CACHE line in sw.js, commit, then
  bash mark_published.sh $(git rev-parse HEAD)   ->  prints NOTHING, exit 1
For contrast, the paths that ARE correct: no CHANGELOG entry -> explicit message, exit 1;
unparseable changelog date -> explicit message, exit 1; date disagrees with today -> explicit
message, exit 1. A missing sw.js prints git's own `fatal:` and exits 1, which is adequate but is
not the script's message either.

Why it matters: the operator sees a bare non-zero exit after a real push and has no idea whether
PUBLISHED.json was written. The whole point of this file is that a publish record must never lie.

=================================================================================================
FINDING 6 (CONFIRMED) -- a vacuous check in a gate suite, revealed by BLOCK 2
=================================================================================================
Severity: LOW. File: test/v84-whatsnew.mjs:526-529.

  let escapable = true;
  if (seen) { try { await skip.first().click(...) } catch (e) { escapable = false; } }
  t('and that way out can actually be tapped', escapable, ...)

On this build `seen === 0`, so the click never runs and the check PASSES -- printing "clicked" --
on a run where it found no escape control at all. It reported that the way out can be tapped in
the same breath as the check above reported that there is no way out. Its own comment says
"REACHABLE MEANS TAPPABLE. This counted the control and called that reachable." It now passes
without counting one. Should be `escapable = seen > 0 && clicked`.

=================================================================================================
FINDING 7 (CONFIRMED) -- window.__v96Test.waitSteps is keyed on the wrong property
=================================================================================================
Severity: LOW. File: index.html:14446.

  waitSteps: () => TOUR_STEPS.map((st, i) => (st && st.short) ? i : -1).filter(i => i >= 0),

The hook's own comment says it "answers 'which steps wait for a real tap'". It reads `st.short`.
The Next button is gated on `st.wait`, and `formStep` on `st.short`. On today's TOUR_STEPS the two
sets coincide exactly ([1,2,3,4]), so nothing is wrong today -- but the comment claims the hook
defends the CLASS against "somebody adds an eleventh step that waits for a tap and forgets the
button", and for a step with `wait` and no `short` it does not report that step at all, so check
1.3 skips it silently.

Falsified (my own mutant, in a clone, suite pointed at it with --file): added an 11th step
`{ target: 'nav-notes', ..., advanceOn: 'view:notes', wait: 'Tap Notes to continue' }` with no
`short`. Result: `50 checks: 49 passed, 1 failed` -- check **1.3 passed** (the step was not in
waitSteps), and **1.5 failed** ("left on step 9"), because the full card renders with neither a
`next` label nor a forward control and the walk dead-ends. So the stall class IS caught, by 1.5 and
not by the check named for it. Change the hook to `st.wait` and 1.3 becomes the class assertion its
comment claims. Related, same severity: check 1.5 is labelled "walking it with that button alone
reaches the end", but the loop also clicks `#tour-card` "Show me"/"Next"/"Finish" -- the Next button
exists only on steps 1-4, so the label overstates what ran.

=================================================================================================
FINDING 8 (CONFIRMED) -- a stale hand-written figure, in the release that ships the stale-figure
ratchet
=================================================================================================
Severity: LOW. File: release_check.sh:956 -- "44 checks, ~95s" for v96-ux-gaps.
MEASURED: the suite emits `50 checks: 50 passed, 0 failed`. (v95-sheet-stability's "29 checks" on
line 949 is correct -- measured 29.) `test/v96-stale-figures.mjs` does not read release_check.sh's
suite-count comments, so BACKLOG M50's ratchet does not cover the file that runs it. Worth adding
there rather than only correcting the number.

=================================================================================================
FINDING 9 (CONFIRMED) -- the changelog bullet names a button the installed app does not have
=================================================================================================
Severity: LOW today, MEDIUM at store submission. File: index.html CHANGELOG, app-v96 bullet 3:
"If notifications are blocked, Settings now says how to allow them and has a Check again button."

In the installed app, Settings renders `renderNativeNotifStatusCard()`, whose blocked branch offers
**"Try again"** (index.html:10315), not "Check again". The release deliberately SPLIT the rem-blocked
FAQ by build for exactly this reason and then wrote a single changelog bullet naming only the
browser control. Every tester is in a browser today, so impact is low now; it becomes a false
statement to every store user the moment the Capacitor build ships. Say "has a button to re-check"
or split the bullet.
Noted but not a finding: bullet 2 says "Every step of the welcome guide has a Next button". Measured
10 steps, 8 of them carry a button labelled "Next"; step 1 says "Show me" and step 10 "Finish".
Every step does have exactly one forward control, so the sentence is loose rather than untrue.

=================================================================================================
FINDING 10 (CONFIRMED) -- "Still blocked" appears without anybody having tapped Check again
=================================================================================================
Severity: LOW. File: index.html:13412 (`let notifRecheckedStillBlocked = false;`).

Measured: permission denied -> Settings -> result line absent (correct) -> tap "Check again" ->
"Still blocked." shown (correct) -> navigate to Home -> return to Settings -> **"Still blocked."
is shown again with no tap**. Same across a profile switch. The sentence is TRUE (the flag is only
ever read inside the `perm === 'denied'` branch, so it cannot claim blocked when it is not -- I
specifically tried to find that path and there is none), but it reads as the reply to a tap the
person did not make on this visit. Clearing it when Settings mounts, or wording it as a state
rather than a response, would be honest. Not a blocker.

=================================================================================================
FINDING 11 (CONFIRMED) -- the suppressed blurb comes back on a screen where it is still false
=================================================================================================
Severity: LOW. File: index.html:9474 (`medsEmpty`), 9480 (`data-meds-blurb`).

`medsEmpty` is false when `archivedList.length > 0`, so with every medication removed the screen
shows the corner Add and the paragraph "Review, add, edit, or remove the active medication list.
Configuration is stored on this device; dose history stays intact." MEASURED by deleting the only
medication while sitting on Meds: blurb 1, corner Add 1, empty state 0, Removed section 1. There
are zero ACTIVE medications to review, edit or remove, which is most of the Designer's own finding
2 reasoning. Check 2.10 only covers the fully-empty case. Suppressing the "active medication list"
clause when `sortedMeds.length === 0` would close it; the empty state must still stay away, which
it correctly does.

=================================================================================================
WHAT I CHECKED AND FOUND CLEAN -- so the next session knows the coverage
=================================================================================================
Falsified the builder's claims:
* "This release appends nothing, edits nothing and deletes nothing." TRUE. The index.html diff
  contains no `addEntryDB`, `removeEntryDB`, `setPrefsDB`, `localStorage`, `fetch`, XHR or
  analytics call. `advanceTour` writes `tourStep` through the pre-existing `setPrefsDB` path, which
  is prefs, not a record, and is not new. No plaintext cloud write, no network path, no analytics.
* "Exactly one element carries data-tour='meds-add' in either state." TRUE, and stronger than
  claimed: the two sites (9482 corner, 9500 empty state) are gated on `medsEmpty` and its negation,
  so the count is exactly 1 in EVERY state, including editor-open, archived-present, paused-only
  and mid-delete. Measured 1 in all of: empty (2.8), one medication (2.5c), after deleting the last
  medication, during the guide replay path, and on the brand-new-user path (1.12b). I could not
  construct a 0 or a 2.
* "The empty state cannot appear where its wording would be false." TRUE for "No medications yet".
  `sortedMeds` is `state.meds.slice()` with no filtering, so paused, treatment-gated and
  managed-only medications all keep it away; `archivedList` is built from every entry of
  `state.archivedMeds` and gates the Removed section on the identical condition, so there is no
  state with a bare screen and no Add control; and `renderMedicationEditor()` returns null on
  exactly `!state.medEditor`, the same term `medsEmpty` uses, so the editor cannot be "open" with
  nothing rendered.
* "A page cannot re-request notification permission once refused, so re-reading is the honest
  control." TRUE, and the implementation is honest in both directions: `notifRecheck` re-reads
  `Notification.permission` and re-renders; flipping the browser's answer to 'granted' replaces the
  control with the settled "✓ Notifications are on" pill (measured). The recheck is offered only on
  'denied', not on 'default' (measured).
* The two findings that "did not reproduce": measured clean. Drawer `left === 0`, width <= viewport,
  no sideways page scroll at 320/360/390. Menu button has an accessible name, its icon is
  `aria-hidden`, and it carries no visible text. Mutants 11 and 12 in the corpus make each of those
  false, which is what makes 4.1 and 4.4 load-bearing rather than decoration.

The h() trap: CLEAN. Every attribute this release adds is a literal non-null string --
`'data-tour-next': 'true'`, `'data-tour-end': 'true'`, `'data-meds-empty': 'true'`,
`'data-meds-blurb': 'true'`, `'data-notif-recheck': 'true'`, `'data-notif-recheck-result': 'true'`,
`'aria-label': 'Skip the rest of the guide'`. Nothing computed, nothing conditional, so nothing can
reach `el.setAttribute(k, v)` as `null`/`undefined` and serialise as the string "null". The one
genuinely dangerous attribute in this function, `disabled`, is untouched.

Layout and interaction, measured rather than screenshotted:
* The two-row banner is TALLER than the one it replaces (measured 105px at 320/360/390; the old
  single-row layout I did not measure, but it had one text block and one 44px control row rather
  than two stacked rows, so it was shorter). That is the v12 defect class -- a guide surface
  covering the thing it tells you to tap. It does not. At 390x844 and
  360x640 it stays top-pinned (8-113) with the step-3 target at 349-393; at 320x568 `isLowOnScreen`
  fires and it docks ABOVE the target instead (234-339 against 349-393). No overlap, target
  `elementFromPoint`-hittable and outlined, at all five geometries I tried.
* Banner controls at 320: More 60x44 at x23, Skip guide 88x44 at x135, Next 66x44 at x297-right.
  All >= 44px. 8px between "Skip guide" and "Next" -- at the floor, but the two now differ in label
  and in treatment (transparent grey vs orange gradient), which was the actual reported defect.
* No horizontal page scroll and no banner overflow at 320/360/390.

EVERY SUITE IN release_check.sh's LOOP, run individually, because the gate stops at the chain gate
(line 418) on the missing AUDIT/PM artefacts and never reaches the loop. All green except one:
  v96-stale-figures            22/22      v96-ux-gaps                 50/50
  v76-properties-equivalence   22/22      v76-empty-window-render     13/13
  v89-everything-free          75/75      contrast-scan             327/327
  overflow-scan              171/171      v90-chart-axes            162/162
    (170 of 170 screen/width combinations, 0 overflowing elements)
  v92-pill-clearance           27/27      v92-text-collisions         15/15 (650 text runs)
  v93-profile-notifications    27/27      v94-window-coverage         35/35
  v85-profile-reminders        43/43      v95-sheet-stability         29/29
  v75-no-other-patient         29/29
  **v84-whatsnew               98/100, EXIT 1**  <-- BLOCK 2
  test/v96-designer-pass.mjs does not exist; release_check.sh:988 names the designer suite as the
  one explicit exemption from "a missing suite fails the gate", so that is by design, and
  outputs/DESIGN-app-v96.md plus falsify mutants 15/16/17 cover that seat instead.
  My first attempt at overflow-scan and v90-chart-axes died with "Target page... has been closed"
  and ERR_CONNECTION_REFUSED. Both were MY rig, not the release: overflow-scan needs 7-13 minutes
  and I had given it 400s alongside six of my own Chromiums, and v90-chart-axes defaults to
  127.0.0.1:8899 which I had just killed. Re-run alone, both are clean. Recorded here so the next
  session does not read those two crashes as findings.
  I also checked whether the five gate suites that hard-code 8899 (v76-empty-window-render,
  v89-everything-free, v84-whatsnew, v90-chart-axes, v85-profile-reminders) therefore measure a
  developer's own tree instead of the gate's clean export -- which would void release_check.sh's
  headline claim at line 777. They do NOT: line 833 exports FALSIFY_BASE pointing at RC_PORT 8897,
  and all five read `process.env.FALSIFY_BASE` ahead of their default. The plumbing is correct.
  NOT A FINDING -- written down so nobody re-chases it.

v95-sheet-stability's completeness check passes and is NOT vacuous here: "EVERY dismissible layer is
either guarded or exempted with a reason" and "no exemption names a layer that no longer exists"
both pass. This release adds no dismissible layer -- the empty state, the Next button and "Check
again" are all in-flow, and `notifRecheckedStillBlocked` is module-level precisely so it stays out
of `backLayerKeys`. That reasoning is correct; the flag is not a layer and has no back-gesture
semantics.

Product neutrality (CLAUDE.md Rule 0): CLEAN. v75-no-other-patient 29/29, pronoun ratchet 32 found
against 32 allowed -- the release adds no new gendered pronoun despite adding a lot of
caregiver-facing copy. No patient name, no dose/ceiling/schedule from one care plan, no new branch
keyed on a medication id. The new copy says "your browser", "your phone", "you".

Rule 0.9 (the in-app CHANGELOG): COMPLIANT on shape. Title "Easier to get started" = 4 words (3-6).
3 bullets (2-4). 54 words including the title (target < 70). No mechanism, no function name, no
version, no seat on the team. See FINDING 9 for the one truth problem inside it.

Rule 5: no version literal is pinned in either new suite -- v96-stale-figures derives APP_VERSION,
PUBLISHED.json's version and the CHANGELOG head from the files themselves, and v96-ux-gaps keys off
data- hooks and `window.__v96Test`. Nothing asserts on `document.body.textContent`; the one text
read is `document.getElementById('root').innerText`, which excludes the script. Checks 3.9-3.11 do
read the single-file app's own source out of `document.documentElement.outerHTML`, which is
legitimate here (it is reading HELP_TOPICS) but would be cheaper and clearer read off disk.

v96-stale-figures: I looked for vacuity and found one soft spot, not a hole. Check 1.9 reads each
named function with `APP_CODE.slice(i, i + 2600)`, so a named site that stopped routing through the
one walk could still pass if a neighbour inside that 2600-character window calls
`medWindowDueAt(`. Not exploitable today (1.5/1.6/1.8 all bite, and mutating the stated count
fails 1.6), but a fixed byte window is the wrong boundary for a function body. Checks 1.3/1.4,
1.5/1.6, 2.1/2.4 and 3.1-3.7 all have a non-vacuous floor beneath them. One robustness note: this
suite has no `uncaughtException` bail of the kind v96-ux-gaps carries, so if
`falsify/mutants-v94-coverage.sh` is ever deleted the `read()` throws and the run prints no checks
line at all -- the failure shape v94's corpus lost a mutant to.

The falsify corpus (mutants-v96-ux.sh, 17 mutants) is the right shape: 1/4/7 restore the three
reported defects, 5/6/9 are the careless-fix direction, 11/12 make the two non-reproducing findings
true, 14 empties the hook to prove 1.2 is load-bearing, and 15/16/17 cover the Designer's three
fixes including the one that would hurt most (step 3's target disappearing on a brand-new phone).
I did not re-run the full sweep -- falsify.sh says to run it alone and other suites were running --
but I falsified the one case the corpus does not contain (FINDING 7) and it behaved as reported
above.

care-tracker: not touched, not read from, not run against, nothing proposed for porting to it.

=================================================================================================
WHAT HAS TO HAPPEN BEFORE THIS SHIPS
=================================================================================================
1. BLOCK 1. The Next button must leave the user somewhere the step can be followed, and step 5's
   copy must stop asserting a save that may not have happened. This is the release's own subject
   matter and it is caregiver-facing.
2. BLOCK 2 + BLOCK 3. One edit to index.html:5891's aria-label. Do not edit v84-whatsnew to match.
3. BLOCK 4. Update the `tour-stuck` FAQ entry (and extend v96-ux-gaps check 3.10's "same words"
   idea to the guide entries, so the class is covered and not the instance).
4. FINDING 5. Replace the two bare command substitutions in mark_published.sh with a form whose
   failure reaches the explanatory `if`.
5. Then re-run `release_check.sh` end to end, with this report and a PM sign-off in `outputs/`.
   Everything in the loop except v84-whatsnew is already measured green on this exact tree, so the
   only suite whose result is in doubt after the BLOCK 2 fix is that one.
Findings 6-11 are not blocking individually. 6, 7 and 8 are checks that do not do what their names
say, which on this project has a bad record, and 9 is a Voice finding on copy a patient reads.
