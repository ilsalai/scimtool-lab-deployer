/* Nueve Vidas · ícono de la app y pantalla de inicio, dibujados con el arte del juego.
 * El emblema es el retrato del personaje tal como lo muestra el juego (un círculo oscuro
 * rodeado del color del bando) llevado a ícono: la cara del gato atigrado, con una oreja
 * mordida, asomada a una ventana redonda sobre el ámbar del Clan del Muro. La cara sigue
 * la receta de la cabeza del sprite (sitCat en js/sprites.js) con sus mismos colores
 * (SPECIES.tabby) y se dibuja con el motor de pixel art del juego (TD.px) en un lienzo
 * de 64 píxeles, que se amplía por enteros y sin suavizado: 64 × 16 = 1024.
 *
 * Las orejas van siempre sobre oscuro: sobre ámbar, a 60 px, el gato se volvía una bola.
 *
 * Deja en la carpeta de salida lo que espera @capacitor/assets:
 *   icon-only.png        1024×1024, sin canal alfa (App Store e ícono clásico)
 *   icon-foreground.png  1024×1024, transparente: la ventana con el gato, dentro de la zona segura de Android
 *   icon-background.png  1024×1024, sin canal alfa: el campo ámbar del ícono adaptable
 *   splash.png           2732×2732, fondo #15201a con el emblema al centro (aquí con su aro: la Rueda)
 *   splash-dark.png      igual (el juego ya es oscuro)
 * y, en tienda/, para la ficha de Google Play (ahí no los busca @capacitor/assets):
 *   play-icono-512.png          512×512, con canal alfa como pide Play Console
 *   play-destacado-1024x500.png el gráfico destacado: los dos bandos frente a frente y el emblema, sin texto
 *
 * Uso: node tools/icono.mjs [carpeta-de-salida] [--vista carpeta]
 *   Sin carpeta escribe en ../nueve-vidas-app/resources.
 *   --vista guarda además el ícono a 1024, 180, 120 y 60 px y una hoja con las máscaras de iOS y de
 *   Android, para comprobar que se lee: a 60 px tiene que seguir siendo un gato con las orejas enteras
 *   (bueno: con una entera). */
import path from 'node:path';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { escribirPNG, leerCabecera, color, lienzo, pegar, reducir } from './png.mjs';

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
const args = process.argv.slice(2);
const iv = args.indexOf('--vista');
const vista = iv >= 0 ? args[iv + 1] : null;
const out = args.find((a, i) => !a.startsWith('--') && (iv < 0 || i !== iv + 1)) || path.join(root, '..', 'nueve-vidas-app', 'resources');
fs.mkdirSync(out, { recursive: true });

const FONDO = '#15201a'; // el --bg del juego: el mismo en el ícono, la pantalla de inicio y la página
const LADO = 64;         // píxeles de arte del emblema

/* ------------------------------------------------------------------ arte */
/** Corre dentro de la página, con el motor del juego cargado. Devuelve las capas del emblema (RGBA,
 *  una fila tras otra): el campo ámbar, la ventana, la cara y el aro de la pantalla de inicio. */
