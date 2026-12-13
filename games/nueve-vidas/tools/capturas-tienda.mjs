/* Nueve Vidas · capturas para las fichas de App Store y Google Play.
 * Abre el juego en cada tamaño que piden las tiendas, arma una partida con algo
 * que mostrar y fotografía ocho momentos: dos batallas de los gatos (una de día
 * y otra con jefe), el menú, la campaña, la victoria, la Rueda, el nacimiento
 * del otro lado y una batalla de los roedores.
 *
 * No toca botones ni busca textos: maneja el juego por su código (TD.ui y el
 * motor) y espera a que TD.ui.screen diga dónde está. Así sigue sirviendo cuando
 * cambie el diseño de los menús; si lo que cambia es el nombre de un método de la
 * interfaz, el error dice cuál.
 *
 * Uso: node tools/capturas-tienda.mjs <carpeta> [tamaño ...]
 *   node tools/capturas-tienda.mjs ./capturas                 → todos los tamaños
 *   node tools/capturas-tienda.mjs ./capturas iphone-6.9 play-telefono
 * Variables:
 *   ESCENAS  lista separada por comas (batalla, jefe, menu, niveles, resultado, rueda, nacimiento, roedores)
 *   ZONAS=1  deja libres los márgenes de la isla dinámica y la barra de inicio en los iPhone (aproximados)
 *   SEMILLA  número: cambia los nombres y la colocación (por defecto 9)
 *   RAIZ     carpeta con el index.html (por defecto el juego)
 *
 * Las capturas salen en PNG sin canal alfa y del tamaño exacto; la herramienta lo comprueba.
 * Las de iOS conviene repetirlas al final en el simulador: ahí la tipografía y los márgenes son los reales. */
import path from 'node:path';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { leerCabecera } from './png.mjs';

const require = createRequire(import.meta.url);
const { chromium } = (() => {
  for (const spec of ['playwright', process.env.PLAYWRIGHT_PATH, '/opt/node-tools/node_modules/playwright']) {
    if (!spec) continue;
    try { return require(spec); } catch (e) { /* siguiente */ }
  }
  throw new Error('No encuentro playwright. Instálalo con: npm i -g playwright');
})();

/* Lo que importa es el tamaño final en píxeles: ventana × escala. `zonas` son los márgenes seguros en
 * horizontal (izquierda y derecha, abajo), en píxeles de CSS. */
const TAMANOS = [
  { id: 'iphone-6.3', w: 874, h: 402, dpr: 3, zonas: [59, 21], nota: 'App Store · iPhone mediano (obligatoria)' },
  { id: 'iphone-6.9', w: 956, h: 440, dpr: 3, zonas: [62, 21], nota: 'App Store · iPhone grande' },
  { id: 'ipad-13', w: 1376, h: 1032, dpr: 2, nota: 'App Store · iPad de 13" (obligatoria si corre en iPad)' },
  { id: 'iphone-duo-exterior', w: 678, h: 466, dpr: 3, nota: 'App Store · iPhone Duo cerrado' },
  { id: 'iphone-duo-interior', w: 951, h: 669, dpr: 3, nota: 'App Store · iPhone Duo abierto' },
  { id: 'play-telefono', w: 960, h: 540, dpr: 2, nota: 'Google Play · teléfono, 16:9' },
  { id: 'play-tableta', w: 1280, h: 720, dpr: 2, nota: 'Google Play · tableta, 16:9' },
];

const here = path.dirname(fileURLToPath(import.meta.url));
const root = process.env.RAIZ ? path.resolve(process.env.RAIZ) : path.join(here, '..');
const [out, ...pedidos] = process.argv.slice(2);
if (!out) { console.error(`Uso: node tools/capturas-tienda.mjs <carpeta> [${TAMANOS.map((t) => t.id).join(' | ')}]`); process.exit(1); }
const tamanos = pedidos.length ? TAMANOS.filter((t) => pedidos.includes(t.id)) : TAMANOS;
const raros = pedidos.filter((p) => !TAMANOS.some((t) => t.id === p));
if (raros.length) { console.error(`No conozco ${raros.join(', ')}. Tamaños: ${TAMANOS.map((t) => t.id).join(', ')}`); process.exit(1); }
const soloEscenas = process.env.ESCENAS ? process.env.ESCENAS.split(',').map((s) => s.trim()).filter(Boolean) : null;
const SEMILLA = Number(process.env.SEMILLA) || 9;

/* ---------------------------------------------- lo que corre en la página */
/** Antes que el juego: azar con semilla (los mismos nombres y la misma batalla en todos los tamaños) y
 *  la mejor calidad visual, que es la que se quiere en una ficha. */
function preparar(semilla) {
  window.__azar = (n) => {
    let s = n >>> 0;
    Math.random = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  };
  window.__azar(semilla);
  try { localStorage.setItem('nueveVidas.quality', 'alto'); } catch (e) { /* sin almacenamiento */ }
}

