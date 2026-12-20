const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const out = process.argv[2];
const times = process.argv[3] ? process.argv[3].split(',').map(Number) : null;
const FPS = 24, DUR = 60;
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', e => console.error('PAGEERR', e.message));
  await page.goto('file://' + path.resolve(__dirname, 'index.html') + '#render');
  await page.evaluate(() => window.ready);
  const list = times || Array.from({ length: FPS * DUR }, (_, i) => i / FPS);
  for (let i = 0; i < list.length; i++) {
    const t = list[i];
    const data = await page.evaluate(t => { render(t); return document.getElementById('c').toDataURL('image/jpeg', 0.93); }, t);
    const name = times ? `t${String(t).replace('.', '_')}.jpg` : `f${String(i).padStart(5, '0')}.jpg`;
    fs.writeFileSync(path.join(out, name), Buffer.from(data.split(',')[1], 'base64'));
  }
  await browser.close();
})();
