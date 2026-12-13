/* Nueve Vidas · fotos de los menús.
 * Fotografía TODAS las pantallas (título, confirmación, nacer, mapa de niveles,
 * presentación, pausa, victoria, la Rueda, guerra ganada, Crónica y ayuda) en
 * escritorio (1280×800) y en dos teléfonos horizontales (852×393 y 568×320, táctiles, densidad 2),
 * con una campaña de ejemplo creíble: tres encarnaciones, niveles ganados,
 * vidas perdidas y una Crónica con entradas de todo tipo. Donde el bando
 * cambia el color, saca la pantalla con los dos.
 *
 * De paso revisa lo que una foto no deja ver bien: que nada desborde a lo
 * ancho, cuánto hay que desplazar a lo alto, que en táctil todo lo que se toca
 * mida 44 px o más, el cuerpo mínimo del texto, que el foco caiga en la acción
 * principal y que la escena deje de animarse al cerrar la pantalla.
 *
 * Uso: node tools/menus.mjs <carpeta> [filtro]
 *   filtro: parte del nombre de la foto (por ejemplo "mapa" o "movil").
 * Variables: SIZES="800x360@2t,820x1180@2t" agrega tamaños (ancho x alto @ densidad, t = táctil).
 * Sale con error si alguna pantalla lleva aviso (¡OJO!) o hubo errores de consola. */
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
if (!out) { console.error('Uso: node tools/menus.mjs <carpeta> [filtro]'); process.exit(1); }
const filter = process.argv[3] || '';
fs.mkdirSync(out, { recursive: true });

const sizes = [
  { tag: 'escritorio', w: 1280, h: 800, dpr: 1, touch: false },
  { tag: 'movil', w: 852, h: 393, dpr: 2, touch: true },
  { tag: 'chico', w: 568, h: 320, dpr: 2, touch: true },   // el teléfono más pequeño que se atiende
];
for (const s of (process.env.SIZES || '').split(',').filter(Boolean)) {
  const m = s.match(/^(\d+)x(\d+)(?:@(\d+(?:\.\d+)?))?(t?)$/);
  if (m) sizes.push({ tag: `${m[1]}x${m[2]}`, w: +m[1], h: +m[2], dpr: +(m[3] || 1), touch: !!m[4] });
}

/** Arma la campaña de ejemplo dentro de la página, con la propia API del juego.
 *  Devuelve tres guardados: la primera vida recién nacida, una vida de roedor y una tercera de gato. */
function buildSaves() {
  const KEY = TD.Campaign.KEY, c = TD.ui.campaign;
  const lv = (id) => TD.levels.find((l) => l.id === id);
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  // Nombres y aspectos fijos: la campaña sale igual en cada corrida.
  const who = (name, look) => { const f = TD.factions[c.data.faction], lk = f.looks.find((x) => x.look === look); Object.assign(c.data.character, { name, look, label: lk.label, article: lk.article }); };
  const reborn = (text, name) => { const e = c.data.chronicle[c.data.chronicle.length - 1]; e.text = text; e.name = name; };
  const boss = (id, level) => { const d = TD.enemies[id]; c.logOnce('boss', `${cap(d.fallName || d.name)} cayó. ${d.lastWords || ''}`.trim(), level); };
  const saves = {};
  c.reset();
  c.newGame();
  who('Bigotes', 'tabby'); reborn(TD.factions.gatos.firstLife('Bigotes', c.character), 'Bigotes');
  c.save(); saves.nuevo = localStorage.getItem(KEY);
  // Primera vida: un gato atigrado que gana dos capítulos y cae ante el Rey Rata.
  c.loseLives(1, 'El Jardín Olvidado'); c.completeLevel(lv('jardin-olvidado'), 1);
  c.completeLevel(lv('autopista-rota'), 0, { stolen: 0, escaped: 0 });
  c.loseLives(8, 'La Gran Despensa');
  let info = c.turnWheel('death', 'La Gran Despensa');
  who('Pizca', 'mouse'); reborn(TD.factions.gatos.awaken('Pizca', c.character), 'Pizca');
  // Segunda vida: un ratón de campo que defiende el Terraplén y las Alcantarillas.
  c.completeLevel(lv('terraplen'), 0);
  c.loseLives(2, 'Las Alcantarillas', TD.factions.roedores.echoLeak('Bigotes'));
  c.completeLevel(lv('alcantarillas'), 2);
  c.logOnce('echo', TD.factions.roedores.echoKill('Pizca', 'Bigotes'), 'Las Alcantarillas');
  c.save(); saves.roedores = localStorage.getItem(KEY);
  c.loseLives(7, 'El Tejado del Templo');
  info = c.turnWheel('death', 'El Tejado del Templo');
  who('Trufa', 'calico'); reborn(TD.factions.roedores.awaken('Trufa', c.character), 'Trufa');
  // Tercera vida: una gata calicó que por fin derriba a Colagris.
  c.loseLives(2, 'La Gran Despensa');
  c.completeLevel(lv('gran-despensa'), 2);
  boss('reyrata', 'La Gran Despensa');
  c.logOnce('echo', TD.factions.gatos.echoKill('Trufa', 'Pizca'), 'La Gran Despensa');
  c.loseLives(1, 'El Patio de Carga');
  // Las dos notas raras de la Crónica, para ver sus iconos: los Fieles en la loma y la Rueda con frío.
  c.logOnce('fieles', 'En El Patio de Carga, unos perros se sentaron en la loma a mirar. No miraban la batalla: miraban las latas.', 'El Patio de Carga');
  c.logOnce('rueda', 'La Rueda gira cada noche más despacio y, aun así, volviste. En el Clan nadie sabe qué pensar.', 'El Río Helado');
  c.save(); saves.gatos = localStorage.getItem(KEY);
  return saves;
}

