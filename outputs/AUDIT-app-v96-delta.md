AUDITED-COMMIT: fdc99870d5225ccf55eb1d954393e65a70c05c45
VERDICT: DO NOT SHIP

Zero Day Audit — ChemoWell app-v96, DELTA PASS
Branch `claude/caretracker-team-review-i83ik2`, pushed. Audited 2026-12-08.

THE HEADLINE, FIRST
-------------------
The four blocks are genuinely fixed and I could not break any of them. What refuses this release
is a defect the fix round ITSELF introduced: `falsify.sh`'s new pre-flight, `falsify/check-anchors.py`,
refuses to run two of the project's eight falsification corpora — `mutants-v92-layout.sh` and
`mutants-v95-sheet.sh` — for reasons that are false in three different ways, and in the other
direction it passes a corpus whose anchor cannot apply at all. Nothing I found is patient-facing;
`index.html` needs one Help-copy touch and no more. The next round is small.

NOTE ON THE COMMIT. I started against `d18ee1a` and the branch tip moved under me twice while I
worked (`dc26b1e`, `51764f6`, `fdc9987`). I re-checked: `index.html` and every file under `test/`
are byte-identical across `d18ee1a..fdc9987`, so every browser measurement below stands for the
commit named above. Only `falsify/check-anchors.py` and three `outputs/` files changed, and I
re-ran the checker against all eight corpora on `fdc9987`.

=================================================================================================
D1 (CONFIRMED) — THE NEW FALSIFY PRE-FLIGHT BRICKS TWO LIVE CORPORA, AND PASSES A STALE ONE
=================================================================================================
Severity: BLOCKER. Files: `falsify.sh` lines 30-43, `falsify/check-anchors.py`.

The guard is unconditional and runs before anything else: if `check-anchors.py` exits non-zero,
`falsify.sh` prints "Nothing has been run" and exits 1. Measured, per corpus, on this commit:

    mutants-contrast-overlays.sh   exit 0      mutants-v94-coverage.sh   exit 0
    mutants-v84-whatsnew.sh        exit 0      mutants-v95-sheet.sh      exit 1   <-- refused
    mutants-v92-layout.sh          exit 1  <-- refused
    mutants-v93-profiles.sh        exit 0      mutants-v96-figures.sh    exit 0
    mutants-v96-ux.sh              exit 0

`fdc9987` fixed ONE of the two failure shapes (a mutant with no text anchor is now "not checkable"
rather than fatal). It left the other, and the other has three distinct instances, all legitimate:

  * `mutants-v92-layout.sh` mutant 4 — `assert s.count(old)==3` BY DESIGN (three name spans).
    The checker demands exactly one match and reports "3 matches".
  * `mutants-v92-layout.sh` mutant 5 — `assert s.count(old)>=3` BY DESIGN, declared
    `MUTANT_EXPECT_5="hole"`. Reported as "20 matches".
  * `mutants-v95-sheet.sh` mutant 6 — `assert s.count(old)>=1`, the corpus's declared OVER-BLOCK
    CONTROL. Reported as "3 matches".
  * `mutants-v92-layout.sh` mutant 9 — edits `test/overflow-scan.mjs`, not `index.html`. The
    checker never reads the mutant's own `p='...'`, so it looks in the wrong file and reports
    "0 matches". `fdc9987`'s own comment names "another slices the file by index" as a reason not
    to fail — it did not notice the mutant that names a different target.

Those two corpora are the falsification evidence for `overflow-scan`, `v92-text-collisions` and
`v95-sheet-stability`, all three of which are suites in `release_check.sh`'s own loop. On this
commit neither sweep can be started at all. `mutants-v95-sheet.sh`'s mutant 6 exists to catch a
gate that cries wolf; the pre-flight now cries wolf about it.

AND THE OTHER DIRECTION — it passes a corpus that cannot apply. The anchor extraction is
`^old\d*\s*=`, anchored to column zero. A second anchor indented inside an `if`/`for`/`try` is
invisible. Measured, in a throwaway corpus under /tmp:

    MUTANT_DESC_1=... with  old = """  const stepWaits = !step.next;"""   (real)
                      and   old2 = """THIS TEXT IS NOWHERE IN THE FILE"""  (indented, stale)
    -> "1 anchors across 1 mutants / every anchor this tool can read matches exactly once", exit 0

