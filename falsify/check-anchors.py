#!/usr/bin/env python3
# check-anchors.py -- DO A CORPUS'S MUTANTS STILL MATCH THE FILES THEY EDIT?
#
# falsify.sh already refuses to score a stale anchor as a pass: it prints DID NOT APPLY and counts
# it as not caught. That is the authoritative mechanism and it was never broken. This only answers
# the same question SOONER, so a sweep does not spend forty minutes to tell you at the end.
#
# Four stale anchors across three releases paid for it:
#   app-v94  mutant 8        the mutant for the defect that release existed to fix did not run
#   app-v95  mutant 1        twice -- a line added inside its block, then the comment above it
#   app-v96  mutants 4,5,6   a refactor folded a condition into a const
#   app-v96  mutants 1,14,16 a round of audit fixes moved the lines they anchor on
#
# IT ADVISES. IT DOES NOT BLOCK, AND THAT IS DELIBERATE.
# The first version blocked, and within an hour it had refused two perfectly healthy corpora --
# the sweeps for overflow-scan, v92-text-collisions and v95-sheet-stability, all gate suites. It
# assumed every anchor must appear exactly once, when real mutants assert ==2, ==3, >=1 and >=3 by
# design, and it assumed every mutant edits index.html, when one edits test/overflow-scan.mjs.
# A guard that refuses good work is worse than no guard: it teaches you to bypass it. So this
# prints what it finds and lets the sweep proceed, and falsify.sh's own DID NOT APPLY remains the
# thing that actually decides.
#
# IT CHECKS EXISTENCE, NOT COUNT, and that is also deliberate. "Is this text still in the file" is
# a claim this tool can be right about. How MANY times it should appear is the mutant's own
# `assert` -- which runs anyway, and knows the answer. Trying to second-guess that is what made
# the first version wrong.
#
# Usage:  python3 falsify/check-anchors.py <mutants-file> [default-target]
# Exit 0 always unless given a corpus it cannot open. Read the output.
import io, os, re, sys

corpus = sys.argv[1]
default_target = sys.argv[2] if len(sys.argv) > 2 else 'index.html'
text = io.open(corpus, encoding='utf-8').read()
cache = {}

def body_of(path):
    if path not in cache:
        try: cache[path] = io.open(path, encoding='utf-8').read()
        except Exception: cache[path] = None
    return cache[path]

# Split on the per-mutant description lines. `(?m)^` so a corpus whose very first line is a
# MUTANT_DESC is not silently dropped, which the first version did.
blocks = re.split(r'(?m)^MUTANT_DESC_(\d+)=', text)
stale, unchecked, checked = [], [], 0

for i in range(1, len(blocks), 2):
    num, body = blocks[i], blocks[i + 1]
    targets = re.findall(r"""p\s*=\s*['"]([^'"]+)['"]""", body) or [default_target]
    target = targets[0]
    src = body_of(target)
    if src is None:
        unchecked.append((num, 'cannot read its target file %r' % target)); continue
    # Anchors may be indented (inside an if, a loop, a with) -- the first version required column
    # zero and therefore silently saw NO anchors at all in such a mutant and called it clean. That
    # is the exact stale-anchor class this tool exists to catch, so it is the one bug that mattered.
    # ONLY THE VARIABLES THE MUTANT ACTUALLY SEARCHES FOR. A mutant assigns both an `old` and a
    # `new`, and the `new` is the replacement -- it is NOT supposed to be in the file yet. The
    # first version of this checked every assignment and duly reported fifteen healthy mutants as
    # stale, which is the same false-alarm failure one layer along. The discriminator is use:
    # a name passed to s.count(X), or the FIRST argument of s.replace(X, Y), is a search term.
    searched = set(re.findall(r'\.count\(\s*(\w+)\s*\)', body))
    searched |= set(re.findall(r'\.replace\(\s*(\w+)\s*,', body))
    searched |= set(re.findall(r'\.index\(\s*(\w+)\s*[,)]', body))
    found = re.findall(r'''^[ \t]*(\w+)\s*=\s*"""(.*?)"""''', body, re.S | re.M)
    found += re.findall(r'''^[ \t]*(\w+)\s*=\s*"((?:[^"\\\n]|\\.)+)"\s*$''', body, re.M)
    found += re.findall(r"""^[ \t]*(\w+)\s*=\s*'((?:[^'\\\n]|\\.)+)'\s*$""", body, re.M)
    real = []
    for name, a in found:
        if name not in searched:
            continue
        a = a.replace('\\"', '"').replace("\\'", "'")
        # RAW FIRST, DECODE ONLY ON A MISS. The decode used to be unconditional whenever the text
        # contained a backslash escape, and index.html stores literal curly quotes in several
        # places -- so an anchor containing one was decoded into something that is not in the file
        # and reported stale. Advisory, so no run was ever lost to it, but a false alarm in the
        # tool that cries wolf is how the tool stops being read.
        if a and a not in src:
            for candidate in (a.encode('utf-8', 'surrogateescape').decode('unicode_escape', 'ignore'),):
                try:
                    if candidate and candidate in src:
                        a = candidate; break
                except Exception:
                    pass
        if a and a != target and len(a) > 3:
            real.append(a)
    if not real:
        unchecked.append((num, 'no anchor this tool can read')); continue
    for a in real:
        checked += 1
        if a not in src:
            stale.append((num, target, a.strip().split('\n')[0][:88]))

print('check-anchors: %d anchor(s) read across %d mutant(s) in %s' % (checked, (len(blocks) - 1) // 2, os.path.basename(corpus)))
for num, why in unchecked:
    print('  mutant %s: %s (inspect by hand once)' % (num, why))
if stale:
    print('  ⚠️  ANCHORS THAT ARE NO LONGER IN THEIR TARGET FILE -- these mutants will not apply:')
    for num, target, a in stale:
        print('      mutant %s -> %s :: %s' % (num, target, a))
    print('      falsify.sh will report each as DID NOT APPLY and score it as not caught.')
else:
    print('  every anchor read is still present in its target file')
sys.exit(0)