function dibujar(LADO) {
  const { Px, hex, tone, ramp } = TD.px;
  const sp = TD.sprites.SPECIES.tabby;
  const { PINK, PINK2, DARK, WHITE, WHISKER } = TD.sprites.parts;
  const R = Math.round, CX = LADO / 2;
  const lienzo = (lado = LADO) => new Px(lado, lado).origin(lado / 2, (lado - LADO) / 2); // x = 0 es el eje de simetría
  const m = (s, x) => (s < 0 ? -x - 1 : x); // la columna x del lado derecho y su gemela del izquierdo
  const VY = 32, VR = 29.5;                 // la ventana: centro y radio (así el círculo no deja píxeles sueltos)
  /** Segundo contorno, de un solo color: a 60 px es lo que separa la figura de lo que tiene detrás. */
  const rodear = (p, c) => {
    const { w, h, d } = p, out = new Uint32Array(d);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (d[y * w + x]) continue;
      if ((y + 1 < h && d[(y + 1) * w + x]) || (x + 1 < w && d[y * w + x + 1]) || (y > 0 && d[(y - 1) * w + x]) || (x > 0 && d[y * w + x - 1])) out[y * w + x] = c;
    }
    p.d = out;
  };

  /* El campo: el ámbar del bando, un poco más claro hacia la luz y más hondo del lado contrario. */
  function campo(ambar) {
    const p = lienzo(), c = hex(ambar);
    for (let y = 0; y < LADO; y++) for (let x = -CX; x < CX; x++) {
      const v = (x + CX + y) / (2 * LADO - 2); // 0 arriba a la izquierda, 1 abajo a la derecha
      p.set(x, y, v < 0.2 ? tone(c, 0.16) : v > 0.84 ? tone(c, -0.08) : c);
    }
    return p;
  }

  /* La ventana: un hueco redondo y oscuro, del color de fondo del juego. La pared de arriba queda en
   * sombra (y la echa hacia adentro); la de abajo recibe la luz. */
  function ventana(ambar, fondo) {
    const p = lienzo(), c = hex(ambar), f = hex(fondo);
    p.ellipse(0, VY, VR + 1.2, VR + 1.2, { l1: tone(c, -0.55), m: tone(c, -0.45), d1: tone(c, 0.3), d2: tone(c, 0.3) }, { hi: 0.1, lo: -0.5 });
    p.ellipse(0, VY, VR, VR, tone(f, -0.35));
    p.ellipse(1, VY + 1.5, VR - 0.6, VR - 0.6, f, { over: true });
    return p;
  }

  /* El aro de la pantalla de inicio, donde no hay campo ámbar: la Rueda, con nueve tachas, una por vida. */
  function aro(ambar) {
    const lado = LADO + 8, p = lienzo(lado), c = hex(ambar), r = VR + 4.6, ancho = 3.4;
    p.ellipse(0, VY, r, r, tone(c, -0.5));
    p.ellipse(0, VY, r - 1, r - 1, { d2: tone(c, -0.2), d1: tone(c, -0.2), m: c, l1: tone(c, 0.3) }, { hi: 0.5, lo: -0.5 });
    for (let i = 0; i < 9; i++) {
      const a = Math.PI / 2 + (i * Math.PI * 2) / 9, rr = r - ancho / 2 - 0.4;
      const x = R(Math.cos(a) * rr - 1), y = R(VY + Math.sin(a) * rr - 1);
      p.rect(x, y, 2, 2, tone(c, -0.62)); p.set(x, y, tone(c, -0.36));
    }
    // el hueco, para que la ventana encaje dentro
    for (let y = -4; y < LADO + 4; y++) for (let x = -lado / 2; x < lado / 2; x++) if ((x + 0.5) ** 2 + (y + 0.5 - VY) ** 2 <= (VR + 1.2) ** 2) p.set(x, y, 0);
    return p;
  }

  /* La cara: la receta de la cabeza del sprite sentado, tres veces más grande. */
  function cara() {
    const p = lienzo(), hy = 39, rx = 22, ry = 18, punta = 11, tipX = rx - 4, ei = 4;
    const f0 = ramp(hex(sp.fur)), dark = hex(sp.fur2), belly = ramp(hex(sp.belly));
    const fur = { ...f0, d2: f0.d1 }; // sin la sombra más honda: en una cara tan grande ensucia
    const enCabeza = (x, y, mas) => ((x + 0.5) / (rx + mas)) ** 2 + ((y + 0.5 - hy) / (ry + mas)) ** 2 <= 1;
    // orejas: una cara a la luz y otra en sombra
    for (const s of [-1, 1]) {
      p.poly([[s * rx, hy - 5], [s * tipX, punta], [s * ei, hy - 13]], fur.m);
      p.poly([[s * tipX, punta], [s * tipX + 3, punta + 4], [s * ei + 3, hy - 13], [s * ei, hy - 13]], s < 0 ? fur.d1 : fur.l1, true);
    }
    // la oreja mordida: a la izquierda le falta la punta, de un bocado redondo. A 60 px una muesca en el
    // borde no se ve; una oreja más corta que la otra, sí.
    const bx = -(tipX + 2), by = punta + 0.5, br = 7;
    const enBocado = (x, y, mas) => (x - bx) ** 2 + (y - by) ** 2 <= (br + mas) ** 2;
    for (let y = Math.floor(by - br); y <= Math.ceil(by + br); y++) for (let x = Math.floor(bx - br); x <= Math.ceil(bx + br); x++) {
      if (enBocado(x + 0.5, y + 0.5, 0)) p.set(x, y, 0);
    }
    // cabeza
    p.ellipse(0, hy, rx, ry, fur, { sep: true, hi: 0.5, lo: -0.56 });
    // el rosa de adentro de las orejas: sin pisar la raya que separa la cabeza ni llegar al bocado
    for (const s of [-1, 1]) {
      const A = [s * (rx - 3.4), hy - 9], B = [s * (tipX - 0.6), punta + 8], C = [s * (ei + 5), hy - 13.5];
      const lado = (P, Q, x, y) => (Q[0] - P[0]) * (y - P[1]) - (Q[1] - P[1]) * (x - P[0]);
      for (let y = punta; y < hy; y++) for (let x = -rx - 2; x <= rx + 2; x++) {
        const cx = x + 0.5, cy = y + 0.5, d1 = lado(A, B, cx, cy), d2 = lado(B, C, cx, cy), d3 = lado(C, A, cx, cy);
        if (!((d1 >= 0 && d2 >= 0 && d3 >= 0) || (d1 <= 0 && d2 <= 0 && d3 <= 0))) continue;
        if (enCabeza(x, y, 2.2) || !p.get(x, y)) continue;
        if (s < 0 && enBocado(cx, cy, 1.6)) continue;
        p.set(x, y, (s < 0) === (cy > hy - 13 - (cx * s - ei) * 0.2) ? PINK2 : PINK);
      }
    }
    // marcas de atigrado: la M de la frente y dos rayas en cada mejilla
    const top = R(hy - ry);
    p.rect(-1, top + 1, 2, 9, dark);
    for (const s of [-1, 1]) {
      p.line(m(s, 5), top + 7, m(s, 7), top + 2, dark, true); p.line(m(s, 6), top + 7, m(s, 8), top + 2, dark, true);
      for (const [y0, len] of [[1, 6], [6, 5]]) {
        p.line(m(s, rx - 1), hy + y0, m(s, rx - len), hy + y0 + 2, dark, true);
        p.line(m(s, rx - 1), hy + y0 + 1, m(s, rx - len + 2), hy + y0 + 2, dark, true);
      }
    }
    // hocico, nariz y boca
    p.ellipse(0, hy + 8.4, 9, 6, belly.l1, { over: true });
    p.ellipse(0, hy + 12, 5, 2, belly.m, { over: true });
    const ny = hy + 4;
    p.rect(-2, ny, 4, 1, PINK); p.rect(-2, ny + 1, 4, 1, PINK2); p.rect(-1, ny + 2, 2, 1, tone(PINK2, -0.3));
    p.rect(-1, ny + 3, 2, 2, DARK);
    for (const s of [-1, 1]) { p.set(m(s, 1), ny + 5, DARK); p.set(m(s, 2), ny + 6, DARK); p.set(m(s, 3), ny + 6, DARK); p.set(m(s, 4), ny + 5, DARK); }
    // ojos: iris verde con la pupila vertical y un brillo arriba a la izquierda, como en el sprite
    const iris = hex(sp.eye), ey = hy - 4;
    for (const s of [-1, 1]) {
      const ex = s * 10.5;
      p.ellipse(ex, ey, 5, 5.4, tone(f0.m, -0.55));
      p.ellipse(ex, ey, 4, 4.4, iris);
      p.ellipse(ex, ey - 2.6, 4, 1.8, tone(iris, 0.3), { over: true });
      p.ellipse(ex, ey + 2.8, 4, 1.7, tone(iris, -0.3), { over: true });
      p.ellipse(ex, ey, 1.5, 4, DARK);
      p.rect(R(ex - 3.5), ey - 3, 2, 2, WHITE);
    }
    p.outline();
    rodear(p, tone(dark, -0.62));
    // bigotes: salen de la ventana y cruzan el campo
    for (const s of [-1, 1]) {
      const x0 = rx + 2;
      p.line(m(s, x0), hy + 6, m(s, x0 + 5), hy + 4, WHISKER); p.line(m(s, x0), hy + 9, m(s, x0 + 6), hy + 9, WHISKER); p.line(m(s, x0), hy + 12, m(s, x0 + 5), hy + 14, WHISKER);
    }
    return p;
  }

  /* Un sprite del juego caminando, recortado a su figura. Miran a la derecha; `espejo` los da vuelta. */
  function caminante(look, cuadro, espejo) {
    const src = TD.sprites.walk(look, cuadro), b = src.bbox(), p = new Px(b.w, b.h);
    for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) p.d[y * b.w + x] = src.d[(b.y + y) * src.w + b.x + (espejo ? b.w - 1 - x : x)];
    return p;
  }

  const suelta = (p) => ({ w: p.w, h: p.h, d: Array.from(new Uint8Array(p.d.buffer)) });
  const ambar = TD.factions.gatos.color;
  return {
    campo: suelta(campo(ambar)), ventana: suelta(ventana(ambar, '#15201a')), cara: suelta(cara()), aro: suelta(aro(ambar)),
    // Para el gráfico destacado: los dos bandos caminando hacia el centro, del más cercano al más lejano.
    gatos: [['tabby', 0], ['black', 2], ['grey', 1]].map(([l, c]) => suelta(caminante(l, c, false))),
    roedores: [['squirrel', 0], ['rat', 2], ['mouse', 1]].map(([l, c]) => suelta(caminante(l, c, true))),
    colores: [ambar, TD.factions.roedores.color],
  };
}

