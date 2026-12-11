#!/usr/bin/env python3
"""Falsification sweep for test/demo-isolation.mjs.

falsify.sh mutates the root index.html and serves it; this suite's target is the GENERATED
demo/index.html and it runs its own server rooted at the repo, so it needs its own sweeper rather
than a change to the shared gate (which this session already broke once by editing it mid-run).

For each mutant: apply it to demo/index.html, run the suite, require a NON-ZERO exit, restore.
A mutant whose anchor is not found is reported DID NOT APPLY and is NOT counted as survived --
scoring a stale anchor as "the suite missed it" is what sent an earlier pass rewriting a correct
check for an hour.
"""
import re, subprocess, sys, os, pathlib

REPO = pathlib.Path(__file__).resolve().parent.parent
TARGET = REPO / 'demo' / 'index.html'
SUITE = 'test/demo-isolation.mjs'
CORPUS = REPO / 'falsify' / 'mutants-demo.sh'

text = CORPUS.read_text(encoding='utf-8')
blocks = re.split(r'(?m)^MUTANT_DESC_', text)[1:]
mutants = []
for b in blocks:
    num, rest = b.split('=', 1)
    desc = re.match(r'\s*"([^"]*)"', rest).group(1)
    ps = re.findall(r'(?m)^p = "((?:[^"\\]|\\.)*)"', rest)
    rs = re.findall(r'(?m)^r = "((?:[^"\\]|\\.)*)"', rest)
    if not ps or not rs:
        print(f'  !! mutant {num}: could not parse p/r'); sys.exit(2)
    unesc = lambda x: x.replace('\\n', '\n').replace('\\"', '"').replace('\\\\', '\\')
    mutants.append((num.strip(), desc, unesc(ps[0]), unesc(rs[0])))

# A KILLED SWEEP MUST NOT STRAND A MUTATED BUILD. This happened: the worker was OOM-killed during
# mutant 8 and left demo/index.html carrying that mutant, with the backup beside it. The `finally`
# below never ran, because a SIGKILL does not unwind. Committing at that moment would have shipped a
# deliberately-broken preview to a gala.
#
# Two guards, because the first one alone still depends on this process living long enough to act:
#   1. refuse to start if a backup is already there -- that file existing means a previous run died;
#   2. restore by REGENERATING from the generator, not by copying a file back, so the recovery path
#      does not itself depend on a stray artifact being trustworthy. The generator is deterministic
#      (verified: two builds, identical md5), so regenerating is exact.
backup = pathlib.Path(str(TARGET) + '.falsify-backup')
if backup.exists():
    print(f'  !! {backup} exists, so a previous sweep was killed and demo/index.html may still')
    print(f'     carry a mutant. Run `node tools/build-demo.mjs` to regenerate it, delete that')
    print(f'     backup, and start again. Refusing to sweep over an unknown build.')
    sys.exit(2)

def regenerate():
    r = subprocess.run(['node', 'tools/build-demo.mjs'], cwd=REPO, capture_output=True, text=True)
    if r.returncode != 0:
        print('  !! REGENERATION FAILED -- demo/index.html may be left mutated:\n' + r.stderr)
    return r.returncode == 0

# D10: parse BATCH BEFORE writing the backup. A typo (`BATCH=abc`, `BATCH=5-`) used to raise here,
# after the backup existed and before the try/finally, stranding a file that made the next run
# refuse to start and say the tree might carry a mutant when nothing had been mutated.
BATCH = os.environ.get('BATCH', '').strip()
if BATCH:
    try:
        lo, _, hi = BATCH.partition('-')
        lo, hi = int(lo), int(hi or lo)
    except ValueError:
        sys.exit(f'!! BATCH={BATCH!r} is not a number or lo-hi range')

orig = TARGET.read_text(encoding='utf-8')
backup.write_text(orig, encoding='utf-8')

# OOM is what killed the last run: each mutant launches Chromium, and fifteen in one process was
# too much for the worker. BATCH lets the sweep be run in slices -- `BATCH=1-5 python3 ...` -- so a
# long corpus can be swept without a single process holding everything.
if BATCH:
    mutants = [m for m in mutants if lo <= int(m[0]) <= hi]
    print(f'  (BATCH={BATCH}: sweeping {len(mutants)} mutant(s))')

dirty = False  # set by the restore path below when the tree cannot be trusted
caught, survived, noapply = [], [], []
env = dict(os.environ)
for v in ('HTTPS_PROXY', 'https_proxy', 'HTTP_PROXY', 'http_proxy'):
    env.pop(v, None)

try:
    for num, desc, find, repl in mutants:
        n = orig.count(find)
        if n != 1:
            print(f'  DID NOT APPLY  {num}: {desc}  (anchor found {n} times)')
            noapply.append((num, desc, n))
            continue
        TARGET.write_text(orig.replace(find, repl, 1), encoding='utf-8')
        r = subprocess.run(['node', SUITE], cwd=REPO, env=env,
                           capture_output=True, text=True, timeout=900)
        if r.returncode != 0:
            line = [l for l in r.stdout.splitlines() if ' checks:' in l]
            print(f'  CAUGHT   {num}: {desc}   ({line[-1].strip() if line else "non-zero exit"})')
            caught.append((num, desc))
        else:
            print(f'  SURVIVED {num}: {desc}   <-- THE SUITE DOES NOT CATCH THIS')
            survived.append((num, desc))
finally:
    # Regenerate first (deterministic, and independent of any stray artifact). If that does not
    # reproduce the pre-sweep file -- a broken patch anchor, a generator edited mid-sweep -- FALL
    # BACK to the backup, and only delete the backup once the tree is genuinely clean. An earlier
    # version of this unlinked it unconditionally and exited 0 over a stranded mutant.
    regenerate()
    restored_clean = TARGET.read_text(encoding='utf-8') == orig
    if not restored_clean:
        print('\n  !! regeneration did not reproduce the pre-sweep build -- restoring from the backup')
        TARGET.write_text(orig, encoding='utf-8')
        restored_clean = TARGET.read_text(encoding='utf-8') == orig
    if restored_clean and backup.exists():
        backup.unlink()
    if restored_clean:
        print('\n  demo/index.html restored to the pre-sweep build')
    else:
        dirty = True
        print('\n  !! COULD NOT RESTORE demo/index.html. The backup is being KEPT at')
        print(f'     {backup}')
        print('     Do not commit this tree. Run `node tools/build-demo.mjs` and inspect.')

print('')
print(f'mutants: {len(mutants)}   caught: {len(caught)}   survived: {len(survived)}   did not apply: {len(noapply)}')
if survived:
    print('\nSURVIVED (each one is a hole in the suite):')
    for num, desc in survived: print(f'  - {num}: {desc}')
if dirty:
    print('\nEXITING NON-ZERO: the working tree was left dirty, regardless of the mutant results.')
sys.exit(1 if (survived or noapply or dirty) else 0)
