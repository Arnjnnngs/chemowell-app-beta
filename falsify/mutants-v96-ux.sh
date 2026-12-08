# Mutants for test/v96-ux-gaps.mjs — app-v96, the three gaps Celine's walkthrough found.
#
# Run: FALSIFY_PORT=9601 ./falsify.sh test/v96-ux-gaps.mjs falsify/mutants-v96-ux.sh
#
# Mutants 1, 4 and 7 restore the three reported defects exactly. If any of them survives, this
# suite is not testing the thing it was written for.
#
# Mutants 5, 6 and 9 are the opposite direction, and they matter more than they look: every one of
# them is what a careless fix to the SAME line produces. An empty state shown while the form is
# open, or shown over a screen that already has content, or a "Check again" offered before the
# browser has been asked anything, would each pass a suite that only asked "is the new thing
# there?" — and app-v95's corpus caught exactly that shape twice.
#
# Mutants 11 and 12 break the two findings that did NOT reproduce. They exist because asserting
# something is fine is worthless if the assertion cannot fail: if these survive, checks 4.1 and 4.4
# are decoration and my report to Celine rested on nothing.
#
# ANCHOR ON THE SMALLEST DECIDING TEXT, never on a block with prose in it. Three mutants in the
# last two releases went stale because a comment above the anchor was edited, and falsify.sh counts
# a stale anchor as "not caught" precisely so that cannot pass quietly.

MUTANT_DESC_1="the guide's forward button is gone -- Celine's reported defect, restored"
mutant_1() {
  python3 - <<'MUT'
import io
p='index.html'; s=io.open(p,encoding='utf-8').read()
old = """          stepWaits ? h('button', { onClick: tourNext, 'data-tour-next': 'true', style: { flexShrink: '0', minHeight: '44px', padding: '0 18px', borderRadius: '11px', background: 'linear-gradient(135deg, #C25020 0%, #A83D0F 100%)', color: '#fff', fontSize: '13px', fontWeight: '800', boxShadow: '0 6px 18px rgba(168,61,15,0.32)', cursor: 'pointer' } }, 'Next') : null"""
assert s.count(old)==1
io.open(p,'w',encoding='utf-8').write(s.replace(old,"          null"))
MUT
}

MUTANT_DESC_2="the forward control is the old 11.5px underlined link again"
mutant_2() {
  python3 - <<'MUT'
import io
p='index.html'; s=io.open(p,encoding='utf-8').read()
old = """'data-tour-next': 'true', style: { flexShrink: '0', minHeight: '44px', padding: '0 18px', borderRadius: '11px', background: 'linear-gradient(135deg, #C25020 0%, #A83D0F 100%)', color: '#fff', fontSize: '13px', fontWeight: '800', boxShadow: '0 6px 18px rgba(168,61,15,0.32)', cursor: 'pointer' } }, 'Next')"""
new = """'data-tour-next': 'true', style: { flexShrink: '0', minHeight: '18px', padding: '0', background: 'none', color: '#A83D0F', fontSize: '11.5px', fontWeight: '700', textDecoration: 'underline', cursor: 'pointer' } }, 'Skip this step')"""
assert s.count(old)==1
io.open(p,'w',encoding='utf-8').write(s.replace(old,new))
MUT
}

MUTANT_DESC_3="the whole-guide escape is called 'Skip' again, beside the forward control"
mutant_3() {
  python3 - <<'MUT'
import io
p='index.html'; s=io.open(p,encoding='utf-8').read()
old = """'data-tour-end': 'true', style: { flexShrink: '0', minHeight: '44px', padding: '0 12px', borderRadius: '11px', background: 'transparent', color: '#6D5247', fontSize: '12.5px', fontWeight: '700', cursor: 'pointer' } }, 'Skip guide')"""
new = """'data-tour-end': 'true', style: { flexShrink: '0', minHeight: '44px', padding: '0 12px', borderRadius: '11px', background: 'transparent', color: '#6D5247', fontSize: '12.5px', fontWeight: '700', cursor: 'pointer' } }, 'Skip')"""
assert s.count(old)==1
io.open(p,'w',encoding='utf-8').write(s.replace(old,new))
MUT
}

