// v96-stale-figures.mjs — A NUMBER WRITTEN IN PROSE BESIDE THE THING IT COUNTS.
//
// BACKLOG M50. app-v94 shipped FOUR wrong numbers in one release and app-v95 shipped a fifth, and
// every one is the same shape: somebody writes "there are six of these" next to six of something,
// the next commit makes it seven, and the sentence is then read as true by the next session. This
// project has already paid the high price for that exact mistake — Rule 7's standing-exceptions
// list carried three entries describing defects that had been fixed for weeks, and one of them
// nearly sent a second build at a solved problem.
//
// M50's own conclusion, and the reason this file exists: "The fix is not more care. It is a check."
//
// IT IS TWO-SIDED, which is the part that makes it a ratchet rather than a reminder. A claim fails
// if the written figure drifts up OR down, so the debt cannot be quietly lowered either — the same
// shape as test/v75-no-other-patient.mjs, which is the pattern M50 pointed at.
//
// Needs no browser and no server: it reads the repository. Run it before the slow gates.
//
// Run: node test/v96-stale-figures.mjs
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.dirname(new URL('../package.json', import.meta.url).pathname);
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const APP = read('index.html');

const fails = [];
let checks = 0;
const ok = (label, cond, detail) => {
  checks++;
  if (cond) { console.log('  ok    ' + label); return true; }
  fails.push(label + (detail ? ' — ' + detail : ''));
  console.log('  FAIL  ' + label + (detail ? ' — ' + detail : ''));
  return false;
};

// Written-out numbers, because that is how these comments are written. Matching digits only would
// miss every instance this check exists for.
const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16 };
const wordToNum = (w) => WORDS[String(w).toLowerCase()];

// Strip `//` line comments so a count of CALL SITES is not inflated by the prose that describes
// them. Deliberately line comments only: this file has no `/* */` in the places that matter, and a
// naive block-comment stripper would eat the regex literals and string contents around them.
const codeOnly = (src) => src.split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n');
const APP_CODE = codeOnly(APP);

