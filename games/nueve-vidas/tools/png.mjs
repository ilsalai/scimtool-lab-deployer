/* Nueve Vidas · PNG a mano para las herramientas (sin dependencias).
 * Las tiendas piden imágenes sin canal alfa y el canvas del navegador siempre
 * lo escribe; aquí se decide. También trae lo mínimo para armar imágenes de
 * pixel art en Node: lienzo, pegado con ampliación entera y reducción por
 * áreas (para ver cómo queda un ícono en chico). Todo en RGBA de 8 bits. */
import zlib from 'node:zlib';

const FIRMA = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const TABLA = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = TABLA[(c ^ buf[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function trozo(tipo, datos) {
  const cuerpo = Buffer.concat([Buffer.from(tipo, 'latin1'), datos]);
  const largo = Buffer.alloc(4), crc = Buffer.alloc(4);
  largo.writeUInt32BE(datos.length); crc.writeUInt32BE(crc32(cuerpo));
  return Buffer.concat([largo, cuerpo, crc]);
}

/** Codifica una imagen RGBA. Con alfa: false escribe RGB puro (sin canal alfa), como piden las tiendas
 *  para íconos y capturas; lo transparente queda tal como esté mezclado en `rgba`. */
export function escribirPNG(w, h, rgba, { alfa = true } = {}) {
  const canales = alfa ? 4 : 3, paso = 1 + w * canales;
  const crudo = Buffer.alloc(paso * h); // cada fila empieza con su filtro (0: ninguno)
  for (let y = 0; y < h; y++) {
    let o = y * paso + 1, i = y * w * 4;
    for (let x = 0; x < w; x++, i += 4) {
      crudo[o++] = rgba[i]; crudo[o++] = rgba[i + 1]; crudo[o++] = rgba[i + 2];
      if (alfa) crudo[o++] = rgba[i + 3];
    }
  }
  const cab = Buffer.alloc(13);
  cab.writeUInt32BE(w, 0); cab.writeUInt32BE(h, 4);
  cab[8] = 8; cab[9] = alfa ? 6 : 2; // 8 bits por canal; tipo 6 = RGBA, 2 = RGB
  return Buffer.concat([FIRMA, trozo('IHDR', cab), trozo('IDAT', zlib.deflateSync(crudo, { level: 9 })), trozo('IEND', Buffer.alloc(0))]);
}

/** Lo que dice la cabecera de un PNG: tamaño y si lleva canal alfa. */
export function leerCabecera(buf) {
  if (buf.length < 26 || !buf.subarray(0, 8).equals(FIRMA)) throw new Error('No es un PNG');
  const tipo = buf[25];
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20), bits: buf[24], tipo, alfa: tipo === 4 || tipo === 6 };
}

/** Color '#rrggbb' → [r, g, b, 255]. */
export function color(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
}

/** Lienzo RGBA de un color (o transparente si no se da). */
export function lienzo(w, h, relleno = null) {
  const d = new Uint8Array(w * h * 4);
  if (relleno) for (let i = 0; i < d.length; i += 4) { d[i] = relleno[0]; d[i + 1] = relleno[1]; d[i + 2] = relleno[2]; d[i + 3] = relleno[3]; }
  return { w, h, d };
}

/** Pega `capa` sobre `dst` en (x, y), ampliada `k` veces (entero: cada píxel es un bloque de k×k, sin
 *  suavizado) y respetando su transparencia. */
export function pegar(dst, capa, x, y, k = 1) {
  for (let sy = 0; sy < capa.h; sy++) for (let sx = 0; sx < capa.w; sx++) {
    const i = (sy * capa.w + sx) * 4, a = capa.d[i + 3];
    if (!a) continue;
    for (let by = 0; by < k; by++) {
      const py = y + sy * k + by;
      if (py < 0 || py >= dst.h) continue;
      for (let bx = 0; bx < k; bx++) {
        const px = x + sx * k + bx;
        if (px < 0 || px >= dst.w) continue;
        const o = (py * dst.w + px) * 4;
        if (a === 255) { dst.d[o] = capa.d[i]; dst.d[o + 1] = capa.d[i + 1]; dst.d[o + 2] = capa.d[i + 2]; dst.d[o + 3] = 255; continue; }
        const fa = a / 255, da = dst.d[o + 3] / 255, oa = fa + da * (1 - fa);
        for (let c = 0; c < 3; c++) dst.d[o + c] = Math.round((capa.d[i + c] * fa + dst.d[o + c] * da * (1 - fa)) / (oa || 1));
        dst.d[o + 3] = Math.round(oa * 255);
      }
    }
  }
  return dst;
}

/** Reduce una imagen opaca promediando áreas, parecido a como el sistema achica un ícono. */
export function reducir(src, dw, dh) {
  const out = lienzo(dw, dh), fx = src.w / dw, fy = src.h / dh;
  for (let y = 0; y < dh; y++) for (let x = 0; x < dw; x++) {
    const x0 = x * fx, x1 = (x + 1) * fx, y0 = y * fy, y1 = (y + 1) * fy;
    let r = 0, g = 0, b = 0, a = 0, peso = 0;
    for (let sy = Math.floor(y0); sy < Math.ceil(y1); sy++) {
      const wy = Math.min(sy + 1, y1) - Math.max(sy, y0);
      for (let sx = Math.floor(x0); sx < Math.ceil(x1); sx++) {
        const wgt = wy * (Math.min(sx + 1, x1) - Math.max(sx, x0)), i = (sy * src.w + sx) * 4;
        r += src.d[i] * wgt; g += src.d[i + 1] * wgt; b += src.d[i + 2] * wgt; a += src.d[i + 3] * wgt; peso += wgt;
      }
    }
    const o = (y * dw + x) * 4;
    out.d[o] = Math.round(r / peso); out.d[o + 1] = Math.round(g / peso); out.d[o + 2] = Math.round(b / peso); out.d[o + 3] = Math.round(a / peso);
  }
  return out;
}
