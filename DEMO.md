# The gala demo build

A public **preview** of ChemoWell for Aaron to hand to strangers at a gala. It is a separate page,
not a mode inside the beta, and it is meant to be deleted afterwards.

**Live at:** `https://arnjnnngs.github.io/chemowell-app-beta/demo/`
**Built from:** the live `index.html`, by `node tools/build-demo.mjs`
**The live beta is not modified by any of this.**

## Why it is a separate page and not a switch

Aaron's ask (relayed 2026-12-10, confirmed by him directly 2026-12-11) was for something visitors
could explore without entering real information, for one event, without disturbing the beta — his
words: *"I'm not sure if there's a way to duplicate this just for the gala or if this is going to
mess up everything."*

A switch inside the beta would have risked exactly that. A separate page does not.

## The one thing that would have gone wrong, and why it does not

**Every GitHub Pages URL on this account shares one browser origin** — `arnjnnngs.github.io`. The
beta is at `/chemowell-app-beta/`, the demo at `/chemowell-app-beta/demo/`, and `care-tracker` at
`/care-tracker/`. Browser storage is scoped per **origin**, not per folder, so all three see the
same `localStorage`. Aaron has his own test data in it.

So a demo that merely seeded its own sample data under its own keys would still have been one bug
away from overwriting his records, and a demo in a *separate repo* would have been no safer — it
would still be the same origin.

**The demo therefore cannot reach persistent storage at all.** `tools/build-demo.mjs` injects a
module-scoped

    const localStorage = { ... }   // an in-memory Map
    const sessionStorage = { ... } // likewise

at the top of the app's single `<script type="module">`. A module-level `const` shadows the global
for every line of that module, and all ~50 of the app's storage calls are inside it. There is no
path from the demo to the real storage in either direction — not writes, and **not reads either**,
which matters just as much: a shim that fell back to real storage for an unseeded key would hand a
visitor whatever the beta left on that origin.

Because nothing is ever saved, a reload returns to the clean sample for free. That is not a feature
that had to be built; it is a consequence of the design.

## What else the build changes

| | Why |
|---|---|
| No service worker registered | The beta's worker already covers this path and is network-first for navigations, so the demo is served fresh. A second worker would only fight it over cache names on a shared origin — and the app's reload-on-controllerchange would have reloaded the page out from under whoever was holding the phone, mid-conversation, at a gala. |
| No `manifest.webmanifest` link | A throwaway preview must not be installable to someone's home screen. |
| Persistent PREVIEW banner | In the sticky header, so it is on **every** screen, not just Home. Says the data is a sample, asks them not to enter real information, says it all resets on reload, and links to the waitlist. |
| No external scripts | The app loads four Capacitor bundles from a CDN with render-blocking `<script src>`. Measured: if that CDN *fails*, the page is fine; if it *hangs* — captive portal, blackholed DNS, ordinary venue wifi — parsing never resumes and the visitor gets a **blank white page**. A web preview can never be the native app, so all four are stripped and the generator asserts the host is absent. |
| No notification permission, no notifications | Permission is granted per **origin** and persists on the visitor's device after the tab closes — the one thing the banner promises cannot happen. Both the request and the send return early. |
| Header pill reads `DEMO` | So nobody mistakes the preview for the beta they were told about. |
| `APP_VERSION` → `app-v96-demo` | A problem reported from the gala is traceable to this build rather than chased in the beta. |
| Beta date-override box hidden | A developer tool. It reads as clutter — or as breakage — to a visitor. |

## The sample

Generated **relative to `Date.now()`**, not from fixed timestamps: a preview whose newest entry is
three weeks old looks broken to someone picking up a phone.

A sample patient with five medications (two scheduled, three as-needed, one with a daily ceiling),
ten days of doses with a couple of deliberate gaps, temperature / weight / blood-pressure readings,
four logged symptoms across three types, a treatment date, two upcoming appointments and two notes.

