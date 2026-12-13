/* Nueve Vidas · fotos de combate.
 * Coloca las unidades de un bando junto al camino, lanza una oleada y congela
 * el juego en los momentos que importan (anticipación, salto, zarpazo,
 * estampón, disparo, onda) para revisar las animaciones cuadro por cuadro.
 *
 * Uso: node tools/combate.mjs <carpeta> [nivel] [oleada]
 * Variables: W y H (ventana, 1280x800), SOLO (lista de momentos separados por coma: windup, disparo,
 *            impacto, caida, onda, salto, zarpazo, catapulta, estampon, estampon2, vineta). */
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
// Por defecto, un nivel con el plantel completo: en los primeros no hay catapulta y faltarían fotos.
const [out, levelId = 'patio-de-carga', waveArg = '8'] = process.argv.slice(2);
if (!out) { console.error('Uso: node tools/combate.mjs <carpeta> [nivel] [oleada]'); process.exit(1); }
fs.mkdirSync(out, { recursive: true });
const W = Number(process.env.W) || 1280, H = Number(process.env.H) || 800;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

await page.goto('file://' + path.join(root, 'index.html') + '?dev&nivel=' + levelId);
await page.waitForSelector('.screen-intro', { timeout: 8000 });
await page.click('[data-action="play"]');
await page.waitForSelector('#overlay', { state: 'hidden' });

await page.evaluate((wave) => {
  const ui = TD.ui, g = ui.game, map = g.map, TILE = TD.TILE;
  ui.screen = 'captura'; // el bucle sigue dibujando, pero ya no avanza el juego: lo movemos a mano
  g.cans = 99999;
  const cover = (c, r, range) => {
    let k = 0; const cx = (c + 0.5) * TILE, cy = (r + 0.5) * TILE;
    for (const p of map.paths) for (let d = 0; d < p.length; d += TILE / 2) { const q = map.posAt(p, d); if (Math.hypot(q.x - cx, q.y - cy) <= range * TILE) k++; }
    return k;
  };
  const order = g.availableTowers;
  for (let i = 0; i < order.length * 2; i++) {
    const def = order[i % order.length];
    let best = null, bs = -1;
    for (let r = 0; r < map.rows; r++) for (let c = 0; c < map.cols; c++) {
      if (!map.isBuildable(c, r) || g.towerAt(c, r)) continue;
      const near = g.towers.some((t) => Math.abs(t.c - c) + Math.abs(t.r - r) < 2);
      const sc = cover(c, r, Math.min(2, def.levels[0].range)) - (near ? 3 : 0) + ((c * 7 + r * 13) % 5) * 0.1;
      if (sc > bs) { bs = sc; best = { c, r }; }
    }
    if (!best) break;
    const t = g.build(def, best.c, best.r);
    if (t && i >= order.length) { g.upgrade(t); g.upgrade(t); }
    else if (t && i % 2) g.upgrade(t);
  }
  g.waveIndex = Math.min(g.totalWaves, wave) - 2;
  g.state = 'countdown';
  g.startNextWave(false);
  for (let i = 0; i < 60 * 3; i++) g.update(1 / 60);
  // Que pasen los segundos de «recién construida». La edad de cada unidad se cuenta desde su primer
  // dibujo, así que primero se dibuja una vez y después se adelanta el reloj.
  ui.renderer.draw(0, {});
  ui.renderer.t += 2;
}, Number(waveArg));

