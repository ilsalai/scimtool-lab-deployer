/* Nueve Vidas · arma la versión del juego que se publica como artefacto de claude.ai.
 * claude.ai envuelve la página en su propio esqueleto (doctype, head, body), así
 * que aquí se escribe solo el contenido: título, metadatos de búsqueda, estilos
 * y el cuerpo de index.html. Los .css y .js se publican al lado, con las mismas
 * rutas relativas.
 *
 * Uso: node tools/artefacto.mjs <salida.html> [--preview <vista-previa.html>]
 *   Imprime la lista de archivos que hay que publicar junto a la página.
 *   --preview escribe además una copia envuelta como lo haría claude.ai, para
 *   abrirla localmente en el navegador. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const args = process.argv.slice(2);
const out = args[0];
if (!out) { console.error('Uso: node tools/artefacto.mjs <salida.html> [--preview <vista-previa.html>]'); process.exit(1); }
const pi = args.indexOf('--preview');
const preview = pi >= 0 ? args[pi + 1] : null;

const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const title = (html.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || 'Nueve Vidas';
const body = (html.match(/<body>([\s\S]*?)<\/body>/) || [])[1];
if (!body) throw new Error('index.html no tiene <body>');
const css = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map((m) => m[1]);
const scripts = [...body.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
for (const f of [...css, ...scripts]) if (!fs.existsSync(path.join(root, f))) throw new Error('Falta el archivo ' + f);

const search = 'Nueve Vidas es un tower defense en pixel art de gatos contra roedores, en un mundo que siguió sin los humanos, con luz y sombras de estilo HD-2D. ' +
  'Se colocan unidades junto al camino para frenar oleadas de enemigos; el personaje tiene nueve vidas que se arrastran entre niveles y, al perder la novena, despierta en el bando contrario. ' +
  'Recuerda a Kingdom Rush y a los juegos de defensa de torres, con campaña, historia y una crónica de cada vida.';

const page = `<title>${title}</title>
<meta name="claude:search" content="${search}">
${css.map((h) => `<link rel="stylesheet" href="${h}">`).join('\n')}
<style>
/* El juego es un mundo oscuro de una sola pantalla: ocupa todo el alto disponible del visor. */
:root{color-scheme:dark}
html{box-sizing:border-box;height:100%}
body{height:100%}
#app{height:100%;padding:0} /* las zonas seguras ya las pone el esqueleto de claude.ai en :root */
claude-share{display:inline-flex;align-items:center;--claude-height:30px;--claude-radius:8px;--claude-color:#eef2e6;--claude-background:transparent;--claude-font-family:inherit}
</style>
${body.trim()}
`;
fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
fs.writeFileSync(out, page);

if (preview) {
  // Esqueleto parecido al de claude.ai, con <base> para que las rutas relativas apunten al juego.
  const wrapped = `<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover"><base href="file://${root}/"><style>:root{color-scheme:light;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}body{margin:0;font:14px system-ui,sans-serif}img{max-width:100%}[hidden]{display:none!important}</style></head><body>${page}</body></html>`;
  fs.mkdirSync(path.dirname(path.resolve(preview)), { recursive: true });
  fs.writeFileSync(preview, wrapped);
}

console.log(JSON.stringify({ page: out, root: path.relative(process.cwd(), root) || '.', files: [...css, ...scripts] }, null, 2));
