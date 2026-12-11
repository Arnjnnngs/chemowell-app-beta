// v75-no-other-patient.mjs -- ChemoWell is a product, not one person's app.
//
// AARON, 2026-09-13, twice in one day and once before that on 2026-08-19:
//   "chemowell should not have any data referring back to Brandi ... There shouldn't be ANY hard
//    coding in this app for Brandi OR medication including treatment or diagnosis"
//   "I want to know why you think that Brandi's name or any medications of hers or caretracker
//    needs to be mentioned or fixed. There may be a bigger issue with this that you're writing for
//    and will cause a lot of future errors, money and bad reviews"
//
// HE IS RIGHT THAT IT IS STRUCTURAL, AND THIS FILE EXISTS BECAUSE A PROMISE IS NOT A FIX.
//
// There WAS already a check for this: test/v58-eod-checkin.mjs asserts the owner's name does not
// appear in index.html. It passed all day today while the medication disclaimer -- the one place
// in the app that gives safety guidance about medication -- read "Follow her care team." It looked
// for a NAME. The leak was never going to be a name; it was going to be a pronoun, a dose from one
// care plan, and a rule keyed to one person's prescription.
//
// So this checks the four shapes the leak actually takes, and the fourth is a RATCHET rather than a
// pass/fail, because the hardcoded scheduling rules are a real refactor (HARDCODED_MEDS_PLAN.md,
// written 2026-08-19, phases 1-5, none done). A gate that is permanently red gets ignored, and a
// gate that ignores the problem is what let this happen twice. A number that can only go down is
// neither.
//
// Run:  node test/v75-no-other-patient.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');

let pass = 0, fail = 0;
const t = (name, cond, detail) => {
  console.log('  ' + (cond ? 'PASS  ' : 'FAIL  ') + name + (detail ? '  |  ' + detail : ''));
  cond ? pass++ : fail++;
};

// The files a user actually receives. Notes, plans and audit reports may discuss the other app --
// that is how the two projects learn from each other -- but nothing here ships.
// demo/index.html IS A SHIPPED FILE, and the most exposed one in the repo: it is the only ChemoWell
// page a member of the public is handed in person, at a gala, by Aaron. It was outside this guard
// entirely until the Zero Day Auditor pointed it out -- `release_check.sh` runs this suite precisely
// so a release cannot skip Rule 0, and the newest public file was not in the list.
const SHIPPED = ['index.html', 'sw.js', 'manifest.webmanifest', 'reset.html', 'demo/index.html'];
const files = SHIPPED.filter(f => fs.existsSync(path.join(ROOT, f)))
  .map(f => ({ name: f, raw: fs.readFileSync(path.join(ROOT, f), 'utf8') }));

console.log('\n1. NO NAME, IN ANYTHING A USER RECEIVES');
{
  t('every shipped file was found', files.length === SHIPPED.length,
    files.map(f => f.name).join(', '));
  for (const f of files) {
    // "branding" contains the name; the surrounding characters are what tell them apart.
    const hits = [...f.raw.matchAll(/brandi/gi)]
      .filter(m => !f.raw.slice(Math.max(0, m.index - 12), m.index + 12).toLowerCase().includes('branding'));
    t('no owner name in ' + f.name, hits.length === 0, hits.length + ' occurrence(s)');
  }
}

