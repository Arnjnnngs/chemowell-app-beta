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
import re, subprocess, sys, os, shutil, pathlib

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

orig = TARGET.read_text(encoding='utf-8')
backup = str(TARGET) + '.falsify-backup'
shutil.copy2(TARGET, backup)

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
    shutil.copy2(backup, TARGET)
    os.remove(backup)
    print('\n  demo/index.html restored')

print('')
print(f'mutants: {len(mutants)}   caught: {len(caught)}   survived: {len(survived)}   did not apply: {len(noapply)}')
if survived:
    print('\nSURVIVED (each one is a hole in the suite):')
    for num, desc in survived: print(f'  - {num}: {desc}')
sys.exit(1 if survived or noapply else 0)
