AUDITED-COMMIT: 6dd615619954ca28bc7b0bb847b8d1bb727813e5
VERDICT: SHIP

Zero Day Auditor — DELTA pass over `f27883b..HEAD` (one commit, `6dd6156`). Read-only: nothing in
`/home/user/chemowell-app-beta` was edited, committed or pushed; `git status` is clean and
`demo/index.html` is still `de17508dd11bd3370124f029811649db`, which is byte-identical to what
`node tools/build-demo.mjs` produces from the committed `index.html`. **All mutation work was done
in two throwaway copies** (`…/scratchpad/work`, `…/scratchpad/work2`) so nothing raced the builder,
which is how the previous audit was corrupted.

## What I ran

| Command | Result |
|---|---|
| `node tools/build-demo.mjs` (scratch) | idempotent; `de17508d…` in and out — the committed demo IS the clean build |
| `node test/demo-isolation.mjs` | **46/46** |
| `node test/v75-no-other-patient.mjs` | **32/32** |
| anchor audit of all 18 mutants (`…/scratchpad/anchors.py`) | every `p` appears **exactly once**; every one changes the file |
| mutants 4, 10, 15, 16, 17, 18 driven individually | see below |
| three mutants of my own | one broke a fix, two did not |
| `BATCH=4-4 python3 falsify/sweep-demo.py` with a deliberately broken generator | **left a mutant on disk and exited 0** |
| CSV export, asserted on downloaded BYTES | 2,079 bytes, 52 rows, contains the dose I had just logged |

I also instrumented the scratch copy's `ok()` to print `detail` on success as well as failure, which
is how the questions about "which branch did 4d.3 take" and "does the count really move" are
answered with the suite's own numbers rather than by reading it.

## F1–F6: what is genuinely closed and what only looks closed

**F1 — GENUINELY CLOSED, and I proved the exact case that used to be invisible.** 2.2 reports
`today count 6 -> 7 after 2 click(s)`: the dose is really logged and the loop really needs two
clicks (the gap sheet, then `Confirm`), which is the bug. The regex `/TODAY[\s\S]{0,40}?(\d+)/i` is
loose, but it fails SAFE — if it ever latched onto a date instead of the count the number would
stop moving and 2.2 would go red, not quietly green.

Then the test the previous auditor asked for. I built a shim that writes through to the real
`localStorage` **only after the first `pointerdown`**, reaching real storage through
`Object.getOwnPropertyDescriptor(window, 'local' + 'Storage').get.call(window)` so that no literal
`window.localStorage` string exists anywhere in the file:

```
ok    1.3 NOT ONE real key changed after opening the demo — before 6 keys, after 6
ok    3.4 real storage is STILL empty on this fresh context
ok    5.1 … via window.localStorage   (and globalThis./self., and all three sessionStorage forms)
FAIL  2.1 a visitor logging a dose in the demo writes nothing to real storage
46 checks: 45 passed, 1 failed
```

**2.1 is the only check in the suite that can see it.** Before this commit it could not. That is the
fix working, exactly as specified.

*Falsified first, as required:* my first attempt at this mutant SURVIVED 46/46 and I nearly wrote it
up as a hole. It was my bug — in Chromium the `localStorage` getter is an **own** property of
`window`, not on `Window.prototype`, so my reach threw inside its own `try` and the mutant was a
no-op. Measured with `…/scratchpad/desc.mjs`: `{onProto:false, onWin:true}`.

**F2 — PARTIALLY CLOSED. The file is in the list; the list does less than the commit message says.**
`demo/index.html` is genuinely read (`test/v75-no-other-patient.mjs:43-45`) and cannot be silently
skipped — I moved the file away and `every shipped file was found` went red. Planting works too:
`name: 'Brandi (Demo)'` and `sub: 'Follow her care team'` in the sample →
`FAIL no owner name in demo/index.html` and `FAIL no gendered pronoun … | Follow her care team`.

But **only 3 of that suite's 32 checks look at the demo at all.** The rule-table lift (`:124`), the
whole section-4 ratchet (`:206`) and the pronoun ratchet (`:318`) are hardcoded to
`files.find(f => f.name === 'index.html')`. So Rule 0 shapes 1 and 2 now cover the demo, shape 3
covers it on paper only (next finding), and **shape 4 — behaviour keyed to one person's
prescription, the one Rule 0 calls "the big one" — never reads the demo.**