console.log('\n1b. THE DEMO\u2019S SAMPLE IS PARSED, NOT PATTERN-MATCHED');
{
  // WHY THIS EXISTS. The delta audit measured section 3's dose-and-ceiling regex and found it
  // near-decorative: it needs a drug name from a SIX-name list, then 3-5 digits, then mg/ml, with
  // no comma, semicolon or newline between. `name: 'Tylenol', ... ceilingMax: 2500` -- the exact
  // historical leak, in the exact shape the demo's sample is already written in -- sails through.
  // For index.html the object-walk and the ratchet below are the real guards. demo/index.html has
  // NEITHER, so for the one file handed to strangers that regex was the only thing there was.
  //
  // The real risk is not a number; it is Rule 0 shape 4, behaviour keyed to a medication id. The
  // demo is protected by every sample id being demo-prefixed, so no id-keyed branch can attach.
  // That is a property worth parsing for rather than grepping for, and it is the thing a future
  // builder would break by pasting a real care plan in to make the preview look richer.
  const demo = files.find(f => f.name === 'demo/index.html');
  t('the demo build is present to be checked', !!demo);
  if (demo) {
    const m = demo.raw.match(/const meds = \[([\s\S]*?)\n  \];/);
    t('the demo\u2019s seeded medication list could be parsed', !!m,
      m ? '' : 'the sample moved \u2014 this check is now blind, which is worse than absent');
    if (m) {
      const ids = [...m[1].matchAll(/\bid:\s*'([^']+)'/g)].map(x => x[1]);
      t('the demo seeds at least one medication', ids.length > 0, ids.length + ' found');
      const foreign = ids.filter(id => !id.startsWith('demo-'));
      t('every medication id in the demo is demo-prefixed', foreign.length === 0,
        foreign.length ? 'NOT demo-prefixed: ' + foreign.join(', ') : ids.join(', '));
      // And belt: none of them may be an id the app actually branches on.
      const KEYED = ['dexamethasone', 'zofran', 'protonix', 'tylenol', 'tylenol-liquid', 'iron',
        'imodium', 'lidocaine', 'morphine', 'senokot', 'compazine', 'buspirone', 'paroxetine'];
      const hit = ids.filter(id => KEYED.includes(id.toLowerCase()));
      t('no demo medication uses an id the app has a rule for', hit.length === 0, hit.join(', '));
    }
  }
}