const errors = [], notes = [];
const browser = await chromium.launch();

for (const size of sizes) {
  const ctx = await browser.newContext({ viewport: { width: size.w, height: size.h }, deviceScaleFactor: size.dpr, hasTouch: size.touch, isMobile: size.touch });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`[${size.tag}] pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`[${size.tag}] console: ${m.text()}`); });
  await page.goto('file://' + path.join(root, 'index.html'));
  await page.waitForSelector('.screen-menu');
  await page.evaluate(() => TD.font.ready);
  const saves = await page.evaluate(buildSaves);

  /** Carga un guardado y vuelve al título. */
  const load = (name) => page.evaluate(({ json, KEY }) => {
    localStorage.setItem(KEY, json);
    TD.ui.campaign.load(); TD.ui.dropGame(); TD.ui.showMenu();
  }, { json: saves[name], KEY: 'nueveVidas.campaign.v1' });
  const newcomer = () => page.evaluate(() => { TD.ui.campaign.reset(); TD.ui.dropGame(); TD.ui.showMenu(); });

  /** Foto y revisión de la pantalla abierta. */
  const shot = async (name, o = {}) => {
    const file = `${name}-${size.tag}`;
    if (filter && !file.includes(filter)) return;
    await page.waitForTimeout(o.wait ?? 700);           // viñetas, letra y un par de cuadros de la escena
    await page.screenshot({ path: path.join(out, file + '.png') });
    const r = await page.evaluate((touch) => {
      const ov = document.getElementById('overlay'), sc = ov.querySelector('.screen');
      const res = { hscroll: Math.max(0, document.documentElement.scrollWidth - innerWidth), vscroll: 0, small: [], tiny: [], focus: '', off: [] };
      if (!sc || ov.classList.contains('hidden')) return res;
      const scrollers = [sc, ...sc.querySelectorAll('*')].filter((el) => { const cs = getComputedStyle(el); return /auto|scroll/.test(cs.overflowY) || /auto|scroll/.test(cs.overflowX); });
      for (const el of scrollers) {
        res.vscroll = Math.max(res.vscroll, el.scrollHeight - el.clientHeight);
        if (el.classList.contains('map-sheet')) res.slide = Math.max(0, el.scrollWidth - el.clientWidth);   // fila deslizable: no es un desborde
        else res.hscroll = Math.max(res.hscroll, el.scrollWidth - el.clientWidth);
      }
      const seen = (el) => { const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
      for (const b of ov.querySelectorAll('button, select, a[href]')) {
        if (!seen(b)) continue;
        const q = b.getBoundingClientRect();
        if (touch && (q.width < 44 || q.height < 44)) res.small.push(`${(b.textContent || '').trim().slice(0, 24)} ${Math.round(q.width)}×${Math.round(q.height)}`);
        // Lo que vive en una fila deslizable (el mapa del teléfono con muchos capítulos) sale de la vista a propósito.
        const slider = b.closest('.map-sheet');
        if (!(slider && slider.scrollWidth > slider.clientWidth + 1) && (q.left < -1 || q.right > innerWidth + 1)) res.off.push((b.textContent || '').trim().slice(0, 24));
      }
      // cuerpo mínimo del texto que se ve
      const min = touch ? 13 : 14, w = document.createTreeWalker(sc, NodeFilter.SHOW_TEXT);
      const tiny = new Set();
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        if (!n.nodeValue.trim() || !seen(n.parentElement)) continue;
        const fs = parseFloat(getComputedStyle(n.parentElement).fontSize);
        if (fs < min) tiny.add(`${fs}px «${n.nodeValue.trim().slice(0, 28)}»`);
      }
      res.tiny = [...tiny].slice(0, 4);
      const a = document.activeElement;
      res.focus = a && a !== document.body ? (a.dataset.action || a.tagName) + (a.classList.contains('danger') ? ' (¡destructivo!)' : '') : 'nada';
      return res;
    }, size.touch);
    const bad = [];
    if (r.hscroll > 1) bad.push(`desborda ${r.hscroll}px a lo ancho`);
    if (r.small.length) bad.push(`toques chicos: ${r.small.join(', ')}`);
    if (r.tiny.length) bad.push(`texto chico: ${r.tiny.join(', ')}`);
    if (r.off.length) bad.push(`fuera de pantalla: ${r.off.join(', ')}`);
    if (/destructivo|nada/.test(r.focus)) bad.push(`foco en ${r.focus}`);
    notes.push(`${file.padEnd(34)} desplaza ${String(r.vscroll).padStart(4)}px${r.slide ? ` · fila deslizable (${r.slide}px)` : ''} · foco: ${r.focus}${bad.length ? ' · ¡OJO! ' + bad.join('; ') : ''}`);
  };
  const click = async (sel) => { await page.click(sel); };
  const start = async (levelId, units, secs) => {
    await page.evaluate((id) => TD.ui.action('intro', { level: id }), levelId);
    await page.waitForSelector('.screen-intro');
    await click('[data-action="play"]');
    await page.waitForSelector('#overlay', { state: 'hidden' });
    await page.evaluate(({ units, secs }) => {
      const g = TD.ui.game;
      g.cans = 9999;
      for (const [id, c, r, up] of units) { const t = g.build(TD.towers[id], c, r); for (let i = 0; t && i < (up || 0); i++) g.upgrade(t); }
      g.cans = 140;
      g.startNextWave(true);
      for (let i = 0; i < secs * 30; i++) g.update(1 / 30);
      TD.ui.refreshWavePanel(); TD.ui.refreshShop();
    }, { units, secs });
    await page.waitForTimeout(300);
  };
  const CATS = [['vigia', 9, 4, 1], ['zarpas', 5, 7, 0], ['maullador', 11, 6, 1], ['vigia', 4, 4, 0], ['vigia', 12, 9, 2]];
  const RODS = [['hondera', 6, 2, 1], ['silbadora', 12, 5, 0], ['puas', 4, 4, 1], ['hondera', 10, 8, 2], ['hondera', 3, 8, 0]];

  // --- quien llega por primera vez
  await newcomer(); await shot('01-titulo-nuevo');
  await click('[data-action="new-game"]'); await page.waitForSelector('.screen-born');
  await page.evaluate(() => { const c = TD.ui.campaign, lk = c.faction.looks[0]; Object.assign(c.data.character, { name: 'Bigotes', look: lk.look, label: lk.label, article: lk.article }); TD.ui.showBorn({ character: c.character, text: c.faction.firstLife('Bigotes', c.character), first: true }); });
  await shot('03-nacer-primera-vida', { wait: 1900 });

  for (const fac of ['gatos', 'roedores']) {
    const mine = fac === 'gatos' ? { level: 'patio-de-carga', done: 'gran-despensa', units: CATS, first: 'jardin-olvidado' } : { level: 'tejado-del-templo', done: 'alcantarillas', units: RODS, first: 'terraplen' };
    await load(fac); await shot(`01-titulo-${fac}`);
    if (fac === 'gatos') { await click('[data-action="confirm-reset"]'); await page.waitForSelector('.screen-confirm'); await shot('02-confirmar'); await click('[data-action="menu"]'); }
    await click('[data-action="levels"]'); await page.waitForSelector('.screen-levels'); await shot(`04-mapa-${fac}`, { wait: 1400 });
    await page.evaluate((id) => TD.ui.action('intro', { level: id }), mine.level); await page.waitForSelector('.screen-intro'); await shot(`05-presentacion-${fac}`, { wait: 900 });
    // pausa, a media partida
    await load(fac); await start(mine.first, mine.units, 14);
    if (fac === 'gatos' && (!filter || `06-partida-${size.tag}`.includes(filter))) { await page.screenshot({ path: path.join(out, `06-partida-${size.tag}.png`) }); }
    await page.evaluate(() => TD.ui.showPause()); await page.waitForSelector('.screen-pause'); await shot(`07-pausa-${fac}`);
    // victoria: la partida se da por ganada con cifras creíbles
    await page.evaluate(() => {
      const ui = TD.ui, g = ui.game;
      ui.hideOverlay();
      g.lives = Math.max(1, ui.livesAtLevelStart - 1); g.finished = true; g.state = 'victory';
      Object.assign(g.stats, { kills: 86, earned: 742, stolen: ui.level.faction === 'gatos' ? 90 : 0, recovered: 60, escaped: 30 });
      ui.showResult({ stars: 2, warWon: false, firstWar: false });
    });
    await page.waitForSelector('.screen-result'); await shot(`08-victoria-${fac}`, { wait: 1500 });
    // la novena: la Rueda gira y se nace del otro lado
    await load(fac);
    await page.evaluate((levelName) => { const ui = TD.ui, c = ui.campaign; c.loseLives(c.lives, levelName); ui.level = null; ui.showWheel(); }, fac === 'gatos' ? 'El Patio de Carga' : 'El Tejado del Templo');
    await page.waitForSelector('.screen-wheel'); await shot(`09-rueda-${fac}`, { wait: 900 });
    await click('[data-action="wheel"]'); await page.waitForSelector('.screen-born');
    await page.evaluate(({ name, look }) => {      // nombre y aspecto fijos para la foto
      const ui = TD.ui, c = ui.campaign, lk = c.faction.looks.find((x) => x.look === look), old = c.data.past[c.data.past.length - 1];
      Object.assign(c.data.character, { name, look, label: lk.label, article: lk.article });
      ui.showBorn({ old, character: c.character, text: TD.factions[old.faction].awaken(name, c.character) });
    }, fac === 'gatos' ? { name: 'Migaja', look: 'hamster' } : { name: 'Ámbar', look: 'siamese' });
    await shot(`03-nacer-${fac === 'gatos' ? 'roedor' : 'gato'}`, { wait: 4600 });
    // guerra ganada
    await load(fac);
    await page.evaluate(() => { const ui = TD.ui, c = ui.campaign; for (const l of TD.levelsOf(c.data.faction)) if (!c.levelProgress(l)) c.completeLevel(l, 1); ui.showMenu(); });
    await page.waitForSelector('.screen-war'); await shot(`10-guerra-${fac}`);
    await click('[data-action="levels"]'); await page.waitForSelector('.screen-levels'); await shot(`04-mapa-${fac}-guerra-ganada`, { wait: 1200 });
    // crónica y ayuda
    await load(fac); await click('[data-action="chronicle"]'); await page.waitForSelector('.screen-chronicle'); await shot(`11-cronica-${fac}`);
    await click('[data-action="menu"]'); await click('[data-action="help"]'); await page.waitForSelector('.screen-help'); await shot(`12-ayuda-${fac}`);
  }

  // --- lo que no se ve en una foto
  await load('gatos');
  const live = await page.evaluate(() => TD.menuScenes.running);
  await page.evaluate(() => TD.ui.hideOverlay());
  const after = await page.evaluate(() => ({ running: TD.menuScenes.running, mounted: TD.menuScenes.mounted, left: document.querySelectorAll('.backdrop').length }));
  if (!live) notes.push(`[${size.tag}] ¡OJO! el diorama del título no se anima`);
  if (after.running || after.mounted || after.left) notes.push(`[${size.tag}] ¡OJO! la escena sigue viva al cerrar: ${JSON.stringify(after)}`);
  else notes.push(`[${size.tag}] escena: animada con el título abierto, detenida y desmontada al cerrarlo`);
  // con "menos movimiento" no hay temporizador
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => TD.ui.showMenu());
  const calm = await page.evaluate(() => TD.menuScenes.running);
  notes.push(`[${size.tag}] menos movimiento: ${calm ? '¡OJO! la escena se sigue animando' : 'escena quieta'}`);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  // teclado: Esc vuelve atrás desde una pantalla secundaria
  if (!size.touch) {
    await page.evaluate(() => TD.ui.showHelp()); await page.keyboard.press('Escape');
    notes.push(`[${size.tag}] Esc en la ayuda → ${await page.evaluate(() => TD.ui.screen)}`);
  }
  await ctx.close();
}

await browser.close();
for (const n of notes) console.log(n);
const ojos = notes.filter((n) => n.includes('¡OJO!')).length;
if (ojos) { console.log(`${ojos} pantallas con avisos (¡OJO!).`); process.exitCode = 1; }
if (errors.length) { console.log('ERRORES:'); for (const e of [...new Set(errors)]) console.log(' -', e); process.exit(1); }
console.log('Sin errores de consola. Capturas en', out);
