# Mutants for test/demo-isolation.mjs. The suite's whole job is to prove the demo cannot touch the
# real app's data, so each mutant breaks exactly that and the suite must go RED.
# Target is demo/index.html, which is GENERATED -- so these also prove the generator's output is
# what is being protected, not the generator's intentions.

MUTANT_DESC_1="the shim writes through to real localStorage on setItem"
p = "  setItem: (k, v) => { __demoMem.set(String(k), String(v)); },"
r = "  setItem: (k, v) => { __demoMem.set(String(k), String(v)); window.localStorage.setItem(String(k), String(v)); },"

MUTANT_DESC_2="the shim reads from real localStorage when it has no value of its own"
p = "  getItem: (k) => (__demoMem.has(String(k)) ? __demoMem.get(String(k)) : null),"
r = "  getItem: (k) => (__demoMem.has(String(k)) ? __demoMem.get(String(k)) : window.localStorage.getItem(String(k))),"

MUTANT_DESC_3="the shim is no longer NAMED localStorage, so every call falls through to the real one"
p = "const localStorage = {"
r = "const __notLocalStorage = {"

MUTANT_DESC_4="the preview banner is gone"
p = "DEMO_MODE ? h('div', { 'data-demo-banner': 'true'"
r = "false ? h('div', { 'data-demo-banner': 'true'"

MUTANT_DESC_5="the banner stops asking visitors not to enter real information"
p = "'Sample data. Please don\\u2019t enter real information \\u2014 it all resets when you reload.'"
r = "'Have a look around.'"

MUTANT_DESC_6="the waitlist link points somewhere else"
p = "const DEMO_WAITLIST_URL = 'https://card.apexdigitalprecision.com/#chemowell-waitlist';"
r = "const DEMO_WAITLIST_URL = 'https://example.com/';"

MUTANT_DESC_7="the header pill says BETA again, so the preview looks like the real beta"
p = "DEMO_MODE ? 'DEMO' : 'BETA'"
r = "'BETA'"

MUTANT_DESC_8="the beta's date-override developer box is shown to visitors"
p = "(TEST_MODE && !DEMO_MODE) ? h('div', { style: { maxWidth: '720px', margin: '8px auto 0' } }, ...renderTestingControls()) : null,"
r = "TEST_MODE ? h('div', { style: { maxWidth: '720px', margin: '8px auto 0' } }, ...renderTestingControls()) : null,"

MUTANT_DESC_9="the sample is never seeded, so the demo opens on the first-run setup screen"
p = "})();\n// =================== END DEMO BUILD HEADER"
r = "});\n// =================== END DEMO BUILD HEADER"

# R4-7: was pinned to "app-v96-demo" / "app-v95" and would have broken on the next legitimate
# release, which is the mistake Rule 5 names explicitly. Prefixing the seeded value makes it drift
# from whatever the build declares, whatever that is.
MUTANT_DESC_10="the seeded seen-version drifts, so the What's New modal greets every visitor"
p = "set('chemowell-app-seen-version', \""
r = "set('chemowell-app-seen-version', \"stale-"

MUTANT_DESC_11="sessionStorage is not shadowed, so the demo writes the last-open tab to the device"
p = "const sessionStorage = {"
r = "const __notSessionStorage = {"

MUTANT_DESC_12="the temperature unit reverts to an abbreviation, so readings are silently converted"
p = "unit: 'Fahrenheit',"
r = "unit: 'F',"

MUTANT_DESC_13="the weight unit reverts to an abbreviation, so readings are silently converted"
p = "unit: 'lbs',"
r = "unit: 'lb',"

MUTANT_DESC_14="a paused medication is back at the top of Home"
p = "{ id: 'demo-bowel2', name: 'Loperamide', sub: 'Diarrhea', quickLog: true, gapH: 8,"
r = "{ id: 'demo-bowel2', name: 'Loperamide', sub: 'Diarrhea', quickLog: true, gapH: 8, paused: true,"

MUTANT_DESC_15="a render-blocking CDN script is back, so a hanging CDN blanks the page at the gala"
p = "<!-- capacitor core bundle omitted in the demo build:"
r = "<script src=\"https://cdn.jsdelivr.net/npm/@capacitor/core@8.4.2/dist/capacitor.js\"></script><!-- capacitor core bundle omitted in the demo build:"

MUTANT_DESC_16="the notification permission prompt is back, and permission persists per origin"
p = "  if (DEMO_MODE) return false; // see tools/build-demo.mjs 6d"
r = "  if (false) return false; // see tools/build-demo.mjs 6d"