**Who was right about the comma: the builder, on the mechanism and the outcome. Nobody was right
about what it means.** See D2 — this is my main finding.

**F3 — THE CHECK IS CLOSED; THE CORPUS DOES NOT SHOW IT.** 4.10 now reads the screen and reports
`About line read: "ChemoWell app-v96-demo "`. I made it fail: drop the version patch **and** keep
the seeded seen-version in step, so no What's New modal intervenes →
`FAIL 4.10 … — About line read: "ChemoWell app-v96 "`. Proven falsifiable. But see D6: mutant 18,
the corpus entry written for this, never reaches 4.10.

**F4 — CLOSED, with one gate behavioural and one not.** Both source gates are present
(`demo/index.html:13553`, `:13628`). Mutant 16 (`if (false) return false`) → **4d.1 AND 4d.3 both
fail**, so the behavioural check is real, and the instrumented pass line says which branch it
takes: `control was tapped and permission was still not requested`. The control exists, is found,
is tapped. Not vacuous. Mutant 17, though, is caught by 4d.2 only — see D5.

**F5 — NOT CLOSED.** See D4. The reword moved the sentence *closer* to the one thing that is false.

**F6 — CLOSED.** `Diarrhoea`: 0 in `demo/index.html`, 0 in `tools/build-demo.mjs`, 0 in the corpus.
`Diarrhea`: 6 in the demo. Mutant 14's re-anchor is correct and unique.

## FINDINGS

### D1 — SERIOUS — the hardened sweep's recovery path is strictly WORSE in its failure case: it
### deletes the backup even when regeneration failed, strands the mutant, and exits 0
`falsify/sweep-demo.py:91-100`. The old code was `shutil.copy2(backup, TARGET); os.remove(backup)`
— a restore that essentially cannot fail. The new code regenerates, and then unlinks the backup
**unconditionally** (`:96-97`), outside any `if restored_clean`. So when the generator fails — which
is the ordinary case the moment an app change breaks a patch anchor, the exact event the generator
is designed to fail loudly on — all three guards come off at once.

Reproduction, in `…/scratchpad/work2`, with one assert in `tools/build-demo.mjs` replaced by a
`throw` to stand in for a broken anchor:

```
$ BATCH=4-4 python3 falsify/sweep-demo.py
  demo/index.html regenerated  !! AND IT DOES NOT MATCH THE PRE-SWEEP BUILD
     Inspect it before committing. Do not trust this tree.
mutants: 1   caught: 1   survived: 0   did not apply: 0
$ echo $?                                    -> 0
$ grep -c "false ? h('div', { 'data-demo-banner'" demo/index.html   -> 1      # MUTANT 4 STILL THERE
$ ls demo/                                   -> index.html          # THE BACKUP IS GONE
```

The mutant left on disk is **mutant 4, "the preview banner is gone"** — a deliberately-broken
preview, which is the precise scenario the commit message says this hardening exists to prevent.
Then the second-order effect, because guard 1 is now disarmed:

```
$ BATCH=99-99 python3 falsify/sweep-demo.py    # no backup exists, so it does not refuse
  demo/index.html regenerated                  # no mismatch warning: `orig` IS the mutant now
mutants: 0   caught: 0   survived: 0   did not apply: 0     -> exit 0
$ grep -c "data-demo-banner" demo/index.html   -> 1   (was 2 in the clean build)
```

The second run **certifies the mutant as the baseline**. Fix, three lines: unlink the backup only
when `restored_clean`, fall back to copying it back when regeneration fails, and make the process
exit non-zero on a dirty tree — `sys.exit(1 if survived or noapply else 0)` (`:107`) currently
cannot see this at all. *Why this is SERIOUS and not a BLOCKER:* the sweeper is not shipped, the
committed artifact is verified clean, the failure prints `!! REGENERATION FAILED`, and
`release_check.sh:987` runs `demo-isolation` on every release, which fails on most mutants. There
are two nets behind it. But it is a guard that reports success over a broken file, and that class of
thing is what this whole commit is about.

### D2 — SERIOUS — "no hardcoded dose or ceiling" is near-decorative, and for `demo/index.html` it
### is the ONLY dose-or-ceiling guard there is
`test/v75-no-other-patient.mjs:97-102`. The builder tested instead of assuming, got the right
answer, and recorded the wrong conclusion: *"No allowance was needed, so none was added."* That
reads as *the check looked at the sample's doses and passed them*. It did not look at them.