/* --------------------------------------------------------------- armado */
const browser = await chromium.launch();
const page = await browser.newPage();
const fallos = [];
page.on('pageerror', (e) => fallos.push(e.message));
await page.goto('about:blank');
// Solo el arte del juego: utilidades, datos de los bandos (el ámbar), el motor de píxeles y los sprites.
for (const f of ['js/util.js', 'js/registry.js', 'js/data/factions.js', 'js/pixel.js', 'js/sprites.js']) await page.addScriptTag({ path: path.join(root, f) });
const arte = await page.evaluate(dibujar, LADO);
await browser.close();
if (fallos.length) { console.error('El arte no se pudo dibujar:', fallos.join('; ')); process.exit(1); }

const capa = (c) => ({ w: c.w, h: c.h, d: Uint8Array.from(c.d) });
const campo = capa(arte.campo), ventana = capa(arte.ventana), cara = capa(arte.cara), aro = capa(arte.aro);
/** Pega varias capas centradas en `dst`, todas con la misma ampliación entera. */
const centrar = (dst, capas, k) => { for (const c of capas) pegar(dst, c, (dst.w - c.w * k) / 2, (dst.h - c.h * k) / 2, k); return dst; };
const guardar = (nombre, img, alfa) => {
  const png = escribirPNG(img.w, img.h, img.d, { alfa });
  fs.writeFileSync(path.join(out, nombre), png);
  const c = leerCabecera(png);
  console.log(`  ${nombre}  ${c.w}×${c.h}${c.alfa ? ', con transparencia' : ', sin canal alfa'}  ${Math.round(png.length / 1024)} KB`);
  return img;
};