console.log('\n2. NO PRONOUN THAT DECIDES WHO THE PATIENT IS');
{
  // THE CHECK THAT WOULD HAVE CAUGHT TODAY'S LEAK. Most users are not women and none of them are
  // the person this codebase grew up around, so a user-facing sentence must not pick a gender.
  // Strings are parsed out of the file rather than eyeballed: the leak was one sentence in a
  // 900KB file and it had survived every read.
  const PRONOUN = /\b(her|hers|she|his|him)\b/i;
  for (const f of files) {
    const noLine = f.raw.replace(/^\s*\/\/.*$/gm, '');
    const noBlock = noLine.replace(/\/\*[\s\S]*?\*\//g, '');
    const hits = new Set();
    for (const q of ["'", '"']) {
      const re = new RegExp(q + '((?:[^' + q + '\\\\\\n]|\\\\.){3,600})' + q, 'g');
      let m;
      while ((m = re.exec(noBlock)) !== null) {
        const s = m[1];
        // The Help search's stopword list contains every pronoun on purpose; it is a word list,
        // not a sentence about anyone.
        if (/they them their/.test(s)) continue;
        if (PRONOUN.test(s)) hits.add(s.slice(0, 90));
      }
    }
    t('no gendered pronoun in a user-facing string in ' + f.name, hits.size === 0,
      [...hits].join('  ||  '));
  }
}

console.log('\n3. NO DOSE, CEILING OR SCHEDULE FROM ONE CARE PLAN');
{
  // ceilingMg: 2500 sat here for months. Nothing read it, which is the only reason it was harmless,
  // and "it is unused" is exactly the argument that keeps such a thing alive until something reads
  // it. A number that is one patient's prescription has no business in a shared product.
  for (const f of files) {
    // COMMENTS OFF FIRST. The comment recording that ceilingMg was REMOVED contains the string
    // `ceilingMg: 2500`, so the check reported the very thing it had just been written to confirm
    // was gone -- a false positive that, left in, teaches everyone to ignore this section.
    const code = f.raw.replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    const bad = [];
    if (/ceilingMg\s*:\s*\d/.test(code)) bad.push('a default milligram ceiling in CONFIG');
    // A literal daily maximum next to a drug name, which is a prescription.
    for (const m of code.matchAll(/\b(tylenol|acetaminophen|paracetamol|ibuprofen|morphine|oxycodone)\b[^,;\n]{0,40}?\b(\d{3,5})\s*(mg|ml)\b/gi)) {
      bad.push(m[0].slice(0, 60));
    }
    t('no hardcoded dose or ceiling in ' + f.name, bad.length === 0, bad.join(' | '));
  }

  // THE TABLE IS PARSED, NOT MATCHED. A REGEX HAS LOST THIS RACE THREE TIMES.
  //
  // Round 1's guard matched `ceilingMg` and three-to-five digits beside a drug name followed by mg
  // or mL, and missed `ceilingMax: 4, ceilingUnit: 'applications'`.
  // Round 2 named five ceiling keys and missed a whole care plan expressed as an interaction,
  // because Rule 0 shape 3 is "a dose, ceiling OR SCHEDULE" and a schedule is not a ceiling.
  // Round 3 pinned the ids and the numeric keys as TEXT, and the round-3 audit walked past it three
  // ways in fifteen minutes: drop the quotes around the key (`warfarin:` is identical JavaScript and
  // invisible to `/^\s{2}'([^']+)'\s*:/`); carry a full twice-daily schedule instead of a number,
  // since `start`/`end`/`dayOffset` are allowed and uncapped; or write the number as a STRING --
  // `ceilingMax: '3000'` -- which slips past `:\s*[\d.]+` and is still a live ceiling, because
  // `dailyCeiling` reads `Number(med.ceilingMax)`. That last one re-enters the exact leak round 1
  // was blocked for, with two quote characters.
  //
  // Every one of those is a hole in the MATCHER, not in the rule. So the table is evaluated as the
  // object literal it is -- the same `new Function` lift the v77 equivalence suite already uses --
  // and the real object is walked. Quoting, indentation, nesting and the JavaScript type of a value
  // all stop mattering, because none of them survive being parsed.
  {
    const raw = files.find(f => f.name === 'index.html').raw;
    const open = raw.indexOf('const LEGACY_MED_RULES = {');
    const close = raw.indexOf('\n};', open);
    let TABLE = null, liftError = '';
    try {
      TABLE = new Function('return '
        + raw.slice(open + 'const LEGACY_MED_RULES = '.length, close + 2))();
    } catch (e) { liftError = String(e && e.message); }
    // A suite that silently skipped when the lift failed would pass forever on a renamed table.
    t('the rule table was lifted and parsed as a real object',
      !!TABLE && typeof TABLE === 'object', liftError || typeof TABLE);
    // NO CUSTOM PROTOTYPE. `__proto__:` inside an object literal SETS the prototype, and
    // Object.keys does not see a prototype -- so an entire stranger entry hid from the key check
    // and the walk while LEGACY_MED_RULES['warfarin'] resolved normally in the app. It is inert
    // today only because migrateLegacyMedRules happens to use hasOwnProperty, and being the thing
    // that stops it is this guard's job rather than luck's. Lifting into a null-prototype object
    // would have hidden it just as thoroughly, from us instead of from them.
    t('the rule table sets no prototype, so nothing can hide behind one',
      !TABLE || Object.getPrototypeOf(TABLE) === Object.prototype,
      TABLE ? JSON.stringify(Object.keys(Object.getPrototypeOf(TABLE) || {})) : 'no table');
    const entries = TABLE ? Object.keys(TABLE) : [];

    // The legacy ids, written out. A SWAP -- one removed, a stranger added -- fails as loudly as an
    // addition, which a count alone would miss.
    const ALLOWED = ['dexamethasone', 'zofran', 'tylenol', 'tylenol-liquid', 'imodium', 'lidocaine',
      'iron', 'protonix', 'morphine', 'buspirone', 'paroxetine', 'compazine', 'senokot', '__flags__'];
    const strangers = entries.filter(k => !ALLOWED.includes(k));
    t('no medication in the rule table that is not a known legacy id', strangers.length === 0,
      strangers.join(', ') || entries.length + ' entr' + (entries.length === 1 ? 'y' : 'ies'));
    t('and the table is not growing', entries.length <= ALLOWED.length,
      entries.length + ' of at most ' + ALLOWED.length);

    // EVERY LEAF, AT EVERY DEPTH. A dose, a ceiling, an interval and a day offset are all the same
    // kind of thing -- somebody's care plan written down -- so the walk does not try to tell them
    // apart by name. It collects every number ANYWHERE in the object, however it was written, and
    // requires the field it sits under to be one the app's own treatment-window machinery needs.
    const ALLOWED_NUMS = ['dayOffset', 'start', 'end', 'fromDayOffset', 'toDayOffset', 'minGapH', 'gapH'];
    const found = [];
    const walk = (node, trail) => {
      if (node === null || node === undefined) return;
      if (Array.isArray(node)) return node.forEach((v, i) => walk(v, trail));
      if (typeof node === 'object') return Object.keys(node).forEach(k => walk(node[k], k));
      // A STRING THAT IS A NUMBER IS A NUMBER. `ceilingMax: '3000'` is a live ceiling.
      const n = typeof node === 'number' ? node
        : (typeof node === 'string' && node.trim() !== '' && Number.isFinite(Number(node)) ? Number(node) : null);
      if (n !== null) found.push(trail + ': ' + n);
    };
    walk(TABLE || {}, 'root');
    const unexpected = found.filter(f => !ALLOWED_NUMS.includes(f.split(':')[0]));
    t('no dose, ceiling or limit anywhere in the rule table, at any depth or in any type',
      unexpected.length === 0, unexpected.join(' | ') || found.length + ' number(s), all schedule fields');

    // The schedule fields are allowed but not UNLIMITED -- "allowed and uncapped" is how a complete
    // twice-daily regimen for a drug nobody asked for went in with every gate green.
    const sched = found.filter(f => /^(dayOffset|start|end|fromDayOffset|toDayOffset):/.test(f));
    t('and the schedule numbers have not multiplied', sched.length <= 9,
      sched.length + ' of at most 9');
    const gaps = found.filter(f => /^(gapH|minGapH):/.test(f));
    t('and the two legacy spacing intervals have not multiplied', gaps.length <= 2,
      gaps.join(' | ') || 'none');
  }
}


console.log('\n4. THE RATCHET: BEHAVIOUR KEYED TO ONE PERSON\'S PRESCRIPTION');
{
  // HARDCODED_MEDS_PLAN.md, 2026-08-19, inventories eight behaviours attached to a medication ID
  // instead of to a property the user can set: dexamethasone's chemo-relative windows, a Zofran
  // block for three days after chemo, schedules linked to Protonix, an Iron+Protonix interaction
  // warning, Tylenol and Imodium home counters, a combined Tylenol ceiling, and report totals.
  //
  // The app knows this is unsafe for strangers -- RESERVED_LEGACY_MED_IDS exists solely to stop a
  // user creating a medication that would inherit another patient's regimen. Verified by running
  // the app: a new user typing "Zofran" gets the id `zofran-2` and no rule fires. So it is fenced,
  // not fixed, and the fence is the only thing holding.
  //
  // This does not fail the build today, because ripping out the scheduling engine of a medication
  // app is a real refactor with equivalence testing attached, and a permanently-red gate gets
  // ignored. It PINS the number instead. A new reference fails immediately; removing one requires
  // lowering CEILING, so the count can only ever go down.
  const LEGACY_IDS = ['dexamethasone', 'zofran', 'protonix', 'tylenol', 'tylenol-liquid', 'iron',
    'compazine', 'buspirone', 'paroxetine', 'morphine', 'senokot', 'imodium', 'lidocaine'];
  const html = (files.find(f => f.name === 'index.html') || { raw: '' }).raw;

  // TWO NUMBERS, NOT ONE, SINCE app-v76 PHASE 1. The single count went UP -- 17 to 21 -- when phase 1
  // landed, and the ratchet was right to refuse it: the phase adds resolvers that hold the legacy
  // branch as a fallback, so the ids are still in the file. But they are no longer SCATTERED, which
  // is the thing that actually matters. Collapsing both into one number would have forced a choice
  // between raising a ceiling that says NEVER RAISE, and pretending the fallbacks are not there.
  //
  //   OUTSIDE  -- places in the app that know one specific patient's medication. This is the real
  //               debt. Phase 1: 17 -> 13. Phase 2 drives it to 0.
  //   INSIDE   -- the migration scaffold's fallbacks, all in named resolvers. Phase 2 deletes them.
  //
  // Both can only go down, and both are checked for staleness, so neither can drift quietly.
  const RESOLVERS = ['medWindowsFor', 'medChemoBlockedOn', 'medChemoBlockingDay',
    'medChemoBlockSpanDays', 'medInteractionsFor', 'medHomeCardKind'];
  // ANY variable name, and == as well as ===. The first version matched only `med|entry|m`, so
  // `e.medId === 'tylenol'` and `e.medId === 'imodium'` were invisible to it in both app-v75 and
  // app-v76 -- which means "outside = 0" at the end of phase 2 would not have meant zero. Found by
  // the phase 1 audit. Also catches .includes() and a switch case on one of these ids.
  const idRe = () => new RegExp(
    "(?:\\w+\\.(?:med)?[Ii]d\\s*===?\\s*|\\.includes\\(\\s*|case\\s+)['\"](" + LEGACY_IDS.join('|') + ")['\"]", 'g');
  // COUNT CODE, NOT PROSE -- the same correction the phase 2 patch's delete-guard needed. Phase 2's
  // migration table documents each rule by quoting the branch it replaced ("Was: `med.id ===
  // 'dexamethasone' ? ...`"), and the ratchet counted those quotations as live references. It
  // reported the debt going UP while five branches were being deleted. A comment describing removed
  // code is not behaviour; stripping comments here is a fix, not a loophole, and the definitions
  // themselves are code and still counted.
  const code = html.replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  let rest = code, inside = 0;
  for (const r of RESOLVERS) {
    const m = code.match(new RegExp('function ' + r + '\\([^)]*\\) \\{[\\s\\S]*?\\n\\}'));
    if (m) { rest = rest.replace(m[0], ''); inside += (m[0].match(idRe()) || []).length; }
  }
  const direct = (rest.match(idRe()) || []).map(x => x);
  const HELPERS = ['zofranBlockedOn', 'zofranBlockingDay', 'dexWindowsForOffset',
    'protonixMorningLogTs', 'protonixEveningLogTs', 'morningLinkedToProtonix',
    'eveningLinkedToProtonix', 'tylenolMg'];
  const helpers = HELPERS.filter(h => new RegExp('function\\s+' + h + '\\b').test(html));

  // MEASURED, NOT GUESSED. The first version of this file estimated these and was wrong in both
  // directions -- which would have let five new references in while claiming three helpers had been
  // removed that never existed. A ratchet pinned to a guess is not a ratchet.
  // Lower these as the phases land. NEVER raise them.
  // MEASURED WITH THE WIDENED REGEX, AND AGAINST app-v75 TOO so the comparison is honest. The
  // narrow version reported 17 for v75 and 13 for v76; the real numbers on the same regex are
  // 20 -> 16 outside, 0 -> 5 inside. Phase 1 moved four scattered branches into named resolvers and
  // the wider regex then found three more that had always been invisible. Lower these as the phases
  // land; NEVER raise them.
  // ZERO. app-v77 phase 2 landed: no place in the app asks which medication this is, no resolver
  // carries a legacy fallback, and every helper that existed to serve one patient's prescription is
  // deleted. 20 / 0 / 6 at app-v75; 16 / 5 / 6 at app-v76; 0 / 0 / 0 here.
  //
  // The rules themselves are not gone -- they are in LEGACY_MED_RULES, a migration table that runs
  // once per device against a config older than version 2 and is excluded from this count by name.
  // That table is what phase 3 can delete once nobody is still carrying an unmigrated config.
  // NEVER raise these.
  const CEILING = { outside: 0, inside: 0, helpers: 0 };

  t('no NEW place in the app knows one patient\'s medication', direct.length <= CEILING.outside,
    direct.length + ' outside the resolvers, ceiling ' + CEILING.outside);
  t('and the migration scaffold is not growing', inside <= CEILING.inside,
    inside + ' fallbacks inside resolvers, ceiling ' + CEILING.inside);
  t('no NEW helper that exists only for one patient\'s regimen', helpers.length <= CEILING.helpers,
    helpers.length + ' helper(s), ceiling ' + CEILING.helpers + ' -- ' + helpers.join(', '));
  // THE RATCHET'S OTHER HALF. Without this the ceiling never moves: someone deletes a branch, the
  // check still passes at the old number, and the debt is invisible again.
  t('and no ceiling is stale -- lower it when a phase lands',
    direct.length === CEILING.outside && inside === CEILING.inside && helpers.length === CEILING.helpers,
    'found ' + direct.length + '/' + inside + '/' + helpers.length +
    ', pinned at ' + CEILING.outside + '/' + CEILING.inside + '/' + CEILING.helpers);

  // THE FENCE IS GONE (app-v78), AND THIS CHECK INVERTED WITH IT.
  // It used to assert that RESERVED_LEGACY_MED_IDS still listed all thirteen names, because the
  // hardcoded branches were still there and the fence was the only thing keeping a stranger's
  // medication away from them. Phases 1 and 2 moved every rule onto properties and phase 3 deleted
  // the fence, so a customer can now name their medication Zofran and get the id `zofran`.
  //
  // Asserting its ABSENCE matters as much as asserting its presence did: bringing it back would
  // mean thirteen real drug names are unusable again, and it would do so silently.
  t('the fence is gone, so a customer can use their medication\'s real name',
    !/RESERVED_LEGACY_MED_IDS/.test(html),
    /RESERVED_LEGACY_MED_IDS/.test(html) ? 'RESERVED_LEGACY_MED_IDS is back in the file' : '');
  // And the reason it is safe for it to be gone: the migration is gated on a per-medication stamp,
  // not on the id. Without this, deleting the fence and deleting the stamp would both pass.
  t('and the legacy migration is gated on a per-medication stamp, not on the id',
    /Number\(med\.schemaV\) >= MED_CONFIG_VERSION/.test(code), '');
  t('which the medication editor writes on every medication it creates',
    /const schemaV = MED_CONFIG_VERSION;/.test(code), '');
}

// ---- RULE 0 SHAPE 2: A GENDERED PRONOUN. A RATCHET, BECAUSE THE DEBT IS REAL AND PRE-EXISTING.
//
// Rule 0 names four shapes the single-patient ancestry leaks in. Shape 1, the patient's NAME, is
// checked above and is the shape that never actually occurs. **Shape 2 is the one that does**, and
// until now nothing counted it: the file calls the caregiver "she" in roughly a dozen comments,
// inherited from an app written for one family. Most users are not women, and the product has
// never asked anyone's gender for this purpose.
//
// This is a COUNT, not a ban, because three categories of hit are legitimate and a ban would make
// the suite unrunnable until all of them were rewritten:
//   * Aaron by name in the same sentence -- "so Aaron can change his mind", "Aaron himself said".
//     He is the owner, not a patient.
//   * The search stop-word list, which necessarily contains `he she they them their his her`.
//   * Search test fixtures that quote what a user might type.
// The rest are debt and are logged as their own task. A ratchet is the right shape for debt: a new
// one fails immediately, and clearing one requires lowering the number, so it cannot drift back up
// quietly either.
//
// Found by the app-v88 audit, which caught TWO NEW ONES I had just written -- in the release whose
// own brief quotes this rule. Counting it is cheaper than remembering it.
{
  const PRONOUNS_ALLOWED = 32;  // app-v89: 36 -> 32. Four fell out with the v43 pricing comment and the old plans copy. The ratchet asked for the number, which is the whole point of it being two-sided.
  const src = (files.find(f => f.name === 'index.html') || { raw: '' }).raw;
  const hits = (src.match(/\b(?:she|her|hers|herself|his|him|himself)\b|\bhe\b/gi) || []).length;
  t('no NEW gendered pronoun has been added to the file (Rule 0 shape 2)',
    hits <= PRONOUNS_ALLOWED,
    hits + ' found, ratchet allows ' + PRONOUNS_ALLOWED + (hits > PRONOUNS_ALLOWED ? ' -- write they/them' : ''));
  t('and the ratchet is not slack -- lower it when the debt is cleared',
    hits >= PRONOUNS_ALLOWED,
    hits + ' found, ratchet set at ' + PRONOUNS_ALLOWED + (hits < PRONOUNS_ALLOWED ? ' -- lower it to ' + hits : ''));
}

console.log('\n' + pass + '/' + (pass + fail) + ' checks passed' + (fail ? '  <-- FAIL' : ''));
process.exit(fail ? 1 : 0);