`\b(tylenol|acetaminophen|…)\b[^,;\n]{0,40}?\b(\d{3,5})\s*(mg|ml)\b` requires a drug name from a
six-name list, then **three to five digits**, then `mg`/`ml`, with **no comma, semicolon or newline
in between**. Measured on the demo, in `…/scratchpad/work`:

| Plant | Suite |
|---|---|
| `name: 'Tylenol', … ceilingMax: 2500, ceilingUnit: 'mg'` — the historical leak, in the shape the sample is already written in | **32/32 PASS** |
| `name: 'Morphine', doses: [{ label: '15 mg' }, { label: '30 mg' }]` | **32/32 PASS** |
| `sub: 'Tylenol up to 4000 mg a day'` — name and dose in one comma-free span | FAIL (`Tylenol up to 4000 mg`) |

Only the third shape fires, and it is the shape a leak is least likely to take. The same hole is
open on `index.html`, where the object-walk and the 0/0/0 ratchet are the real guards and neither
covers free-standing code:

```
index.html + const TYLENOL_DAILY_CEILING_MG = 2500;
            + const MORPHINE_RESCUE = { name: 'Morphine', maxMg: 30 };
  -> 32/32 checks passed
```

(`\b` after `tylenol` cannot match before `_`, and `30` is two digits.) So the real leaks it would
miss in `index.html`: any dose under 100 mg; any drug outside those six (dexamethasone, zofran,
protonix, iron, senokot, compazine, buspirone, paroxetine, imodium, lidocaine are all unlisted); any
value separated from the name by a comma or a line break; and any `UNDERSCORE_JOINED` constant.
For the demo this matters more than for the app, because the demo has no object-walk and no ratchet
behind it — and the demo's sample is precisely where a future builder would paste a real care plan
to make the preview look richer. The sample's own `ceilingMax: 3000` passes by accident of regex
shape, not by design. Recommend: walk the demo's seeded `meds` array the way section 3 already
walks `LEGACY_MED_RULES`, rather than widening the regex, which has now lost this race four times.

### D3 — MINOR, but it leaves the F5 fix with nothing holding it — check 4.4 was WIDENED to accept
### the exact wording the Voice ruled false
`test/demo-isolation.mjs:219-221`. Before: `/not? saved|nothing here is saved/i`. After:
`/nothing you enter is kept|nothing (here )?is saved/i` — the old sentence is still accepted.
Reverting the banner to it leaves the suite **46/46 green**:

```
ok  4.4 it promises that what a visitor enters is not kept
    — "PREVIEW\nSample data. Please don’t enter real information — nothing here is saved.\n…"
```

No mutant pins the new sentence either: mutant 5 replaces the whole string with
`'Have a look around.'`, which 4.2/4.3/4.4 all catch for other reasons. So a copy fix made because
the copy was untrue can be silently reverted with every gate green. Pin the new wording and add a
mutant that restores the old one. (Relatedly, 5.3's label still quotes the retired sentence:
`so the banner's "nothing is saved" is literally true`.)

### D4 — MINOR — F5 is not closed. The reword moved the claim closer to the thing that is false
`demo/index.html:5314`. "nothing here is saved" was a claim about the page's storage, which is true.
**"nothing you enter is kept" is a claim about the visitor's input, which is the one thing the CSV
export does keep.** Asserted on the downloaded bytes, not the screen
(`…/scratchpad/csvprobe.mjs`): log the 8 mg dose through to `Confirm`, then Account → Download CSV →

```
FILENAME: chemowell-sample-patient--demo--2026-12-11.csv   BYTES: 2079   rows: 52
Ondansetron rows:
  2026-12-02,11:05 AM,Ondansetron,8 mg,
  …
  2026-12-11,4:51 AM,Ondansetron,8 mg,     <-- the dose I entered in this session
```

That row is what the visitor entered, written to a file that outlives the tab. `navigator.share`
(6 occurrences) is the same class on an iPhone, and it is the route that actually reaches Files
there. `DEMO.md:51` now repeats the claim — *"says nothing a visitor enters is kept"*. Sample data
and an explicitly-initiated tap, so MINOR — but the Voice's first question is whether it is true,
and the answer is still no. Either gate `downloadCSV`/share in `DEMO_MODE` (one more patch 6-series
line) or write a sentence that is true, e.g. *"nothing you enter is saved to this app"*.

