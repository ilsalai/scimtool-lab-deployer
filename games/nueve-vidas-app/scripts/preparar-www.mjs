#!/usr/bin/env node
/* Nueve Vidas · arma www/, la copia del juego que Capacitor mete dentro de la app.
 * Lee de games/nueve-vidas y escribe en games/nueve-vidas-app/www: el original no
 * cambia y la versión web sigue siendo la misma.
 *
 *  1. Copia el juego sin lo que no viaja: tools/, los .md, las plantillas (archivos
 *     que empiezan con _) y js/nube.js, que es el guardado en la nube de la versión web.
 *     De la carpeta del juego solo viajan las páginas y lo que ellas usan: una carpeta
 *     de capturas o de pruebas que haya quedado ahí no termina dentro de la app.
 *  2. Quita de las páginas lo que es solo de la web: el botón <claude-share>, la
 *     etiqueta de js/nube.js y los bloques marcados con data-solo-web.
 *  3. Se niega a seguir si algo de lo copiado nombra una dirección http(s) (la app
 *     tiene que abrir en modo avión), nombra la plataforma web o enlaza un archivo
 *     que no existe.
 *  4. Mete en index.html los <script> de Capacitor (núcleo y plugins, en la versión
 *     que no necesita empaquetador) antes del juego, y se asegura de que js/nativo.js
 *     esté cargado.
 *
 * Uso: node scripts/preparar-www.mjs [--sin-capacitor]
 *   --sin-capacitor  copia de prueba: sin los scripts de Capacitor y sin exigir el
 *                    identificador ni los datos de la política de privacidad. Sirve
 *                    para abrir www/index.html en un navegador o pasarle la prueba de
 *                    humo antes de haber hecho npm install. NO sirve para la app. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const juego = path.join(app, '..', 'nueve-vidas');
const www = path.join(app, 'www');
const prueba = process.argv.includes('--sin-capacitor');
const errores = [], avisos = [];
// Lo que en la copia de prueba se tolera, en la de verdad detiene todo.
const exigir = (msg) => (prueba ? avisos : errores).push(msg);

/* Capacitor sin empaquetador: cada paquete trae un archivo listo para <script> que deja una variable
 * global. [archivo en www/vendor, paquete, ruta dentro del paquete, variable global] */
const CAPACITOR = [
  ['capacitor.js', '@capacitor/core', 'dist/capacitor.js', 'capacitorExports'],
  ['app.js', '@capacitor/app', 'dist/plugin.js', 'capacitorApp'],
  ['preferences.js', '@capacitor/preferences', 'dist/plugin.js', 'capacitorPreferences'],
  ['splash-screen.js', '@capacitor/splash-screen', 'dist/plugin.js', 'capacitorSplashScreen'],
  ['haptics.js', '@capacitor/haptics', 'dist/plugin.js', 'capacitorHaptics'],
];
// Si están instalados, también viajan. js/nativo.js los usa solo si los encuentra.
const OPCIONALES = [
  ['keep-awake.js', '@capacitor-community/keep-awake', 'dist/plugin.js', 'capacitorKeepAwake'],
];

const TEXTO = /\.(html?|m?js|css|json|svg|txt|xml|webmanifest)$/i;
const posix = (p) => p.split(path.sep).join('/');

/** ¿Este archivo o carpeta del juego viaja a la app? `rel` es su ruta dentro del juego. */
function viaja(rel, esCarpeta) {
  const nombre = path.basename(rel);
  if (nombre.startsWith('.') || nombre === 'node_modules') return false;
  if (esCarpeta) return rel !== 'tools';
  if (/\.md$/i.test(nombre) || nombre.startsWith('_')) return false;
  return posix(rel) !== 'js/nube.js';
}

/** Quita de una página lo que es solo de la versión web. */
function limpiarHtml(html) {
  html = html.replace(/[ \t]*<claude-share\b[^>]*>[\s\S]*?<\/claude-share>[ \t]*\r?\n?/gi, '');
  // Un bloque marcado se va entero. No debe contener otra etiqueta de su mismo tipo.
  html = html.replace(/[ \t]*<([a-z][\w-]*)\b[^>]*\sdata-solo-web\b[^>]*>[\s\S]*?<\/\1>[ \t]*\r?\n?/gi, '');
  return html;
}