MUTANT_DESC_4="the Meds tab has no empty state -- Celine's reported defect, restored"
mutant_4() {
  python3 - <<'MUT'
import io
p='index.html'; s=io.open(p,encoding='utf-8').read()
old = "    medsEmpty ? h('section', { 'data-meds-empty': 'true',"
new = "    false ? h('section', { 'data-meds-empty': 'true',"
assert s.count(old)==1
io.open(p,'w',encoding='utf-8').write(s.replace(old,new))
MUT
}

MUTANT_DESC_5="the empty state is shown over the open medication form"
mutant_5() {
  python3 - <<'MUT'
import io
p='index.html'; s=io.open(p,encoding='utf-8').read()
old = "  const medsEmpty = !sortedMeds.length && !archivedList.length && !state.medEditor;"
new = "  const medsEmpty = !sortedMeds.length && !archivedList.length;"
assert s.count(old)==1
io.open(p,'w',encoding='utf-8').write(s.replace(old,new))
MUT
}

MUTANT_DESC_6="'No medications yet' is printed over a screen listing removed medications"
mutant_6() {
  python3 - <<'MUT'
import io
p='index.html'; s=io.open(p,encoding='utf-8').read()
old = "  const medsEmpty = !sortedMeds.length && !archivedList.length && !state.medEditor;"
new = "  const medsEmpty = !sortedMeds.length && !state.medEditor;"
assert s.count(old)==1
io.open(p,'w',encoding='utf-8').write(s.replace(old,new))
MUT
}

MUTANT_DESC_7="blocked notifications have no control again -- Celine's reported defect, restored"
mutant_7() {
  python3 - <<'MUT'
import io
p='index.html'; s=io.open(p,encoding='utf-8').read()
old = """      h('button', { onClick: notifRecheck, 'data-notif-recheck': 'true',"""
new = """      false ? h('button', { onClick: notifRecheck, 'data-notif-recheck-disabled': 'true',"""
assert s.count(old)==1
s = s.replace(old,new)
old2 = """ }, 'Check again'),"""
new2 = """ }, 'Check again') : null,"""
assert s.count(old2)==1
io.open(p,'w',encoding='utf-8').write(s.replace(old2,new2))
MUT
}

MUTANT_DESC_8="'Check again' reads the answer but never re-renders, so the screen never changes"
mutant_8() {
  python3 - <<'MUT'
import io
p='index.html'; s=io.open(p,encoding='utf-8').read()
old = """  notifRecheckedStillBlocked = ('Notification' in window) && Notification.permission === 'denied';
  setState({});"""
new = """  notifRecheckedStillBlocked = ('Notification' in window) && Notification.permission === 'denied';"""
assert s.count(old)==1
io.open(p,'w',encoding='utf-8').write(s.replace(old,new))
MUT
}

MUTANT_DESC_9="'Check again' is offered before the browser has been asked anything"
mutant_9() {
  python3 - <<'MUT'
import io
p='index.html'; s=io.open(p,encoding='utf-8').read()
# Move the recheck button into the 'default' branch as well, where there is nothing to re-read:
# the app can still ask properly there, so this is a control for a question nobody has answered.
old = """    h('button', { onClick: () => { requestNotifPermission().then(() => setState({})); }, style: { marginTop: '8px',"""
new = """    h('button', { onClick: notifRecheck, 'data-notif-recheck': 'true', style: { marginTop: '8px', minHeight: '44px', padding: '0 16px', borderRadius: '11px', background: 'rgba(200,83,32,0.10)', color: '#A83D0F', fontSize: '13px', fontWeight: '800' } }, 'Check again'),
    h('button', { onClick: () => { requestNotifPermission().then(() => setState({})); }, style: { marginTop: '8px',"""
assert s.count(old)==1
io.open(p,'w',encoding='utf-8').write(s.replace(old,new))
MUT
}

MUTANT_DESC_10="Help tells a browser user to tap the native-only 'Try again' again"
mutant_10() {
  python3 - <<'MUT'
import io
p='index.html'; s=io.open(p,encoding='utf-8').read()
old = """and tap **Check again**.", "**In the installed app:**"""
new = """and tap **Try again**.", "**In the installed app:**"""
assert s.count(old)==1
io.open(p,'w',encoding='utf-8').write(s.replace(old,new))
MUT
}

