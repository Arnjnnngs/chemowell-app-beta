AUDITED-COMMIT: 435d7ac523e8d5deeb16532be43f10fb14f48a11
VERDICT: SHIP

Zero Day Audit -- ChemoWell app-v96, SECOND DELTA PASS
Branch `claude/caretracker-team-review-i83ik2`, pushed. Audited 2026-12-08.
Scope: `git diff fdc99870d5225ccf55eb1d954393e65a70c05c45..HEAD` -- two commits, 6961380 and
435d7ac. I did not re-audit what the first delta cleared except where this delta touched it.

THE HEADLINE, FIRST
-------------------
D1 through D5 are genuinely fixed and I could not reopen any of them. The thing that refused the
last round -- a pre-flight that bricked two healthy corpora -- now advises instead of blocking,
prints before the long run, and the one real sweep I drove with a deliberately stale corpus ran to
completion and scored that mutant DID NOT APPLY / not caught. All sixteen gate suites are green on
this commit. All three new mutants apply and are caught, each by exactly one check. `index.html`
changed by ONE Help entry in this delta, and I verified every sentence of it against the rendered
app in both guide states. Nothing I found is patient-facing and nothing I found touches the data
path. Six findings follow and NONE of them blocks: five are in a development tool that can no
longer stop a sweep, and one is about the REACH of a test check rather than its correctness.

=================================================================================================
CONFIRMED FINDINGS -- all non-blocking, listed worst first
=================================================================================================

F1 (CONFIRMED, LOW) -- check-anchors.py CAN STILL REFUSE A HEALTHY MUTANT, one shape of it.
File: `falsify/check-anchors.py`, the `if '\\u' in a or '\\n' in a or '\\t' in a` decode.
The decode is unconditional, but `index.html` stores literal backslash-u text in seven places
(`tapping a “Look it up” link ...` among them). An anchor on that text is decoded to the
real curly quotes, which are NOT in the file, and reported stale. Measured, on a corpus of one:

    check-anchors: 1 anchor(s) read across 1 mutant(s) in probe-falsealarm.sh
      ANCHORS THAT ARE NO LONGER IN THEIR TARGET FILE: mutant 1 -> index.html ::
        tapping a "Look it up" link on the Meds screen

and independently: the literal-escape form occurs twice in `index.html`, the decoded form zero
times. The printed line even shows the DECODED spelling, which is the form that would send
somebody rewriting a mutant that was never broken -- the exact cost D1 was raised for. Not a
blocker only because the tool no longer gates: it printed, exit 0, and a sweep would proceed.
Fix is two lines: match the raw anchor first, and only decode if the raw form is absent.

F2 (CONFIRMED, LOW) -- FOUR SHAPES STILL FAIL OPEN, and one of them is this delta's own new mutant.
Built as a six-mutant corpus, every anchor deliberately absent from `index.html`. Reported stale:
mutant 2 (an anchor indented inside an `if` -- the class D1 named, now CAUGHT) and mutant 6 (a
plain anchor, the control). NOT reported, i.e. silently unchecked:
  * anchors held in a list literal and consumed by `for old, new in pairs:` -- which is exactly
    `mutant_27`'s shape, so the one mutant added this round is the one the pre-flight cannot read.
    It says so ("mutant 27: no anchor this tool can read") in the real corpus run too.
  * an anchor built by concatenation (`old = "A-" + "B"`).
  * an anchor of three characters or fewer, dropped by the `len(a) > 3` filter.
  * TARGET HIJACK: the target regex is `p\s*=\s*['"]...` with no word boundary, so ANY variable
    whose name ends in `p` supplies the target. A mutant carrying `tmp='/tmp/x.json'` above its
    real `p='index.html'` was read as targeting `/tmp/x.json`, and the whole mutant went unchecked
    ("cannot read its target file"). Measured.
Every one of these prints "inspect by hand once", so the tool is HONEST about its blind spots and
`falsify.sh`'s DID NOT APPLY still decides. That is why this is a finding and not a block.