/** Llama a un método de la interfaz; si ya no existe, lo dice con todas las letras. */
function ui(metodo, ...args) {
  const u = globalThis.TD && TD.ui;
  if (!u) throw new Error('El juego no arrancó: no existe TD.ui');
  if (typeof u[metodo] !== 'function') throw new Error(`La interfaz ya no tiene ${metodo}(): hay que poner al día tools/capturas-tienda.mjs`);
  return u[metodo](...args);
}

/** Una campaña con historia: dos niveles ganados, una vida gastada, algo escrito en la Crónica. */
function campana(semilla) {
  window.__azar(semilla);
  const c = TD.ui.campaign;
  c.reset();
  c.newGame();
  const niveles = TD.levelsOf('gatos');
  c.completeLevel(niveles[0], 0);
  c.loseLives(1, niveles[1].name);
  c.completeLevel(niveles[1], 1);
}

/** Monta una batalla vistosa en el nivel: unidades bien puestas (algunas mejoradas), una oleada avanzada
 *  y unos segundos de pelea ya transcurridos. Con `jefe`, espera a que el jefe esté a la vista. */
function batalla({ nivel, oleada, unidades, segundos, jefe }) {
  const level = TD.levels.find((l) => l.id === nivel);
  if (!level) throw new Error(`No existe el nivel ${nivel}`);
  const u = TD.ui;
  if (typeof u.startLevel !== 'function') throw new Error('La interfaz ya no tiene startLevel(): hay que poner al día tools/capturas-tienda.mjs');
  u.startLevel(level);
  const g = u.game, map = g.map, TILE = TD.TILE;
  const total = g.totalWaves;
  const n = oleada === 'ultima' ? total : Math.min(total, oleada || Math.max(2, Math.round(total * 0.7)));
  const cubre = (c, r, alcance) => {
    let k = 0; const cx = (c + 0.5) * TILE, cy = (r + 0.5) * TILE;
    for (const p of map.paths) for (let d = 0; d < p.length; d += TILE / 2) { const q = map.posAt(p, d); if (Math.hypot(q.x - cx, q.y - cy) <= alcance * TILE) k++; }
    return k;
  };
  g.cans = 99999;
  const orden = g.availableTowers;
  for (let i = 0; i < unidades; i++) {
    const def = orden[i % orden.length];
    let mejor = null, puntos = -1;
    for (let r = 0; r < map.rows; r++) for (let c = 0; c < map.cols; c++) {
      if (!map.isBuildable(c, r) || g.towerAt(c, r)) continue;
      const cerca = g.towers.some((t) => Math.abs(t.c - c) + Math.abs(t.r - r) < 2);
      const p = cubre(c, r, def.levels[0].range) - (cerca ? 3 : 0) + ((c * 7 + r * 13) % 5) * 0.1;
      if (p > puntos) { puntos = p; mejor = { c, r }; }
    }
    if (!mejor) break;
    const t = g.build(def, mejor.c, mejor.r);
    if (t && i % 2 === 0) g.upgrade(t);
    if (t && i % 4 === 0) g.upgrade(t);
  }
  g.cans = 180 + n * 25; // lo que tendría un jugador a esa altura
  g.waveIndex = n - 2;
  g.state = 'countdown';
  g.startNextWave(false);
  const paso = 1 / 30;
  let t = 0;
  const jefeALaVista = () => g.enemies.some((e) => e.def.boss && e.dist / e.path.length > 0.3);
  while (t < 90 && (jefe ? !jefeALaVista() : t < segundos) && !g.finished) { g.update(paso); t += paso; }
  if (g.finished) throw new Error(`La batalla de ${nivel} terminó antes de la foto (${g.state}): prueba con más unidades o menos segundos`);
  for (const m of ['refreshWavePanel', 'refreshShop', 'updateHUD']) if (typeof u[m] === 'function') u[m]();
  return { oleada: g.currentWaveNumber, de: total, enemigos: g.enemies.length, unidades: g.towers.length, vidas: g.lives };
}

/** Lleva la batalla en curso hasta la victoria, con todo mejorado, y deja que la interfaz la celebre. */
function ganar() {
  const u = TD.ui, g = u.game;
  g.cans = 99999;
  for (const t of g.towers) for (let i = 0; i < 4 && t.canUpgrade; i++) g.upgrade(t);
  for (let i = 0; i < 30 * 900 && !g.finished; i++) { if (g.state === 'countdown') g.startNextWave(true); g.update(1 / 30); }
  return g.state;
}

/* --------------------------------------------------------------- escenas */
/* Se recorren en este orden porque cada una deja el juego listo para la siguiente; el número del
 * archivo es el orden sugerido en la ficha. `espera` es la pantalla que TD.ui.screen tiene que decir. */
