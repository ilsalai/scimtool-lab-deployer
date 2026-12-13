/* Nueve Vidas · prueba del puente con la app (js/nativo.js) sin teléfono.
 * Finge Capacitor dentro de Chromium: un almacenamiento nativo que vive fuera de
 * la página (como el de verdad, sobrevive a que el WebView pierda el suyo), los
 * avisos de la app (Atrás, pausa, regreso), la pantalla de inicio, la vibración
 * y el bloqueo de pantalla. Con eso recorre lo que la app tiene que hacer bien:
 * restaurar antes de leer la campaña, copiar cada guardado, no resucitar una
 * partida borrada, el mapa del botón Atrás, la pausa al perder el foco, el
 * vigía del audio y que en la web nada de esto exista.
 *
 * No prueba Capacitor ni un teléfono: prueba que el juego le pide lo correcto.
 *
 * Uso: node tools/prueba-nativo.mjs
 * Variables: RAIZ (carpeta con el index.html a probar; por defecto el juego). */
import path from 'node:path';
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
const root = process.env.RAIZ ? path.resolve(process.env.RAIZ) : path.join(here, '..');
const url = 'file://' + path.join(root, 'index.html');
const CLAVE = 'nueveVidas.campaign.v1';
const VENTANA = { width: 915, height: 412 };

/* ------------------------------------------------ el teléfono de mentira */
const telefono = {
  prefs: new Map(),    // el almacenamiento nativo
  llamadas: [],        // todo lo que el juego le pidió a Capacitor, en orden
  demora: 0,           // ms que tarda el puente en contestar
  fallar: new Set(),   // 'Plugin.metodo' que deben fallar
};
async function puente(plugin, metodo, datos) {
  telefono.llamadas.push({ plugin, metodo, datos });
  if (telefono.demora) await new Promise((r) => setTimeout(r, telefono.demora));
  if (telefono.fallar.has(`${plugin}.${metodo}`)) throw new Error('fallo simulado');
  if (plugin !== 'Preferences') return null;
  if (metodo === 'keys') return { keys: [...telefono.prefs.keys()] };
  if (metodo === 'get') return { value: telefono.prefs.has(datos.key) ? telefono.prefs.get(datos.key) : null };
  if (metodo === 'set') telefono.prefs.set(datos.key, datos.value);
  if (metodo === 'remove') telefono.prefs.delete(datos.key);
  return null;
}
const pedidos = (plugin, metodo) => telefono.llamadas.filter((l) => l.plugin === plugin && (!metodo || l.metodo === metodo));
const olvidar = () => { telefono.llamadas.length = 0; };

/** Corre dentro de la página antes que el juego: las variables globales que dejan los <script> de Capacitor. */
function capacitorFalso() {
  const pedir = (plugin, metodo, datos) => window.__puente(plugin, metodo, datos === undefined ? null : datos);
  const oyentes = {};
  window.__telefono = { oyentes, avisar(evento, datos) { for (const fn of oyentes[evento] || []) fn(datos || {}); } };
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: {} };
  window.capacitorExports = { SystemBars: { hide: (o) => pedir('SystemBars', 'hide', o) } };
  window.capacitorPreferences = { Preferences: {
    keys: () => pedir('Preferences', 'keys'), get: (o) => pedir('Preferences', 'get', o),
    set: (o) => pedir('Preferences', 'set', o), remove: (o) => pedir('Preferences', 'remove', o),
  } };
  window.capacitorApp = { App: {
    addListener(evento, fn) { (oyentes[evento] = oyentes[evento] || []).push(fn); return Promise.resolve({ remove() {} }); },
    minimizeApp: () => pedir('App', 'minimizeApp'), exitApp: () => pedir('App', 'exitApp'),
  } };
  window.capacitorSplashScreen = { SplashScreen: { hide: (o) => pedir('SplashScreen', 'hide', o) } };
  window.capacitorHaptics = { Haptics: { impact: (o) => pedir('Haptics', 'impact', o), notification: (o) => pedir('Haptics', 'notification', o) } };
}

/** Bloqueo de pantalla de mentira, para contar cuándo se pide y cuándo se suelta. */
function pantallaFalsa() {
  const cuenta = { pedidos: 0, sueltos: 0, vivos: 0 };
  window.__pantalla = cuenta;
  Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: {
    request() {
      cuenta.pedidos++; cuenta.vivos++;
      const c = new EventTarget();
      c.released = false;
      c.release = () => { if (!c.released) { c.released = true; cuenta.sueltos++; cuenta.vivos--; c.dispatchEvent(new Event('release')); } return Promise.resolve(); };
      return Promise.resolve(c);
    },
  } });
}

