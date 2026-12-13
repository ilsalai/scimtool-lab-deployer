/* Nueve Vidas · prueba de humo con Chromium sin cabeza.
 * Abre el juego y recorre menú → nivel → partida: coloca unidades con clics de
 * verdad, fuerza la Rueda, gana un nivel del otro bando con la partida
 * acelerada y guarda capturas en la carpeta indicada.
 * Termina con código 1 si la página da errores de consola, si una unidad no
 * queda en la casilla pedida o si no se llega a la pantalla de victoria.
 * Uso: node tools/smoke.mjs <carpeta-de-salida>
 * Variables: RAIZ (carpeta con el index.html a probar; por defecto el juego. Sirve para pasarle
 *            la prueba a la copia que se empaqueta en la app: RAIZ=../nueve-vidas-app/www). */
import path from 'node:path';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

// Playwright puede estar instalado globalmente (npm i -g playwright); se busca en ambos lados.
const require = createRequire(import.meta.url);
const { chromium } = (() => {
  for (const spec of ['playwright', process.env.PLAYWRIGHT_PATH, '/opt/node-tools/node_modules/playwright']) {
    if (!spec) continue;
    try { return require(spec); } catch (e) { /* siguiente */ }
  }
  throw new Error('No encuentro playwright. Instálalo con: npm i -g playwright');
})();

const here = path.dirname(fileURLToPath(import.meta.url));
const root = process.env.RAIZ ? path.resolve(process.env.RAIZ) : path.join(here, '..');
const out = process.argv[2] || path.join(here, 'smoke-out');
fs.mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
const shot = (name) => page.screenshot({ path: path.join(out, name) });

/** Centro de una casilla en coordenadas de la página. El lienzo no es solo el tablero: lleva
 *  alrededor un margen decorativo, así que se le pregunta al renderizador dónde empieza el
 *  tablero (ox, oy) y cuánto mide todo (W, H), igual que hace el juego con cada clic. */
const tilePoint = async (c, r) => {
  const box = await page.locator('#game').boundingBox();
  const R = await page.evaluate(() => { const rd = TD.ui.renderer; return { W: rd.W, H: rd.H, ox: rd.ox, oy: rd.oy, art: TD.ART }; });
  return { x: box.x + ((R.ox + (c + 0.5) * R.art) / R.W) * box.width, y: box.y + ((R.oy + (r + 0.5) * R.art) / R.H) * box.height };
};
const clickTile = async (c, r) => { const p = await tilePoint(c, r); await page.mouse.click(p.x, p.y); };

/** Coloca una unidad desde la interfaz (tienda → casilla) y comprueba que quedó justo ahí. */
const build = async (id, c, r) => {
  await page.click(`.card[data-id="${id}"]`);
  await clickTile(c, r);
  const st = await page.evaluate(([c, r]) => {
    const g = TD.ui.game, t = g.towerAt(c, r);
    return { at: t ? t.def.id : null, all: g.towers.map((t) => `${t.def.id} (${t.c},${t.r})`), toast: document.getElementById('toasts').textContent };
  }, [c, r]);
  if (st.at !== id) {
    throw new Error(`"${id}" no quedó en la casilla (${c},${r}). En el tablero: ${st.all.join(', ') || 'nada'}.${st.toast ? ` Aviso en pantalla: «${st.toast}»` : ''}`);
  }
};