### D5 — MINOR — 4d.4 is vacuous with respect to the only mutant that targets it
Mutant 17 (`sendNotif`'s gate removed):

```
ok    4d.1   FAIL  4d.2   ok    4d.3   ok    4d.4
46 checks: 45 passed, 1 failed
```

4d.2 — an exact source-string match — is the only thing holding that gate. `4d.4 and the demo
constructed no notifications during the session` passes whether the gate is there or not, because
nothing in a 2-second demo session fires a reminder; that is the same dead end the previous audit
hit when it could not make one fire. The commit message's *"4d.1 to 4d.4 now assert both gates, in
the source and behaviourally"* is half true: the request gate is asserted behaviourally (D-proven
above), the send gate is not. Not worth building a reminder-firing harness for — but say so rather
than counting it.

### D6 — MINOR — mutants 10 and 18 are scored CAUGHT by a click timeout, not by any check
Both drop the demo into a What's New modal, which intercepts pointer events, so the suite dies in
section 2 before it reaches anything the mutant is about:

```
mutant 18:  FAIL  the suite threw: locator.click: Timeout 30000ms exceeded.
            7 checks: 6 passed, 1 failed
mutant 10:  <ul>…</ul> from <div … data-whatsnew-modal="true"> subtree intercepts pointer events
```

Non-zero exit, so the sweep's `18/18 caught` is not a lie — but **no check names the defect, 4.10
never runs, and the corpus therefore does not demonstrate that F3's fix can fail.** It took a
two-part mutant of mine to show that (above). Two cheap repairs: add `4.0 the What's New modal is
not showing` before section 2, and add the two-part version mutant as 19, so 4.10 has a mutant of
its own. Each of mutants 10/18 also costs the sweep 30s of Playwright retries.

### D7 — MINOR — two checks print their failure text on success, and one prints the opposite of
### what happened on failure
`4c.3` passes while printing `rendered but no banner`. `4d.3`, when it correctly fails under mutant
16, prints `— control was tapped and permission was still not requested` — permission *was*
requested; that is why it failed. The detail strings are built from `navOk`/`tapped` rather than
from the outcome. On a project whose record is these logs, a line that contradicts its own verdict
is a trap for the next session.

### D8 — MINOR, pre-existing, newly load-bearing — nothing checks that `demo/index.html` is a
### CURRENT build of `index.html`
`release_check.sh` lists `demo` and `tools/build-demo.mjs` in `RULE5_PATHS:255` and runs both suites
(`:987`, `:1035`), but **never runs the generator and never compares.** Neither suite does either
(`demo-isolation.mjs:26` only checks the file exists). Proven: bump `index.html` to `app-v97`, leave
the demo alone → `32/32 checks passed`, and the demo still serves `app-v96-demo`. So
`DEMO.md:96`'s *"the thing shown to strangers cannot drift from the app"* is reasoning, not a gate —
and the F4 gates live in the generator, so an un-regenerated demo is a demo whose fixes are months
old. One line in `release_check.sh`: rebuild into a temp file and diff.

### D9 — MINOR — this commit corrected one comment describing a guard that does not exist, and
### created another
`demo/index.html:12-16` still reads *"If blocked or offline, window.Capacitor stays undefined and
every call site already guards for that"* — sitting immediately above four comments where the four
`<script src>` tags used to be. There is nothing left to be blocked. Also `DEMO.md:86`:
`BATCH=1-5 python3 falsify/sweep-demo.py   # 18 mutants, all must be CAUGHT` sweeps five of
eighteen and prints `mutants: 5   caught: 5   survived: 0`, which reads as a clean corpus. Give the
documented command all four batches.

### D10 — MINOR — a typo in `BATCH` strands a backup and tells the next run a lie
`falsify/sweep-demo.py:57` writes the backup; `:62-67` parses `BATCH` with bare `int()`. `BATCH=abc`
or `BATCH=5-` raises before the `try`, so the `finally` never runs, the backup is left behind, and
the next run exits 2 saying *"demo/index.html may still carry a mutant"* when nothing was ever
mutated. Parse before writing the backup. (`shutil` at `:13` is now unused.)

