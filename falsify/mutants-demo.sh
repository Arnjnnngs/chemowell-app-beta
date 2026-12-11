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

MUTANT_DESC_10="the seeded seen-version drifts, so the What's New modal greets every visitor"
p = "__demoMem.set('chemowell-app-seen-version', \"app-v96-demo\");"
r = "__demoMem.set('chemowell-app-seen-version', \"app-v95\");"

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

MUTANT_DESC_18="the version patch is dropped, so the demo is indistinguishable from the beta"
p = "const APP_VERSION = 'app-v96-demo';"
r = "const APP_VERSION = 'app-v96';"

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

MUTANT_DESC_26="a sample row is dated in the future again"
p = "const ts = (typeof e.ts === 'number' && e.ts > now - 60000) ? now - 90000 : e.ts;"
r = "const ts = e.ts;"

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
