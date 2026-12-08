#!/usr/bin/env python3
# check-anchors.py -- DOES EVERY MUTANT IN A CORPUS STILL MATCH THE FILE, EXACTLY ONCE?
#
# falsify.sh already refuses to score a stale anchor as a pass: it prints DID NOT APPLY and counts
# it as not caught, which is the only reason any of this was ever visible. But it finds out when
# it REACHES that mutant, which for the app-v96 suite is up to forty minutes in -- and the sweep
# then has to be stopped, the anchor repaired, and the whole thing run again.
#
# This asks the same question in under a second, before any of that is spent. It has nothing to do
# with whether the mutants are GOOD; it only answers "will they apply".
#
# Four stale anchors in three releases paid for this:
#   app-v94  mutant 8  -- the mutant for the defect that release existed to fix did not run
#   app-v95  mutant 1  -- twice, once when a line was added inside its block and once when the
#                         comment above that line was rewritten
#   app-v96  mutants 4, 5, 6 -- a refactor folded a condition into a const
#   app-v96  mutants 1, 14, 16 -- the audit's fixes moved the lines they anchor on
#
# Every one was the same shape: the anchor is text, the file is edited, and nobody re-reads a
# corpus looking for anchors that have quietly stopped matching.
#
# Usage:  python3 falsify/check-anchors.py <mutants-file> [target-file]
# Exit 0 when every anchor matches exactly once; exit 1 otherwise, naming each one.
#
# A mutant that edits a different file, or slices by index rather than matching text, is reported
# as "no anchor found by this checker" -- that is information, not a failure of the mutant. Inspect
# those by hand once and move on.
# This asks the same question in under a second, before the sweep starts.
import io, re, sys
corpus = sys.argv[1]
target = sys.argv[2] if len(sys.argv) > 2 else 'index.html'
src = io.open(target, encoding='utf-8').read()
text = io.open(corpus, encoding='utf-8').read()

# Each mutant body is a python heredoc; pull every `old = """..."""` and `old = "..."`/`old2 = ...`
blocks = re.split(r'\nMUTANT_DESC_(\d+)=', text)
bad = []; unparsed = []; total = 0
for i in range(1, len(blocks), 2):
    num = blocks[i]; body = blocks[i+1]
    anchors = re.findall(r'^old\d*\s*=\s*"""(.*?)"""', body, re.S | re.M)
    anchors += re.findall(r'^old\d*\s*=\s*"((?:[^"\\]|\\.)*)"\s*$', body, re.M)
    if not anchors:
        # NOT A FAILURE, and treating it as one made this tool refuse a corpus that was fine on
        # its first real use. Some mutants legitimately do not match text in the target: one edits
        # PUBLISHED.json, another slices the file by index. "I cannot check this" is not "this is
        # broken", and a pre-flight that blocks on its own blind spot is worse than no pre-flight
        # -- it teaches people to bypass it.
        unparsed.append(num); continue
    for a in anchors:
        # The corpus is shell: a heredoc body may carry \" for a literal quote, and python escapes
        # like \u2019 for a character. Undo both before matching, or a perfectly good anchor reads
        # as stale and sends somebody rewriting a mutant that was never broken.
        a = a.replace('\\"', '"')
        if '\\u' in a or '\\n' in a:
            try: a = a.encode().decode('unicode_escape')
            except Exception: pass
        total += 1
        n = src.count(a)
        if n != 1:
            bad.append((num, '%d matches for: %s' % (n, a.strip().split('\n')[0][:90])))
print('%d anchors across %d mutants' % (total, (len(blocks)-1)//2))
if unparsed:
    print('not checkable by this tool (inspect by hand once): mutant ' + ', '.join(unparsed))
if bad:
    print('STALE OR AMBIGUOUS:')
    for num, why in bad: print('  mutant %s -> %s' % (num, why))
    sys.exit(1)
print('every anchor this tool can read matches exactly once')