MUTANT_DESC_11="the side menu really is cut off on the left -- Celine's finding 4, made true"
# 38px is the measurement from the note: at that offset the drawer footer reads "Well app-v95"
# instead of "ChemoWell app-v95", which is exactly what was reported. If this survives, check 4.1
# is decoration and the "did not reproduce" I sent her rested on nothing.
mutant_11() {
  python3 - <<'MUT'
import io
p='index.html'; s=io.open(p,encoding='utf-8').read()
old = """h('div', { id: 'app-drawer', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Menu', style: { position: 'absolute', left: '0',"""
new = """h('div', { id: 'app-drawer', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Menu', style: { position: 'absolute', left: '-38px',"""
assert s.count(old)==1
io.open(p,'w',encoding='utf-8').write(s.replace(old,new))
MUT
}

MUTANT_DESC_12="the menu button loses its accessible name -- Celine's finding 5, made true"
mutant_12() {
  python3 - <<'MUT'
import io
p='index.html'; s=io.open(p,encoding='utf-8').read()
old = """'aria-label': total > 0 ? 'Open menu \\u2014 ' + total + ' dose' + (total === 1 ? '' : 's') + ' due' : 'Open menu', 'aria-expanded'"""
new = """'aria-label': '', 'aria-expanded'"""
assert s.count(old)==1
io.open(p,'w',encoding='utf-8').write(s.replace(old,new))
MUT
}

MUTANT_DESC_13="the forward button jumps two steps at a time"
mutant_13() {
  python3 - <<'MUT'
import io
p='index.html'; s=io.open(p,encoding='utf-8').read()
old = "  const n = (state.tourStep == null ? -1 : state.tourStep) + 1;"
new = "  const n = (state.tourStep == null ? -1 : state.tourStep) + 2;"
assert s.count(old)==1
io.open(p,'w',encoding='utf-8').write(s.replace(old,new))
MUT
}

MUTANT_DESC_14="the hook lies: no step is reported as waiting for a tap"
# A SUITE THAT TRUSTS ITS OWN HOOK CAN BE EMPTIED BY IT. If waitSteps returns nothing, the whole
# class assertion in 1.3 iterates over nothing and passes vacuously -- the "a check that cannot
# fail looks exactly like a check that passed" failure, one level up. 1.2 is the floor that stops
# it, and this mutant is the only thing that proves 1.2 is load-bearing.
mutant_14() {
  python3 - <<'MUT'
import io
p='index.html'; s=io.open(p,encoding='utf-8').read()
old = "    waitSteps: () => TOUR_STEPS.map((st, i) => (st && !st.next) ? i : -1).filter(i => i >= 0),"
new = "    waitSteps: () => [],"
assert s.count(old)==1
io.open(p,'w',encoding='utf-8').write(s.replace(old,new))
MUT
}

# ---- The Designer pass's own fixes. Added after the first sweep, because the empty state created
# ---- two problems of its own that only a screenshot showed, and a fix nobody can falsify is a
# ---- fix nobody can keep.

MUTANT_DESC_15="the corner Add comes back beside the empty state -- two buttons, one job"
mutant_15() {
  python3 - <<'MUT'
import io
p='index.html'; s=io.open(p,encoding='utf-8').read()
old = "      medsEmpty ? null : h('button', { onClick: () => openMedicationEditor(null), 'data-tour': 'meds-add',"
new = "      h('button', { onClick: () => openMedicationEditor(null), 'data-tour': 'meds-add',"
assert s.count(old)==1
io.open(p,'w',encoding='utf-8').write(s.replace(old,new))
MUT
}

MUTANT_DESC_16="the empty screen describes reviewing, editing and removing a list that is not there"
mutant_16() {
  python3 - <<'MUT'
import io
p='index.html'; s=io.open(p,encoding='utf-8').read()
old = "        sortedMeds.length ? h('div', { 'data-meds-blurb': 'true',"
new = "        !state.medEditor ? h('div', { 'data-meds-blurb': 'true',"
assert s.count(old)==1
io.open(p,'w',encoding='utf-8').write(s.replace(old,new))
MUT
}