let failure = null;
try {
  await page.goto('file://' + path.join(root, 'index.html'));
  await page.waitForSelector('.screen-menu');
  await shot('01-menu.png');

  // Nueva partida → nacimiento → niveles
  await page.click('[data-action="new-game"]');
  await page.waitForSelector('.screen-born');
  await shot('02-born.png');
  await page.click('[data-action="levels"]');
  await page.waitForSelector('.screen-levels');
  await shot('03-levels.png');
  await page.click('.level-card[data-level="jardin-olvidado"]');
  await page.waitForSelector('.screen-intro');
  await shot('04-intro.png');
  await page.click('[data-action="play"]');
  await page.waitForSelector('#overlay', { state: 'hidden' });

  await build('vigia', 9, 4);
  await build('zarpas', 5, 7);
  await shot('05-placed.png');
  await page.click('#btn-wave');
  await page.click('#speed button[data-speed="3"]');
  await page.waitForTimeout(6000);
  // Un clic sobre la unidad la selecciona y abre su panel.
  await clickTile(9, 4);
  const picked = await page.evaluate(() => { const t = TD.ui.selected; return t ? `${t.def.id} (${t.c},${t.r})` : null; });
  if (picked !== 'vigia (9,4)') throw new Error(`El clic en (9,4) tenía que seleccionar al Vigía y seleccionó: ${picked || 'nada'}`);
  await shot('06-wave.png');
  const mid = await page.evaluate(() => ({ state: TD.ui.game.state, wave: TD.ui.game.currentWaveNumber, cans: TD.ui.game.cans, lives: TD.ui.game.lives, enemies: TD.ui.game.enemies.length, towers: TD.ui.game.towers.length }));
  console.log('mitad de partida:', JSON.stringify(mid));

  // Forzar la novena vida para ver la Rueda.
  await page.evaluate(() => { const g = TD.ui.game; TD.ui.campaign.setLives(1); g.lives = 1; g.onLeak(g.enemies[0] || g.spawnEnemy('raton', 0, 0)); });
  await page.waitForSelector('.screen-wheel', { timeout: 5000 });
  await shot('07-wheel.png');
  await page.click('[data-action="wheel"]');
  await page.waitForSelector('.screen-born');
  await shot('08-born-rodent.png');
  await page.click('[data-action="levels"]');
  await page.waitForSelector('.screen-levels');
  await page.click('.level-card[data-level="terraplen"]');
  await page.click('[data-action="play"]');
  await page.waitForSelector('#overlay', { state: 'hidden' });
  await build('hondera', 6, 2);
  await build('silbadora', 12, 5);
  await page.click('#btn-wave');
  await page.click('#speed button[data-speed="3"]');
  await page.waitForTimeout(5000);
  await shot('09-rodent-wave.png');

  // El resto de la partida de roedores, acelerada, hasta la pantalla de victoria. Aquí no se mide
  // el balance (para eso está tools/simulate.js): semillas de sobra y todas las unidades al máximo.
  const refused = await page.evaluate(() => {
    const g = TD.ui.game, bad = [];
    g.cans = 99999;
    for (const [id, c, r] of [['puas', 4, 4], ['hondera', 10, 8], ['hondera', 12, 6], ['silbadora', 3, 8], ['hondera', 1, 8], ['puas', 6, 8], ['hondera', 8, 5]]) {
      const why = g.buildReason(TD.towers[id], c, r);
      if (why || !g.build(id, c, r)) bad.push(`${id} en (${c},${r}): ${why || 'build devolvió null'}`);
    }
    for (const t of g.towers) while (g.upgrade(t)) { /* hasta el último nivel */ }
    return bad;
  });
  if (refused.length) throw new Error('El juego rechazó una construcción: ' + refused.join('; '));
  for (let i = 0; i < 400 && !(await page.evaluate(() => TD.ui.game.finished)); i++) {
    await page.evaluate(() => { const g = TD.ui.game; if (g.state === 'countdown') g.startNextWave(true); for (let k = 0; k < 30; k++) g.update(1 / 30); });
    await page.waitForTimeout(10);
  }
  const end = await page.evaluate(() => ({ state: TD.ui.game.state, lives: TD.ui.game.lives, wave: TD.ui.game.currentWaveNumber, towers: TD.ui.game.towers.length }));
  console.log('final roedores:', JSON.stringify(end));
  if (end.state !== 'victory') throw new Error(`La partida de roedores tenía que terminar en victoria y quedó en "${end.state}" (oleada ${end.wave})`);
  await page.waitForSelector('.screen-result', { timeout: 5000 });
  await shot('10-end.png');
  const saved = await page.evaluate(() => { const p = TD.ui.campaign.levelProgress(TD.ui.level); return !!(p && p.won) && TD.ui.campaign.data.chronicle.some((e) => e.kind === 'win'); });
  if (!saved) throw new Error('La victoria no quedó guardada en el progreso ni en la Crónica');

  await page.evaluate(() => TD.ui.action('menu'));
  await page.waitForSelector('.screen-menu');
  await page.click('[data-action="chronicle"]');
  await page.waitForSelector('.screen-chronicle');
  await shot('11-chronicle.png');
} catch (e) {
  failure = e;
  try { await shot('fallo.png'); } catch (e2) { /* la página ya no responde */ }
}

// Todos los enemigos se dibujan con su equipo en los cuatro cuadros: los ladrones también con
// botín, los ecos con cada aspecto que pudo tener el personaje, y sus vistas previas.
const drawn = await page.evaluate(() => {
  let n = 0;
  const cv = document.createElement('canvas'); cv.width = 48; cv.height = 36;
  for (const e of Object.values(TD.enemies)) {
    const looks = e.echoTemplate ? TD.factions[e.faction].looks.map((l) => l.look) : [e.look];
    for (const look of looks) for (const loaded of e.steals != null ? [false, true] : [false]) for (let f = 0; f < 4; f++) {
      const s = TD.walkers.sprite(e, f, look, loaded);
      if (!s || !s.cv || !s.bbox || s.bbox.w < 8) throw new Error(`enemigo sin sprite: ${e.id} (${look}, cuadro ${f})`);
      n++;
    }
    TD.art.paintWalker(cv, e.look, e.echoTemplate ? 'eco' : e.id);
  }
  // El eco conserva el aspecto del personaje que fue: el de un gato negro sale más oscuro que el de
  // uno blanco, y ninguno tan claro que el resplandor del tablero lo deje en una mancha blanca.
  const eco = Object.values(TD.enemies).find((e) => e.echoTemplate && e.faction === 'gatos');
  const light = (look) => { let s = 0, k = 0; for (const c of TD.walkers.build(eco, 0, look).d) if (c) { s += (c & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + ((c >> 16) & 255) * 0.11; k++; } return Math.round(s / k); };
  if (eco && (light('white') - light('black') < 40 || light('white') > 205)) throw new Error(`los ecos pierden su aspecto: negro ${light('black')}, blanco ${light('white')}`);
  return n;
});
console.log('sprites de enemigos con equipo:', drawn);

await browser.close();
if (failure) console.log('FALLO:', failure.message);
if (errors.length) { console.log('ERRORES:'); for (const e of errors) console.log(' -', e); }
if (failure || errors.length) process.exit(1);
console.log('Sin errores de consola. Capturas en', out);
