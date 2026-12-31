const test = require('node:test'), assert = require('node:assert'), G = require('../js/guide.js');
const lib = require('../manuals/library.json');
const get = n => lib.flatMap(g => G.normalise(g).variants).find(v => v.names.includes(n));
test('every library guide is complete', () => {
  for (const g of lib) { const n = G.normalise(g); assert.ok(n && /^[tf][0-9a-f]{32}$/.test(n.key)); for (const v of n.variants) { assert.ok(v.names.length); assert.notEqual(v.stops, 'unstated'); assert.ok(v.proof.stops && v.proof.avoid); } }
  assert.equal(new Set(lib.map(g => g.key)).size, lib.length);
});
test('one manual, different movements', () => {
  assert.equal(get('7S26').stops, 'no'); assert.equal(get('4R36').stops, 'yes');
  assert.equal(G.avoidNow(get('7S26'), 3), true); assert.equal(G.avoidNow(get('7S35'), 3), false);
  assert.equal(G.avoidNow(get('5345'), 21), true); assert.equal(G.avoidNow(get('5345'), 1), false); assert.equal(G.avoidNow(get('5345'), 20), false);
  assert.match(G.timeSteps(get('5345'), 'yes')[1], /past the time/); assert.match(G.timeSteps(get('7S26'), 'no')[1], /before the time/);
  const s = G.dateSteps(get('7S26'), { today: 1, yesterday: 31, yesterdayName: 'Thursday' }).join(' ');
  assert.match(s, /clockwise until the date shows yesterday, 31/); assert.match(s, /counterclockwise until the day shows Thursday/);
});
test('file name picks the movement only when it is clear', () => {
  const s = lib.find(g => /Seiko/.test(g.name));
  assert.equal(G.guess(s, 'bb2bd8b6-7S26.pdf'), 0); assert.equal(G.guess(s, 'manual.pdf'), -1); assert.equal(G.guess(s, '7S26-4R36.pdf'), -1);
});
test('a quote that is not in the manual is not trusted', () => {
  const mk = text => G.normalise({ name: 'X', variants: [{ kind: 'crown', stops: 'yes', avoid: [21, 1], calendar: 'date', proof: { stops: { page: 1, text } } }] });
  assert.equal(G.verify(mk('second hand stops'), 'The se-\ncond  hand stops.').variants[0].stops, 'yes');
  assert.equal(G.verify(mk('move the hand five'), 'move the x\nhand five').variants[0].stops, 'yes');
  assert.equal(G.verify(mk('between 9 p.m.'), 'between 19 p.m.').variants[0].stops, 'unstated');
  const bad = G.verify(mk('second hand halts'), 'The second hand stops.').variants[0];
  assert.equal(bad.stops, 'unstated'); assert.deepEqual(bad.doubts, ['stops', 'avoid']); assert.deepEqual(bad.avoid, [21, 1]);
});
test('bad data is refused or made safe', () => {
  for (const x of [null, 3, {}, { variants: [] }, { name: 'a', variants: ['x'] }]) assert.equal(G.normalise(x), null);
  const v = G.normalise({ name: 'a', variants: [{ kind: 'zap', avoid: [99, 1], approachMin: 900, before: [1, 'ok'], care: 'no' }] }).variants[0];
  assert.deepEqual([v.kind, v.avoid, v.approachMin, v.before, v.care], ['other', null, 15, ['ok'], []]);
});
test('the key ignores layout but not wording', async () => {
  const a = 'Pull the crown out. '.repeat(30);
  assert.equal(await G.keyOf(a), await G.keyOf(a.replace(/ /g, '\n '))); assert.notEqual(await G.keyOf(a), await G.keyOf(a + 'x'));
  assert.match(await G.keyOf('', new Uint8Array([1])), /^f/);
});
test('page breaks do not change the key, and long scans are not mistaken for text', async () => {
  const item = str => [{ str, hasEOL: true }], w = 'Pull the crown out. '.repeat(15);
  const one = G.pageText(1, item(w + w)), two = G.pageText(1, item(w)) + G.pageText(2, item(w));
  assert.equal(await G.keyOf(one), await G.keyOf(two));
  const blank = Array.from({ length: 120 }, (_, i) => G.pageText(i + 1, [])).join('');
  const a = await G.keyOf(blank, new Uint8Array([1])), b = await G.keyOf(blank, new Uint8Array([2]));
  assert.match(a, /^f/); assert.notEqual(a, b);
});
test('a battery number is shown only when the manual prints it', () => {
  const mk = (type, text) => G.verify(G.normalise({ name: 'X', variants: [{ kind: 'crown', start: 'battery', battery: { type }, proof: { battery: { page: 1, text } } }] }), 'Battery: One silver oxide battery (Type: SR920SW)').variants[0];
  assert.equal(mk('SR920SW', 'silver oxide battery (Type: SR920SW)').battery.type, 'SR920SW');
  for (const v of [mk('SR927SW', 'silver oxide battery (Type: SR920SW)'), mk('SR927SW', 'battery (Type: SR927SW)')]) { assert.equal(v.battery, null); assert.deepEqual(v.doubts, ['battery']); assert.match(G.batteryText(v), /couldn't find/); }
  assert.match(G.batteryText(get('5345')), /SR920SW.*2 years/); assert.match(G.batteryText(get('7S26')), /no battery.*swing/); assert.match(G.batteryText(get('4R36')), /no battery.*wind/);
});
