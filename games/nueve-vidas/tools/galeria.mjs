/* Nueve Vidas · galería de capturas para revisar el arte.
 * Fotografía cada sección de tools/sprites.html y cada nivel a mitad de una
 * oleada avanzada, con unidades colocadas por un bot sencillo.
 *
 * Uso:
 *   node tools/galeria.mjs <carpeta>                    → hoja de sprites y todos los niveles
 *   node tools/galeria.mjs <carpeta> sprites            → solo la hoja de sprites
 *   node tools/galeria.mjs <carpeta> patio-de-carga:7   → un nivel en la oleada 7
 * Variables: ZOOM (aumento de la hoja, 5), W y H (ventana, 1280x800), DPR (1),
 *            CROP=1 (solo el tablero), SECS (segundos simulados, 10), UNITS (unidades, 10). */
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
const out = process.argv[2];
if (!out) { console.error('Uso: node tools/galeria.mjs <carpeta> [sprites | nivel[:oleada] ...]'); process.exit(1); }
fs.mkdirSync(out, { recursive: true });
const args = process.argv.slice(3);
const wantSprites = !args.length || args.includes('sprites');
const levelArgs = args.filter((a) => a !== 'sprites');

const W = Number(process.env.W) || 1280, H = Number(process.env.H) || 800, DPR = Number(process.env.DPR) || 1;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: DPR });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

if (wantSprites) {
  await page.setViewportSize({ width: 1500, height: 900 });
  await page.goto('file://' + path.join(root, 'tools', 'sprites.html') + '?z=' + (process.env.ZOOM || 5));
  await page.waitForTimeout(400);
  const heads = await page.$$('h2');
  for (let i = 0; i < heads.length; i++) {
    const row = await heads[i].evaluateHandle((h) => h.nextElementSibling);
    await row.asElement().screenshot({ path: path.join(out, `hoja-${String(i).padStart(2, '0')}.png`) });
  }
  console.log(`hoja de sprites: ${heads.length} secciones`);
  await page.setViewportSize({ width: W, height: H });
}

let levels = levelArgs.map((a) => { const [id, wave] = a.split(':'); return { id, wave: Number(wave) || 0 }; });
if (!levelArgs.length && !args.includes('sprites')) {
  await page.goto('file://' + path.join(root, 'index.html'));
  await page.waitForFunction(() => globalThis.TD && TD.levels && TD.levels.length);
  levels = await page.evaluate(() => TD.levels.map((l) => ({ id: l.id, wave: 0 })));
}

for (const lv of levels) {
  await page.goto('file://' + path.join(root, 'index.html') + '?dev&nivel=' + lv.id);
  await page.waitForSelector('.screen-intro', { timeout: 8000 });
  await page.click('[data-action="play"]');
  await page.waitForSelector('#overlay', { state: 'hidden' });
  const st = await page.evaluate(({ wave, secs, units }) => {
    const ui = TD.ui, g = ui.game, map = g.map, TILE = TD.TILE;
    if (!wave) wave = Math.max(2, Math.round(g.totalWaves * 0.7));
    g.cans = 99999;
    const cover = (c, r, range) => {
      let k = 0; const cx = (c + 0.5) * TILE, cy = (r + 0.5) * TILE;
      for (const p of map.paths) for (let d = 0; d < p.length; d += TILE / 2) { const q = map.posAt(p, d); if (Math.hypot(q.x - cx, q.y - cy) <= range * TILE) k++; }
      return k;
    };
    const order = g.availableTowers;
    for (let i = 0; i < units; i++) {
      const def = order[i % order.length];
      let best = null, bs = -1;
      for (let r = 0; r < map.rows; r++) for (let c = 0; c < map.cols; c++) {
        if (!map.isBuildable(c, r) || g.towerAt(c, r)) continue;
        const near = g.towers.some((t) => Math.abs(t.c - c) + Math.abs(t.r - r) < 2);
        const sc = cover(c, r, def.levels[0].range) - (near ? 3 : 0) + ((c * 7 + r * 13) % 5) * 0.1;
        if (sc > bs) { bs = sc; best = { c, r }; }
      }
      if (!best) break;
      const t = g.build(def, best.c, best.r);
      if (t && i % 2 === 0) g.upgrade(t);
      if (t && i % 4 === 0) g.upgrade(t);
    }
    g.cans = 300 + wave * 20;
    g.waveIndex = Math.min(g.totalWaves, wave) - 2;
    g.state = 'countdown';
    g.startNextWave(false);
    for (let i = 0; i < secs * 30; i++) g.update(1 / 30);
    ui.refreshWavePanel(); ui.refreshShop();
    return { wave: g.currentWaveNumber, state: g.state, enemies: g.enemies.length, K: ui.renderer.K };
  }, { wave: lv.wave, secs: Number(process.env.SECS) || 10, units: Number(process.env.UNITS) || 10 });
  await page.waitForTimeout(900);
  const file = path.join(out, `nivel-${lv.id}.png`);
  if (process.env.CROP) await page.locator('#game').screenshot({ path: file });
  else await page.screenshot({ path: file });
  const ms = await page.evaluate(() => { const r = TD.ui.renderer; return `${Math.round(r.frameMs)} entre cuadros, ${r.drawMs.toFixed(1)} de dibujo`; });
  console.log(`${lv.id}: oleada ${st.wave} · ${st.enemies} enemigos · K ${st.K} · ${ms} ms por cuadro`);
}

await browser.close();
if (errors.length) { console.log('ERRORES:'); for (const e of [...new Set(errors)].slice(0, 12)) console.log(' -', e); process.exit(1); }
console.log('Sin errores. Capturas en', out);
