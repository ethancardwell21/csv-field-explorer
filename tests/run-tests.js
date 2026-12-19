// Optional command-line test runner (needs Node.js; the tool itself does not).
// Runs the same checks as the Self-test button (CSV checks against the sample files on disk, plus the Pipeline checks).
//   node tests\run-tests.js
'use strict';
const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(dir, 'explorer.html'), 'utf8');
function script(id) {
  const m = html.match(new RegExp('<script id="' + id + '"[^>]*>([\\s\\S]*?)<\\/script>'));
  if (!m) { console.error('Could not find the ' + id + ' script in explorer.html'); process.exit(2); }
  return m[1];
}
const sandbox = {};
// js-yaml attaches itself to globalThis, which is the window in a browser.
new Function('window', 'globalThis', script('cfe-yaml'))(sandbox, sandbox);
new Function('window', script('cfe-pipe'))(sandbox);
new Function('window', script('cfe-core'))(sandbox);
const CFE = sandbox.CFE;

const read = (f) => CFE.decodeBuffer(fs.readFileSync(path.join(dir, f))).text;
const results = CFE.selfTest({
  sample: read('sample.csv'),
  malformed: read('sample_malformed.csv'),
  plain: read('sample_plain.csv'),
  kibana: read('sample_kibana.json'),
}).concat(sandbox.CFEP.selfTest());

let failed = 0;
for (const r of results) {
  if (!r.pass) failed++;
  console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${r.name}${r.pass ? '' : '\n      ' + r.detail}`);
}
console.log(`\n${results.length - failed} of ${results.length} checks passed`);
process.exit(failed ? 1 : 0);