F3 (CONFIRMED, COSMETIC-BUT-MISLEADING) -- THE ALL-CLEAR LINE PRINTS OVER ZERO COVERAGE.
`mutants-contrast-overlays.sh` reports `0 anchor(s) read across 11 mutant(s)` -- all eleven anchors
live in the shared `_inject` helper, outside any MUTANT_DESC block -- and the tool then prints
"every anchor read is still present in its target file". Vacuously true, and it reads as a clean
bill of health for a corpus the tool examined not at all. When `checked == 0` the line should say
so.

F4 (CONFIRMED, LOW) -- `falsify.sh` STILL GATES ON THE PRE-FLIGHT'S OWN CRASH.
Both comments now claim it "simply does not gate". It does, in one case. The checker exits 1 on a
corpus it cannot decode, that exit IS the last command of the `&&` list, and `set -euo pipefail`
kills the script. Measured with a corpus holding one invalid UTF-8 byte: rc=1, output a bare Python
traceback, no baseline, no sweep, no explanation -- strictly less helpful than the version D1
condemned. I ALSO falsified the other half of the claim, because it was worth knowing: with
`check-anchors.py` DELETED, `[ -f ... ] && python3 ...` is exempt from `set -e` and the sweep ran
normally to a full verdict (rc=0, four mutants caught). Suggested fix: `|| echo "(pre-flight could
not run -- carrying on)"`, not `|| true`.

F5 (CONFIRMED, LOW) -- 4.0c'S REACH IS KEYED ON THE `tour-` ID PREFIX. The asymmetry the brief
asked about is real, and it is not the one feared. A NEW `tour-*` entry naming a nonexistent
control IS checked: I inserted a fourth entry, `id: "tour-newthing"`, whose step says
"Tap **Fly to Mars** on the banner", and 4.0c went red naming it. The same entry with
`id: "guide-newthing"` -- still `cat: "tour"`, still in the guide's Help -- scored 67/67 green,
because the harvesting regex is `\{ id: "(tour-[a-z0-9-]+)"`. So a guide Help entry whose id
leaves the convention is invisible to the ghost check. Low: all three ids conform, and 4.0 now
pins them BY NAME, so a rename of an existing one is caught (mutant 26, measured). Cheapest fix is
to harvest on `cat: "tour"` rather than on the id.

F6 (CONFIRMED, LOW) -- ONE OF 4.0d'S FIVE EXEMPTIONS IS NOT CAUGHT BY 4.0d. I renamed each
exemption's real source in a clone and ran the suite. Four redden 4.0d by name:
    'Replay the walkthrough' -> FAIL 4.0d (expected on the settings)
    'How-to guide'           -> FAIL 4.0d (expected on the settings)
    'Got it'                 -> FAIL 4.0d (expected on the card)
    'GUIDE'                  -> FAIL 4.0d (expected "GUIDE ." on the banner)
The fifth, `'Settings': { where: 'drawer' }`, cannot be measured by 4.0d, because the suite clicks
`#app-drawer button:has-text("Settings")` to reach the Settings screen in the same block: renaming
the drawer item made the suite THROW there (36 checks, exit 1). It fails CLOSED, so nothing is
excused silently -- but "every exemption is checked the same way" is a touch more than the code
does, and if that click ever moves, this exemption goes unchecked rather than red.

=================================================================================================
PLAUSIBLE, not confirmed as defects
=================================================================================================

P1 -- 4.0d is a substring test over a WHOLE SURFACE, so an exemption could in principle be
satisfied by a different element on the same surface (a drawer that gained "Notification settings"
would excuse a renamed "Settings"). I looked for a live instance and there is none: measured on the
rendered app, the drawer contains /settings/i exactly once, the Settings screen contains
"Replay the walkthrough" once and "How-to guide" once, the banner contains "GUIDE ." once, and the
expanded card contains "Got it" once. The substring trap has no fourth live instance that I could
find.

