const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http');
const out = process.argv[2];
const times = process.argv[3] ? process.argv[3].split(',').map(Number) : null;
const FPS = 24, DUR = 60;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.ttf': 'font/ttf' };
const srv = http.createServer((q, s) => {
  const f = path.join(__dirname, q.url.split('?')[0].replace(/^\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); s.end(); } else { s.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); s.end(d); } });
}).listen(0, async () => {
  const port = srv.address().port;
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', e => console.error('PAGEERR', e.message));
  page.on('console', m => { if (m.type() === 'error') console.error('CONSOLE', m.text()); });
  await page.goto(`http://localhost:${port}/index.html#render`);
  await page.waitForFunction(() => window.__loaded === true, null, { timeout: 120000 });
  const list = times || Array.from({ length: FPS * DUR }, (_, i) => i / FPS);
  const t0 = Date.now();
  for (let i = 0; i < list.length; i++) {
    const t = list[i];
    const data = await page.evaluate(t => { render(t); return document.getElementById('c').toDataURL('image/jpeg', 0.93); }, t);
    const name = times ? `t${String(t).replace('.', '_')}.jpg` : `f${String(i).padStart(5, '0')}.jpg`;
    fs.writeFileSync(path.join(out, name), Buffer.from(data.split(',')[1], 'base64'));
    if (!times && i % 120 === 0) console.log('frame', i, ((Date.now() - t0) / 1000).toFixed(0) + 's');
  }
  await browser.close(); srv.close();
});