MUTANT_DESC_17="the guide's step-3 target disappears on a brand-new phone"
# The regression the Designer fix risks, and the one that would hurt the exact person the guide is
# for: remove the corner Add on an empty screen WITHOUT moving the hook, and step 3 highlights
# nothing for every first-time user.
mutant_17() {
  python3 - <<'MUT'
import io
p='index.html'; s=io.open(p,encoding='utf-8').read()
old = """      h('button', { onClick: () => openMedicationEditor(null), 'data-tour': 'meds-add', style: { minHeight: '44px', padding: '0 20px', borderRadius: '12px', background: 'linear-gradient(135deg, #C25020 0%, #A83D0F 100%)', color: '#fff', fontSize: '14px', fontWeight: '800', boxShadow: '0 6px 18px rgba(168,61,15,0.32)', cursor: 'pointer' } }, '+ Add your first medication')"""
new = """      h('button', { onClick: () => openMedicationEditor(null), style: { minHeight: '44px', padding: '0 20px', borderRadius: '12px', background: 'linear-gradient(135deg, #C25020 0%, #A83D0F 100%)', color: '#fff', fontSize: '14px', fontWeight: '800', boxShadow: '0 6px 18px rgba(168,61,15,0.32)', cursor: 'pointer' } }, '+ Add your first medication')"""
assert s.count(old)==1
io.open(p,'w',encoding='utf-8').write(s.replace(old,new))
MUT
}

# ---- The audit's four blocks, each made true again. If any of these survives, the fix for it is
# ---- resting on nothing and the next session will rebuild the defect.

MUTANT_DESC_18="the forward button only increments the step again -- the audit's BLOCK 1, restored"
mutant_18() {
  python3 - <<'MUT'
import io
p='index.html'; s=io.open(p,encoding='utf-8').read()
old = """  const step = TOUR_STEPS[state.tourStep];
  if (step && typeof step.onNext === 'function') { step.onNext(); return; }
  advanceTour();"""
assert s.count(old)==1
io.open(p,'w',encoding='utf-8').write(s.replace(old,"  advanceTour();"))
MUT
}

MUTANT_DESC_19="the guide congratulates you on a medication you never added -- BLOCK 1's sentence"
mutant_19() {
  python3 - <<'MUT'
import io
p='index.html'; s=io.open(p,encoding='utf-8').read()
old = "    short: () => (state.meds || []).length ? 'Medication saved! Now tap Home at the bottom.' : 'Now tap Home at the bottom.',"
assert s.count(old)==1
io.open(p,'w',encoding='utf-8').write(s.replace(old,"    short: () => 'Medication saved! Now tap Home at the bottom.',"))
MUT
}

MUTANT_DESC_20="the congratulation branch can never fire, so the negative checks pass on nothing"
# THE OTHER DIRECTION, and the one a careless fix produces: make the conditional always take the
# empty arm and every check about what the guide must NOT say goes green for free.
mutant_20() {
  python3 - <<'MUT'
import io
p='index.html'; s=io.open(p,encoding='utf-8').read()
old = "    short: () => (state.meds || []).length ? 'Medication saved! Now tap Home at the bottom.' : 'Now tap Home at the bottom.',"
assert s.count(old)==1
s = s.replace(old,"    short: () => 'Now tap Home at the bottom.',")
old2 = """    title: () => (state.meds || []).length ? 'Nice work!' : 'That’s the Meds tab',"""
assert s.count(old2)==1
io.open(p,'w',encoding='utf-8').write(s.replace(old2,"""    title: () => 'That’s the Meds tab',"""))
MUT
}

MUTANT_DESC_21="the escape's accessible name stops containing its visible label -- BLOCK 2 and BLOCK 3"
mutant_21() {
  python3 - <<'MUT'
import io
p='index.html'; s=io.open(p,encoding='utf-8').read()
old = "          h('button', { onClick: endTour, 'data-tour-end': 'true',"
assert s.count(old)==1
io.open(p,'w',encoding='utf-8').write(s.replace(old,"          h('button', { onClick: endTour, 'aria-label': 'Skip the rest of the guide', 'data-tour-end': 'true',"))
MUT
}

MUTANT_DESC_22="Help tells you to tap a guide control that does not exist -- BLOCK 4, restored"
mutant_22() {
  python3 - <<'MUT'
import io
p='index.html'; s=io.open(p,encoding='utf-8').read()
old = "\"If you'd rather not do it now, tap **Next** on that banner. The guide moves on, and does the step for you where it can.\""
assert s.count(old)==1
io.open(p,'w',encoding='utf-8').write(s.replace(old,"\"If you'd rather move on, tap **Skip this step**.\""))
MUT
}

