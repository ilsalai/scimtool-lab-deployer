/* Nueve Vidas · capturas en teléfono y tableta.
 * Abre el juego con emulación táctil en varios tamaños, coloca unas unidades,
 * lanza una oleada y fotografía: la presentación del nivel, la partida, la
 * unidad elegida y la pausa. Además mide lo que un dedo necesita: que no haya
 * scroll y que ningún botón visible mida menos de 40 px.
 *
 * Uso: node tools/movil.mjs <carpeta> [tamaños] [nivel]
 *   tamaños: lista separada por comas, por defecto 852x393,667x375,393x852,1180x820,820x1180
 * Termina con código 1 si hay errores de consola, scroll o botones pequeños. */
import path from 'node:path';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = (() => {
  for (const spec of ['playwright', process.env.PLAYWRIGHT_PATH, '/opt/node-tools/node_modules/playwright']) {
    if (!spec) continue;
    try { return require(spec); } catch (e) { /* siguiente */ }
  }
  throw new Error('No encuentro playwright. Instálalo con: npm i -g playwright');
})();

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const [out, sizesArg = '852x393,667x375,393x852,1180x820,820x1180', levelId = 'gran-despensa'] = process.argv.slice(2);
if (!out) { console.error('Uso: node tools/movil.mjs <carpeta> [tamaños] [nivel]'); process.exit(1); }
fs.mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
let bad = 0;
for (const sz of sizesArg.split(',')) {
  const [w, h] = sz.split('x').map(Number);
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('file://' + path.join(root, 'index.html') + '?dev&nivel=' + levelId);
  await page.waitForTimeout(400);
  // Un teléfono en vertical solo muestra el aviso de girar.
  if (await page.evaluate(() => getComputedStyle(document.getElementById('rotate')).display !== 'none')) {
    await page.screenshot({ path: path.join(out, `${sz}-girar.png`) });
    console.log(`${sz}: pide girar el teléfono`);
    bad += errors.length; await ctx.close(); continue;
  }
  await page.screenshot({ path: path.join(out, `${sz}-presentacion.png`) });
  await page.tap('[data-action="play"]');
  await page.waitForSelector('#overlay', { state: 'hidden' });
  await page.evaluate(() => {
    const ui = TD.ui, g = ui.game, map = g.map, T = TD.TILE;
    g.cans = 3000;
    const nearPath = (c, r) => map.paths.some((p) => { for (let d = 0; d < p.length; d += T / 2) { const q = map.posAt(p, d); if (Math.hypot(q.x - (c + 0.5) * T, q.y - (r + 0.5) * T) < T * 1.2) return true; } return false; });
    let n = 0;
    for (let r = 0; r < map.rows && n < 6; r++) for (let c = 0; c < map.cols && n < 6; c++) {
      if (!map.isBuildable(c, r) || g.towerAt(c, r) || (c + r) % 3 || !nearPath(c, r)) continue;
      g.build(g.availableTowers[n % g.availableTowers.length], c, r); n++;
    }
    ui.startWave();
    for (let i = 0; i < 60 * 6; i++) g.update(1 / 60);
    ui.refreshShop();
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(out, `${sz}-partida.png`) });
  await page.evaluate(() => TD.ui.select(TD.ui.game.towers[0]));
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(out, `${sz}-unidad.png`) });
  const m = await page.evaluate(() => {
    const vis = [...document.querySelectorAll('#hud button, #sidebar button')].filter((b) => b.offsetParent && getComputedStyle(b).visibility !== 'hidden');
    // La zona de toque puede ser mayor que el dibujo: un ::before absoluto la agranda (botones flotantes del HUD).
    const zona = (b) => {
      const r = b.getBoundingClientRect(), s = getComputedStyle(b, '::before');
      let top = r.top, bottom = r.bottom, left = r.left, right = r.right;
      if (s.content !== 'none' && s.position === 'absolute') { top += parseFloat(s.top) || 0; bottom -= parseFloat(s.bottom) || 0; left += parseFloat(s.left) || 0; right -= parseFloat(s.right) || 0; }
      return { w: Math.round(Math.min(innerWidth, right) - Math.max(0, left)), h: Math.round(Math.min(innerHeight, bottom) - Math.max(0, top)) };
    };
    const small = vis.map((b) => ({ t: (b.getAttribute('aria-label') || b.textContent || '').trim().slice(0, 20), ...zona(b) })).filter((x) => x.h < 40 || x.w < 32);
    const doc = document.documentElement;
    return { scroll: doc.scrollWidth > innerWidth || (doc.scrollHeight > innerHeight && getComputedStyle(document.getElementById('stage')).flexDirection !== 'column'), small };
  });
  await page.evaluate(() => TD.ui.showPause());
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(out, `${sz}-pausa.png`) });
  const issues = [m.scroll ? 'hay scroll' : '', m.small.length ? `botones pequeños: ${m.small.map((s) => `${s.t} ${s.w}×${s.h}`).join(', ')}` : '', ...errors].filter(Boolean);
  console.log(`${sz}: ${issues.length ? issues.join(' · ') : 'bien'}`);
  bad += issues.length;
  await ctx.close();
}
await browser.close();
if (bad) process.exit(1);
console.log('Capturas en', out);
