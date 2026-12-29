// Opens the page in Chromium with a fixed clock and stand-ins for Claude and the shared store.
const path = require('path'), fs = require('fs'), { chromium } = require('playwright');
const root = path.join(__dirname, '..'), pdfjs = path.dirname(require.resolve('pdfjs-dist/build/pdf.js'));
const types = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json' };
exports.launch = () => chromium.launch();
exports.open = async (browser, { time, claude = true, answer = null, db = {}, size = { width: 1100, height: 800 }, zone = 'Africa/Johannesburg', frozen = false }) => {
  const ctx = await browser.newContext({ viewport: size, timezoneId: zone }), p = await ctx.newPage(); p.errors = []; p.setDefaultTimeout(10000);
  p.on('pageerror', e => p.errors.push(e.message));
  await ctx.route('**/*', r => {
    const u = new URL(r.request().url());
    if (u.host === 'cdnjs.cloudflare.com') return r.fulfill({ path: path.join(pdfjs, path.basename(u.pathname)), contentType: types.js, headers: { 'access-control-allow-origin': '*' } });
    if (u.host !== 'watch.test') return u.protocol === 'blob:' || u.protocol === 'data:' ? r.continue() : r.abort();
    const f = path.join(root, u.pathname === '/' ? 'index.html' : u.pathname);
    return fs.existsSync(f) ? r.fulfill({ path: f, contentType: types[f.split('.').pop()] }) : r.fulfill({ status: 404 });
  });
  await p.clock.install({ time: new Date(Date.parse(time) - (frozen ? 60000 : 0)) });
  await p.addInitScript(({ claude, answer, db }) => {
    if (!claude) return;
    window.asked = 0; window.stored = db; const snap = (id, d) => ({ id, exists: !!d, data: () => d });
    const use = { sample: { limits: async () => ({ images: true }), json: async q => { window.asked++; window.prompt = q; return answer; } },
      db: { doc: k => ({ get: async () => snap(k.split('/')[1], stored[k]), set: async v => { stored[k] = v; } }), collection: () => ({ limit: () => ({ get: async () => ({ docs: [] }) }) }) } };
    window.claude = { use: async n => use[n] || null };
  }, { claude, answer, db });
  await p.goto('https://watch.test/'); await p.waitForFunction(() => document.querySelectorAll('#manual option').length > 2);
  if (frozen) await p.clock.pauseAt(new Date(time)); // Otherwise the clock also runs in real time, and a busy machine shifts the result.
  p.text = id => p.locator('#' + id).innerText();
  p.choose = async (name, variant) => { await p.selectOption('#manual', { label: name }); if (variant) await p.selectOption('#variant', { label: variant }); await p.clock.runFor(100); };
  p.until = async (re, step = 500, max = 900) => { for (let i = 0; i < max; i++) { if (re.test(await p.text('say'))) return p.evaluate(() => Date.now()); const m = /^(\d+):(\d\d)$/.exec(await p.locator('#count').textContent()), left = m ? m[1] * 60 + +m[2] : 0; await p.clock.runFor(left > 4 ? (left - 3) * 1000 : step); } throw new Error('never saw ' + re + ', saw: ' + await p.text('say')); };
  return p;
};
exports.pdf = async (browser, html) => { const p = await browser.newPage(); await p.setContent(html); const b = await p.pdf(); await p.close(); return b; };