/** Anota si la interfaz ya existía cuando terminó el DOMContentLoaded del juego (arranque en el mismo instante). */
function sincronia() {
  const alta = window.addEventListener;
  window.addEventListener = function (tipo, fn, o) {
    if (tipo !== 'DOMContentLoaded') return alta.call(this, tipo, fn, o);
    return alta.call(this, tipo, function (e) { const r = fn.call(this, e); window.__uiAlCargar = !!(window.TD && window.TD.ui); return r; }, o);
  };
}

/** Un AudioContext de mentira al que se le puede trabar el reloj, como hace WebKit tras una llamada. */
function audioFalso() {
  const nodo = () => {
    const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {} });
    return { connect() {}, disconnect() {}, start() {}, stop() {}, gain: param(), frequency: param(), detune: param(), Q: param(), type: '', buffer: null };
  };
  class Falso {
    constructor() { Falso.creados.push(this); this.state = 'suspended'; this.sampleRate = 44100; this.destination = nodo(); this._t = 0; this._desde = null; this.sano = Falso.sanos; this.cerrado = false; this.buferes = 0; }
    get currentTime() { return this._t + (this._desde == null ? 0 : (performance.now() - this._desde) / 1000); }
    _parar() { this._t = this.currentTime; this._desde = null; }
    resume() { if (this.sano && !this.cerrado) { this.state = 'running'; if (this._desde == null) this._desde = performance.now(); } return Promise.resolve(); }
    suspend() { this._parar(); this.state = 'suspended'; return Promise.resolve(); }
    close() { this._parar(); this.state = 'closed'; this.cerrado = true; return Promise.resolve(); }
    /** Como tras una interrupción de WebKit: el reloj se queda quieto y resume() ya no lo mueve. */
    trabar(estado) { this._parar(); this.sano = false; this.state = estado; }
    createGain() { return nodo(); } createOscillator() { return nodo(); } createBiquadFilter() { return nodo(); } createBufferSource() { return nodo(); }
    createBuffer(c, n, sr) { this.buferes++; return { getChannelData: () => new Float32Array(n), duration: n / sr }; }
  }
  Falso.creados = []; Falso.sanos = true;
  window.AudioContext = Falso; window.webkitAudioContext = Falso; window.__Audio = Falso;
}