MUTANT_DESC_17="the demo can fire notifications again"
# Anchored on the function signature as well as the gate: D11 added a SECOND gate with byte-identical
# text, so the bare line now matches twice and the sweeper rightly refused to score it rather than
# calling it SURVIVED. A mutant that does not apply is not a mutant that was missed.
p = "function sendNotif(rawTitle, body, tag) {\n  if (DEMO_MODE) return;"
r = "function sendNotif(rawTitle, body, tag) {\n  if (false) return;"

# R4-7: was pinned to two exact version strings. The property that matters is the -demo suffix,
# not the number in front of it, so strip the suffix instead.
MUTANT_DESC_18="the version patch is dropped, so the demo is indistinguishable from the beta"
p = "-demo';"
r = "';"

MUTANT_DESC_19="the banner reverts to a claim the Voice already ruled false"
p = "Sample data. Please don\\u2019t enter real information \\u2014 it all resets when you reload."
r = "Sample data. Please don\\u2019t enter real information \\u2014 nothing here is saved."

MUTANT_DESC_20="the native permission retry is ungated, so the second notification door reopens"
p = "async function retryNotifPermission() {\n  if (DEMO_MODE) return;"
r = "async function retryNotifPermission() {\n  if (false) return;"

# 21 used to break a DEMO_MODE gate on the Settings tour button. That gate is gone by design: the
# button now replays the DEMO tour, which is safe, so the old anchor matched nothing and the sweep
# correctly reported DID NOT APPLY. Re-aimed at the class that is still live -- somebody edits the
# tour and loses a step, so the guide silently skips part of the app. 4f.11 pins the count.
MUTANT_DESC_21="a demo tour step is lost, so the guide skips part of the app"
p = "  { target: 'nav-symptoms', title: 'Symptoms',\n    text: 'Symptoms like nausea, pain or fever are logged here, so there is a clear record to show the care team rather than trying to remember.',\n    next: 'Next', navTarget: 'symptoms' },\n"
r = ""

MUTANT_DESC_22="Settings claims the visitor's data is kept on their device"
p = "'Preview only \\u2014 nothing here is stored. Everything resets when you reload.'"
r = "'Profiles, plans, home screen, units, and app data are all stored on this device.'"

MUTANT_DESC_23="the iOS standalone meta is back, so the preview installs as an app"
p = "<!-- apple-mobile-web-app-capable omitted in the demo build"
r = "<meta name=\"apple-mobile-web-app-capable\" content=\"yes\"><!-- apple-mobile-web-app-capable omitted in the demo build"

MUTANT_DESC_24="Help tells the visitor to add the preview to their Home Screen again"
p = "It is here to be looked at, not installed."
r = "On iPhone, tap Share, then Add to Home Screen."

MUTANT_DESC_25="the browser notice card tells every web visitor to install the preview"
p = "const homeScreenPoint = DEMO_MODE ? ['This is a preview'"
r = "const homeScreenPoint = false ? ['This is a preview'"

# Re-anchored. 26 broke the one-line clamp, and audit round 4 showed the clamp itself was the
# defect (it stamped every moved row with the same instant), so it is gone and the spread replaced
# it. This disables the spread entirely, which puts rows back in the future.
MUTANT_DESC_26="a sample row is dated in the future again"
p = "const late = entries.filter(e => typeof e.ts === 'number' && e.ts > now - 60000)"
r = "const late = entries.filter(e => false)"

MUTANT_DESC_27="the demo gets the app's real setup walkthrough, which tells a stranger to add a medication"
p = "const TOUR_STEPS = DEMO_MODE ? ["
r = "const TOUR_STEPS = false ? ["

# Re-anchored. The first version of 28 broke an injected demo patch and SURVIVED -- rightly, because
# the app's own load-time line below is what actually opens the tour, so the patch was dead code and
# is now deleted. This breaks the line that does the work.
MUTANT_DESC_28="the tour no longer starts for a visitor"
p = "if (!getPrefsDB().tourDone && (getPrefsDB().patientName || '').trim()) { const savedStep"
r = "if (false) { const savedStep"

MUTANT_DESC_29="a demo tour step loses its way forward, stranding the visitor mid-guide"
p = "    next: 'Next', navTarget: 'reports' },\n  { target: 'nav-symptoms', title: 'Symptoms',"
r = "    navTarget: 'reports' },\n  { target: 'nav-symptoms', title: 'Symptoms',"

# ---------------------------------------------------------------------------------------------
# Mutants 30-34: one for each guard audit round 4 made necessary. 30 is the auditor's own survivor.
# ---------------------------------------------------------------------------------------------

# THE ONE THAT SURVIVED. The auditor wrote this and all 72 checks passed, because the read side was
# defended by a list of six strings naming window/globalThis/self and nothing else. 5.5 is now
# behavioural -- it plants a value in the real storage under a key the demo never seeded and
# requires the demo to read null -- so the route the bypass takes stopped mattering.
MUTANT_DESC_30="the shim falls back to real storage through a window alias the old check did not list"
p = "  getItem: (k) => (__demoMem.has(String(k)) ? __demoMem.get(String(k)) : null),"
r = "  getItem: (k) => (__demoMem.has(String(k)) ? __demoMem.get(String(k)) : top.localStorage.getItem(String(k))),"

