AUDITED-COMMIT: d18ee1a38b711838aaf1ce7b2adee7d29d906578
VERDICT: SHIP

# Designer pass — app-v96

Chromium at **320, 360 and 390** wide, deviceScaleFactor 2, on every surface this release changes.
Twelve screenshots. Measurements, not impressions: every control on each changed surface was read
for height against the 44px floor, for position against the viewport edges, for `scrollWidth`
against `clientWidth` (clipped text), and the document was checked for horizontal scroll.

## Surfaces walked

| Surface | State | Widths |
|---|---|---|
| Guide banner | step 2 of 10, the step reported as stalling | 320 / 360 / 390 |
| Meds tab | zero medications | 320 / 360 / 390 |
| Settings → Notifications | permission denied, before the recheck | 320 / 360 / 390 |
| Settings → Notifications | permission denied, after the recheck | 320 / 360 / 390 |

## Numeric result

No control under 44px. Nothing outside the viewport at any width. No clipped text. No horizontal
page scroll. No console errors from the app (`net::ERR_FAILED` entries are this harness aborting
external font/CDN requests on purpose; the first version of this pass reported those as findings,
which would have been a finding about the test rig).

## THREE FINDINGS, AND EVERY ONE CAME FROM LOOKING RATHER THAN MEASURING

The numbers above were all green on the first build. These three were not visible in any of them.

**1. Two solid-orange Add buttons, an inch apart, doing the same job.** The new empty state put
"+ Add your first medication" directly below the existing corner "+ Add". Both primary-filled, both
opening the same editor. On the one screen in the app whose entire purpose is to make a single next
action obvious.

**2. The header described a screen that was not there.** "Review, add, edit, or remove the active
medication list. Configuration is stored on this device; dose history stays intact." On an empty
screen every clause is false — nothing to review, edit or remove, and no dose history to stay
intact. This is the v72 audit's "a notice printed over nothing", which `index.html` already carries
twice as a comment. I wrote a third instance of it while fixing something else.

**3. "Check again" was styled identically to "Replay the walkthrough" directly beneath it.** This is
**the v24 Designer's finding about this exact card**, made about its sibling button, reproduced
word for word. That finding's conclusion was that the control fixing a functional gap must not look
like the optional one below it.

## What changed as a result

On an empty Meds screen the corner Add and the descriptive paragraph are both suppressed, and the
guide's `data-tour="meds-add"` hook **moves onto the empty state's button** rather than disappearing
with the corner one. Step 3 of the guide therefore highlights the full-width control instead of a
12.5px corner button — better for exactly the person that step exists for. "Check again" takes the
app's solid-fill primary treatment.

**The regression that fix risks is mutant 17**: remove the corner button without moving the hook and
step 3 highlights nothing for every first-time user, since a new phone always reaches that screen
empty. Check 1.12b drives the real new-user path and requires a highlight target.

## Deliberately exempt

Chromium only. **No iPhone and nothing on a real phone** — this sandbox cannot reproduce iOS
rendering. Specifically unverified: the padlock-icon wording in the blocked-notifications copy on
iOS Safari, where web notifications additionally require the app to be installed to the Home
Screen. Worth one look on a real iPhone before this copy is relied on.


---

## SECOND PASS, after the audit's fixes — re-run on the build that is actually shipping

The pass above was run before the independent audit, which returned DO NOT SHIP and changed the
UI materially: the guide banner's controls, the words of step 5, the Meds screen's header, and the
"More" button's accessible name. **A Designer sign-off on a build that is not the one shipping is
an artefact that exists without having checked anything**, which is the shape this project keeps
being caught by, so the whole pass was run again on the current head.

The gate does not require this — it checks that a DESIGN report for the version exists and is not
empty, and the "must be current" rule applies to the AUDIT and PM stages. It was re-run anyway,
because the question the seat exists to answer is about the screens that ship.

### Surfaces walked this time

| Surface | State | Widths |
|---|---|---|
| Guide banner | step 2, waiting for a tap | 320 / 360 / 390 |
| **Guide step 5** | **a medication was added** | 320 / 360 / 390 |
| **Guide step 5** | **nothing was added — the sentence the audit blocked over** | 320 / 360 / 390 |
| Meds tab | zero medications | 320 / 360 / 390 |
| **Meds tab** | **everything archived — the state finding 11 changed** | 320 / 360 / 390 |
| Settings → Notifications | denied, before the recheck | 320 / 360 / 390 |
| Settings → Notifications | denied, after the recheck | 320 / 360 / 390 |

### Result

No control under 44px. Nothing outside the viewport at any width. No clipped text. No horizontal
page scroll. No console errors from the app.

### The one that mattered, read rather than measured

Step 5, at 320px, with nothing added, now reads:

> GUIDE · 5 OF 10 — **Now tap Home at the bottom.**

and expanded:

> **That's the Meds tab** — You can add medications there whenever you're ready, the Add button is
> always on that screen. Now tap Home to see your daily view.

With a medication genuinely saved, the same step reads:

> **Nice work!** — Your first medication is in, add the rest the same way any time. Now tap Home
> to see your daily view.

Both true. The congratulation is gone from the path that did not earn it and kept on the path that
did — which is the half that matters, because a conditional that never fires would satisfy every
check about what the guide must not say while quietly removing a sentence people should see.

### Still deliberately exempt

Chromium only. No iPhone, nothing on a real phone. The padlock-icon wording in the blocked-
notifications copy remains unverified on iOS Safari, where web notifications additionally require
the app to be installed to the Home Screen.