/** index.html de la app: sin la nube, sin zoom con dos dedos, con Capacitor antes que el juego. */
function prepararIndex(html, vendor) {
  html = html.replace(/[ \t]*<script\b[^>]*\bsrc="js\/nube\.js"[^>]*>\s*<\/script>[ \t]*\r?\n?/g, '');
  const vista = /<meta\s+name="viewport"[^>]*>/i;
  if (!vista.test(html)) errores.push('index.html no tiene <meta name="viewport">');
  html = html.replace(vista, '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">');
  const primero = /<script\b[^>]*\bsrc=/; // el primer archivo del juego
  if (!primero.test(html)) errores.push('index.html no carga ningún <script src>');
  if (!/<script\b[^>]*\bsrc="js\/nativo\.js"/.test(html)) {
    // El puente va justo después de las utilidades, antes de todo lo que lo usa.
    const util = /<script\b[^>]*\bsrc="js\/util\.js"[^>]*>\s*<\/script>/;
    if (util.test(html)) html = html.replace(util, (m) => `${m}\n<script src="js/nativo.js"></script>`);
    else html = html.replace(primero, (m) => `<script src="js/nativo.js"></script>\n${m}`);
  }
  if (vendor.length) {
    const etiquetas = vendor.map((f) => `<script src="vendor/${f}"></script>`).join('\n');
    html = html.replace(primero, (m) => `<!-- Capacitor -->\n${etiquetas}\n${m}`);
  }
  return html;
}

/** Todo el texto que viaja de un archivo o de una carpeta del juego (para ver qué nombra). */
function textoDe(rel, esCarpeta) {
  if (!esCarpeta) return TEXTO.test(rel) ? fs.readFileSync(path.join(juego, rel), 'utf8') : '';
  return fs.readdirSync(path.join(juego, rel), { withFileTypes: true })
    .filter((e) => viaja(path.join(rel, e.name), e.isDirectory()))
    .map((e) => textoDe(path.join(rel, e.name), e.isDirectory())).join('\n');
}

/** Lo que viaja de la carpeta del juego: sus páginas y, a partir de ellas, las carpetas y los archivos
 *  que nombran (y lo que nombran esos a su vez). Lo demás queda fuera y se avisa: son capturas, pruebas
 *  o notas que alguien dejó dentro del juego, y en la app solo serían peso. */
function primerNivel() {
  const todos = fs.readdirSync(juego, { withFileTypes: true }).filter((e) => viaja(e.name, e.isDirectory()));
  const dentro = todos.filter((e) => !e.isDirectory() && /\.html?$/i.test(e.name));
  for (let i = 0; i < dentro.length; i++) {
    const texto = textoDe(dentro[i].name, dentro[i].isDirectory());
    for (const e of todos) {
      if (dentro.includes(e)) continue;
      const nombre = e.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + (e.isDirectory() ? '/' : '(?![\\w.-])');
      if (new RegExp(`(^|["'\`(=/\\s])${nombre}`, 'm').test(texto)) dentro.push(e);
    }
  }
  for (const e of todos) if (!dentro.includes(e)) avisos.push(`No viaja ${e.name}${e.isDirectory() ? '/' : ''}: ninguna página del juego lo usa. Si no es del juego, sácalo de ../nueve-vidas.`);
  return new Set(dentro.map((e) => e.name));
}