# R4-1, the BLOCK. Symptoms written in a shape symptomEntries() cannot see: the screen the tour
# sends every visitor to reads "No symptoms logged yet", and the rows become doses in History.
MUTANT_DESC_31="the sample's symptoms go back to a shape the app cannot read"
p = "add({ medId: 'symptom_' + type, symptomType: type, ts,"
r = "add({ medId: 'symptom', symptomId: type, ts,"

# R4-2. Keeps the rows in the past -- 4f.9 and 4i.3 stay green -- and stamps them all alike, which
# is exactly what the first fix did and what only 4i.2 can see.
MUTANT_DESC_32="every later-today row is stamped the same minute again"
p = "late.forEach((e, i) => { e.ts = Math.round(lo + ((hi - lo) * (i + 1)) / (late.length + 1)); });"
r = "late.forEach((e) => { e.ts = hi; });"

# R4-3. The button was present and did nothing, because the permission call behind it is gated.
MUTANT_DESC_33="the dead notification button is back for a visitor to tap in vain"
p = "function notifPermissionStatusBlock() {\n  if (DEMO_MODE) return"
r = "function notifPermissionStatusBlock() {\n  if (false) return"

# R4-4. One of the four surfaces that still promised a stranger their data was kept.
MUTANT_DESC_34="the Account screen promises a visitor their data lives on their device"
p = ", DEMO_MODE ? 'Plan, patient profiles, and data export. Nothing in this preview is stored"
r = ", false ? 'Plan, patient profiles, and data export. Nothing in this preview is stored"

# ---------------------------------------------------------------------------------------------
# Mutants 35-40: one per guard audit round 5 made necessary. 36 and 37 are two of the three routes
# that survived the first version of 5.5.
# ---------------------------------------------------------------------------------------------

# R5-1, the BLOCK. A note keyed by timestamp instead of date: renderNotesView() sorts on
# date.localeCompare and throws, the screen never opens, and Report a problem shows the visitor the
# stack trace. Ninety checks passed this; 4k is what catches it.
MUTANT_DESC_35="a seeded note is keyed by timestamp again, so the Notes screen throws"
p = "{ id: 'demo-n1', date: dayKey(-2)"
r = "{ id: 'demo-n1', ts: now - 2 * DAY"

# SURVIVOR 1 of the auditor's nine route mutants. A fallback that forwards only app-shaped keys
# walked past the single canary the first 5.5 planted, because that canary was shaped like nothing
# in the app. The canaries now include one carrying the demo's own profile prefix.
MUTANT_DESC_36="the shim forwards app-shaped keys to real storage, which the single canary missed"
p = "  getItem: (k) => (__demoMem.has(String(k)) ? __demoMem.get(String(k)) : null),"
r = "  getItem: (k) => (__demoMem.has(String(k)) ? __demoMem.get(String(k)) : (String(k).indexOf('chemowell-app-') === 0 ? window.localStorage.getItem(String(k)) : null)),"

# SURVIVOR 2: the same leak reached by a route no string list would have named.
MUTANT_DESC_37="the same fallback reached through Reflect.get instead of a property access"
p = "  getItem: (k) => (__demoMem.has(String(k)) ? __demoMem.get(String(k)) : null),"
r = "  getItem: (k) => (__demoMem.has(String(k)) ? __demoMem.get(String(k)) : (String(k).indexOf('chemowell-app-') === 0 ? Reflect.get(window, 'localStorage').getItem(String(k)) : null)),"

# R5-3. The copy drifts back to naming two symptoms the picker does not offer.
MUTANT_DESC_38="the tour names symptoms the picker does not offer"
p = "'Symptoms like ' + SELECTABLE_SYMPTOM_IDS.slice(0, 3)"
r = "'Symptoms like nausea, pain or fever' + [].slice.call([]).slice(0, 3)"

# R5-2. One of the twelve promise surfaces goes back to telling a stranger their data is kept.
MUTANT_DESC_39="a Help topic promises the visitor their data stays on their device"
p = "(DEMO_MODE ? \"No. In the real app everything you enter stays on your own device"
r = "(false ? \"No. In the real app everything you enter stays on your own device"

# R5-7. An appointment loses the field the app reads, the way the first sample did.
MUTANT_DESC_40="a seeded appointment uses a field name the app does not read"
p = "{ id: 'demo-a1', title: 'Oncology check-up'"
r = "{ id: 'demo-a1', name: 'Oncology check-up'"