const ESCENAS = [
  { id: 'menu', archivo: '03-menu', espera: 'menu', hacer: (p) => p.evaluate(ui, 'showMenu') },
  { id: 'niveles', archivo: '04-niveles', espera: 'levels', hacer: (p) => p.evaluate(ui, 'showLevels') },
  { id: 'batalla', archivo: '01-batalla', espera: null, hacer: (p) => p.evaluate(batalla, { nivel: 'jardin-olvidado', oleada: 7, unidades: 9, segundos: 10 }) },
  { id: 'resultado', archivo: '05-resultado', espera: 'result', hacer: async (p) => {
    const fin = await p.evaluate(ganar);
    if (fin !== 'victory') throw new Error(`La partida de la captura terminó en ${fin}, no en victoria`);
  } },
  { id: 'jefe', archivo: '02-jefe', espera: null, hacer: async (p) => {
    await p.evaluate(ui, 'dropGame');
    return p.evaluate(batalla, { nivel: 'gran-despensa', oleada: 'ultima', unidades: 12, jefe: true });
  } },
  { id: 'rueda', archivo: '06-rueda', espera: 'wheel', hacer: (p) => p.evaluate(() => { const u = TD.ui; u.dropGame(); u.campaign.setLives(0); u.showMenu(); }) },
  // el azar se vuelve a sembrar: las batallas gastaron una cantidad distinta en cada tamaño y el nombre cambiaría
  { id: 'nacimiento', archivo: '07-nacimiento', espera: 'born', hacer: (p) => p.evaluate((n) => { window.__azar(n + 1); TD.ui.action('wheel', { reason: 'death' }); }, SEMILLA) },
  { id: 'roedores', archivo: '08-roedores', espera: null, hacer: (p) => p.evaluate(batalla, { nivel: 'alcantarillas', oleada: 6, unidades: 10, segundos: 10 }) },
];
const desconocidas = (soloEscenas || []).filter((s) => !ESCENAS.some((e) => e.id === s));
if (desconocidas.length) { console.error(`No conozco la escena ${desconocidas.join(', ')}. Escenas: ${ESCENAS.map((e) => e.id).join(', ')}`); process.exit(1); }

/* ------------------------------------------------------------------ toma */
const errores = [];
const browser = await chromium.launch();
let hechas = 0;
for (const tam of tamanos) {
  const carpeta = path.join(out, tam.id);
  fs.mkdirSync(carpeta, { recursive: true });
  const ctx = await browser.newContext({ viewport: { width: tam.w, height: tam.h }, deviceScaleFactor: tam.dpr, hasTouch: true, isMobile: true });
  await ctx.addInitScript(preparar, SEMILLA);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errores.push(`${tam.id}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errores.push(`${tam.id}: ${m.text()}`); });
  await page.goto('file://' + path.join(root, 'index.html'));
  await page.waitForFunction(() => globalThis.TD && TD.ui && TD.ui.screen, null, { timeout: 15000 });
  if (process.env.ZONAS && tam.zonas) {
    await page.addStyleTag({ content: `:root { --safe-area-inset-left: ${tam.zonas[0]}px; --safe-area-inset-right: ${tam.zonas[0]}px; --safe-area-inset-bottom: ${tam.zonas[1]}px; }` });
    await page.evaluate(() => window.dispatchEvent(new Event('resize')));
  }
  await page.evaluate(campana, SEMILLA);
  console.log(`${tam.id}  ${tam.w * tam.dpr}×${tam.h * tam.dpr}  ${tam.nota}`);
  for (const esc of ESCENAS) {
    const dato = await esc.hacer(page);
    if (esc.espera) await page.waitForFunction((s) => TD.ui.screen === s, esc.espera, { timeout: 8000 });
    else await page.waitForFunction(() => TD.ui.game && !TD.ui.screen && TD.ui.renderer, null, { timeout: 8000 });
    if (soloEscenas && !soloEscenas.includes(esc.id)) continue;
    // En batalla se dejan correr unos instantes de verdad: proyectiles en el aire, golpes, humo.
    await page.waitForTimeout(esc.espera ? 350 : 1100);
    // Sin el aro de foco del teclado alrededor del botón principal: en un teléfono no se ve.
    await page.evaluate(() => { const a = document.activeElement; if (a && a !== document.body && typeof a.blur === 'function') a.blur(); });
    const archivo = path.join(carpeta, esc.archivo + '.png');
    await page.screenshot({ path: archivo });
    const c = leerCabecera(fs.readFileSync(archivo));
    if (c.w !== tam.w * tam.dpr || c.h !== tam.h * tam.dpr) errores.push(`${archivo}: mide ${c.w}×${c.h} y debía medir ${tam.w * tam.dpr}×${tam.h * tam.dpr}`);
    if (c.alfa) errores.push(`${archivo}: tiene canal alfa y las tiendas lo rechazan`);
    hechas++;
    console.log(`  ${esc.archivo}.png${dato && dato.oleada ? `  oleada ${dato.oleada} de ${dato.de} · ${dato.enemigos} enemigos · ${dato.unidades} unidades` : ''}`);
  }
  await ctx.close();
}
await browser.close();
if (errores.length) { console.log('ERRORES:'); for (const e of [...new Set(errores)].slice(0, 15)) console.log(' -', e); process.exit(1); }
console.log(`${hechas} capturas en ${out}, sin errores.`);