* **Every medication id is `demo-`prefixed.** The app still carries id-keyed branches written for
  one specific person's care plan (`med.id === 'dexamethasone'`, `.id === 'tylenol'`); a `demo-` id
  matches neither. *(An earlier draft of this file cited `RESERVED_LEGACY_MED_IDS` as "the thirteen
  reserved ids". That fence was removed in app-v78 and has zero occurrences in app-v96 — checked,
  not assumed. The prefixing is still right; there is just no fence behind it.)*
* **Unit strings are the app's own enum** — `'Fahrenheit'`, `'lbs'` — not abbreviations. Seeding
  `'F'` and `'lb'` matched neither, so `dispTemp`/`dispWeight` converted every reading and Home
  showed **"36.6 °F"** and **"76.2 lbs"**: a Celsius value and a kilogram value wearing imperial
  labels. Arithmetically correct, clinically nonsense, and invisible to every structural check —
  it was caught by looking at a screenshot. `test/demo-isolation.mjs` 4b now asserts the class
  (plausible human ranges in the unit shown), not those two values.
* **Symptoms are written the way `logSymptom()` writes them** — `medId: 'symptom_<type>'` plus
  `symptomType`, because `symptomEntries()` filters on that prefix. The first version of the sample
  used `medId: 'symptom'` with a `symptomId`, a type name the app does not have (`tiredness`; the
  app calls it `fatigue`) and a numeric `severity`, which is a word and only skin reactions carry
  it. Nothing was wrong with the data in the abstract and three things were wrong on the screen:
  the **Symptoms tab read "No symptoms or reactions logged yet"** — the screen the guided tour sends
  every visitor to in step 5 — the rows appeared in **History under the raw internal name
  "symptom"**, and they were **counted as doses** in the day totals, so a day with three
  medications read "4 doses". Same lesson as the units above: a seed that bypasses the app's own
  writer has to match it field for field, and only the rendered screen proves it does. `4h` now
  asserts the screen rather than the array.

## Running it

    node tools/build-demo.mjs                      # regenerate demo/index.html
    node test/demo-isolation.mjs                   # 108 checks
    node test/v75-no-other-patient.mjs             # 37 checks; the demo is in its SHIPPED list
    for B in 1-6 7-12 13-18 19-24 25-30 31-36 37-40; do BATCH=$B python3 falsify/sweep-demo.py; done   # 40 mutants, all CAUGHT

The sweep is batched because running eighteen Chromium launches in one process OOM-killed the
worker mid-run — and a `SIGKILL` does not unwind a `finally`, so it left `demo/index.html`
**carrying a mutant** with its backup stranded beside it. Committing at that moment would have
shipped a deliberately-broken preview to the gala. The sweeper now refuses to start when a stale
backup exists, and restores by **regenerating** rather than copying a file back.

Every patch in the generator asserts **exactly one** anchor match, so when the app moves the build
**fails loudly** rather than quietly producing a half-patched demo. That is the point of generating
it instead of copying it: the thing shown to strangers cannot drift from the app being tested.

## The guided tour: removed, then written properly, because Aaron asked for it

**The demo has its own six-step tour, and it starts on its own.** Aaron asked for it by name on
2026-12-11: *"Guided tour needs to be on if it's not too much work"*.

What it replaced matters, because the first instinct was wrong twice. The app's own tour is a
**setup walkthrough**: its first card reads *"Welcome — let's set up together… this quick guide
walks you through adding your first medication"*, and steps 3 and 4 open the medication editor. So
the demo's guide was walking a stranger into typing a drug name and a dose, two inches under a
banner asking them not to enter real information. The first fix set `tourDone: true`, which
suppresses only the AUTO start — the tour was still two taps away under Settings. The second removed
the Settings button as well, and left a visitor landing on a populated Home with no orientation at
all. Neither was recorded, proposed or chosen; a PM pass found it by reading the generator.

The answer was not a flag either way. It was six steps written for a stranger holding somebody
else's phone: a look around, logging a dose, the Meds tab, Reports, Symptoms, and a close that
points at the waitlist. Nothing in it asks for a detail or opens an editor.

Two details worth keeping:

* **The tour needs no patch to start.** The app already opens it at load whenever prefs carry a
  patient name and `tourDone` is false, which the sample seeds. A patch that injected a second
  start sat here until mutant 28 proved it dead and it was deleted; the real dependency is asserted
  at build time instead, so the build fails rather than quietly shipping a preview with no guide.
* **Step 5's examples are generated from the picker's own list.** It used to read "nausea, pain or
  fever" and send the visitor to a control offering neither pain nor fever. Check `4f.17` holds the
  rendered words to the rendered control so they cannot drift apart again.

Checks `4f.10`–`4f.17` cover it: that it starts by itself, that it is the six-step demo tour rather
than the app's ten-step setup walkthrough, that every step has a way forward, that it runs to the
end and closes, that the preview banner stays visible behind it, and that no step names something
the app does not offer.

## Taking it down after the gala

    git rm -r demo/ tools/build-demo.mjs test/demo-isolation.mjs \
             falsify/mutants-demo.sh falsify/sweep-demo.py DEMO.md
    # then remove these three references, or the gate will fail looking for files that are gone:
    #   release_check.sh   -- 'test/demo-isolation.mjs' in the suite loop, and 'demo
    #                         tools/build-demo.mjs' in RULE5_PATHS
    #   test/v75-no-other-patient.mjs -- 'demo/index.html' in SHIPPED, and section 1b
    git commit && git push

Nothing else is affected. The beta does not know the demo exists, and `index.html`, `sw.js` and
`manifest.webmanifest` were never touched by any of this — verified, not assumed:
`git diff --name-only 4dc4a70..HEAD -- index.html sw.js manifest.webmanifest` is empty.

**Removing only `demo/` is not enough**, which is exactly the sort of thing nobody reconstructs from
commit history six months later: the suite and the two ratchet entries would then fail looking for a
file that no longer exists. The list above is the whole teardown.


## What the independent audit found

The Zero Day Auditor returned **SHIP** on the isolation claim, having attacked it across five
storage surfaces at once — localStorage, sessionStorage, cookies, IndexedDB and the Cache API — on
one shared origin, with the beta's service worker *active and controlling*, which is the state on
Aaron's own phone. It drove a completed dose log and then called the app's real `eraseAllAppData()`
through the test hook. Every surface came back unchanged.

It also found four defects **in the guards rather than in the artifact**, all now fixed:

| | What was wrong |
|---|---|
| F1 | The suite's only check on the write path under interaction was **vacuous**. Tapping "8 mg" raises a gap sheet whose button reads "Log 8 mg now" — the label loop matched that, `break`-ed, and never reached the `Confirm` behind it. So it compared two snapshots either side of a no-op. It now clicks through to completion and requires the demo's own entry count to move. |
| F2 | `test/v75-no-other-patient.mjs` — the product-neutrality ratchet `release_check.sh` runs so a release cannot skip Rule 0 — did not list `demo/index.html`. The most exposed file in the repo, the only one handed to a stranger in person, was outside the guard. Added, and falsified by planting the owner's name and watching it go red. *(The auditor predicted adding it would fail the "no hardcoded dose" check because the sample has doses. It does not — but **not because the sample passed inspection**. That regex needs a drug name from a six-name list, then 3–5 digits, then mg/ml, with no comma or newline between, so it never looked at the sample's doses at all. The real guard is the parsed check below — which reads medication **ids**, not doses. Reframing the risk onto id-keyed behaviour is deliberate (that is Rule 0 shape 4, "the big one"), but it means the demo still has no working dose-or-ceiling guard: a `name: 'Tylenol'` with `ceilingMax: 2500` in the sample would pass today. The sample is clean; the risk is the next person making the preview look richer.)* |
| F3 | Check 4.10 could not fail: half of it was `'' === ''`, and the other half searched the page source for `-demo`, which the seed's own key prefix `chemowell-app-p-demo1-` already contains. It now reads the version off the screen. |
| F4 | A visitor could be prompted for, and grant, **notification permission** — which is per-origin and persists after the tab closes. Both the request and the send are now gated off. |