console.log('\n1. "There were SIX, and five of them were wrong" — the coverage definitions');
{
  // The comment keeps its own list, one `//   <name>  -- ...` line per site. That list is the
  // claim, so the check is: the stated word equals the length of the list, every name on it is a
  // real function in the file, and every one of them actually routes through the single walk. The
  // third part is what makes this more than bookkeeping — it is the comment's real assertion
  // ("ONE DEFINITION OF ...") and it is the thing that was false when the count said three.
  const head = APP.indexOf('// ---- ONE DEFINITION OF "HAS THIS WINDOW BEEN COVERED"');
  ok('1.1 the one-definition comment block is still there', head > 0,
    'if this is renamed, update this check rather than deleting it');
  const tail = APP.indexOf('// On a medication tracker the first of those is the dangerous one', head);
  ok('1.2 and its list of sites is still delimited', tail > head, 'head ' + head + ' tail ' + tail);
  const block = APP.slice(head, tail);

  const m = block.match(/There were ([A-Za-z]+), and ([A-Za-z]+) of them were wrong/);
  ok('1.3 the block states how many there were, in words', !!m, 'sentence not found');
  const stated = m ? wordToNum(m[1]) : null;
  const statedWrong = m ? wordToNum(m[2]) : null;
  ok('1.4 both figures parse as numbers', typeof stated === 'number' && typeof statedWrong === 'number',
    JSON.stringify(m && m.slice(1)));

  // The `(?:\(\))?` is not cosmetic. Without it this missed `status()`, which is written with
  // parentheses while its five siblings are not, so the check reported "says 6, names 5" against a
  // comment that was correct — a FALSE POSITIVE on its very first run, and the worst kind, because
  // the fix it was asking for would have made a true sentence false. Found by running it.
  const named = [...block.matchAll(/^\/\/ {3}(\w+)(?:\(\))?\s+--/gm)].map(x => x[1]);
  ok('1.5 the block names its sites one per line', named.length > 0, JSON.stringify(named));
  ok('1.6 THE STATED COUNT MATCHES THE SITES NAMED', stated === named.length,
    'comment says ' + stated + ', names ' + named.length + ': ' + JSON.stringify(named));
  ok('1.7 the count of wrong ones is not more than the total', statedWrong <= stated,
    statedWrong + ' of ' + stated);

  const missing = named.filter(n => !new RegExp('function ' + n + '\\s*\\(').test(APP) && !new RegExp('\\b' + n + '\\s*=\\s*\\(').test(APP));
  ok('1.8 every site it names is a real function in the file', missing.length === 0, JSON.stringify(missing));

  // The claim is UNIFICATION, so each named site must reach the one walk — directly, or through
  // medWindowDueAt, which is itself one of the named six and does call it.
  const bodyOf = (name) => {
    const i = APP_CODE.indexOf('function ' + name + '(');
    if (i < 0) return '';
    return APP_CODE.slice(i, i + 2600);
  };
  const unrouted = named.filter(n => {
    const b = bodyOf(n);
    return !/coveredWindowFlags\(|windowClaims\(|medWindowDueAt\(/.test(b);
  });
  ok('1.9 every named site routes through the one walk, which is what the comment claims',
    unrouted.length === 0, 'not reaching it: ' + JSON.stringify(unrouted));
}

console.log('\n2. "All four call sites" — medWindowDueAt');
{
  const defs = (APP_CODE.match(/function medWindowDueAt\s*\(/g) || []).length;
  ok('2.1 medWindowDueAt is defined exactly once', defs === 1, defs + ' definitions');
  const total = (APP_CODE.match(/medWindowDueAt\s*\(/g) || []).length;
  const sites = total - defs;
  ok('2.2 it has call sites to count', sites > 0, String(sites));

  // Both places that state the figure. The README's version-history prose is deliberately NOT
  // checked: M50 says so explicitly, because that table is a historical record and is allowed to
  // describe what was true when the row was written.
  const WHERE = [['index.html', APP], ['falsify/mutants-v94-coverage.sh', read('falsify/mutants-v94-coverage.sh')]];
  for (const [name, src] of WHERE) {
    const mm = src.match(/[Aa]ll ([a-z]+) call sites iterate/);
    ok('2.3 ' + name + ' states the figure where it reasons about it', !!mm, 'phrase not found');
    const stated = mm ? wordToNum(mm[1]) : null;
    ok('2.4 ' + name + ' STATES THE REAL NUMBER OF CALL SITES', stated === sites,
      'says ' + (mm && mm[1]) + ' (' + stated + '), there are ' + sites);
  }
}

console.log('\n3. The published changelog entry carries the day it actually shipped');
{
  // app-v94 was dated Nov 10 and reached Aaron's phone on the 13th; app-v95 was dated Nov 14 and
  // shipped Dec 2. Both were written when the entry was written and then sat in the chain. This is
  // the one version of the check that would have caught every instance: once a release is live,
  // PUBLISHED.json knows the real date, so the two can be compared instead of trusted.
  //
  // It deliberately checks the PUBLISHED version, not the one being built. The release in flight
  // has no true date yet — mark_published.sh is where that gets settled, and it refuses a publish
  // whose newest entry disagrees with the day it is publishing on.
  const pub = JSON.parse(read('PUBLISHED.json'));
  ok('3.1 PUBLISHED.json records a live version and a date', !!(pub.app_version && pub.published_at),
    JSON.stringify({ v: pub.app_version, at: pub.published_at }));

  const entry = APP.match(new RegExp("\\{ v: '" + pub.app_version.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + "', date: '([^']+)'"));
  ok('3.2 the live version has a changelog entry', !!entry, 'no entry for ' + pub.app_version);

  const asISO = (s) => {
    const d = new Date(s + ' UTC');
    return isNaN(d) ? null : d.toISOString().slice(0, 10);
  };
  const entryISO = entry ? asISO(entry[1]) : null;
  ok('3.3 that entry’s date parses', !!entryISO, entry && entry[1]);
  ok('3.4 THE LIVE ENTRY IS DATED THE DAY IT WENT LIVE', entryISO === pub.published_at,
    'changelog says ' + (entry && entry[1]) + ' (' + entryISO + '), PUBLISHED.json says ' + pub.published_at);

  // And the entry being released must at least be dated, and be the newest one in the array, so a
  // release cannot ship an undated entry or bury the new one in the middle.
  const first = APP.match(/const CHANGELOG = \[\s*\{ v: '([^']+)', date: '([^']+)'/);
  ok('3.5 the newest changelog entry is first in the array and dated', !!first, 'head of CHANGELOG not parseable');
  const appVersion = (APP.match(/const APP_VERSION = '([^']+)'/) || [])[1];
  ok('3.6 the newest entry is the version being built', !!first && first[1] === appVersion,
    'CHANGELOG head ' + (first && first[1]) + ', APP_VERSION ' + appVersion);
  ok('3.7 its date parses too', !!(first && asISO(first[2])), first && first[2]);
}

console.log('');
console.log(checks + ' checks: ' + (checks - fails.length) + ' passed, ' + fails.length + ' failed');
if (fails.length) { console.log('\nFAILURES:'); fails.forEach(f => console.log('  - ' + f)); }
process.exit(fails.length ? 1 : 0);