/* ------------------------------------------------------------ utilidades */
let fallos = 0, hechas = 0;
function comprobar(titulo, ok, detalle = '') {
  hechas++;
  if (!ok) fallos++;
  console.log(`  ${ok ? '✓' : '✗'} ${titulo}${ok || detalle === '' ? '' : ' → ' + (typeof detalle === 'string' ? detalle : JSON.stringify(detalle))}`);
}
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
async function hasta(fn, ms = 2500) {
  const fin = Date.now() + ms;
  for (;;) { if (await fn()) return true; if (Date.now() > fin) return false; await pausa(20); }
}
const errores = [];
function vigilar(page, donde) {
  page.on('pageerror', (e) => errores.push(`${donde}: pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errores.push(`${donde}: console: ${m.text()}`); });
}
const listo = (page) => page.waitForFunction(() => globalThis.TD && TD.ui && TD.ui.screen, null, { timeout: 15000 });
const local = (page, k) => page.evaluate((key) => localStorage.getItem(key), k);

/* --------------------------------------------- la copia que viaja a la app */
// El juego tiene que poder empaquetarse siempre: si una línea nueva nombra la plataforma web o una
// dirección de internet, preparar-www.mjs se niega y nadie se entera hasta el día de publicar.
{
  const { spawnSync } = await import('node:child_process');
  const { existsSync } = await import('node:fs');
  const guion = path.join(here, '..', '..', 'nueve-vidas-app', 'scripts', 'preparar-www.mjs');
  console.log('\nLa copia para la app');
  if (existsSync(guion) && !process.env.RAIZ) {
    const r = spawnSync(process.execPath, [guion, '--sin-capacitor'], { encoding: 'utf8' });
    comprobar('la copia de prueba se arma sin errores (nada nombra la web ni pide internet)', r.status === 0, (r.stderr || r.stdout || '').trim().split('\n').slice(-6).join(' | '));
  } else console.log('  · no se comprueba: no está games/nueve-vidas-app o se pidió otra RAIZ');
}

const browser = await chromium.launch();

/* ================================================================== web */
console.log('\nEn la web (sin Capacitor)');
{
  const ctx = await browser.newContext({ viewport: VENTANA });
  await ctx.addInitScript(sincronia);
  const page = await ctx.newPage();
  vigilar(page, 'web');
  await page.goto(url);
  await listo(page);
  const w = await page.evaluate(async () => {
    const n = TD.nativo;
    const out = { activo: n.activo, plataforma: n.plataforma, alCargar: window.__uiAlCargar, pantalla: TD.ui.screen };
    out.preparar = await n.preparar();
    await n.guardar('nueveVidas.prueba', '1'); await n.borrar('nueveVidas.prueba'); await n.respaldar();
    out.escribio = localStorage.getItem('nueveVidas.prueba');
    out.vibra = n.vibrar('fuerte'); out.golpe = n.golpe('leak');
    n.listo();
    out.atras = typeof TD.ui.atras;
    return out;
  });
  comprobar('el puente existe y está inactivo', w.activo === false && w.plataforma === 'web', w);
  comprobar('la interfaz arranca en el mismo instante que antes (dentro de DOMContentLoaded)', w.alCargar === true && w.pantalla === 'menu', w);
  comprobar('preparar, guardar, borrar y respaldar no hacen nada', Array.isArray(w.preparar) && w.preparar.length === 0 && w.escribio === null, w);
  comprobar('no vibra', w.vibra === false && w.golpe === false, w);
  await ctx.close();
}

/* ================================================================== app */
const ctx = await browser.newContext({ viewport: VENTANA, hasTouch: true, isMobile: true });
await ctx.exposeFunction('__puente', puente);
await ctx.addInitScript(capacitorFalso);
await ctx.addInitScript(pantallaFalsa);
await ctx.addInitScript(sincronia);
const page = await ctx.newPage();
vigilar(page, 'app');
const recargar = async () => { olvidar(); await page.reload(); await listo(page); };
const partida = () => page.evaluate(() => { const c = TD.ui.campaign; return c.exists ? { nombre: c.character.name, vidas: c.lives, bando: c.data.faction, fecha: c.data.updated } : null; });

console.log('\nPrimer arranque dentro de la app');
{
  await page.goto(url);
  await listo(page);
  const a = await page.evaluate(() => ({ activo: TD.nativo.activo, plataforma: TD.nativo.plataforma, alCargar: window.__uiAlCargar, pantalla: TD.ui.screen, oyentes: Object.keys(window.__telefono.oyentes).sort() }));
  comprobar('el puente está activo', a.activo === true && a.plataforma === 'android', a);
  comprobar('el arranque espera a la copia nativa (la interfaz no existe todavía al terminar DOMContentLoaded)', a.alCargar === false && a.pantalla === 'menu', a);
  comprobar('lo primero que se le pide al teléfono es la lista de claves guardadas', (pedidos('Preferences')[0] || {}).metodo === 'keys', pedidos('Preferences').slice(0, 2));
  comprobar('escucha Atrás, pausa, regreso y cambio de foco', ['appStateChange', 'backButton', 'pause', 'resume'].every((e) => a.oyentes.includes(e)), a.oyentes);
  comprobar('quita la pantalla de inicio una sola vez, con el menú ya puesto', await hasta(() => pedidos('SplashScreen', 'hide').length === 1) && (await pausa(400), pedidos('SplashScreen', 'hide').length === 1), pedidos('SplashScreen'));
  comprobar('oculta las barras del sistema, las dos (no nombra una sola)', pedidos('SystemBars', 'hide').length >= 1 && pedidos('SystemBars', 'hide').every((l) => !l.datos || !l.datos.bar), pedidos('SystemBars'));
}

console.log('\nGuardado duradero');
let nombre = '';
{
  olvidar();
  await page.evaluate(() => TD.ui.action('new-game'));
  comprobar('una partida nueva se copia al teléfono tal cual', await hasta(async () => telefono.prefs.get(CLAVE) === await local(page, CLAVE)) && telefono.prefs.has(CLAVE));
  nombre = (await partida()).nombre;

  olvidar();
  await page.evaluate(() => { const c = TD.ui.campaign; c.loseLives(1, 'la prueba'); c.logOnce('boss', 'Cayó algo grande.', 'la prueba'); });
  await hasta(async () => telefono.prefs.get(CLAVE) === await local(page, CLAVE));
  comprobar('dos guardados en el mismo instante viajan una sola vez, con el último valor', pedidos('Preferences', 'set').length === 1 && telefono.prefs.get(CLAVE) === await local(page, CLAVE), pedidos('Preferences', 'set').length);

  olvidar();
  await page.evaluate(() => { if (TD.audio.enabled) TD.audio.toggle(); if (TD.music.enabled) TD.music.toggle(); TD.anim.setShake(false); TD.Renderer.saveQuality('bajo'); });
  await page.evaluate(() => window.__telefono.avisar('pause'));
  const ajustes = { 'nueveVidas.sound': '0', 'nueveVidas.music': '0', 'nueveVidas.shake': '0', 'nueveVidas.quality': 'bajo' };
  comprobar('los ajustes (sonido, música, sacudida, calidad) se copian cuando la app deja de verse', await hasta(() => Object.entries(ajustes).every(([k, v]) => telefono.prefs.get(k) === v)), Object.fromEntries(telefono.prefs));
  await page.evaluate(() => window.__telefono.avisar('resume'));

  // El sistema vacía el almacenamiento del WebView: al volver a abrir, todo regresa antes de leer la campaña.
  await page.evaluate(() => localStorage.clear());
  await recargar();
  const p = await partida();
  const aj = await page.evaluate(() => ({ sonido: TD.audio.enabled, musica: TD.music.enabled, sacudida: TD.anim.settings.shake, calidad: TD.Renderer.loadQuality(), boton: document.querySelector('#btn-sound').classList.contains('off') }));
  comprobar('WebView vaciado: la partida vuelve antes de que la interfaz lea la campaña', !!p && p.nombre === nombre && p.vidas === 8, p);
  comprobar('WebView vaciado: vuelven los ajustes, y el sonido y la música arrancan como estaban', aj.sonido === false && aj.musica === false && aj.sacudida === false && aj.calidad === 'bajo' && aj.boton === true, aj);
  comprobar('y no reescribe en el teléfono lo que ya tenía igual', pedidos('Preferences', 'set').length === 0, pedidos('Preferences', 'set').map((l) => l.datos.key));

  // El último guardado llegó al teléfono pero no al disco del WebView: gana la copia más nueva.
  const nueva = JSON.parse(telefono.prefs.get(CLAVE));
  nueva.lives = 4; nueva.updated += 60000;
  telefono.prefs.set(CLAVE, JSON.stringify(nueva));
  await recargar();
  comprobar('copia nativa más nueva que la del WebView: gana la copia', (await partida()).vidas === 4 && await local(page, CLAVE) === telefono.prefs.get(CLAVE), await partida());

  // Al revés: lo del WebView es más nuevo (la copia no llegó a salir). Manda el WebView y se vuelve a copiar.
  const vieja = JSON.parse(telefono.prefs.get(CLAVE));
  vieja.lives = 9; vieja.updated -= 120000;
  telefono.prefs.set(CLAVE, JSON.stringify(vieja));
  await recargar();
  comprobar('copia nativa más vieja: manda el WebView y la copia se pone al día', (await partida()).vidas === 4 && await hasta(async () => telefono.prefs.get(CLAVE) === await local(page, CLAVE)), await partida());

  // Un fallo del puente al guardar no rompe nada y se reintenta al salir de la app.
  telefono.fallar.add('Preferences.set');
  await page.evaluate(() => TD.ui.campaign.setLives(6));
  await pausa(150);
  const sinCopiar = telefono.prefs.get(CLAVE) !== await local(page, CLAVE);
  telefono.fallar.clear();
  await page.evaluate(() => window.__telefono.avisar('pause'));
  comprobar('si el teléfono falla al guardar, el juego sigue y lo reintenta al salir', sinCopiar && await hasta(async () => telefono.prefs.get(CLAVE) === await local(page, CLAVE)));
  await page.evaluate(() => window.__telefono.avisar('resume'));

  olvidar();
  await page.evaluate(() => TD.ui.action('reset'));
  comprobar('«Nueva partida» borra también la copia nativa', await hasta(() => !telefono.prefs.has(CLAVE)) && pedidos('Preferences', 'remove').length === 1, pedidos('Preferences'));
  await recargar();
  comprobar('y al volver a abrir la app la partida borrada no resucita', (await partida()) === null && await local(page, CLAVE) === null);

  // Si lo que falla es el borrado, queda anotado y también se reintenta al salir de la app.
  const copiada = async () => telefono.prefs.has(CLAVE) && telefono.prefs.get(CLAVE) === await local(page, CLAVE);
  await page.evaluate(() => TD.ui.action('new-game'));
  await hasta(copiada);
  telefono.fallar.add('Preferences.remove');
  await page.evaluate(() => TD.ui.action('reset'));
  await pausa(150);
  const sigueAhi = telefono.prefs.has(CLAVE);
  telefono.fallar.clear();
  await page.evaluate(() => window.__telefono.avisar('pause'));
  comprobar('si el teléfono falla al borrar, también se reintenta al salir', sigueAhi && await hasta(() => !telefono.prefs.has(CLAVE)), { sigueAhi });
  await page.evaluate(() => window.__telefono.avisar('resume'));
  // Pero un borrado fallido no puede llevarse por delante la partida nueva que se empezó después.
  await page.evaluate(() => TD.ui.action('new-game'));
  await hasta(copiada);
  telefono.fallar.add('Preferences.remove'); telefono.demora = 200;
  await page.evaluate(() => TD.ui.action('reset'));
  await pausa(50);
  await page.evaluate(() => TD.ui.action('new-game'));
  await pausa(300);
  telefono.fallar.clear(); telefono.demora = 0;
  await hasta(copiada);
  await page.evaluate(() => window.__telefono.avisar('pause'));
  await pausa(250);
  comprobar('y un borrado fallido no toca la partida nueva que vino después', await copiada(), { enTelefono: telefono.prefs.has(CLAVE) });
  await page.evaluate(() => window.__telefono.avisar('resume'));
  await page.evaluate(() => TD.ui.action('reset'));
  await hasta(() => !telefono.prefs.has(CLAVE));
  // Los ajustes vuelven a su valor de fábrica para el resto de la prueba.
  await page.evaluate(() => { if (!TD.audio.enabled) TD.audio.toggle(); if (!TD.music.enabled) TD.music.toggle(); TD.anim.setShake(true); TD.Renderer.saveQuality('medio'); });
}

console.log('\nBotón Atrás');
{
  const atras = async () => {
    olvidar();
    await page.evaluate(() => window.__telefono.avisar('backButton', { canGoBack: false }));
    await pausa(60); // la salida de la app se pide un instante después
    return page.evaluate(() => ({ s: TD.ui.screen, juego: !!TD.ui.game, colocando: !!TD.ui.placing, elegida: !!TD.ui.selected }))
      .then((e) => ({ ...e, sale: pedidos('App', 'minimizeApp').length }));
  };
  const ir = (accion, datos = {}) => page.evaluate(([a, d]) => TD.ui.action(a, d), [accion, datos]);
  let e = await atras();
  comprobar('en el menú principal: el sistema manda la app al fondo', e.s === 'menu' && e.sale === 1, e);
  await ir('help'); e = await atras();
  comprobar('en «Cómo se juega»: vuelve al menú', e.s === 'menu' && e.sale === 0, e);
  await ir('new-game'); e = await atras();
  comprobar('en el nacimiento (un relato): no hace nada', e.s === 'born' && e.sale === 0, e);
  await ir('levels'); e = await atras();
  comprobar('en los niveles: vuelve al menú', e.s === 'menu' && e.sale === 0, e);
  await ir('chronicle'); e = await atras();
  comprobar('en la Crónica: vuelve al menú', e.s === 'menu' && e.sale === 0, e);
  await ir('confirm-reset'); e = await atras();
  comprobar('en la confirmación de borrado: vuelve al menú sin borrar', e.s === 'menu' && (await partida()) !== null, e);
  await ir('intro', { level: 'jardin-olvidado' }); e = await atras();
  comprobar('en la presentación de un nivel: vuelve a los niveles', e.s === 'levels' && e.sale === 0, e);
  await ir('play', { level: 'jardin-olvidado' }); e = await atras();
  comprobar('en partida: abre la pausa', e.s === 'pause' && e.juego && e.sale === 0, e);
  e = await atras();
  comprobar('en pausa: continúa', e.s === null && e.juego && e.sale === 0, e);
  await page.evaluate(() => TD.ui.setPlacing(TD.ui.game.availableTowers[0])); e = await atras();
  comprobar('con una unidad en la mano: la suelta, sin pausar', e.s === null && !e.colocando && e.sale === 0, e);
  await page.evaluate(() => {
    const ui = TD.ui, g = ui.game, m = g.map;
    for (let r = 0; r < m.rows && !g.towers.length; r++) for (let c = 0; c < m.cols && !g.towers.length; c++) if (g.canBuild(g.availableTowers[0], c, r)) g.build(g.availableTowers[0], c, r);
    ui.select(g.towers[0]);
  });
  e = await atras();
  comprobar('con una unidad elegida: la deselecciona, sin pausar', e.s === null && !e.elegida && e.sale === 0, e);
  await page.evaluate(() => { const ui = TD.ui; ui.game.state = 'victory'; ui.showResult({ stars: 3, firstWar: false }); }); e = await atras();
  comprobar('en el resultado: vuelve a los niveles y suelta la partida terminada', e.s === 'levels' && !e.juego && e.sale === 0, e);
  await page.evaluate(() => { TD.ui.campaign.setLives(0); TD.ui.showMenu(); }); e = await atras();
  comprobar('en «La Rueda gira» (un relato): no hace nada', e.s === 'wheel' && e.sale === 0, e);
  await ir('wheel', { reason: 'death' });
}

console.log('\nLa app deja de verse, vibración y pantalla encendida');
{
  // Ahora es un roedor recién nacido: a su primer nivel, con una oleada en marcha.
  await page.evaluate(() => { const ui = TD.ui; ui.action('levels'); ui.action('play', { level: 'terraplen' }); TD.audio.unlock(); });
  const antes = await page.evaluate(() => ({ ...window.__pantalla }));
  await page.evaluate(() => TD.ui.startWave());
  comprobar('antes de la primera oleada no se pide nada; al empezarla, que la pantalla no se apague', antes.vivos === 0 && await hasta(() => page.evaluate((n) => window.__pantalla.pedidos === n + 1 && window.__pantalla.vivos === 1, antes.pedidos)), await page.evaluate(() => ({ ...window.__pantalla })));
  await page.evaluate(() => TD.ui.showPause());
  comprobar('al pausar se suelta', await hasta(() => page.evaluate(() => window.__pantalla.vivos === 0)));
  await page.evaluate(() => TD.ui.hideOverlay());
  comprobar('al continuar se vuelve a pedir', await hasta(() => page.evaluate(() => window.__pantalla.vivos === 1)));

  olvidar();
  await page.evaluate(() => { const ui = TD.ui, g = ui.game; const golpe = { tx: 120, ty: 120, kind: 'roedores' }; ui.handleEvent('splash', golpe, g); ui.handleEvent('splash', golpe, g); ui.handleEvent('kill', {}, g); ui.handleEvent('bonus', 5, g); });
  await pausa(100);
  comprobar('dos estampones seguidos: una sola vibración media; las bajas no vibran', pedidos('Haptics').length === 1 && pedidos('Haptics', 'impact')[0].datos.style === 'MEDIUM', pedidos('Haptics'));
  const fuerte = await page.evaluate(() => TD.nativo.golpe('bossKill'));
  await pausa(400);
  const victoria = await page.evaluate(() => TD.nativo.golpe('victory'));
  await pausa(50);
  comprobar('un golpe más fuerte sí pasa enseguida (jefe), y la victoria avisa con su patrón', fuerte && victoria && pedidos('Haptics', 'impact').some((l) => l.datos.style === 'HEAVY') && pedidos('Haptics', 'notification').some((l) => l.datos.type === 'SUCCESS'), pedidos('Haptics'));
  olvidar();
  const apagada = await page.evaluate(async () => { TD.anim.setShake(false); await new Promise((r) => setTimeout(r, 400)); const v = TD.nativo.vibrar('fuerte'); TD.anim.setShake(true); return v; });
  comprobar('con «Sacudida en los golpes» apagada no vibra', apagada === false && pedidos('Haptics').length === 0, pedidos('Haptics'));

  // Una llamada entrante: la app pierde el foco sin que la página se oculte.
  olvidar();
  await page.evaluate(() => window.__telefono.avisar('appStateChange', { isActive: false }));
  const d = await page.evaluate(() => ({ s: TD.ui.screen, vivos: window.__pantalla.vivos }));
  comprobar('al perder el foco en plena oleada: pausa y pantalla suelta', d.s === 'pause' && d.vivos === 0, d);
  comprobar('y el sonido se calla', await hasta(() => page.evaluate(() => !TD.audio.ctx || TD.audio.ctx.state === 'suspended')), await page.evaluate(() => TD.audio.ctx && TD.audio.ctx.state));
  await page.evaluate(() => window.__telefono.avisar('pause'));
  await pausa(100);
  comprobar('un segundo aviso de lo mismo no repite nada', (await page.evaluate(() => TD.ui.screen)) === 'pause' && pedidos('SystemBars').length === 0);
  olvidar();
  await page.evaluate(() => { window.__telefono.avisar('resume'); window.__telefono.avisar('appStateChange', { isActive: true }); });
  await pausa(100);
  const v = await page.evaluate(() => ({ s: TD.ui.screen, vivos: window.__pantalla.vivos, vibra: TD.nativo.vibrar('leve') }));
  comprobar('al volver: sigue en pausa (decide el jugador) y se vuelven a ocultar las barras una vez', v.s === 'pause' && v.vivos === 0 && pedidos('SystemBars', 'hide').length === 1, { ...v, barras: pedidos('SystemBars').length });
  comprobar('y el sonido regresa sin esperar un toque', await hasta(() => page.evaluate(() => TD.audio.ctx && TD.audio.ctx.state === 'running')), await page.evaluate(() => TD.audio.ctx && TD.audio.ctx.state));
  // Entre oleadas la cuenta regresiva corre sola y todavía hay enemigos caminando: sigue encendida.
  await page.evaluate(() => { const ui = TD.ui, g = ui.game; ui.hideOverlay(); g.state = 'countdown'; g.countdown = g.countdownTotal = 99; ui.syncMusic(); });
  await pausa(150);
  comprobar('entre una oleada y la siguiente la pantalla sigue encendida', (await page.evaluate(() => window.__pantalla.vivos)) === 1);
  await page.evaluate(() => { const ui = TD.ui; ui.game.state = 'victory'; ui.syncMusic(); });
  comprobar('al terminar la partida se suelta', await hasta(() => page.evaluate(() => window.__pantalla.vivos === 0)));
  await page.evaluate(() => TD.ui.action('quit'));
}

console.log('\nPuente lento y errores');
{
  // El WebView perdió todo y el teléfono tarda más de lo razonable en contestar.
  await page.evaluate(() => localStorage.clear());
  telefono.demora = 3700;
  olvidar();
  const t0 = Date.now();
  await page.reload();
  await listo(page);
  const tardo = Date.now() - t0;
  comprobar(`si el teléfono no contesta, el juego arranca igual a los 3 s (tardó ${tardo} ms)`, tardo > 2800 && tardo < 3650 && (await partida()) === null, tardo);
  // Sin partida a la vista el jugador tocaría «Empezar» y su primer guardado pisaría la copia:
  // en cuanto el teléfono contesta, la partida que faltaba aparece en el menú.
  telefono.demora = 0;
  const llego = await hasta(async () => (await partida()) !== null, 6000);
  comprobar('cuando por fin contesta, la partida que faltaba aparece en el menú', llego && await local(page, CLAVE) === telefono.prefs.get(CLAVE) && (await page.evaluate(() => TD.ui.screen)) === 'menu', await partida());
  // En cambio, a una partida que ya está en uso no se le cambia el suelo bajo los pies.
  const masNueva = JSON.parse(telefono.prefs.get(CLAVE));
  const vidas = masNueva.lives;
  masNueva.lives = vidas === 2 ? 3 : 2; masNueva.updated += 60000;
  telefono.prefs.set(CLAVE, JSON.stringify(masNueva));
  telefono.demora = 3300;
  olvidar();
  await page.reload();
  await listo(page);
  telefono.demora = 0;
  await hasta(() => pedidos('Preferences', 'get').length > 0, 6000);
  await pausa(300);
  const enUso = await partida();
  comprobar('con una partida ya en uso, lo que llega tarde no la cambia', !!enUso && enUso.vidas === vidas && JSON.parse(await local(page, CLAVE) || '{}').lives === vidas, enUso);
  await recargar();

  // Un error antes de pintar el menú.
  const rota = await ctx.newPage();
  vigilar(rota, 'app rota');
  await rota.addInitScript(() => window.addEventListener('DOMContentLoaded', () => { window.TD.levels.length = 0; }, true));
  olvidar();
  await rota.goto(url);
  await rota.waitForSelector('.screen-fatal');
  const texto = await rota.evaluate(() => document.querySelector('.screen-fatal').textContent);
  comprobar('el aviso de error le habla al jugador', /no pudo arrancar/.test(texto) && /Volver a intentar/.test(texto) && !/archivo/.test(texto), texto.replace(/\s+/g, ' ').slice(0, 160));
  comprobar('y no queda tapado por la pantalla de inicio', await hasta(() => pedidos('SplashScreen', 'hide').length === 1));
  await rota.click('#fatal-reset');
  comprobar('borrar la partida pide confirmación', telefono.prefs.has(CLAVE) && /Seguro/.test(await rota.textContent('#fatal-reset')));
  await Promise.all([rota.waitForEvent('load'), rota.click('#fatal-reset')]);
  comprobar('al confirmar se borra también la copia nativa antes de recargar', !telefono.prefs.has(CLAVE) && pedidos('Preferences', 'remove').length === 1, pedidos('Preferences'));
  await rota.close();
  errores.splice(0, errores.length, ...errores.filter((e) => !/No hay niveles cargados/.test(e))); // el error provocado
}
await ctx.close();

/* ================================================================ audio */
console.log('\nAudio');
{
  const actx = await browser.newContext({ viewport: VENTANA });
  await actx.addInitScript(audioFalso);
  const ap = await actx.newPage();
  vigilar(ap, 'audio');
  await ap.goto(url);
  await listo(ap);
  const r = await ap.evaluate(async () => {
    const espera = (ms) => new Promise((res) => setTimeout(res, ms));
    const A = window.__Audio, au = TD.audio, out = {};
    // 1. Un contexto que todavía no sonó nunca (el navegador espera un gesto): no se cambia por otro.
    A.sanos = false;
    au.unlock(); await espera(450);
    out.sinGesto = { creados: A.creados.length, cerrado: A.creados[0].cerrado };
    // 2. Llega el gesto y suena. La música del menú arranca.
    A.creados[0].sano = true; A.sanos = true;
    au.unlock(); await espera(60);
    out.suena = { estado: au.ctx.state, musica: !!TD.music.bus };
    // 3. Ruido: muchos golpes, un solo búfer.
    for (const s of ['hit', 'lob', 'splash', 'thud', 'slash', 'leak', 'wave', 'build', 'pounce', 'snap', 'blow']) for (let i = 0; i < 5; i++) { au.last = {}; au.play(s); }
    out.buferes = au.ctx.buferes;
    // 4. La app se fue y volvió; el contexto acepta el resume() y su reloj no se mueve.
    await espera(120);
    au.suspend();
    const viejo = au.ctx;
    viejo.trabar('interrupted');
    au.unlock(); await espera(120);
    out.aunNo = au.ctx === viejo;       // todavía dentro del plazo
    await espera(350);
    out.renace = { otro: au.ctx !== viejo, cerrado: viejo.cerrado, creados: A.creados.length, estado: au.ctx && au.ctx.state, musica: !!TD.music.bus, throttle: Object.keys(au.last).length };
    au.last = {}; au.play('hit');
    out.suenaDeNuevo = au.ctx.buferes === 1;
    // 5. Dice que suena, pero el reloj está quieto: se nota al segundo toque.
    await espera(100);
    const mudo = au.ctx;
    au.unlock();                         // primera mirada al reloj
    mudo.trabar('running');
    au.unlock(); await espera(380);      // misma hora: todavía puede ser casualidad
    out.mudoAun = au.ctx === mudo;
    au.unlock(); await espera(60);
    out.mudo = { otro: au.ctx !== mudo, cerrado: mudo.cerrado, creados: A.creados.length, estado: au.ctx.state };
    // 6. Oculto y trabado: no se toca nada hasta que se vea.
    await espera(100);
    const oculto = au.ctx;
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    au.suspend();
    oculto.trabar('interrupted');
    au.unlock(); await espera(450);
    out.oculto = au.ctx === oculto && !oculto.cerrado;
    delete document.hidden;              // vuelve a verse
    au.unlock(); await espera(450);
    out.visible = { otro: au.ctx !== oculto, cerrado: oculto.cerrado, estado: au.ctx.state };
    return out;
  });
  comprobar('un contexto que nunca sonó no se reemplaza (el navegador espera un gesto)', r.sinGesto.creados === 1 && !r.sinGesto.cerrado, r.sinGesto);
  comprobar('con el gesto suena y arranca la música', r.suena.estado === 'running' && r.suena.musica, r.suena);
  comprobar('55 golpes con ruido usan un solo búfer', r.buferes === 1, r.buferes);
  comprobar('reloj trabado tras volver: se espera el plazo antes de actuar', r.aunNo === true);
  comprobar('y pasado el plazo se cierra el contexto, se crea otro y la música vuelve a empezar', r.renace.otro && r.renace.cerrado && r.renace.creados === 2 && r.renace.estado === 'running' && r.renace.musica && r.renace.throttle === 0, r.renace);
  comprobar('los efectos suenan en el contexto nuevo', r.suenaDeNuevo === true);
  comprobar('contexto que dice sonar con el reloj quieto: se cambia al segundo toque', r.mudoAun === true && r.mudo.otro && r.mudo.cerrado && r.mudo.creados === 3 && r.mudo.estado === 'running', r);
  comprobar('trabado con la página oculta: se deja como está; al volver a verse, se cambia', r.oculto === true && r.visible.otro && r.visible.cerrado && r.visible.estado === 'running', { oculto: r.oculto, visible: r.visible });
  await actx.close();

  // Con el AudioContext de verdad: el ruido toma un tramo del búfer compartido y la ganancia lo apaga.
  const rctx = await browser.newContext({ viewport: VENTANA });
  const rp = await rctx.newPage();
  vigilar(rp, 'audio real');
  await rp.goto(url);
  await listo(rp);
  const real = await rp.evaluate(async () => {
    const au = TD.audio;
    au.unlock();
    await new Promise((res) => setTimeout(res, 250));
    const ctx = au.ctx, llamadas = [], rampas = [];
    const crear = ctx.createBufferSource.bind(ctx), ganar = ctx.createGain.bind(ctx), buf = ctx.createBuffer.bind(ctx);
    let buferes = 0;
    ctx.createBuffer = (...a) => { buferes++; return buf(...a); };
    ctx.createBufferSource = () => { const s = crear(), start = s.start.bind(s); s.start = (...a) => { llamadas.push({ args: a, dur: s.buffer.duration }); return start(...a); }; return s; };
    ctx.createGain = () => { const g = ganar(), rampa = g.gain.linearRampToValueAtTime.bind(g.gain); g.gain.linearRampToValueAtTime = (v, t) => { rampas.push([v, t]); return rampa(v, t); }; return g; };
    const t = ctx.currentTime;
    for (let i = 0; i < 6; i++) { au.last = {}; au.play('lob'); }
    return { estado: ctx.state, buferes, llamadas, rampas, t };
  });
  const bien = real.llamadas.length === 6 && real.llamadas.every((l) => l.args.length === 3 && l.args[1] >= 0 && l.args[1] + l.args[2] <= l.dur + 1e-6 && Math.abs(l.args[2] - 0.18) < 1e-9);
  comprobar('AudioContext real: cada golpe toca un tramo que cabe en el búfer compartido', real.estado === 'running' && bien && real.buferes <= 1, real);
  comprobar('y cada uno empieza en un punto distinto, con la ganancia cayendo a cero', new Set(real.llamadas.map((l) => l.args[1])).size > 1 && real.rampas.filter((x) => x[0] === 0).length === 6, real.rampas.length);
  await rctx.close();
}

await browser.close();
if (errores.length) { console.log('\nERRORES DE CONSOLA:'); for (const e of [...new Set(errores)]) console.log(' -', e); }
console.log(`\n${hechas - fallos} de ${hechas} comprobaciones pasaron.`);
if (fallos || errores.length) process.exit(1);
console.log('El puente con la app hace lo que debe.');