/** Copia una carpeta del juego. Las páginas se limpian en el camino. */
function copiar(rel, solo = null) {
  const origen = path.join(juego, rel);
  for (const ent of fs.readdirSync(origen, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const r = path.join(rel, ent.name);
    if (!viaja(r, ent.isDirectory()) || (solo && !solo.has(ent.name))) continue;
    const destino = path.join(www, r);
    if (ent.isDirectory()) { fs.mkdirSync(destino, { recursive: true }); copiar(r); continue; }
    if (/\.html?$/i.test(ent.name)) fs.writeFileSync(destino, limpiarHtml(fs.readFileSync(path.join(juego, r), 'utf8')));
    else fs.copyFileSync(path.join(juego, r), destino);
  }
}

/** Todos los archivos de www/ (rutas relativas), sin los de Capacitor. */
function archivos(rel = '') {
  const out = [];
  for (const ent of fs.readdirSync(path.join(www, rel), { withFileTypes: true })) {
    const r = path.join(rel, ent.name);
    if (ent.isDirectory()) { if (r !== 'vendor') out.push(...archivos(r)); } else out.push(r);
  }
  return out;
}

/** Nada de lo copiado puede pedir algo a internet ni nombrar la plataforma web. */
function revisar(rel) {
  const lineas = fs.readFileSync(path.join(www, rel), 'utf8').split(/\r?\n/);
  lineas.forEach((linea, i) => {
    const donde = `${posix(rel)}:${i + 1}`;
    for (const m of linea.match(/https?:\/\/[^\s"'<>)]*/gi) || []) {
      // Los espacios de nombres de SVG y XML son identificadores: nadie los descarga.
      if (!/^http:\/\/www\.w3\.org\//i.test(m)) errores.push(`${donde} nombra una dirección de internet: ${m}`);
    }
    if (/\b(?:src|href)\s*=\s*["']\/\//i.test(linea)) errores.push(`${donde} carga algo de otro sitio (dirección que empieza con //)`);
    if (/claude/i.test(linea)) errores.push(`${donde} nombra la plataforma web: ${linea.trim().slice(0, 80)}`);
    if (/\.html?$/i.test(rel)) for (const m of linea.matchAll(/data-pendiente="([^"]*)"/g)) exigir(`${donde} tiene un dato por completar (${m[1]})`);
  });
}

/** Todo lo que index.html enlaza tiene que estar dentro de www/. */
function enlaces(html) {
  for (const m of html.matchAll(/\b(?:src|href)\s*=\s*"([^"#?]+)[^"]*"/g)) {
    const ref = m[1];
    if (/^[a-z][a-z0-9+.-]*:/i.test(ref) || ref.startsWith('//')) continue; // lo externo ya lo vio revisar()
    if (!fs.existsSync(path.join(www, ref))) errores.push(`index.html enlaza ${ref}, que no está en www/`);
  }
}

/** Copia a www/vendor el archivo para <script> de un paquete de Capacitor. Devuelve si lo logró. */
function traer([archivo, paquete, respaldo, global], obligatorio) {
  const dir = path.join(app, 'node_modules', ...paquete.split('/'));
  if (!fs.existsSync(path.join(dir, 'package.json'))) {
    if (obligatorio) faltan.push(paquete);
    return false;
  }
  const pj = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
  const origen = [pj.unpkg, respaldo].filter(Boolean).map((r) => path.join(dir, r)).find((p) => fs.existsSync(p));
  const codigo = origen ? fs.readFileSync(origen, 'utf8') : '';
  if (!new RegExp(`\\b${global}\\b`).test(codigo)) {
    const msg = `${paquete} ${pj.version}: no encuentro su archivo para <script> (esperaba ${respaldo} con la variable ${global}).`;
    if (obligatorio) errores.push(`${msg} Revisa si el paquete cambió de forma.`); else avisos.push(`${msg} Se deja fuera.`);
    return false;
  }
  fs.mkdirSync(path.join(www, 'vendor'), { recursive: true });
  // Sin la referencia al mapa de fuentes, que no viaja: el inspector lo pediría y fallaría.
  fs.writeFileSync(path.join(www, 'vendor', archivo), codigo.replace(/\n\/\/# sourceMappingURL=.*\s*$/, '\n'));
  return true;
}

/* ------------------------------------------------------------------ */
if (!fs.existsSync(path.join(juego, 'index.html'))) {
  console.error(`No encuentro el juego en ${juego}`);
  process.exit(1);
}
fs.rmSync(www, { recursive: true, force: true });
fs.mkdirSync(www, { recursive: true });
copiar('', primerNivel());

const vendor = [], faltan = [];
if (!prueba) {
  for (const p of CAPACITOR) if (traer(p, true)) vendor.push(p[0]);
  for (const p of OPCIONALES) if (traer(p, false)) vendor.push(p[0]);
  if (faltan.length) errores.push(`Falta instalar ${faltan.join(', ')}. Ejecuta "npm install" dentro de games/nueve-vidas-app.`);
}

const indice = prepararIndex(fs.readFileSync(path.join(www, 'index.html'), 'utf8'), vendor);
fs.writeFileSync(path.join(www, 'index.html'), indice);
if (!fs.existsSync(path.join(www, 'js', 'nativo.js'))) errores.push('Falta js/nativo.js en el juego: sin él la app no guarda la copia de la partida ni atiende el botón Atrás.');
if (!fs.existsSync(path.join(www, 'privacidad.html'))) exigir('Falta privacidad.html: las dos tiendas piden la política de privacidad dentro de la app.');
enlaces(indice);

const lista = archivos();
for (const rel of lista) if (TEXTO.test(rel)) revisar(rel);

// El identificador de la app es para siempre: que nadie cree los proyectos nativos con el de ejemplo.
try {
  const config = JSON.parse(fs.readFileSync(path.join(app, 'capacitor.config.json'), 'utf8'));
  if (/CAMBIA/i.test(config.appId || '')) exigir(`capacitor.config.json todavía tiene el identificador de ejemplo (${config.appId}). Elige el tuyo antes de seguir: README, paso 2.`);
  if (config.webDir !== 'www') errores.push(`capacitor.config.json: webDir debería ser "www" y es "${config.webDir}".`);
} catch (e) {
  errores.push(`No pude leer capacitor.config.json: ${e.message}`);
}

if (errores.length) {
  // Una copia a medias no debe quedar a mano de "npx cap sync".
  fs.rmSync(www, { recursive: true, force: true });
  console.error(`\nNo se armó www/. Hay ${errores.length === 1 ? 'un problema' : errores.length + ' problemas'}:`);
  for (const e of errores) console.error('  ✗ ' + e);
  for (const a of avisos) console.error('  · ' + a);
  process.exit(1);
}

const peso = lista.concat(vendor.map((f) => path.join('vendor', f))).reduce((s, r) => s + fs.statSync(path.join(www, r)).size, 0);
console.log(`www/ listo: ${lista.length + vendor.length} archivos, ${Math.round(peso / 1024)} KB.`);
console.log(vendor.length ? `Capacitor: ${vendor.join(', ')}` : 'COPIA DE PRUEBA, sin Capacitor: sirve para el navegador, no para la app.');
for (const a of avisos) console.log('  · ' + a);