console.log('Recursos en', out);
// Ícono completo: 64 × 16 = 1024.
const icono = guardar('icon-only.png', centrar(lienzo(1024, 1024, color(FONDO)), [campo, ventana, cara], 16), false);
// Ícono adaptable de Android: el sistema recorta el fondo con su propia forma (círculo, cuadrado
// redondeado...) y solo garantiza el círculo central de 66 dp sobre 108, que son 626 px de 1024.
// La ventana mide 61 píxeles de arte: × 10 = 610. Las puntas de los bigotes quedan fuera, y un lanzador
// de íconos redondos puede recortarlas: no importa, no cuentan nada.
const frente = guardar('icon-foreground.png', centrar(lienzo(1024, 1024), [ventana, cara], 10), true);
const fondo = guardar('icon-background.png', centrar(lienzo(1024, 1024, color(FONDO)), [campo], 16), false);
// Pantalla de inicio: cada teléfono la recorta a su manera, así que solo cuenta el centro.
// (64 + 8) × 12 = 864 px de emblema, dentro de los 1200 que se ven en cualquier pantalla.
const inicio = centrar(lienzo(2732, 2732, color(FONDO)), [aro, ventana, cara], 12);
guardar('splash.png', inicio, false);
guardar('splash-dark.png', inicio, false);
// Ficha de Google Play: 512 exactos (64 × 8).
fs.mkdirSync(path.join(out, 'tienda'), { recursive: true });
guardar(path.join('tienda', 'play-icono-512.png'), centrar(lienzo(512, 512, color(FONDO)), [campo, ventana, cara], 8), true);
// Gráfico destacado de Google Play, 1024 × 500 y sin texto (el nombre ya va al lado en la ficha):
// los gatos vienen por la izquierda, los roedores por la derecha, y en medio el emblema.
{
  const g = lienzo(1024, 500, color(FONDO)), K = 6, SUELO = 414;
  // el suelo, y al pie de cada bando una franja de su color
  pegar(g, lienzo(1024, 500 - SUELO, color('#1b2a21')), 0, SUELO);
  pegar(g, lienzo(1024, 4, color('#27382e')), 0, SUELO);
  pegar(g, lienzo(336, 6, color(arte.colores[0])), 0, 494); pegar(g, lienzo(336, 6, color(arte.colores[1])), 688, 494);
  // dos de cada bando: el que va delante, más cerca del centro y más abajo
  const fila = (lista, lado) => {
    const borde = lado < 0 ? 334 : 690; // dónde termina (o empieza) el que va delante
    lista.slice(0, 2).reverse().forEach((c, j) => {
      const i = 1 - j, s = capa(c), ancho = s.w * K;
      const x = lado < 0 ? borde - (i ? 148 : 0) - ancho : borde + (i ? 140 : 0);
      const y = SUELO + (i ? 26 : 44) - s.h * K;
      pegar(g, lienzo(ancho - 4 * K, K, [8, 12, 9, 140]), x + 2 * K, y + s.h * K - 2); // sombra en el suelo
      pegar(g, s, x, y, K);
    });
  };
  fila(arte.gatos, -1); fila(arte.roedores, 1);
  // el emblema flota sobre el horizonte, como la Rueda
  for (const c of [aro, ventana, cara]) pegar(g, c, (1024 - c.w * 5) / 2, 222 - (c.h * 5) / 2, 5);
  guardar(path.join('tienda', 'play-destacado-1024x500.png'), g, false);
}

