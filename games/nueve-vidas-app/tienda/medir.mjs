#!/usr/bin/env node
/* Nueve Vidas · mide los textos de FICHA.md contra el límite de cada campo de las tiendas.
 * Cada campo va entre «<!-- campo: nombre | max N -->» y «<!-- fin -->».
 * Las tiendas cuentan caracteres, no bytes: una «ñ» o una «¿» valen uno.
 * Uso: node tienda/medir.mjs      (termina con código 1 si algún campo se pasa) */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const archivo = path.join(path.dirname(fileURLToPath(import.meta.url)), 'FICHA.md');
const texto = fs.readFileSync(archivo, 'utf8');
const campos = [...texto.matchAll(/<!-- campo: (.+?) \| max (\d+) -->\n([\s\S]*?)\n<!-- fin -->/g)];
if (!campos.length) { console.error('No encontré ningún campo en FICHA.md'); process.exit(1); }

let pasados = 0;
for (const [, nombre, max, cuerpo] of campos) {
  const n = [...cuerpo.trim()].length; // por puntos de código, como las tiendas
  const bien = n <= Number(max);
  if (!bien) pasados++;
  console.log(`${bien ? 'ok   ' : 'LARGO'}  ${String(n).padStart(4)} / ${String(max).padEnd(4)}  ${nombre}`);
}
// Las palabras clave de App Store van separadas por comas, sin espacios después de la coma.
for (const [, nombre, , cuerpo] of campos) {
  if (!/palabras-clave|keywords/.test(nombre)) continue;
  if (/,\s/.test(cuerpo)) { pasados++; console.log(`AVISO  ${nombre}: hay espacios después de una coma (gastan caracteres)`); }
}
console.log(pasados ? `\n${pasados} campo(s) por corregir` : `\n${campos.length} campos, todos dentro del límite`);
process.exit(pasados ? 1 : 0);