### D11 — MINOR — one notification path is still ungated, and is inert only because of a DIFFERENT patch
`retryNotifPermission()` (`demo/index.html:14442`) carries no `DEMO_MODE` gate and calls
`ln.requestPermissions()`; it is the handler for the *other* "Turn on notifications" control
(`:10484`). It cannot fire today only because patch 6c stripped the Capacitor bundles, so
`lnPlugin()` returns null. Patch 6d's safety therefore depends on patch 6c, and nothing records
that. If anyone ever re-adds a bundle, or bundles arrive another way, the door reopens with 4d.1-4d.4
all green — none of them touches this function. One more line in 6d, and say so in the comment.

## Item 8 — did the fixes break anything that previously worked?
Nothing functional. The CDN removal changes no browser behaviour: `isNativeApp()`
(`demo/index.html:297`) needs `Capacitor.isNativePlatform()` to be **true**, which it never is in a
browser, and the suite previously stubbed those four URLs with an empty body anyway, so Capacitor
was undefined in the old runs too. `window.synapse` is still shimmed. Mutant 15 proves the removal
is defended both in source (4c.1/4c.2) and behaviourally — 4c.3 reproduces the blank page exactly
(`navigation never completed — this is the blank-page failure`). The regressions are all in the
guards: 4.4 widened (D3) and the 4d.4/mutant-18 dead ends (D5, D6).

## Item 9 — the corpus at 18
All 18 `p` anchors appear **exactly once** in the current `demo/index.html`, and all 18 produce a
file different from the clean build — no stale anchor, no textual no-op, nothing that could score
SURVIVED or DID NOT APPLY misleadingly. Mutants 5 and 14 are correctly re-anchored (5 to
`nothing you enter is kept`, 14 to `Diarrhea`). I drove 4, 10, 15, 16, 17 and 18 individually: 15,
16 and 17 are caught by named checks; 4 by the sweep; 10 and 18 only by a crash (D6). I did **not**
drive 1, 2, 3, 6, 7, 8, 9, 11, 12, 13 or 14 — the baseline audit covered that part of the corpus and
eighteen Chromium launches is what OOM-killed the builder's own run.

## Item 10 — the shared-origin cache hazard
`sw.js` is **not in this diff** (`git diff --name-only f27883b..HEAD` has no `sw.js`), so the
`activate` handler at `sw.js:19-21` that deletes every non-matching Cache Storage bucket on
`arnjnnngs.github.io` is untouched. The delta does not make it worse: the generator still asserts
`navigator.serviceWorker.register` is absent, the demo adds no `caches.*`, no `indexedDB`, no
`document.cookie` and no `navigator.storage` (all 0 occurrences), and it now makes **zero** external
requests. The only change to the shared origin is that the document the beta's worker
opportunistically caches is 1,736 bytes smaller.

## What I could not check, and why
1. **A real iPhone.** Chromium only here. Unchanged exemption, and still Aaron's. The delta adds a
   reason to care: `navigator.share` is the iOS route for the CSV in D4, and I could only exercise
   the `<a download>` route.
2. **Whether a reminder notification can fire at all**, which is what makes 4d.4 undecidable (D5).
   Two configurations produced none for the previous auditor; I did not spend a third.
3. **11 of the 18 mutants** (above), and the full 18-mutant sweep in one process — the thing that
   OOM-killed the builder. I verified every anchor statically instead.
4. **The real `arnjnnngs.github.io` origin.** Local two-path replica on one origin, as before.
   Nothing was pointed at `care-tracker`.

## Why SHIP
The artifact is sound and the one property that matters held: the committed `demo/index.html` is the
deterministic build, 46/46 and 32/32 green, and the write-through mutant the previous audit asked
for is now caught — by 2.1 and by nothing else, which is precisely the hole F1 named. F1, F3, F4 and
F6 are genuinely closed. F2 is closed as to the file being in the list and open as to what the list
checks (D2). F5 is not closed (D4) and is now unguarded (D3). D1 is the one I would fix before
anybody runs the sweeper again: it reports success over a broken preview, and the only reason it is
not a BLOCKER is that `release_check.sh` runs `demo-isolation` and would catch most mutants on the
way out. Nothing I found puts a visitor's data, or Aaron's, at risk at the gala.

Conditions: fix D1 before the next sweep; pin the banner wording (D3) and either gate the export or
reword the banner (D4); and when the next app release regenerates this demo, remember that for the
demo file the dose-and-ceiling guard is the regex in D2 and nothing else.
