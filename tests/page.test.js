const { test, describe, before, after } = require('node:test'), assert = require('node:assert'), H = require('./harness.js');
const S = "Seiko Automatic Diver's Watch 4R and 7S", C = 'Casio Operation Guide 5345';
const near = (a, iso, ms = 200) => assert.ok(Math.abs(a - Date.parse(iso)) <= ms, new Date(a).toISOString() + ' vs ' + iso);
let b; before(async () => { b = await H.launch(); }); after(() => b.close());

describe('the page', { concurrency: 4 }, () => {
test('a second hand that stops: wait for 12, set, push in on the minute', async () => {
  const p = await H.open(b, { time: '2026-12-30T10:00:20Z', frozen: true }); await p.choose(C);
  assert.equal(await p.text('say'), 'Where is the second hand?'); assert.equal(await p.isVisible('#nodate'), false); assert.match(await p.text('battery'), /SR920SW/);
  await p.click('#tap'); await p.clock.runFor(100); assert.equal(await p.text('say'), 'Ready to set'); // 20 s ahead of the clock's 12
  await p.click('#start'); near(await p.until(/^Turn the minute hand forward/, 100), '2026-12-30T10:01:20Z');
  assert.match(await p.text('say'), /12:09, then back to 12:04/);
  near(await p.until(/^Your watch is set to 12:04/, 100), '2026-12-30T10:04:00Z'); assert.deepEqual(p.errors, []);
});
test('a second hand that keeps moving: push in as it passes 12, and say what is left over', async () => {
  const p = await H.open(b, { time: '2026-12-30T10:00:50Z', frozen: true }); await p.choose(S, '7S26, 7S36, 4R16');
  await p.click('#tap'); await p.clock.runFor(100); assert.match(await p.text('more'), /10 s ahead afterwards/);
  await p.click('#start'); await p.clock.runFor(100); assert.match(await p.text('say'), /Pull the crown out to the second click\. Turn the hands to 12:01, then forward to 12:04/);
  near(await p.until(/^Your watch is set to 12:04/, 100), '2026-12-30T10:03:50Z'); assert.match(await p.text('more'), /10 s ahead/); assert.deepEqual(p.errors, []);
});
test('a stopped watch starts when the clock reaches its second hand', async () => {
  const p = await H.open(b, { time: '2026-12-30T10:00:00Z', frozen: true }); await p.choose(S, '7S35, 4R15');
  await p.check('#ran'); await p.clock.runFor(100); await p.click('#start'); await p.fill('#stop', '37');
  near(await p.until(/^Your watch is set/, 100), '2026-12-30T10:03:37Z');
});
test('date advice follows the movement', async () => {
  const p = await H.open(b, { time: '2026-12-30T01:30:00Z' }); // 03:30 in Johannesburg
  await p.choose(S, '7S26, 7S36, 4R16'); assert.match(await p.text('nodate'), /day or date now.*21:00 to 04:00/); assert.equal(await p.isVisible('#setdate'), false);
  await p.choose(S, '7S35, 4R15'); assert.equal(await p.isVisible('#nodate'), false); assert.match(await p.text('dsteps'), /clockwise until the date shows yesterday, 29/);
  await p.click('#tap'); await p.check('#setdate'); await p.click('#start'); await p.clock.runFor(100);
  assert.match(await p.text('say'), /until the date changes to 30, then on to 3:3\d/);
});
const words = 'Acme 12 manual. Pull the crown to position B to set the time. The second hand will halt at once. Never alter the calendar from 10 pm until 2 am. '.repeat(4);
const answer = { name: 'Acme 12', variants: [{ names: ['A12'], kind: 'crown', timePos: 'position B', datePos: 'position A', stops: 'yes', approach: 'direct', avoid: [22, 2], calendar: 'date', before: ['<img src=x onerror=alert(1)>'], care: [],
  proof: { stops: { page: 1, text: 'The second hand will halt at once' }, avoid: { page: 1, text: 'Never alter the calendar from 10 pm until 2 am' } } }] };
const file = async (html, name = 'x.pdf') => ({ name, mimeType: 'application/pdf', buffer: await H.pdf(b, html) });
const said = (p, re) => p.waitForFunction(s => new RegExp(s).test(document.getElementById('mmsg').textContent), re.source, { timeout: 15000 });
test('a new manual is read once, then known to the next person', async () => {
  const p = await H.open(b, { time: '2026-12-30T10:00:00Z', answer });
  await p.setInputFiles('#pdf', await file(`<p>${words}</p>`)); await said(p, /has read this manual/);
  assert.match(await p.text('steps'), /pull the crown out to position B/); assert.match(await p.text('before'), /<img/); assert.match(await p.text('msrc'), /Nobody has checked/);
  const db = await p.evaluate(() => stored); assert.equal(Object.keys(db).length, 1); assert.ok(!JSON.stringify(db).includes(words.slice(0, 200)));
  const q = await H.open(b, { time: '2026-12-31T10:00:00Z', db }); // another browser, and the same words laid out differently
  await q.setInputFiles('#pdf', await file(`<h1 style="columns:2">${words}</h1>`, 'copy.pdf')); await said(q, /already know this manual/); assert.equal(await q.evaluate(() => asked), 0);
});
test('an invented quote makes the page ask the person instead', async () => {
  const bad = structuredClone(answer); bad.variants[0].proof.stops.text = 'The second hand is hacking';
  const p = await H.open(b, { time: '2026-12-30T10:00:00Z', answer: bad });
  await p.setInputFiles('#pdf', await file(`<p>${words}</p>`)); await said(p, /has read this manual/); await p.clock.runFor(100);
  assert.equal(await p.text('say'), 'Does the second hand stop?'); await p.click('#stopno'); await p.clock.runFor(100); assert.equal(await p.text('say'), 'Where is the second hand?');
});
test('other documents are not saved, and without Claude the page says what it can do', async () => {
  const p = await H.open(b, { time: '2026-12-30T10:00:00Z', answer: { notWatch: true } });
  await p.setInputFiles('#pdf', await file('<p>' + 'My bank letter. '.repeat(40))); await said(p, /nothing was saved/); assert.deepEqual(await p.evaluate(() => stored), {});
  const q = await H.open(b, { time: '2026-12-30T10:00:00Z', claude: false }); await q.setInputFiles('#pdf', await file(`<p>${words}</p>`)); await said(q, /only be read when this page is open in Claude/);
});
test('nothing is wider than a small phone', async () => {
  const p = await H.open(b, { time: '2026-12-30T10:00:00Z', size: { width: 360, height: 740 } }); await p.choose(S, '4R36'); await p.click('#tap');
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 360);
});
});
