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
| Persistent PREVIEW banner | In the sticky header, so it is on **every** screen, not just Home. Says the data is a sample, asks them not to enter real information, says nothing is saved, and links to the waitlist. |
| Header pill reads `DEMO` | So nobody mistakes the preview for the beta they were told about. |
| `APP_VERSION` → `app-v96-demo` | A problem reported from the gala is traceable to this build rather than chased in the beta. |
| Beta date-override box hidden | A developer tool. It reads as clutter — or as breakage — to a visitor. |

## The sample

Generated **relative to `Date.now()`**, not from fixed timestamps: a preview whose newest entry is
three weeks old looks broken to someone picking up a phone.

A sample patient with five medications (two scheduled, three as-needed, one with a daily ceiling),
ten days of doses with a couple of deliberate gaps, temperature / weight / blood-pressure readings,
two symptoms, a treatment date, two upcoming appointments and two notes.

Two things about it are deliberate and easy to undo by accident:

* **Every medication id is `demo-`prefixed.** The thirteen ids in `RESERVED_LEGACY_MED_IDS` pull in
  behaviour written for one specific person's care plan. This page is shown to strangers.
* **Unit strings are the app's own enum** — `'Fahrenheit'`, `'lbs'` — not abbreviations. Seeding
  `'F'` and `'lb'` matched neither, so `dispTemp`/`dispWeight` converted every reading and Home
  showed **"36.6 °F"** and **"76.2 lbs"**: a Celsius value and a kilogram value wearing imperial
  labels. Arithmetically correct, clinically nonsense, and invisible to every structural check —
  it was caught by looking at a screenshot. `test/demo-isolation.mjs` 4b now asserts the class
  (plausible human ranges in the unit shown), not those two values.

## Running it

    node tools/build-demo.mjs                      # regenerate demo/index.html
    node test/demo-isolation.mjs                   # 38 checks
    python3 falsify/sweep-demo.py                  # 14 mutants, all must be CAUGHT

Every patch in the generator asserts **exactly one** anchor match, so when the app moves the build
**fails loudly** rather than quietly producing a half-patched demo. That is the point of generating
it instead of copying it: the thing shown to strangers cannot drift from the app being tested.

## Taking it down after the gala

    git rm -r demo/ && git commit && git push

Nothing else is affected. The beta does not know the demo exists.