P2 -- `tour-stuck` step 1 says the line under GUIDE "says exactly what to tap, for example
*Tap Add to continue*". No banner line reads that. Measured banner lines at the four wait steps:
"Tap Meds at the bottom of the screen.", "Tap Add to create your first medication.", "Fill out the
form, then tap Add medication at the bottom.", "Now tap Home at the bottom." The phrase
"Tap Add to continue" is the EXPANDED CARD's hint. The structural claim is true and the phrase is
prefixed "for example", so this is a nit; it is also OUT OF THIS DELTA'S SCOPE -- the example
survives unchanged from `cdce3f82` and step 1 was reworded at `fdc9987`. BACKLOG, not a fix round.

P3 -- 4.0c still pools labels across the banner and the expanded card, which the first delta noted,
so nothing MECHANICAL holds a Help step to the surface it names. The copy is now right by hand
measurement (below); the hole that let it be wrong is still there.

=================================================================================================
WHAT I CHECKED AND FOUND CLEAN -- so nobody re-chases it
=================================================================================================

D1 -- FIXED, and I could not reopen it. All eight corpora exit 0 with no false alarm:
contrast-overlays 0/11 anchors read (see F3), v84-whatsnew 20, v92-layout 8 (mutant 8 unreadable),
v93-profiles 10, v94-coverage 14, v95-sheet 10, v96-figures 7, v96-ux 29 (mutant 27 unreadable).
The two corpora the first delta measured as REFUSED -- `mutants-v92-layout.sh` and
`mutants-v95-sheet.sh` -- now exit 0, including the `==3`, `>=3` and `>=1` asserts and the mutant
that edits `test/overflow-scan.mjs`. The indented stale anchor is now CAUGHT. The `(?m)^` split
reads a first-line MUTANT_DESC.
AND THE SWEEP REALLY PROCEEDS, measured end to end rather than read: a two-mutant corpus, one
anchor deliberately stale, run through `./falsify.sh test/v96-stale-figures.mjs` on a free port.
The advisory printed FIRST, above the baseline -- so it is seen before the long run, not buried.
Then: baseline 22/22 green; mutant 1 "DID NOT APPLY ... Counted as not caught"; mutant 2 caught;
final line `1 mutant(s) caught, 0 survived unexpectedly, 0 could not be measured, 1 anchor(s)
stale`, rc=1. The authoritative mechanism is intact and the pre-flight costs nothing.

D2 -- FIXED. 4.0 names `tour-blocking`, `tour-replay`, `tour-stuck` and fails on a missing one;
the id pattern takes a digit. Mutant 26 (`tour-stuck` -> `tour-stuck2`) APPLIES and is CAUGHT:
66/67, "missing: [tour-stuck] | found: [tour-replay, tour-stuck2, tour-blocking]". See F5 for the
reach that remains.

D3 -- FIXED. 4.0d maps each exemption to one surface and checks `GUIDE` against the rendered
`GUIDE .` on the banner. Mutant 27 APPLIES (both spellings, literal middot and `·` escape)
and is CAUGHT: 66/67 on 4.0d alone. Four of five exemptions falsified directly; see F6 for the
fifth.

D4 -- FIXED. 1.14 reads the hook and requires the answer. Mutant 28 (delete `view: () => state.view,`)
APPLIES and is CAUGHT: 66/67, "view is null - the instruction the step gave must be what the
button does". The old `!== false` fail-open is gone.

D5 -- FIXED, verified against the RENDERED app at all four wait steps (390x844, zero medications,
`tourDone:false`), not against the source. At every wait step the banner is
`GUIDE . N OF 10` / the instruction / `More`, `Skip guide`, `Next`; `More` replaces it with the card
`Skip guide`, `Back`, `Got it`; and `Got it` returns to the banner AT THE SAME STEP with
`More`, `Skip guide`, `Next`. So the entry's new order is true: Next is on the banner it names,
More-then-Got-it is the round trip it now describes, "Skip guide" is on both surfaces, and Settings
really carries "Replay the walkthrough" under "HOW-TO GUIDE" (one occurrence each). Zero page
errors. The claim "does the step for you where it can" also holds -- Next at step 1 lands on Meds
(1.14, green), at step 2 opens the editor, at step 3 advances without inventing a saved medication.