/** Avanza el juego hasta que se cumpla la condición; devuelve el recorte (en px de pantalla) alrededor de (x, y). */
async function until(name, maxSecs = 40) {
  const res = await page.evaluate(({ name, maxSecs }) => {
    const ui = TD.ui, g = ui.game, r = ui.renderer, S = TD.ART / TD.TILE;
    const conds = {
      windup: () => { const t = g.towers.find((t) => t.engaged && t.anim === 0 && t.def.attack !== 'melee'); return t && { x: t.x, y: t.y }; },
      salto: () => { const t = g.towers.find((t) => t.def.attack === 'melee' && t.anim > 0 && 1 - t.anim > 0.12 && 1 - t.anim < 0.2); return t && { x: (t.x + t.leapX) / 2, y: (t.y + t.leapY) / 2 }; },
      zarpazo: () => { const f = g.effects.find((f) => f.type === 'slash' && f.age > 0.03 && f.age < 0.09); return f && { x: f.x, y: f.y }; },
      estampon: () => { const f = g.effects.find((f) => f.type === 'splash' && f.age > 0.04 && f.age < 0.1); return f && { x: f.x, y: f.y }; },
      estampon2: () => { const f = g.effects.find((f) => f.type === 'splash' && f.age > 0.14 && f.age < 0.2); return f && { x: f.x, y: f.y }; },
      disparo: () => { const p = g.projectiles.find((p) => !p.lob && p.travel > 0 && p.travel < 40); return p && { x: p.tower.x, y: p.tower.y }; },
      onda: () => { const t = g.towers.find((t) => t.def.attack === 'pulse' && t.anim > 0.72); return t && { x: t.x, y: t.y }; },
      catapulta: () => { const p = g.projectiles.find((p) => p.lob && p.progress > 0.2 && p.progress < 0.5); return p && { x: (p.tower.x + p.tx) / 2, y: (p.tower.y + p.ty) / 2 }; },
      vineta: () => { const f = g.effects.find((f) => f.type === 'pow' && f.age > 0.07 && f.age < 0.12); return f && { x: f.x, y: f.y + 14 }; },
      caida: () => { const f = g.effects.find((f) => f.type === 'ko' && !f.hidden && f.age > 0.14 && f.age < 0.22); return f && { x: f.x, y: f.y }; },
      impacto: () => { const f = g.effects.find((f) => f.type === 'hit' && f.age > 0.02 && f.age < 0.06); return f && { x: f.x, y: f.y }; },
    };
    const fn = conds[name];
    for (let i = 0; i < maxSecs * 60; i++) {
      const at = fn();
      if (at) {
        r.draw(0, {});
        const rect = r.canvas.getBoundingClientRect(), k = rect.width / r.W;
        const cx = rect.left + (at.x * S + r.ox) * k, cy = rect.top + (at.y * S + r.oy) * k;
        const w = 150 * k, h = 110 * k;
        return { x: Math.max(rect.left, cx - w / 2), y: Math.max(rect.top, cy - h * 0.62), width: w, height: h };
      }
      g.update(1 / 60);
      r.draw(1 / 60, {});
      TD.anim.settings.shake = false; // las fotos sin sacudida
      if (g.finished) return null;
    }
    return null;
  }, { name, maxSecs });
  return res;
}

const todas = ['windup', 'disparo', 'impacto', 'caida', 'onda', 'salto', 'zarpazo', 'catapulta', 'estampon', 'estampon2', 'vineta'];
const shots = process.env.SOLO ? process.env.SOLO.split(',') : todas;
// Lo que el plantel del nivel no puede producir se salta de entrada, en vez de esperarlo 40 segundos.
const plantel = await page.evaluate(() => ({ lob: TD.ui.game.towers.some((t) => t.def.attack === 'lob'), melee: TD.ui.game.towers.some((t) => t.def.attack === 'melee'), pulse: TD.ui.game.towers.some((t) => t.def.attack === 'pulse') }));
const pide = { catapulta: 'lob', estampon: 'lob', estampon2: 'lob', salto: 'melee', zarpazo: 'melee', onda: 'pulse' };
let faltan = 0;
for (const name of shots) {
  if (pide[name] && !plantel[pide[name]]) { console.log(`${name}: este nivel no tiene esa unidad`); if (process.env.SOLO) faltan++; continue; }
  const clip = await until(name);
  if (!clip) { console.log(`${name}: no ocurrió`); faltan++; continue; }
  await page.waitForTimeout(60);
  await page.screenshot({ path: path.join(out, `${name}.png`), clip });
  console.log(`${name}: listo`);
}
await page.screenshot({ path: path.join(out, 'tablero.png') });
await browser.close();
if (errors.length) { console.log('ERRORES:'); for (const e of [...new Set(errors)].slice(0, 12)) console.log(' -', e); process.exit(1); }
if (faltan) { console.log(`Faltaron ${faltan} fotos. Capturas en ${out}`); process.exit(1); }
console.log('Sin errores. Capturas en', out);