MUTANT_DESC_23="the 'still blocked' reply survives leaving the screen again"
mutant_23() {
  python3 - <<'MUT'
import io
p='index.html'; s=io.open(p,encoding='utf-8').read()
old = """  if (state.toast) { next.toast = null; clearTimeout(toastTimer); }
  notifRecheckedStillBlocked = false;"""
assert s.count(old)==1
io.open(p,'w',encoding='utf-8').write(s.replace(old,"  if (state.toast) { next.toast = null; clearTimeout(toastTimer); }"))
MUT
}

MUTANT_DESC_24="the active-list description returns over a fully archived list"
mutant_24() {
  python3 - <<'MUT'
import io
p='index.html'; s=io.open(p,encoding='utf-8').read()
old = "        sortedMeds.length ? h('div', { 'data-meds-blurb': 'true',"
assert s.count(old)==1
io.open(p,'w',encoding='utf-8').write(s.replace(old,"        !medsEmpty ? h('div', { 'data-meds-blurb': 'true',"))
MUT
}

MUTANT_DESC_25="an allowlisted name stops existing, so the Help check quietly excuses a ghost"
# 4.0c is only as honest as the list of things it forgives. This renames one of them in the app.
mutant_25() {
  python3 - <<'MUT'
import io
p='index.html'; s=io.open(p,encoding='utf-8').read()
old = "secLabel('How-to guide')"
assert s.count(old)==1
io.open(p,'w',encoding='utf-8').write(s.replace(old,"secLabel('Walkthrough')"))
MUT
}

# ---- The delta audit's findings. Each was a hole the suite could not see, found by constructing
# ---- it on a full clone rather than by reading the checks.

MUTANT_DESC_26="a guide Help entry is renamed out of the check's sight -- the delta audit's D2"
# The id pattern was `tour-[a-z-]+` and the floor was "at least one entry exists". One character
# on the id made the entry this release exists for invisible, the floor was still met by its two
# siblings, and the deleted control could be named again with the suite green.
mutant_26() {
  python3 - <<'MUT'
import io
p='index.html'; s=io.open(p,encoding='utf-8').read()
old = 'id: "tour-stuck"'
assert s.count(old)==1
io.open(p,'w',encoding='utf-8').write(s.replace(old,'id: "tour-stuck2"'))
MUT
}

MUTANT_DESC_27="the banner's own GUIDE label is renamed, making the Help entry's first step false"
# 4.0d excused 'GUIDE' by hand, and it was the one exemption naming text the guide itself renders.
# A dead exemption inside the half written to catch dead exemptions.
#
# TWO SPELLINGS, NOT ONE. The banner writes the middot as a literal character and the expanded
# card writes it as a \u escape, so one anchor only ever hits one of them. The first version of
# this mutant asserted count==2 on the banner's spelling, threw, and the sweep scored it as
# SURVIVED -- and a mutant that does not apply looks exactly like a check that did not bite. It
# sent me rewriting a check that was already correct.
mutant_27() {
  python3 - <<'MUT'
import io
p='index.html'; s=io.open(p,encoding='utf-8').read()
pairs = [("'GUIDE \u00b7 '", "'WALKTHROUGH \u00b7 '"),
         ("'GUIDE \\u00b7 STEP '", "'WALKTHROUGH \\u00b7 STEP '")]
for old, new in pairs:
    assert s.count(old) == 1, (old, s.count(old))
    s = s.replace(old, new)
io.open(p,'w',encoding='utf-8').write(s)
MUT
}

MUTANT_DESC_28="the view hook disappears, and check 1.14 must not pass on its absence"
# 1.14 read `... !== false`, so a missing hook evaluated to null, which is not false, and the
# check passed having measured nothing. A check that cannot fail looks exactly like one that
# passed -- this repo's most expensive recurring lesson.
mutant_28() {
  python3 - <<'MUT'
import io
p='index.html'; s=io.open(p,encoding='utf-8').read()
old = "    view: () => state.view,"
assert s.count(old)==1
io.open(p,'w',encoding='utf-8').write(s.replace(old,""))
MUT
}
