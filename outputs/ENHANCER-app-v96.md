AUDITED-COMMIT: 44f54d8e04e7b55beca92594c4654f557e7d635b
VERDICT: SHIP

# Enhancer pass — app-v96

Run before the build, on the screens it was going to change: the Meds tab, Settings → Notifications,
and the welcome guide's banner. The question this seat asks is not "is it correct" — three other
seats ask that — but **"can the caregiver do the whole job here, or does the app send them
somewhere else?"**

## Add / edit / remove symmetry on the changed screens

| Screen | Add | Edit | Remove | Verdict |
|---|---|---|---|---|
| Meds, empty | yes (this release) | n/a | n/a | complete |
| Meds, populated | yes | yes | yes | complete |
| Settings → Notifications, not asked | "Turn on notifications" | n/a | n/a | complete |
| Settings → Notifications, blocked | **was: nothing** | n/a | n/a | fixed this release |
| Guide, a step that waits for a tap | **was: no way forward** | n/a | "Skip guide" | fixed this release |

Two of the three defects this release fixes were found by exactly this question, which is the
argument for running the seat before the build rather than after.

## Read the empty states out loud

The Meds tab had none — it read as a configuration screen with nothing configured. Home's has said
"No medications yet / Add the first medication to start tracking doses, schedules, and safety
limits" since v20. The app was telling a brand-new user nothing on the one screen its own guide
sends them to at step 2 of 10.

## Can a mistake be corrected, or only abandoned?

The blocked-notifications state was the pure form of this: a dead end with a true sentence in it.
The person had made a decision — refusing the browser prompt — and the app offered no path back,
while Help described a path that exists on the other build. Now: instructions naming the real
control, a "Check again" that re-reads the answer, and a line that says so when nothing has changed.

## PROPOSED, NOT BUILT — Aaron decides. Logged as BACKLOG M54.

**1. There is no way to send yourself a test notification. (S)** Someone who has just allowed
notifications cannot find out whether they actually arrive until a dose is due — and on the web
build they only fire while the tab is open, which is the thing most likely to surprise them. One
button under the Notifications section answers it in a tap. **Recommended**, and not only for the
user: it is the control that would have turned "they show as blocked" into "I pressed it and
nothing came", which is a far better bug report from a tester.

**2. Reminders are hard to find. (S)** Celine's own smaller finding, and it holds: the Notifications
section is fourth in Settings, below Units, and nothing surfaces on Home when notifications are
blocked. A caregiver relying on reminders that cannot fire gets no signal at all. A Home line when
the state is blocked **and** at least one medication has scheduled windows would close it.
Conditional on both deliberately — a notice shown to someone with no scheduled medications is the
"notice about nothing" this repo keeps writing. **Recommended, but it changes the Home screen, so
it is Aaron's call rather than mine.**

## Is everything already on these screens worth being there?

Asked, per the v72 lesson that this seat is the one most likely to walk past what should not be
there while looking for what is missing. One hit: the Meds header's "Review, add, edit, or remove …
dose history stays intact", which is false in every clause on an empty screen. Suppressed there.