Two smaller ones: the banner said "nothing here is saved" while `Download CSV` does write a file,
so it now says **"nothing you enter is kept"**; and the sample used the British *Diarrhoea* where
the app uses *Diarrhea* in all five of its own occurrences.

**The exemption worth saying out loud: nobody has opened this page on a real iPhone.** This sandbox
has Chromium only. Module-scope `const` shadowing is spec behaviour rather than a vendor feature,
and iOS Safari has had ES modules since 10.3 — but that is reasoning, not a measurement, and the
gala will be held on real phones.

**One pre-existing hazard the audit surfaced, which this release does not cause and does not fix:**
`sw.js`'s `activate` handler deletes *every* Cache Storage bucket on `arnjnnngs.github.io` whose key
is not its own. That is the one genuinely destructive cross-app mechanism on that shared origin.
Nothing here triggers it; it is written down because it exists.


## The delta audit, and the banner sentence that was wrong twice

A second, independent pass over the fixes returned **SHIP** and found eleven more things. The ones
worth reading:

**The hardening I added made one failure case worse.** `sweep-demo.py` deleted its backup
*unconditionally*, so when the generator failed — the ordinary case the moment an app change breaks
a patch anchor, which is exactly what the generator is built to do loudly — all three guards came
off at once: the mutant stayed on disk, the backup was gone, and it exited **0**. The next run then
had no backup to refuse on and *certified the mutant as the baseline*. It now regenerates, falls
back to the backup if that does not reproduce the pre-sweep file, keeps the backup when it cannot
recover, and exits non-zero on a dirty tree. Falsified by breaking the generator mid-sweep: it
recovers the pre-sweep build byte-for-byte.

**The banner has now been wrong twice.** *"nothing here is saved"* was false because Download CSV
writes a file. *"nothing you enter is kept"* was **more** false — the export keeps precisely what
the visitor entered, proven on the downloaded bytes, 52 rows including the dose logged seconds
earlier. It now reads **"it all resets when you reload"**, which is true whether or not they
export, and more useful to them than either. The check that guards it had been *widened* to accept
the old wording, so the fix could have been silently reverted with every gate green; it is pinned
now, with a mutant that tries the revert.

**The dose-and-ceiling guard is near-decorative, and for the demo it was the only one.** That regex
needs a drug name from a six-name list, then 3–5 digits, then mg/ml, with no comma or newline
between — so `name: 'Tylenol', … ceilingMax: 2500`, the exact historical leak in the exact shape the
sample is written in, sails straight through. The real risk is Rule 0 shape 4 (behaviour keyed to a
medication id), so the demo's sample is now **parsed** rather than pattern-matched: every seeded id
must be `demo-`prefixed and none may be an id the app branches on. Falsified by pasting `zofran` in.

**"It cannot drift from the app" was reasoning, not a gate.** Nothing rebuilt the demo and compared.
Proven driftable: bump the app's version, leave the demo alone, and every suite stayed green while
the demo served the old build — which matters because the safety gates live in the generator, so a
stale demo is a demo whose safety fixes are however many releases old. Check 4e now rebuilds and
diffs, and fails when the demo is stale.

**A second notification door.** `retryNotifPermission()` had no gate and was inert *only* because
the CDN bundles were stripped — so one patch's safety silently depended on another's. Gated
directly, with its own mutant.

Also: two checks printed their failure text on success, and one printed *"permission was still not
requested"* on the run where permission **was** requested — a log contradicting its own verdict, on
a project whose record is these logs. And the corpus grew to 20, with three anchors re-pinned after
my own edits moved them; one of those was correctly reported **DID NOT APPLY** rather than
SURVIVED, which is the distinction that once cost an hour of rewriting a correct check.

**Still open and deliberately not fixed:** `4d.4` passes whether or not the send gate is there,
because nothing in a two-second session fires a reminder — two auditors tried. It is labelled a
smoke check rather than counted as proof; the send gate is actually held by `4d.2`.