That is precisely the stale-anchor class the file was written to prevent, and `mutants-v96-ux.sh`
mutant 20 — which carries `old` and `old2` — is one indent away from that shape. A second bug
found on the way: the corpus is split on `\nMUTANT_DESC_(\d+)=`, so if `MUTANT_DESC_1=` is the
FIRST LINE of a file, mutant 1 is never examined. Every corpus today opens with comments, so this
is latent, not live — but it means the tool can report "N anchors across M mutants" with mutant 1
silently absent.

What would fix it (builder's call): read `p='...'` out of each mutant body and check against THAT
file; accept `>=` and `==N` assertions by reading the assert rather than assuming one match; drop
the `^` anchor or parse with `ast`; and split on `(?:^|\n)MUTANT_DESC_`.

=================================================================================================
D2 (CONFIRMED) — BLOCK 4'S CLASS CHECK IS DEFEATED BY ONE CHARACTER IN A HELP ID
=================================================================================================
Severity: MEDIUM. File: `test/v96-ux-gaps.mjs`, checks 4.0 and 4.0c.

    const tourEntries = [...src.matchAll(/\{ id: "(tour-[a-z-]+)"[\s\S]*?\n/g)]...
    ok('4.0 the guide's Help entries were found', tourEntries.length >= 1, ...)

`[a-z-]+` cannot match an id containing a digit, and the floor is `>= 1`, so losing an entry is
invisible. Falsified on a full clone served over HTTP, with TWO edits: rename `tour-stuck` to
`tour-stuck2`, and restore its old step *"If you'd rather move on, tap **Skip this step**."* —
the deleted control, i.e. BLOCK 4 made true again.

    RESULT: 67 checks: 67 passed, 0 failed.

For contrast, the same copy edit WITHOUT the id change is caught (mutant 22 in the recorded
sweep, and I reproduced the class). So the check is real; its reach is not. 4.0 should pin the
count it expects (three today, derived or stated), and the id pattern should be `[a-z0-9-]+`.

=================================================================================================
D3 (CONFIRMED) — 4.0d'S ANTI-ROT HALF HAS ONE PERMANENTLY-UNCHECKED EXEMPTION, BY HAND
=================================================================================================
Severity: MEDIUM. File: `test/v96-ux-gaps.mjs`, check 4.0d.

    const deadExemptions = [...NOT_A_GUIDE_CONTROL].filter(n => n !== 'GUIDE' && !reachable...)

The circularity the corpus caught is genuinely gone — 4.0d now reads rendered drawer and Settings
text, and mutant 25 (renaming the `secLabel('How-to guide')` heading) goes red, which I confirmed
in the recorded sweep output. But `GUIDE` is excluded from the check outright, and `GUIDE` is the
one exemption that names rendered banner text rather than a button. Falsified on a full clone:
rename the banner's label from `'GUIDE · '` to `'WALKTHROUGH · '`, which makes the `tour-stuck`
entry's FIRST step ("Read the line under **GUIDE** at the top of the banner") false.

    RESULT: 67 checks: 67 passed, 0 failed. 4.0, 4.0b, 4.0c and 4.0d all green.

That is a dead exemption, in the half written to catch dead exemptions. Fix: collect the banner's
own `innerText` alongside the button labels and check `GUIDE` against it, instead of skipping it.

=================================================================================================
D4 (CONFIRMED) — CHECK 1.14 FAILS OPEN WHEN THE HOOK IT READS IS ABSENT
=================================================================================================
Severity: LOW. File: `test/v96-ux-gaps.mjs`, check 1.14.

    window.__v96Test.view ? window.__v96Test.view() === 'meds' : null   ... !== false

A missing hook yields `null`, and `null !== false` is true, so the check passes. Falsified: a
clone with `view: () => state.view,` deleted from `window.__v96Test` scores 67/67. Its sibling
1.16 reads `medCount ? ... : -1` and so fails CLOSED on the same deletion — the asymmetry is the
finding, and `release_check.sh`'s own scar tissue names that exact shape ("failed SHUT on
approvals and OPEN on refusals, and nothing noticed the asymmetry").

Not a blocker, because the property has a real floor: with the hook deleted AND step 1's `onNext`
stubbed to a no-op, 1.5, 1.13, 1.14b and 1.15 all go red (measured, 63/67). 1.14 should read the
hook unconditionally and fail if it is not there.

=================================================================================================
D5 (CONFIRMED) — THE REWRITTEN tour-stuck ENTRY SENDS A STUCK USER TO A CONTROL THAT IS NOT
                 ON THE SCREEN ITS OWN PREVIOUS STEP PUT THEM ON
=================================================================================================
Severity: LOW-MEDIUM. File: `index.html`, HELP_TOPICS `tour-stuck`.

Step 2 of the entry: "Tap **More** on the banner to see the full explanation of that step."
Step 3: "If you'd rather not do it now, tap **Next**."

Measured, at step 5 of 10 with the card expanded, the buttons present are exactly
`["Skip guide","Back","Got it"]`. There is no Next in the expanded card — the forward button
lives only on the collapsed banner, and the reader has to tap "Got it" to get back to it. 4.0c
cannot see this, because it pools labels from banner, first card and expanded card into one set
and asks only whether a named control exists SOMEWHERE in the guide, not whether it exists where
the entry's own sequence leaves you. Everything else in the entry checks out against the rendered
app: the banner's first line really is `GUIDE · 2 OF 10` with the instruction under it, "Skip
guide" is on both surfaces, and Settings really does carry "Replay the walkthrough" under
"HOW-TO GUIDE". Cheapest fix: reorder so "tap Next" precedes "tap More", or say "tap Got it, then
Next".

=================================================================================================
D6 (CONFIRMED, PRE-EXISTING) — Back FROM STEP 5 LANDS ON AN INSTRUCTION THAT CANNOT BE FOLLOWED
=================================================================================================
Severity: LOW. Not introduced by this delta; recorded because the audit asked about the Back path.

Measured: at step index 4, tap More, tap Back. Result is step index 3, view `home`, no medication
editor open, nothing highlighted, banner reading "Fill out the form, then tap Add medication at
the bottom." There is no form. v12's `backOn: 'medEditor:closed'` guard covers the forward
stranding of that step and not this one. It is recoverable — Next from there advances to step 4 —
and it is reachable only through More then Back, so it is not a release stopper. Worth a BACKLOG
line, not a fix in this round.

=================================================================================================
WHAT I CHECKED AND FOUND CLEAN — so nobody re-chases it
=================================================================================================
BLOCK 1 — FIXED, AND I COULD NOT BREAK IT. Walked the real first-run path with the Next button
alone, zero medications, `tourDone:false`, at 390x844 and 320x568, reading step index, view,
medication count, editor state, banner text, highlight target and `elementFromPoint` hit-testing
at every step:

  step 1 "Tap Meds"  --Next-> view `meds`, step 2, `[data-tour="meds-add"]` count 1, highlighted
                              and hittable
  step 2 "Tap Add"   --Next-> editor open, step 3, `[data-tour="med-editor"]` present
  step 3 "Fill form" --Next-> step 4, banner "Now tap Home at the bottom." (the empty-list arm),
                              `nav-home` present AND hit-testable even with the editor open
  step 4             --Next-> view `home`, step 5, and on through 6-9 normally
  Zero page errors across the whole walk. Exactly one step advanced per tap.

  * No double-advance and no zero-advance. `tourNext` returns after `onNext`, so the tourEvent the
    action fires is the only advance. Triple-tapping Next at step 1 ended on step 2.
  * `onNext` landing where the tourEvent does not match: step 2's action fires `view:meds` (no
    match for step 2's `medEditor:open`) and then `medEditor:open` (match) — one advance, measured.
  * The step-2-while-on-Home path works: tap the real Home tab at step 2, then Next — it navigates
    to Meds AND opens the editor, reaching step 3.
  * No path reaches a congratulation with zero medications. Title/text/short are all functions of
    `state.meds.length`, resolved at render. Measured at step 4: with 0 meds the banner reads "Now
    tap Home at the bottom." and the card "That's the Meds tab"; with 1 med, "Medication saved!"
    and "Nice work!" — so the positive arm is not dead either (1.18 is load-bearing).
  * A profile switch mid-guide is unreachable: `openDrawer` bails while `tourStep` is set, measured
    (my click produced no drawer at all). That closes the question rather than answering it.
  * `tourText` coverage is exhaustive, by grep rather than by eye: the only reads of `step.title`,
    `step.text` and `step.short` in the file are lines 5883, 5912 and 5943, all through `tourText`.
    `step.wait` is a plain string on every step. `positionTour` reads none of the three. Both
    aria-labels resolve (`'Guide: ' + stepTitle` on the banner, `stepTitle` on the card) — measured
    "Guide: Add your first medication" and "That's the Meds tab", never "function () {...}".
  * `stepWaits = !step.next` and the `waitSteps` hook now key off one expression; measured
    `[1,2,3,4]`, identical to the set that renders the banner button.

BLOCK 2 / BLOCK 3 — FIXED. `test/v84-whatsnew.mjs` is **100 checks: 100 passed, 0 failed, exit 0**
on this commit. Check 1.19 (Label in Name) is load-bearing: mutant 21 restores the aria-label and
it goes red, in the recorded sweep and in my own reading of the control's names.

BLOCK 4 — the entry's claims verified against the rendered app (see D5 for the one flow problem).
4.0c catches a ghost control, 4.0d catches a dead exemption; D2 and D3 are the two ways around
them.

FINDING 5 — FIXED, both ways, reproduced in a throwaway clone (the real tree untouched):
rename `APP_VERSION` -> explanatory message, exit 1. Rename `CACHE` in sw.js -> same. Happy path
still works: it read `app-v96` / `chemowell-app-v96-1` and wrote PUBLISHED.json.

FINDING 6 — FIXED. `let escapable = seen > 0;` and the detail string distinguishes "NOTHING TO
TAP" from a click timeout.

FINDING 7 — FIXED (see above). FINDING 8 — handled honestly: the wrong "44 checks" figure is gone
rather than corrected to a number that would rot again, and M53 logged. The five remaining
hand-written counts in `release_check.sh` (162/35/29/43/27) all match what the first pass measured.

FINDING 9 — FIXED and now true on BOTH builds: the bullet names no label at all ("has a button to
re-check once you have"), so it cannot be false in the installed app. Rule 0.9: title 4 words,
3 bullets, 59 words total.

FINDING 10 — FIXED. 3.14 passes, mutant 23 catches its removal. I specifically looked for a
temporal-dead-zone fault, since `notifRecheckedStillBlocked = false` at line 4886 assigns a `let`
declared at 13438: no page error on boot or on any navigation in any of my runs.

FINDING 11 — FIXED, and the 7e repair is HONEST. I reproduced the builder's number exactly by
serving `cdce3f82`'s index.html beside HEAD's and measuring `#med-doses-text` with the editor open
at 390x844: **bottom 879 -> 820, document 2282 -> 2223px**. At 844 the precondition `bottom > vh`
is now false, so the assertion under it would have gone unexercised; at 700 it is true with 120px
of margin instead of the 8px the check limped on for four releases. `medsEmpty` includes
`!state.medEditor`, which is why a screen with no medications showed the "active medication list"
sentence at all once the editor was open — the mechanism in the comment is right.

AND 7e STILL MEASURES THE NUDGE AT 700px, falsified in both directions with my own mutants served
over HTTP:
  * nudge deleted (`el.scrollIntoView` removed)  -> "and focusing it WITHOUT a swipe brings it
    into view" FAILS: `scrollY 0 -> 0, field top 777 -> 777`. Precondition stays green, which is
    the point of splitting it out.
  * guard deleted (`if (lastUserScrollAt > focusedAt) return;`) -> "and it STAYS there" FAILS
    (`scrollY 1185 -> 0`) and the save-button consequence FAILS with it.
Nothing in 7e is measured before `setViewportSize`, and `vhE` is read after it, so no earlier
measurement is invalidated. 7g is a SEPARATE `freshPage` and still runs at 844 — measured "2223px
in a 844px viewport" — so the viewport change did not leak into it, and 7g is green.

THE NEW HOOKS — `view`, `medCount`, `waitSteps` and `notifRecheckSource` are pure reads. `setStep`
drives the app, but only by calling the app's own `setTourStep`, which writes `tourStep` to prefs
exactly as the guide already does; it adds no behaviour and nothing in the app calls it. Acceptable.
D4 is the only finding against the hooks.

RULE 0 (product neutrality) — CLEAN. `v75-no-other-patient` **29/29**, pronoun ratchet **32 found,
32 allowed**, and the ratchet's own slack check green. No patient name, no dose/ceiling/schedule
from one care plan, no new branch keyed on a medication id. New copy says "you", "your browser".

RULE 5 — no version literal in the new checks; nothing asserts on `document.body.textContent`
(the text reads are `#tour-banner`/`#tour-card` `innerText` and `#root` `innerText`). One
deviation, minor and arguably necessary: `endGuide` and the 4.0c label collection select by
`:has-text("Skip guide")`/`("More")` rather than by `data-` hook — these checks are ABOUT labels,
so the text is the subject, but `endGuide` could use `[data-tour-end]`.

SUITES RUN ON THIS COMMIT: v96-ux-gaps **67/67**, v84-whatsnew **100/100**, v96-stale-figures
**22/22**, v75-no-other-patient **29/29**. I did not re-run the rest of `release_check.sh`'s loop:
the first pass measured all of them green on `cdce3f82` and this delta changes `index.html` only
in the guide, the Meds blurb, the Help entry, the changelog and `navigateTo`.

NOT A FINDING, written down so it is not re-chased: `test/v96-ux-gaps.mjs` throws at the start of
section 2 if it is pointed with `--file` (or `FALSIFY_BASE`) at a directory holding only
`index.html` and `sw.js` — `open()`'s dismissal loop resolves a "Got it" button sitting under the
What's New modal and times out. Against a FULL clone it is 67/67. `falsify.sh` clones HEAD, so the
sweep is unaffected; this cost me two runs and is a property of the rig, not the release.

care-tracker: not touched, not read from, not run against, nothing proposed for porting to it.
My own probes and clones live under /tmp only. `git status --porcelain` is empty; I committed
nothing and edited no suite, `index.html` or `sw.js`.

=================================================================================================
WHAT HAS TO HAPPEN BEFORE THIS SHIPS
=================================================================================================
1. D1. `falsify/check-anchors.py` must stop refusing `mutants-v92-layout.sh` and
   `mutants-v95-sheet.sh`, and must stop passing an indented stale anchor. Verify by running the
   checker against all eight corpora and seeing eight zeros — it takes under a second, which is
   the whole argument for the tool existing.
2. D2 + D3. Two small edits in `test/v96-ux-gaps.mjs`: pin 4.0's expected entry count and widen
   the id pattern; check `GUIDE` against the banner's rendered text instead of excluding it. Add
   the two mutants I used to `falsify/mutants-v96-ux.sh` so neither hole can come back quietly.
3. D5. One sentence reordered in the `tour-stuck` Help entry.
4. D4 and D6 are not blocking. D4 is a one-line change and should ride along; D6 belongs in
   BACKLOG.
5. Then `release_check.sh` end to end, with a PM sign-off in `outputs/`. Note for whoever runs it:
   the standing refusal at `cdce3f82` is only superseded by a report examining a LATER commit, so
   the next audit report must name the commit that carries these fixes.

`index.html` needs ONE copy edit and nothing else. Nothing I found in this delta is visible to a
patient, and the four blocks the first pass raised are genuinely closed — I tried hard to reopen
them and could not.