if (vista) {
  fs.mkdirSync(vista, { recursive: true });
  const escribe = (nombre, img) => fs.writeFileSync(path.join(vista, nombre), escribirPNG(img.w, img.h, img.d, { alfa: false }));
  escribe('icono-1024.png', icono);
  for (const n of [180, 120, 60]) escribe(`icono-${n}.png`, reducir(icono, n, n));

  // Hoja: el ícono como lo recorta cada sistema, sobre un fondo claro y otro oscuro.
  /** Recorta con una máscara: iOS (cuadrado de esquinas continuas, aproximado con una superelipse) o círculo. */
  const recortar = (img, forma) => {
    const o = lienzo(img.w, img.h), c = img.w / 2;
    for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) {
      const dx = Math.abs(x + 0.5 - c) / c, dy = Math.abs(y + 0.5 - c) / c;
      const dentro = forma === 'ios' ? dx ** 5 + dy ** 5 <= 1 : dx * dx + dy * dy <= 1;
      if (dentro) { const i = (y * img.w + x) * 4; o.d[i] = img.d[i]; o.d[i + 1] = img.d[i + 1]; o.d[i + 2] = img.d[i + 2]; o.d[i + 3] = img.d[i + 3]; }
    }
    return o;
  };
  // Android: fondo + primer plano, y de eso el lanzador muestra los 72 dp centrales de 108 (683 px de 1024).
  const adaptable = pegar(lienzo(1024, 1024, color(FONDO)), fondo, 0, 0);
  pegar(adaptable, frente, 0, 0);
  const visible = lienzo(684, 684);
  for (let y = 0; y < 684; y++) for (let x = 0; x < 684; x++) { const i = ((y + 170) * 1024 + x + 170) * 4, o = (y * 684 + x) * 4; for (let c = 0; c < 4; c++) visible.d[o + c] = adaptable.d[i + c]; }
  const hoja = lienzo(780, 720, color('#e9ecef'));
  pegar(hoja, lienzo(780, 360, color('#1c1f26')), 0, 360);
  [[icono, 'ios'], [visible, 'circulo'], [visible, 'ios']].forEach(([img, forma], col) => {
    let x = 16 + col * 256;
    for (const n of [120, 60, 40]) {
      const chico = recortar(reducir(img, n, n), forma);
      pegar(hoja, chico, x, 16 + (120 - n) / 2); pegar(hoja, chico, x, 376 + (120 - n) / 2);
      x += n + 8;
    }
    // la de 60 px ampliada al triple, para ver qué sobrevive
    const lupa = recortar(reducir(img, 60, 60), forma);
    pegar(hoja, lupa, 16 + col * 256, 152, 3); pegar(hoja, lupa, 16 + col * 256, 512, 3);
  });
  escribe('hoja.png', hoja);
  escribe('inicio-telefono.png', (() => {
    // La pantalla de inicio como la ve un teléfono en horizontal (recorte central, 19,5:9) y reducida.
    const alto = Math.round(2732 * 9 / 19.5), tira = lienzo(2732, alto);
    const y0 = Math.floor((2732 - alto) / 2);
    tira.d.set(inicio.d.subarray(y0 * 2732 * 4, (y0 + alto) * 2732 * 4));
    return reducir(tira, 874, Math.round(alto * 874 / 2732));
  })());
  console.log('Vista en', vista);
}