MUTANT HYGIENE -- all 28 mutants in `mutants-v96-ux.sh` APPLY on a clone of HEAD: no assert threw
and `index.html` changed for every one, so there is no byte-level no-op in the corpus and nothing
is being scored SURVIVED for failing to run. (A full 28-mutant behavioural sweep was already
running on ports 9981+ when I started and I left it alone, as instructed; I verified 26, 27 and 28
individually against full clones instead.)

THE GATE SUITES, ALL SIXTEEN, RUN ON THIS COMMIT against a full clone served over HTTP:
v96-stale-figures 22/22, v96-ux-gaps 67/67, v76-properties-equivalence 22/22,
v76-empty-window-render 13/13, v89-everything-free 75/75, v84-whatsnew 100/100 (BLOCK 2 and
BLOCK 3 stay closed), contrast-scan 327/327, overflow-scan 171/171, v90-chart-axes 162/162,
v92-pill-clearance 27/27, v92-text-collisions 15/15 (650 in-flow text runs), v93-profile-notifications
27/27, v94-window-coverage 35/35, v85-profile-reminders 43/43, v95-sheet-stability 29/29,
v75-no-other-patient 29/29. Every one GREEN, exit 0.

RULE 0 (product neutrality) -- CLEAN. `v75-no-other-patient` 29/29; the pronoun ratchet reads
"32 found, ratchet allows 32" and its own not-slack check passes. The one `index.html` string this
delta changed says "you", "that banner", "the guide" -- no patient, no pronoun, no dose, no
ceiling, no branch on a medication id.

RULE 0.9 -- CLEAN and unchanged by this delta. app-v96's entry is "Easier to get started" (4 words)
with 3 bullets and about 56 words of body. No mechanism, no function name, no version, no seat.

RULE 5 -- CLEAN on the changed lines. No version literal in any new assertion; nothing reads
`document.body.textContent`; the text reads are `#tour-banner` / `#tour-card` / `#app-drawer` /
`#root` `innerText`. `document.documentElement.outerHTML` is still read, but only to harvest the
HELP_TOPICS data table -- the comparison it feeds is against labels collected from the RENDERED
guide, so the circularity the corpus caught earlier has not come back. The `:has-text("More")`
selectors remain, and remain defensible: these checks are ABOUT labels.

DOCUMENTATION-ONLY COMMIT -- CONFIRMED. `435d7ac` touches exactly one file,
`claude/chemowell-app-beta.md`, +26/-0, the backtick/`-m` commit-message rule. No code rode along.
`6961380` carries the code (falsify.sh, check-anchors.py, mutants-v96-ux.sh, index.html,
v96-ux-gaps.mjs, the delta report) and its corrected message matches what the files actually do.
Nothing in `test/` or `falsify/` still references the old `tour-stuck` wording
(`test/fixtures/app-v76-base.html` carries the v76 copy and is a frozen fixture, correctly).
`APP_VERSION = 'app-v96'` and `sw.js` CACHE `chemowell-app-v96-1` still move together against
PUBLISHED.json's app-v95 / chemowell-app-v95-1 baseline.

care-tracker: not touched, not read from, not run against, and nothing proposed for porting to it.
All my probes, clones and corpora live under /tmp. `git status --porcelain` is empty: I committed
nothing, and I edited no suite, no mutant corpus, no `index.html` and no `sw.js`.

=================================================================================================
WHAT SHOULD HAPPEN, GIVEN A SHIP VERDICT
=================================================================================================
1. Ship. The patient-facing surface of this delta is one Help entry, and it is true.
2. F1 and F2 are worth the ten minutes they cost (raw-match before decode; a word boundary on the
   target regex), but they belong in the NEXT commit, not in a fourth round on this release: the
   tool cannot stop a sweep and cannot make a sweep lie -- DID NOT APPLY still decides.
3. F3, F4, F5, F6 and P1-P3 belong in BACKLOG. F5 is the one with teeth if the Help grows: harvest
   guide entries by `cat: "tour"` rather than by the id prefix.
4. A PM sign-off naming this commit is still required before the push, per hard rule 5/6. The two
   standing refusals name `cdce3f82` and `fdc9987`; this report examines `435d7ac`, which is
   strictly later than both, so it supersedes them.
