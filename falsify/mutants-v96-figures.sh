# Mutants for test/v96-stale-figures.mjs — app-v96, BACKLOG M50's ratchet.
#
# Run: FALSIFY_PORT=9602 ./falsify.sh test/v96-stale-figures.mjs falsify/mutants-v96-figures.sh
#
# This suite exists because five hand-written figures went stale across app-v94 and app-v95. Every
# mutant below is one of those five, restored, or the same drift in the other direction. A ratchet
# that only catches the number going UP is half a ratchet: mutants 4 and 8 move the truth instead
# of the prose, which is the realistic case — somebody adds a call site, or publishes on a
# different day, and the sentence beside it quietly stops being true.
#
# It reads the repository rather than a browser, so it is cheap enough to run before every slow
# gate — but falsify.sh still serves a port for it, because the harness is shared.

MUTANT_DESC_1="app-v95's changelog entry is dated Nov 14 again -- it shipped Dec 2"
mutant_1() {
  python3 - <<'MUT'
import io
p='index.html'; s=io.open(p,encoding='utf-8').read()
old = "{ v: 'app-v95', date: 'Dec 2, 2026',"
assert s.count(old)==1
io.open(p,'w',encoding='utf-8').write(s.replace(old,"{ v: 'app-v95', date: 'Nov 14, 2026',"))
MUT
}

MUTANT_DESC_2="the coverage comment says THREE again -- the app-v94 defect, restored"
mutant_2() {
  python3 - <<'MUT'
import io
p='index.html'; s=io.open(p,encoding='utf-8').read()
old = "// There were SIX, and five of them were wrong."
assert s.count(old)==1
io.open(p,'w',encoding='utf-8').write(s.replace(old,"// There were THREE, and two of them were wrong."))
MUT
}

MUTANT_DESC_3="'all four call sites' says five again -- the other app-v94 defect, restored"
mutant_3() {
  python3 - <<'MUT'
import io
p='index.html'; s=io.open(p,encoding='utf-8').read()
old = "All four call sites iterate"
assert s.count(old)==1
io.open(p,'w',encoding='utf-8').write(s.replace(old,"All five call sites iterate"))
MUT
}

MUTANT_DESC_4="a FIFTH medWindowDueAt call site appears and the comment is not updated"
# THE DIRECTION THAT ACTUALLY HAPPENS. Nobody edits the sentence to be wrong; they add a call site
# and leave the sentence alone. If this survives, the check is only guarding against vandalism.
mutant_4() {
  python3 - <<'MUT'
import io
p='index.html'; s=io.open(p,encoding='utf-8').read()
old = "      if (medWindowDueAt(med, d0, w, state.entries)) due.push({ med, window: w });"
new = "      if (medWindowDueAt(med, d0, w, state.entries) || medWindowDueAt(med, d0, w, state.entries)) due.push({ med, window: w });"
assert s.count(old)==1
io.open(p,'w',encoding='utf-8').write(s.replace(old,new))
MUT
}

MUTANT_DESC_5="one site is dropped from the comment's list while the count still says SIX"
mutant_5() {
  python3 - <<'MUT'
import io
p='index.html'; s=io.open(p,encoding='utf-8').read()
old = "//   dueRemindersAt  -- the reactive web notification, its own private copy of the same test."
assert s.count(old)==1
io.open(p,'w',encoding='utf-8').write(s.replace(old,"//   (the reactive web notification used to be listed here)"))
MUT
}

MUTANT_DESC_6="the comment names a site that no longer exists under that name"
mutant_6() {
  python3 - <<'MUT'
import io
p='index.html'; s=io.open(p,encoding='utf-8').read()
old = "//   cancelReminderForEntry -- decided which window's alarm to cancel with the same test, so for a"
new = "//   cancelReminderForDose -- decided which window's alarm to cancel with the same test, so for a"
assert s.count(old)==1
io.open(p,'w',encoding='utf-8').write(s.replace(old,new))
MUT
}

MUTANT_DESC_7="a named site stops routing through the one walk, which is the comment's real claim"
# The count can be right while the SENTENCE is false. This is the app-v94 release's actual defect:
# the comment asserted the unification was finished and three sites still carried their own copy.
mutant_7() {
  python3 - <<'MUT'
import io
p='index.html'; s=io.open(p,encoding='utf-8').read()
old = "      taken += coveredWindowFlags(d0, entriesFor(med.id), windows).filter(Boolean).length;"
new = "      taken += windows.filter(w => entriesFor(med.id).some(e => e.ts >= hourTs(d0, w.start) && e.ts < hourTs(d0, w.end))).length;"
assert s.count(old)==1
io.open(p,'w',encoding='utf-8').write(s.replace(old,new))
MUT
}

MUTANT_DESC_8="the release was published on a different day than the entry claims"
# The other side of mutant 1: the prose stays put and the truth moves. Both sides have to redden,
# or the check is only reading one of the two things it is comparing.
mutant_8() {
  python3 - <<'MUT'
import io, json
p='PUBLISHED.json'; d=json.load(io.open(p,encoding='utf-8'))
assert d['published_at'] != '2026-11-14'
d['published_at'] = '2026-11-14'
io.open(p,'w',encoding='utf-8').write(json.dumps(d, indent=2) + '\n')
MUT
}

MUTANT_DESC_9="the new entry is buried below an older one instead of being first"
mutant_9() {
  python3 - <<'MUT'
import io
p='index.html'; s=io.open(p,encoding='utf-8').read()
i = s.index('const CHANGELOG = [')
j = s.index("  { v: 'app-v95'", i)
k = s.index("  { v: 'app-v94'", j)
head, new96, old95 = s[:i+len('const CHANGELOG = [')], s[i+len('const CHANGELOG = ['):j], s[j:k]
io.open(p,'w',encoding='utf-8').write(head + '\n' + old95 + new96.lstrip('\n') + s[k:])
MUT
}
