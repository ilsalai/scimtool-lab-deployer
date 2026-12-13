#!/usr/bin/env node
/* Nueve Vidas · Capítulo 5 «El Invierno Largo» — prototipo final de balance (síntesis).
 *
 * NO modifica el repositorio. Carga el motor real (js/*.js), le aplica EN MEMORIA exactamente los
 * cambios de la especificación (frío, calor, hogueras H, hielo, nieve que apaga) y juega los dos
 * niveles nuevos con el bot de tools/simulate.js, extendido para que coloque fuegos con sentido.
 *
 * La regla, como la lee el jugador:
 *   «Lejos del fuego tus unidades se entumecen: tardan un segundo más entre ataque y ataque.»
 *
 * Uso:
 *   node docs/cap5/prototipo.js                  todo: mapas, equivalencia con tools/simulate.js, cap. 4 y cap. 5, nieve,
 *                                 hielo, gasto, vidas que se arrastran, sensibilidad (10 semillas, ~2 min)
 *   node docs/cap5/prototipo.js --seeds 3        menos semillas (el mínimo pedido)
 *   node docs/cap5/prototipo.js --rapido         solo las estrategias principales
 *   node docs/cap5/prototipo.js --robustez       además: el mismo capítulo con otras heurísticas del bot
 *   node docs/cap5/prototipo.js --sin-mapas      sin el dibujo de cobertura de cada mapa
 *   node docs/cap5/prototipo.js --exportar       imprime los bloques de datos listos para pegar (unidades, enemigos, niveles)
 *   NV_ROOT=/otra/copia node cap5.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const cp = require('child_process');

const ROOT = process.env.NV_ROOT || path.join(__dirname, '..', '..'); // la carpeta del juego
const ARGV = process.argv.slice(2);
const flag = (k) => ARGV.includes(k);
const opt = (k, d) => { const i = ARGV.indexOf(k); return i >= 0 && ARGV[i + 1] != null ? ARGV[i + 1] : d; };
const SEEDS = Number(opt('--seeds', 10)) || 10;

if (flag('--exportar')) {
  const src = fs.readFileSync(__filename, 'utf8');
  const re = /\/\* @@ARCHIVO ([^*]+?) \*\/\n([\s\S]*?)\/\* @@FIN \*\//g;
  let m;
  while ((m = re.exec(src))) console.log(`// ===== ${m[1].trim()} =====\n${m[2].trimEnd()}\n`);
  process.exit(0);
}

/* ============================================================================ 1. motor real */
const levelFiles = fs.readdirSync(path.join(ROOT, 'js/levels')).filter((f) => f.endsWith('.js') && !f.startsWith('_')).sort();
for (const f of ['js/util.js', 'js/registry.js', 'js/data/factions.js', 'js/data/enemies.js', 'js/data/towers.js', ...levelFiles.map((f) => `js/levels/${f}`), 'js/map.js', 'js/entities.js', 'js/game.js']) {
  require(path.join(ROOT, f));
}
const TD = globalThis.TD;
const TILE = TD.TILE;
const { dist } = TD.util;
const PristineGameMap = TD.GameMap; // el parser real, sin tocar

/* ================================================= 2. cambios de motor (= la especificación) */

/* ---- js/registry.js */
{
  const regTower = TD.registerTower, regEnemy = TD.registerEnemy, regLevel = TD.registerLevel;
  TD.registerTower = function (def) {
    // attack 'heat': no ataca; cada nivel solo exige range (el radio de calor). damage y rate se rellenan.
    if (def && def.attack === 'heat') for (const l of def.levels || []) { if (l.damage == null) l.damage = 0; if (l.rate == null) l.rate = 1; }
    return regTower(def);
  };
  TD.registerEnemy = function (def) {
    if (def && def.douses != null) {
      const d = def.douses;
      if (!(d && Number.isFinite(d.time) && d.time > 0)) throw new Error(`registerEnemy: "${def.id}" tiene "douses" inválido ({ time }: segundos mayores que 0)`);
    }
    return regEnemy(def);
  };
  TD.registerLevel = function (def) {
    if (def && def.cold != null) {
      const c = def.cold;
      if (!(c && Number.isFinite(c.delay ?? 1) && (c.delay ?? 1) >= 0)) throw new Error(`registerLevel: el nivel "${def.id}" tiene "cold.delay" inválido (segundos, desde 0)`);
      (def.waves || []).forEach((w, i) => {
        if (w && !Array.isArray(w) && w.cold != null && !(Number.isFinite(w.cold) && w.cold >= 0)) throw new Error(`registerLevel: "${def.id}", oleada ${i + 1}: "cold" inválido`);
      });
    }
    return regLevel(def);
  };
}

/* ---- js/map.js: la hoguera 'H' es un carácter conocido (bloqueado); hogueras y hielo construible.
 * Se evalúa el map.js real con una sola línea cambiada (KNOWN_CHARS) y se extiende con una subclase. */
{
  const src = fs.readFileSync(path.join(ROOT, 'js/map.js'), 'utf8');
  const KNOWN = "const KNOWN_CHARS = new Set(['.', ':', '#', 'S', 'E', '~', 'T', 'R', 'C', 'L']);";
  if (!src.includes(KNOWN)) throw new Error('map.js cambió: no encuentro KNOWN_CHARS');
  vm.runInThisContext(src.replace(KNOWN, KNOWN.replace("'L']", "'L', 'H']")), { filename: 'map.js (+H, en memoria)' });
  const ParserH = TD.GameMap;
  TD.GameMap = class GameMap extends ParserH {
    constructor(level) {
      super(level);
      this.fires = [];                                   // hogueras del mapa
      for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) if (this.tiles[r][c] === 'H') this.fires.push({ c, r });
      this.iceBuildable = !!(level.cold && level.cold.ice);
    }
    isBuildable(c, r) { return super.isBuildable(c, r) || (this.iceBuildable && this.tile(c, r) === '~'); }
    isIce(c, r) { return this.iceBuildable && this.tile(c, r) === '~'; }
  };
}

/* ---- js/entities.js */
const COLD_RULE = { half: false };   // false = la regla de la especificación (un segundo más)
{
  const RealTower = TD.Tower;
  TD.Tower = class Tower extends RealTower {
    constructor(game, def, c, r) {
      super(game, def, c, r);
      this.warm = true;          // lo recalcula Game.updateWarmth()
      this.dousedUntil = 0;      // un fuego apagado vuelve a prender en este instante (game.time)
      if (def.attack === 'heat') this.cooldown = 1.5 + (this.seed % 1);
    }
    /** Fuego encendido (solo las unidades de calor). */
    get lit() { return this.def.attack === 'heat' && !(this.dousedUntil > this.game.time); }
    /** Ritmo de su reloj: 1 al calor; lejos del fuego, el que le suma `coldDelay` segundos a cada ataque. */
    get chill() {
      const d = this.game.coldDelay || 0;
      if (!d || this.warm) return 1;
      if (COLD_RULE.half) return 0.5;                     // solo para el análisis: «a la mitad de ritmo»
      return 1 / (1 + this.stats.rate * d);
    }
    update(dt) {
      if (this.def.attack === 'heat') {         // no ataca: de vez en cuando atiza el fuego (solo se ve)
        this.anim = Math.max(0, this.anim - dt * 3);
        this.cooldown -= dt;
        if (this.cooldown <= 0) {
          this.cooldown = 2.5 + (this.seed % 1);
          if (this.lit) { this.anim = 1; this.game.emit('stoke', this); }
        }
        return;
      }
      super.update(dt * this.chill);             // en el repositorio: `dt *= this.chill;` al principio de update
    }
  };

  const RealEnemy = TD.Enemy;
  TD.Enemy = class Enemy extends RealEnemy {
    constructor(...a) { super(...a); this.shook = false; }
    update(dt) {
      super.update(dt);
      if (this.def.douses && !this.shook && this.alive && !this.hidden) this.douse();
    }
    /** Se sacude la nieve sobre el primer fuego encendido cuyo calor pisa (una sola vez). */
    douse() {
      const d = this.def.douses;
      for (const t of this.game.towers) {
        if (!t.lit || dist(this.x, this.y, t.x, t.y) > t.rangePx + 0.5) continue;
        this.shook = true;
        const resisted = !!t.stats.ember;        // brasa viva: no se apaga, pero igual le quita la nieve
        if (!resisted) { t.dousedUntil = this.game.time + d.time; this.game.stats.doused++; }
        this.game.addEffect({ type: 'steam', x: t.x, y: t.y - 10, life: 0.9 });
        this.game.emit('douse', { enemy: this, tower: t, resisted });
        return;
      }
    }
  };
}

/* ---- js/game.js */
{
  const RealGame = TD.Game;
  TD.Game = class Game extends RealGame {
    constructor(level, opts = {}) {
      super(level, opts);
      this.cold = level.cold ? { delay: 1, fireRadius: 1.5, ice: false, ...level.cold } : null;
      this.coldDelay = this.cold ? this.cold.delay : 0;   // segundos que suma el frío a cada ataque
      this.stats.doused = 0;
    }
    startNextWave(early = false) {
      const ok = super.startNextWave(early);
      if (ok && this.cold) {
        const w = this.waves[this.waveIndex];
        if (w.cold != null && w.cold !== this.coldDelay) { const prev = this.coldDelay; this.coldDelay = w.cold; this.emit('cold', { delay: w.cold, prev }); }
      }
      return ok;
    }
    /** ¿Hay un fuego encendido cerca de este punto? (sin frío, siempre) */
    isWarmAt(x, y) {
      if (!this.cold) return true;
      const fr = this.cold.fireRadius * TILE + 0.5;
      for (const f of this.map.fires) { const p = this.map.center(f.c, f.r); if (dist(x, y, p.x, p.y) <= fr) return true; }
      for (const t of this.towers) if (t.lit && dist(x, y, t.x, t.y) <= t.rangePx + 0.5) return true;
      return false;
    }
    isWarmTile(c, r) { const p = this.map.center(c, r); return this.isWarmAt(p.x, p.y); }
    updateWarmth() { for (const t of this.towers) t.warm = !this.cold || t.def.attack === 'heat' || this.isWarmAt(t.x, t.y); }
    update(dt) {
      if (this.cold && !this.finished) this.updateWarmth();
      super.update(dt);
    }
    buildReason(def, c, r) {
      if (!this.finished && this.availableTowers.includes(def) && this.map.isBuildable(c, r) && def.attack === 'heat' && this.map.isIce(c, r)) return 'El fuego no prende sobre el hielo';
      return super.buildReason(def, c, r);
    }
    build(id, c, r) { const t = super.build(id, c, r); if (t && this.cold) this.updateWarmth(); return t; }
    upgrade(t) { const ok = super.upgrade(t); if (ok && this.cold) this.updateWarmth(); return ok; }
    sell(t) { const ok = super.sell(t); if (ok && this.cold) this.updateWarmth(); return ok; }
  };
}

/* ======================================================== 3. contenido (listo para pegar) */

/* @@ARCHIVO js/data/towers.js (al final de la lista de cada bando) */
TD.registerTower({ id: 'fogonera', role: 'support', faction: 'gatos', name: 'Fogonera', hotkey: '6', cost: 60, look: 'persa', base: 'brasero',
  desc: 'Gata persa que cuida un brasero en un tacho de los Bípedos. No ataca: los gatos a su calor no se entumecen. Al rojo vivo, la nieve ya no lo apaga.',
  attack: 'heat', targeting: 'first',
  art: { pose: 'warm', gear: 'atizador', scarf: 'rojo' },
  levels: [
    { range: 1.5 },                          // las 8 casillas de alrededor
    { range: 2.25, cost: 45 },               // 5×5 sin las esquinas (20 casillas)
    { range: 2.9, cost: 50, ember: true },   // 5×5 completo (24) y brasa viva: la nieve no la apaga
  ] });

TD.registerTower({ id: 'atizadora', role: 'support', faction: 'roedores', name: 'Atizadora', hotkey: '6', cost: 60, look: 'chinchilla', base: 'fogata',
  desc: 'Chinchilla de las montañas que atiza una fogata entre piedras. No ataca: los roedores a su calor no se entumecen. Al rojo vivo, la nieve ya no la apaga.',
  attack: 'heat', targeting: 'first',
  art: { pose: 'warm', gear: 'rama', scarf: 'azul' },
  levels: [
    { range: 1.5 },
    { range: 2.25, cost: 45 },
    { range: 2.9, cost: 50, ember: true },
  ] });
/* @@FIN */

/* @@ARCHIVO js/data/enemies.js (con los demás de cada bando) */
TD.registerEnemy({ id: 'lemming', faction: 'roedores', name: 'Lemming', plural: 'Lemmings', look: 'lemming',
  desc: 'Baja del norte con nieve en el lomo. Al pisar el calor de un brasero encendido se sacude y lo apaga ocho segundos. Lo hace una sola vez.',
  hp: 110, speed: 1.3, armor: 1, reward: 8, lives: 1, radius: 0.28,
  douses: { time: 8 } });

TD.registerEnemy({ id: 'montes', faction: 'gatos', name: 'Montés', plural: 'Monteses', look: 'montes', article: 'un',
  desc: 'Gato de los montes con nieve en el lomo. Al pisar el calor de una fogata encendida se sacude y la apaga ocho segundos. Lo hace una sola vez.',
  hp: 110, speed: 1.3, armor: 1, reward: 8, lives: 1, radius: 0.32,
  douses: { time: 8 } });
/* @@FIN */

/* @@ARCHIVO js/levels/05-rio-helado.js */
/* Nivel 5 (gatos) · El Río Helado
 * Introduce el frío: lejos del fuego, cada ataque tarda un segundo más. Hogueras (H), la Fogonera,
 * el río helado que se pisa y se construye, y los lemmings que apagan braseros. Los Fieles miran. */
TD.registerLevel({
  id: '05-rio-helado',
  faction: 'gatos',
  order: 5,
  name: 'El Río Helado',
  subtitle: 'Capítulo 5 · El Invierno Largo',
  difficulty: 5,
  theme: 'nevada',
  intro:
    'El invierno llegó y no se fue. El río se está helando de orilla a orilla y, aguas arriba, la ' +
    'Rueda del Molino gira cada noche más despacio. Nadie lo dice en voz alta, pero todos lo ' +
    'pensamos: si se detiene, morir será de verdad. El frío entumece: lejos del fuego, un gato tarda hasta un segundo ' +
    'más entre zarpazo y zarpazo. La Fogonera no pelea, pero junto a su brasero nadie tirita. Y el ' +
    'hielo abre un camino nuevo: los roedores ya no rodean el río. Lo cruzan.',
  outro:
    'Cuando la última rata cayó sobre el hielo, la Rueda seguía girando, pero cada vez más despacio. ' +
    'En la loma, los perros no se movieron: siguieron mirando las latas. Mañana marchamos al ' +
    'Molino, y en la otra orilla la Colonia enciende sus fuegos para lo mismo.',
  startCans: 330,
  countdown: 25,
  hpMult: 1.35,                                       // el invierno los vuelve más correosos
  cold: { delay: 0.5, fireRadius: 1.5, ice: true },   // medio segundo en las oleadas 1 y 2; la 3 lo lleva a uno
  watchers: [{ look: 'mastin', wave: 4, x: 0.16 }, { look: 'pastor', wave: 7, x: 0.74 }, { look: 'galgo', wave: 10, x: 0.88, flip: true }],
  landmark: { kind: 'molino', x: 0.46 },
  deaths: [
    'Te acurrucaste junto al brasero y te dormiste. Cuando abriste los ojos el fuego era ceniza, y desde entonces duermes con uno abierto.',
    'Saliste al hielo detrás de un lemming. El lemming volvió a la orilla; tú no, y desde entonces no pisas nada que brille.',
    'Te quedaste mirando a los perros de la loma. Cuando te diste vuelta ya era tarde, y desde entonces no les das la espalda.',
  ],
  towers: ['vigia', 'zarpas', 'maullador', 'lanzasardinas', 'lince', 'fogonera'],
  map: [
    'TT....T......T..TT',
    'S####.............',
    '....#.............',
    '..H.#.............',
    '....#####.........',
    '~~~~~~~~#~~~~~~~~~',
    'S###############~~',
    '~~~~~~~~~~~~~~~#~~',
    '..H.E#######...#..',
    '...........#...#.H',
    '...........#####..',
    'TT....T.......T.TT',
  ],
  // Camino 0: la tierra (S en col 0, fila 1). Camino 1: el río helado (S en col 0, fila 6), desde la oleada 3.
  waves: [
    { text: 'Empieza a helar: lejos del fuego, tus gatos tardan medio segundo más entre ataque y ataque. La Fogonera (6) no pelea: siéntalos junto a su brasero.', groups: [TD.g('raton', 7, 1.1, 0, 0), TD.g('rata', 3, 2.0, 6, 0)] },
    [TD.g('rata', 5, 1.4, 0, 0), TD.g('raton', 7, 0.8, 4, 0)],
    { cold: 1, text: 'El río terminó de helarse. Ahora lo cruzan, y lejos del fuego tus gatos tardan un segundo entero. Sobre el hielo cabe un gato, pero no prende ningún fuego.', groups: [TD.g('raton', 9, 0.8, 0, 1), TD.g('rata', 5, 1.3, 3, 0)] },
    { text: 'En la loma se sentó un perro. No ataca. Mira.', groups: [TD.g('ardilla', 7, 0.7, 0, 1), TD.g('rata', 9, 1.0, 2, 0), TD.g('capibara', 1, 1, 8, 1)] },
    { text: '¡Lemmings! Traen nieve en el lomo y se la sacuden sobre el primer brasero cuyo calor pisan: lo apagan ocho segundos. Si su calor no toca el camino, no lo alcanzan.', groups: [TD.g('lemming', 5, 1.5, 0, 0), TD.g('raton', 14, 0.5, 3, 1), TD.g('rata', 5, 1.1, 6, 0)] },
    { text: 'Las Listadas también tienen hambre en invierno. Entran y salen por el río.', groups: [TD.g('listada', 3, 1.5, 0, 1), TD.g('lemming', 4, 1.4, 4, 1), TD.g('rata', 9, 1.0, 6, 0), TD.g('ardilla', 5, 0.7, 12, 1)] },
    { text: 'Ya son dos perros. Tienen collar, como si todavía fueran de alguien.', groups: [TD.g('capibara', 3, 5, 0, 0), TD.g('ardilla', 10, 0.55, 3, 1), TD.g('lemming', 5, 1.3, 8, 0), TD.g('raton', 12, 0.5, 12, 1)] },
    { text: 'Los topos cavan bajo la nieve. Zarpas los huele igual.', groups: [TD.g('topo', 7, 1.4, 0, 0), TD.g('raton', 17, 0.4, 2, 1), TD.g('listada', 4, 1.2, 8, 0), TD.g('rata', 12, 0.85, 12, 1), TD.g('capibara', 2, 4, 16, 0)] },
    { text: 'Una manada de lemmings. Un brasero al rojo vivo (nivel 3) no se apaga: se queda con la nieve de todos.', groups: [TD.g('lemming', 5, 0.9, 0, 1), TD.g('rata', 5, 0.9, 4.5, 1), TD.g('capibara', 5, 3.5, 4, 0), TD.g('rata', 17, 0.7, 6, 1), TD.g('ardilla', 12, 0.45, 12, 0)] },
    { text: 'Tres perros. No miran a los ratones: miran las latas.', groups: [TD.g('capibara', 6, 3, 0, 1), TD.g('listada', 6, 0.9, 2, 0), TD.g('ardilla', 15, 0.42, 8, 1), TD.g('lemming', 5, 0.9, 10, 0), TD.g('rata', 5, 0.9, 14.5, 0), TD.g('topo', 9, 1.2, 14, 1)] },
    [TD.g('rata', 20, 0.6, 0, 0), TD.g('topo', 9, 1.0, 4, 1), TD.g('lemming', 5, 0.8, 8, 0), TD.g('rata', 7, 0.8, 12, 0), TD.g('capibara', 7, 2.8, 12, 1), TD.g('ardilla', 14, 0.42, 18, 0)],
    {
      text: 'La noche más larga del invierno. Río arriba, la Rueda casi no gira. Que no se apague ningún fuego.',
      groups: [TD.g('lemming', 5, 0.7, 0, 0), TD.g('rata', 9, 0.7, 3.5, 0), TD.g('capibara', 9, 2.4, 2, 1), TD.g('rata', 19, 0.65, 6, 0), TD.g('ardilla', 15, 0.4, 14, 1), TD.g('listada', 7, 0.8, 18, 0), TD.g('topo', 9, 1.0, 20, 1), TD.g('capibara', 3, 3, 26, 0)],
    },
  ],
});
/* @@FIN */

/* @@ARCHIVO js/levels/15-acequia-helada.js */
/* Nivel 15 (roedores) · La Acequia Helada
 * Espejo del Río Helado: el frío, las hogueras (H), la Atizadora, la acequia helada que se pisa y
 * se construye, y los monteses que apagan fogatas. Los Fieles miran. */
TD.registerLevel({
  id: '15-acequia-helada',
  faction: 'roedores',
  order: 15,
  name: 'La Acequia Helada',
  subtitle: 'Capítulo 5 · El Invierno Largo',
  difficulty: 5,
  theme: 'helada',
  intro:
    'El invierno vino para quedarse. La acequia que riega los trigales se volvió piedra blanca y, ' +
    'río arriba, la Rueda del Molino gira cada noche más despacio. Ya no dormimos: si se detiene, ' +
    'no habrá milagro que nos devuelva. El frío entumece: lejos del fuego, un roedor tarda ' +
    'hasta un segundo más entre tiro y tiro. La Atizadora no pelea, pero junto a su fogata nadie ' +
    'tirita. Y por el hielo bajan los gatos, que nunca se mojan las patas y ahora no lo necesitan.',
  outro:
    'Cuando el último gato resbaló en la acequia, la Rueda seguía girando, pero cada vez más despacio. ' +
    'En la loma, los perros no se movieron: siguieron mirando los sacos. Mañana marchamos al ' +
    'Molino, y desde la otra orilla el Clan hará lo mismo.',
  startCans: 330,
  countdown: 25,
  hpMult: 1.35,                                       // el invierno los vuelve más correosos
  cold: { delay: 0.5, fireRadius: 1.5, ice: true },
  watchers: [{ look: 'mastin', wave: 4, x: 0.16 }, { look: 'pastor', wave: 7, x: 0.74 }, { look: 'galgo', wave: 10, x: 0.88, flip: true }],
  landmark: { kind: 'molino', x: 0.3 },
  deaths: [
    'Te acurrucaste a dormir el invierno, como tus abuelos. El milagro tardó en llegar, y desde entonces no cierras los ojos cuando nieva.',
    'Un montés se sacudió la nieve encima de ti y te tomó por un montoncito blanco. Pasó de largo, y desde entonces llevas nieve en el lomo a propósito.',
    'Te quedaste mirando a los perros de la loma. Cuando te diste vuelta ya era tarde, y desde entonces no les das la espalda.',
  ],
  towers: ['hondera', 'puas', 'silbadora', 'bombardero', 'jerbo', 'atizadora'],
  map: [
    'TT.....~S~......TT',
    '.......~#~........',
    'S###..H~#~........',
    '...#...~#~........',
    '.H.######~........',
    '.......~#~.#####..',
    '.......~#~.#...#..',
    '.......~#~.#...#.H',
    '.......~####...#..',
    '.......~~~.....#..',
    '......E#########..',
    'TT.....~~~.....TTT',
  ],
  // Camino 0: la acequia helada (S en col 8, fila 0). Camino 1: la tierra (S en col 0, fila 2).
  waves: [
    { text: 'Empieza a helar: lejos del fuego, tus roedores tardan medio segundo más entre tiro y tiro. La Atizadora (6) no pelea: siéntalos junto a su fogata.', groups: [TD.g('callejero', 7, 1.1, 0, 1), TD.g('cazador', 3, 2.0, 6, 1)] },
    [TD.g('cazador', 5, 1.4, 0, 1), TD.g('callejero', 7, 0.8, 4, 1)],
    { cold: 1, text: 'La acequia terminó de helarse. Ahora bajan por ella, y lejos del fuego tus roedores tardan un segundo entero. Sobre el hielo cabe un roedor, pero no prende ningún fuego.', groups: [TD.g('callejero', 9, 0.8, 0, 0), TD.g('cazador', 5, 1.3, 3, 1)] },
    { text: 'En la loma se sentó un perro. No ataca. Mira.', groups: [TD.g('siames', 7, 0.7, 0, 0), TD.g('cazador', 9, 1.0, 2, 1), TD.g('peludo', 1, 1, 8, 0)] },
    { text: '¡Monteses! Traen nieve en el lomo y se la sacuden sobre la primera fogata cuyo calor pisan: la apagan ocho segundos. Si su calor no toca el camino, no la alcanzan.', groups: [TD.g('montes', 5, 1.5, 0, 1), TD.g('callejero', 14, 0.5, 3, 0), TD.g('cazador', 5, 1.1, 6, 1)] },
    { text: 'Los Rateros también tienen hambre en invierno. Entran y salen por la acequia.', groups: [TD.g('ratero', 3, 1.5, 0, 0), TD.g('montes', 4, 1.4, 4, 0), TD.g('cazador', 9, 1.0, 6, 1), TD.g('siames', 5, 0.7, 12, 0)] },
    { text: 'Ya son dos perros. Tienen collar, como si todavía fueran de alguien.', groups: [TD.g('peludo', 3, 5, 0, 1), TD.g('siames', 10, 0.55, 3, 0), TD.g('montes', 5, 1.3, 8, 1), TD.g('callejero', 12, 0.5, 12, 0)] },
    { text: 'Las Sombras se esconden en la nevada. Las púas del Puercoespín las sienten igual.', groups: [TD.g('sombra', 7, 1.4, 0, 1), TD.g('callejero', 17, 0.4, 2, 0), TD.g('ratero', 4, 1.2, 8, 1), TD.g('cazador', 12, 0.85, 12, 0), TD.g('peludo', 2, 4, 16, 1)] },
    { text: 'Una manada de monteses. Una fogata al rojo vivo (nivel 3) no se apaga: se queda con la nieve de todos.', groups: [TD.g('montes', 5, 0.9, 0, 0), TD.g('cazador', 5, 0.9, 4.5, 0), TD.g('peludo', 5, 3.5, 4, 1), TD.g('cazador', 17, 0.7, 6, 0), TD.g('siames', 12, 0.45, 12, 1)] },
    { text: 'Tres perros. No miran a los gatos: miran los sacos.', groups: [TD.g('peludo', 6, 3, 0, 0), TD.g('ratero', 6, 0.9, 2, 1), TD.g('siames', 15, 0.42, 8, 0), TD.g('montes', 5, 0.9, 10, 1), TD.g('cazador', 5, 0.9, 14.5, 1), TD.g('sombra', 9, 1.2, 14, 0)] },
    [TD.g('cazador', 20, 0.6, 0, 1), TD.g('sombra', 9, 1.0, 4, 0), TD.g('montes', 5, 0.8, 8, 1), TD.g('cazador', 7, 0.8, 12, 1), TD.g('peludo', 7, 2.8, 12, 0), TD.g('siames', 14, 0.42, 18, 1)],
    {
      text: 'La noche más larga del invierno. Río arriba, la Rueda casi no gira. Que no se apague ninguna fogata.',
      groups: [TD.g('montes', 5, 0.7, 0, 1), TD.g('cazador', 9, 0.7, 3.5, 1), TD.g('peludo', 9, 2.4, 2, 0), TD.g('cazador', 19, 0.65, 6, 1), TD.g('siames', 15, 0.4, 14, 0), TD.g('ratero', 7, 0.8, 18, 1), TD.g('sombra', 9, 1.0, 20, 0), TD.g('peludo', 3, 3, 26, 1)],
    },
  ],
});
/* @@FIN */

const LV = { gatos: TD.levels.find((l) => l.id === '05-rio-helado'), roedores: TD.levels.find((l) => l.id === '15-acequia-helada') };
const CH4 = { gatos: TD.levels.find((l) => l.id === 'patio-de-carga'), roedores: TD.levels.find((l) => l.id === 'silo') };

/* ============================================================================ 4. el bot */
/* Copia del bot de tools/simulate.js. En un nivel sin frío juega exactamente igual (ver --equivalencia).
 * Extensiones para el frío:
 *  - coloca cada unidad donde más camino cubre; una casilla fría vale lo que esa unidad conserva de su
 *    ritmo con el frío más fuerte del nivel (lo anuncia la intro: «hasta un segundo»);
 *  - los pasos 'fire' encienden un fuego donde abriga unidades que hoy tiritan y las mejores casillas
 *    libres frías; cuando ya vio nieve (en la oleada en curso o en la vista previa), un fuego pegado al
 *    camino vale menos (RISK);
 *  - 'upF' mejora el fuego que más casillas útiles suma. */
const covCache = new WeakMap();
function coverage(map, c, r, rangeTiles) {
  let m = covCache.get(map);
  if (!m) covCache.set(map, (m = new Map()));
  const key = `${c},${r},${rangeTiles}`;
  let n = m.get(key);
  if (n != null) return n;
  const cx = (c + 0.5) * TILE, cy = (r + 0.5) * TILE;
  n = 0;
  for (const p of map.paths) {
    for (let d = 0; d < p.length; d += TILE / 2) {
      const q = map.posAt(p, d);
      if (dist(cx, cy, q.x, q.y) <= rangeTiles * TILE) n++;
    }
  }
  m.set(key, n);
  return n;
}
/** Distancia (casillas) del centro de una casilla al punto más cercano por donde pasa un enemigo. */
const expCache = new WeakMap();
function exposure(map, c, r) {
  let m = expCache.get(map);
  if (!m) {
    m = new Map();
    const pts = [];
    for (const p of map.paths) for (let d = 0; d <= p.length; d += TILE / 4) pts.push(map.posAt(p, d));
    m.pts = pts;
    expCache.set(map, m);
  }
  const key = r * 1000 + c;
  let v = m.get(key);
  if (v != null) return v;
  const cx = (c + 0.5) * TILE, cy = (r + 0.5) * TILE;
  v = Infinity;
  for (const q of m.pts) v = Math.min(v, dist(cx, cy, q.x, q.y) / TILE);
  m.set(key, v);
  return v;
}
const hasSnow = (level) => level.waves.some((w) => (Array.isArray(w) ? w : w.groups).some((g) => TD.enemies[g.enemy] && TD.enemies[g.enemy].douses));
/** ¿El calor de un fuego en (c, r) con este radio toca el camino? Entonces la nieve lo alcanza. */
const reachesPath = (map, c, r, radius) => exposure(map, c, r) <= radius + 0.5 / TILE;
const maxDelay = (level) => {
  if (!level.cold) return 0;
  let m = level.cold.delay ?? 1;
  for (const w of level.waves) if (w && !Array.isArray(w) && w.cold != null) m = Math.max(m, w.cold);
  return m;
};
const keepOf = (def, lvl, d) => (d > 0 ? 1 / (1 + def.levels[lvl].rate * d) : 1);
/** Calor para planear: un fuego apagado por la nieve cuenta (vuelve a prender en segundos). */
function planWarm(game, c, r, except = null) {
  if (!game.cold) return true;
  const p = game.map.center(c, r);
  const fr = game.cold.fireRadius * TILE + 0.5;
  for (const f of game.map.fires) { const q = game.map.center(f.c, f.r); if (dist(p.x, p.y, q.x, q.y) <= fr) return true; }
  for (const t of game.towers) if (t !== except && t.def.attack === 'heat' && dist(p.x, p.y, t.x, t.y) <= t.rangePx + 0.5) return true;
  return false;
}
const wavesSnow = (w) => !!w && w.groups.some((g) => TD.enemies[g.enemy] && TD.enemies[g.enemy].douses);

const PARAMS = { wFree: 1, risk: 0.25, wExist: 1, emberBonus: 30, coldPow: 1.5, upMin: 15 };

function bestTile(game, def, rng, heatAware, P = PARAMS) {
  const map = game.map, D = heatAware && game.cold ? maxDelay(game.level) : 0;
  let best = null, bestScore = -1;
  for (let r = 0; r < map.rows; r++) {
    for (let c = 0; c < map.cols; c++) {
      if (!map.isBuildable(c, r) || game.towerAt(c, r)) continue;
      let score = coverage(map, c, r, def.levels[0].range);
      if (D) score *= planWarm(game, c, r) ? 1 : keepOf(def, 0, D) ** P.coldPow;
      score += rng() * 0.5;
      if (score > bestScore) { bestScore = score; best = { c, r }; }
    }
  }
  return best;
}

/** Valor de calentar, desde (c, r) con radio `radius`, lo que hoy está frío (sin contar el fuego `self`). */
function heatValue(game, c, r, radius, ctx, self = null, minR = -1) {
  const map = game.map, D = maxDelay(game.level), basic = ctx.basic, P = ctx.params;
  const kb = 1 - keepOf(basic, 0, D);
  const p = map.center(c, r), R = radius * TILE + 0.5, R0 = minR >= 0 ? minR * TILE + 0.5 : -1;
  let v = 0;
  const free = [];
  for (let rr = r - 3; rr <= r + 3; rr++) for (let cc = c - 3; cc <= c + 3; cc++) {
    if ((cc === c && rr === r) || !map.isBuildable(cc, rr)) continue;
    const q = map.center(cc, rr), d = dist(p.x, p.y, q.x, q.y);
    if (d > R || d <= R0) continue;
    if (planWarm(game, cc, rr, self)) continue;
    const t = game.towerAt(cc, rr);
    if (t) { if (t.def.attack !== 'heat') v += coverage(map, cc, rr, t.stats.range) * (1 - keepOf(t.def, t.level, D)) * (1 + 0.5 * t.level) * P.wExist; }
    else free.push(coverage(map, cc, rr, basic.levels[0].range) * kb);
  }
  free.sort((a, b) => b - a);
  v += P.wFree * ((free[0] || 0) + 0.8 * (free[1] || 0) + 0.6 * (free[2] || 0) + 0.4 * (free[3] || 0));
  return v;
}

function bestFireTile(game, def, rng, ctx) {
  const map = game.map, D = maxDelay(game.level), basic = ctx.basic;
  const kb = 1 - keepOf(basic, 0, D);
  let best = null, bestV = -Infinity;
  for (let r = 0; r < map.rows; r++) for (let c = 0; c < map.cols; c++) {
    if (!game.canBuild(def, c, r)) continue;
    const exposed = ctx.snow && reachesPath(map, c, r, def.levels[0].range);
    if (ctx.mode === 'frente' && !exposed) continue;
    if (ctx.mode === 'prudente' && exposed) continue;
    let v = heatValue(game, c, r, def.levels[0].range, ctx);
    v -= coverage(map, c, r, basic.levels[0].range) * kb * 0.5; // la casilla del fuego no dispara
    if (exposed && ctx.mode !== 'frente' && ctx.knowsSnow) v *= ctx.params.risk;
    v += rng() * 0.5;
    if (v > bestV) { bestV = v; best = { c, r }; }
  }
  return best;
}

const BALANCED = ['basic', 'basic', 'melee', 'control', 'basic', 'up', 'splash', 'melee', 'up', 'basic', 'sniper', 'up', 'up', 'splash', 'up', 'melee', 'up', 'up', 'basic', 'up', 'sniper', 'up', 'up', 'up', 'basic', 'up', 'up'];
// El mismo plan con tres fuegos ('fire') y tres mejoras de fuego ('upF'); en un nivel sin apoyo se ignoran.
const BALANCED_HEAT = ['basic', 'fire', 'basic', 'melee', 'control', 'basic', 'up', 'splash', 'fire', 'melee', 'up', 'basic', 'sniper', 'up', 'upF', 'up', 'splash', 'up', 'melee', 'fire', 'up', 'up', 'basic', 'up', 'sniper', 'upF', 'up', 'up', 'up', 'basic', 'up', 'up', 'upF', 'up', 'up'];

function play(level, strat, seed, lives = 9, params = PARAMS) {
  const rng = TD.util.rng(seed);
  const leaks = {};
  const emberQueue = [];
  const game = new TD.Game(level, { rng, lives, onEvent: (type, p, g) => {
    if (type === 'leak') { const k = `${g.currentWaveNumber}:${p.enemy.def.id}`; leaks[k] = (leaks[k] || 0) + p.lost; }
    // 'atenta': al primer apagón, ese fuego pasa a brasa viva (uno solo: hace de señuelo y se lleva la nieve de los que siguen)
    if (type === 'douse' && !p.resisted && strat.atenta && !emberQueue.length && !g.towers.some((t) => t.stats.ember)) emberQueue.push(p.tower);
  } });
  const byRole = {};
  for (const t of game.availableTowers) byRole[t.role] = t.id;
  const support = strat.heat && byRole.support ? TD.towers[byRole.support] : null;
  const plan = strat.plan.map((p) => (p === 'up' ? 'up' : p === 'upF' ? (support ? 'upF' : null) : p === 'fire' ? (support ? support.id : null) : byRole[p])).filter(Boolean);
  const ctx = { basic: TD.towers[byRole.basic], snow: hasSnow(level), mode: strat.mode || 'normal', knowsSnow: false, params };
  let step = 0, acc = 0;
  const dt = 1 / 30;
  const liveT = {}, numbT = {};
  let warmAcc = 0, warmN = 0;
  const fighters = () => game.towers.filter((t) => t.def.attack !== 'heat');

  while (!game.finished && game.time < 3600) {
    if (level.cold) {
      const f = fighters();
      for (const t of f) { liveT[t.def.id] = (liveT[t.def.id] || 0) + dt; if (!t.warm) numbT[t.def.id] = (numbT[t.def.id] || 0) + dt; }
      if (f.length && game.state === 'wave') { warmAcc += f.filter((t) => t.warm).length / f.length; warmN++; }
    }
    acc += dt;
    if (acc >= 0.25) {
      acc = 0;
      if (!ctx.knowsSnow && (game.stats.doused > 0 || wavesSnow(game.waves[game.waveIndex]) || wavesSnow(game.nextWave))) ctx.knowsSnow = true;
      let guard = 0;
      while (emberQueue.length && game.state !== 'wave' && guard++ < 3) { // 'atenta': entre oleadas, ese fuego a brasa viva
        const t = emberQueue[0];
        if (!game.towers.includes(t) || !t.canUpgrade) { emberQueue.shift(); continue; }
        const toEmber = t.def.levels.slice(t.level + 1).reduce((a, l) => a + l.cost, 0);
        if (game.cans < toEmber) break;                  // las dos mejoras juntas: a medias, su calor ya toca el camino
        while (t.canUpgrade) game.upgrade(t);
      }
      guard = 0;
      while (step < plan.length && guard++ < 5) {
        const action = plan[step];
        if (action === 'up') {
          const D = strat.heat && game.cold ? maxDelay(level) : 0;
          const val = (t) => coverage(game.map, t.c, t.r, t.stats.range) * (D && !planWarm(game, t.c, t.r) ? keepOf(t.def, t.level, D) : 1);
          const cands = game.towers.filter((t) => t.canUpgrade && t.def.attack !== 'heat').sort((a, b) => val(b) - val(a));
          if (!cands.length) { step++; continue; }
          if (game.cans >= cands[0].upgradeCost) { game.upgrade(cands[0]); step++; } else break;
        } else if (action === 'upF') {
          const heats = game.towers.filter((t) => t.def.attack === 'heat' && t.canUpgrade);
          if (!heats.length) { step++; continue; }
          let best = null, bestV = -Infinity;
          for (const t of heats) {
            const next = t.def.levels[t.level + 1];
            // se agranda un fuego para abrigar unidades que hoy tiritan (las casillas libres pesan poco)
            let v = heatValue(game, t.c, t.r, next.range, { ...ctx, params: { ...params, wFree: params.wFree * 0.25 } }, t, t.stats.range);
            const nowExp = ctx.snow && reachesPath(game.map, t.c, t.r, t.stats.range), nextExp = ctx.snow && !next.ember && reachesPath(game.map, t.c, t.r, next.range);
            if (nextExp && !nowExp && ctx.knowsSnow && ctx.mode !== 'frente') v *= ctx.mode === 'prudente' ? 0 : params.risk; // agrandarlo lo deja al alcance de la nieve
            if (next.ember && nowExp) v += params.emberBonus;
            if (v > bestV) { bestV = v; best = t; }
          }
          if (bestV < params.upMin) { step++; continue; }        // no hace falta: esas latas van a unidades
          if (game.cans >= best.upgradeCost) { game.upgrade(best); step++; } else break;
        } else {
          const def = TD.towers[action];
          if (game.cans < def.cost) break;
          const tile = def.attack === 'heat' ? bestFireTile(game, def, rng, ctx) : bestTile(game, def, rng, !!strat.heat && !strat.blind, params);
          if (!tile) { step++; continue; }
          game.build(def, tile.c, tile.r);
          step++;
        }
      }
      if (game.state === 'build' && (fighters().length >= 2 || step >= plan.length || game.cans < 50)) game.startNextWave(false);
      else if (game.state === 'countdown' && strat.early) game.startNextWave(true);
    }
    game.update(dt);
  }
  const f = fighters();
  return {
    result: game.state, lives: game.lives, lost: lives - game.lives, wave: game.currentWaveNumber,
    towers: game.towers.length, heaters: game.towers.length - f.length,
    invested: game.towers.reduce((s, t) => s + t.invested, 0), cans: game.cans, time: Math.round(game.time),
    kills: game.stats.kills, earned: game.stats.earned + (level.startCans ?? 150), stolen: game.stats.stolen, recovered: game.stats.recovered, escaped: game.stats.escaped, doused: game.stats.doused || 0,
    warm: warmN ? warmAcc / warmN : 1, leaks, liveT, numbT,
    dmg: game.towers.reduce((m, t) => { m[t.def.id] = (m[t.def.id] || 0) + t.damageDealt; return m; }, {}),
    count: game.towers.reduce((m, t) => { m[t.def.id] = (m[t.def.id] || 0) + 1; return m; }, {}),
  };
}

const STRATEGIES = {
  equilibrada: { plan: BALANCED_HEAT, heat: true },
  agresiva: { plan: BALANCED_HEAT, heat: true, early: true },
  soloBasicas: { plan: Array(30).fill('basic'), heat: true },
  perezosa: { plan: ['basic', 'basic', 'basic'], heat: true },
  'equilibrada SIN apoyo': { plan: BALANCED, heat: true },
};
// En el capítulo 4 se juega exactamente tools/simulate.js (las estrategias del repositorio).
const REFERENCE = {
  equilibrada: { plan: BALANCED },
  agresiva: { plan: BALANCED, early: true },
  soloBasicas: { plan: Array(30).fill('basic') },
  perezosa: { plan: ['basic', 'basic', 'basic'] },
};

/* ======================================================================== 5. informe */
function runMany(level, strat, lives = 9, params = PARAMS, seeds = SEEDS) {
  const runs = [];
  for (let s = 1; s <= seeds; s++) runs.push(play(level, strat, s * 7919 + level.order, lives, params));
  const avg = (k) => runs.reduce((a, r) => a + r[k], 0) / runs.length;
  const leaks = {};
  for (const r of runs) for (const [k, n] of Object.entries(r.leaks)) leaks[k] = (leaks[k] || 0) + n / runs.length;
  const dmg = {}, cnt = {}, lT = {}, nT = {};
  for (const r of runs) {
    for (const [k, v] of Object.entries(r.dmg)) dmg[k] = (dmg[k] || 0) + v;
    for (const [k, v] of Object.entries(r.count)) cnt[k] = (cnt[k] || 0) + v;
    for (const [k, v] of Object.entries(r.liveT)) lT[k] = (lT[k] || 0) + v;
    for (const [k, v] of Object.entries(r.numbT)) nT[k] = (nT[k] || 0) + v;
  }
  return {
    n: runs.length, wins: runs.filter((r) => r.result === 'victory').length, lives: avg('lives'), lost: avg('lost'),
    marks: runs.map((r) => (r.result === 'victory' ? `✓${r.lives}` : `✗o${r.wave}`)).join(' '),
    heaters: avg('heaters'), warm: avg('warm'), doused: avg('doused'), stolen: avg('stolen'), escaped: avg('escaped'), cans: avg('cans'), invested: avg('invested'), earned: avg('earned'),
    leaks, dmg, cnt, lT, nT,
  };
}
function line(name, r, cold) {
  const heat = cold ? ` · fuegos ${r.heaters.toFixed(1)} · al calor ${Math.round(r.warm * 100)}% · apagados ${r.doused.toFixed(1)}` : '';
  const loot = r.stolen ? ` · robado ${Math.round(r.stolen)}/perdido ${Math.round(r.escaped)}` : '';
  return `  ${name.padEnd(30)} ${String(r.wins).padStart(2)}/${r.n} · vidas ${r.lives.toFixed(1)} · [${r.marks}]${heat}${loot} · ingreso ${Math.round(r.earned)} · sobran ${Math.round(r.cans)}`;
}
function leakLine(r) {
  const byWave = {};
  for (const [k, v] of Object.entries(r.leaks)) { const [w, id] = k.split(':'); if (v >= 0.05) (byWave[w] ||= []).push(`${id} ${v.toFixed(1)}`); }
  const s = Object.entries(byWave).sort((a, b) => a[0] - b[0]).map(([w, l]) => `o${w}: ${l.join(', ')}`).join(' | ');
  return `${' '.repeat(34)}vidas perdidas por oleada: ${s || 'ninguna'}`;
}
function dmgLine(r) {
  const tot = Object.values(r.dmg).reduce((a, b) => a + b, 0) || 1;
  const s = Object.entries(r.dmg).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${Math.round((v / tot) * 100)}%${r.lT[k] ? ` (fría ${Math.round(((r.nT[k] || 0) / r.lT[k]) * 100)}%)` : ''}`).join(' · ');
  return `${' '.repeat(34)}daño: ${s}`;
}
const totalEnemies = (lv) => lv.waves.reduce((s, w) => s + (Array.isArray(w) ? w : w.groups).reduce((a, g) => a + g.count, 0), 0);

function validateMaps() {
  console.log('--- Mapas: parser real (new TD.GameMap) y parser con la hoguera H ---');
  for (const lv of Object.values(LV)) {
    const plain = new PristineGameMap({ id: lv.id, map: lv.map.map((row) => row.replace(/H/g, 'L')) }); // H bloquea igual que L
    const map = new TD.GameMap(lv);
    const same = plain.paths.every((p, i) => p.length === map.paths[i].length && p.cells.length === map.paths[i].cells.length);
    const shared = (() => { if (map.paths.length < 2) return 0; const a = new Set(map.paths[0].cells.map((q) => `${q.c},${q.r}`)); return map.paths[1].cells.filter((q) => a.has(`${q.c},${q.r}`)).length; })();
    let land = 0, ice = 0, exposed = 0, safe2 = 0;
    const sr = hasSnow(lv) ? 1.5 : 0;
    for (let r = 0; r < map.rows; r++) for (let c = 0; c < map.cols; c++) {
      if (!map.isBuildable(c, r)) continue;
      if (map.isIce(c, r)) { ice++; continue; }
      land++;
      if (exposure(map, c, r) <= sr + 1e-6) exposed++; else if (exposure(map, c, r) <= 2.05) safe2++;
    }
    const lens = map.paths.map((p, i) => `camino ${i} (S col ${map.spawns[i].c}, fila ${map.spawns[i].r}): ${Math.round(p.length / TILE)} casillas, ${p.cells.length} celdas`).join(' · ');
    console.log(`${lv.order}. ${lv.name} (${lv.id}) · ${map.cols}x${map.rows} · ${lens} · comparten ${shared} celdas · E col ${map.exit.c}, fila ${map.exit.r} · igual que el parser real: ${same ? 'sí' : 'NO'}`);
    console.log(`    ${map.fires.length} hogueras · construibles: ${land} en tierra (${exposed} pegadas al camino, ${safe2} a dos casillas) + ${ice} de hielo · ${lv.waves.length} oleadas · ${totalEnemies(lv)} enemigos · ${lv.startCans} iniciales`);
    if (!flag('--sin-mapas')) {
      const game = new TD.Game(lv);
      const sym = (n) => (n <= 0 ? '·' : n < 10 ? String(n) : String.fromCharCode(55 + Math.min(n, 35)));
      for (let r = 0; r < map.rows; r++) {
        let a = '', b = '';
        for (let c = 0; c < map.cols; c++) {
          const ch = map.tiles[r][c];
          a += ch;
          if (!map.isBuildable(c, r)) { b += ch === 'S' || ch === 'E' ? '#' : ch; continue; }
          const s = sym(Math.round(coverage(map, c, r, 2.6) / 4));
          b += game.isWarmTile(c, r) ? '+' : map.isIce(c, r) ? '*' : exposure(map, c, r) <= 1.5 ? s : s === '·' ? '·' : '_';
        }
        console.log(`     ${String(r).padStart(2)} ${a}   ${b}`);
      }
      console.log('        (derecha: cobertura a 2,6 casillas ÷4 en casillas pegadas al camino; _ = a dos casillas o más; * hielo; + al calor de una hoguera)');
    }
  }
}

function equivalence() {
  console.log('\n--- Equivalencia: capítulo 4 con el motor parcheado contra tools/simulate.js (motor sin tocar) ---');
  let ok = true;
  for (const lv of [CH4.gatos, CH4.roedores]) {
    const out = cp.execFileSync('node', [path.join(ROOT, 'tools/simulate.js'), String(lv.order), '--seeds', String(SEEDS)], { encoding: 'utf8' });
    for (const [name, st] of Object.entries(REFERENCE)) {
      const m = out.match(new RegExp(`\\s${name}\\s+victorias (\\d+)/(\\d+) · vidas prom ([\\d.]+) .*? sobran (\\d+)`));
      const r = runMany(lv, st);
      const same = m && Number(m[1]) === r.wins && Number(m[3]) === Number(r.lives.toFixed(1));
      ok = ok && same;
      console.log(`  ${lv.name.padEnd(18)} ${name.padEnd(12)} simulate.js ${m ? `${m[1]}/${m[2]} · ${m[3]} vidas` : '?'} · parcheado ${r.wins}/${r.n} · ${r.lives.toFixed(1)} vidas → ${same ? 'IGUAL' : 'DISTINTO'}`);
    }
  }
  console.log(`  ${ok ? 'Idéntico: los niveles sin frío no cambian.' : 'HAY DIFERENCIAS'}`);
}

/* ------------------------------------------------------------------ main */
const QUICK = flag('--rapido');
const EXTRA = ['up', 'basic', 'up', 'splash', 'up', 'sniper', 'up', 'up', 'basic', 'up', 'up', 'melee', 'up', 'up', 'basic', 'up', 'up'];
const withCold = (lv, d) => ({ ...lv, cold: { ...lv.cold, delay: d / 2 }, waves: lv.waves.map((w) => (w && !Array.isArray(w) && w.cold != null ? { ...w, cold: d } : w)) });

console.log(`Nueve Vidas · capítulo 5 «El Invierno Largo» · prototipo final · motor: ${ROOT}`);
console.log(`${SEEDS} semillas por fila (semilla = s × 7919 + order, como tools/simulate.js) · marcas: ✓N = ganó con N vidas, ✗oN = perdió en la oleada N\n`);
validateMaps();
equivalence();

for (const side of ['gatos', 'roedores']) {
  const c4 = CH4[side], lv = LV[side];
  console.log(`\n=== ${c4.order}. ${c4.name} [${side}] · capítulo 4, referencia · ${c4.waves.length} oleadas · ${totalEnemies(c4)} enemigos · ${c4.startCans} iniciales ===`);
  for (const [name, st] of Object.entries(REFERENCE)) console.log(line(name, runMany(c4, st), false));

  console.log(`\n=== ${lv.order}. ${lv.name} [${side}] · ${lv.waves.length} oleadas · ${totalEnemies(lv)} enemigos · vida ×${lv.hpMult} · ${lv.startCans} iniciales · frío +${lv.cold.delay} s → +${maxDelay(lv)} s desde la oleada 3 ===`);
  for (const [name, st] of Object.entries(STRATEGIES)) {
    const r = runMany(lv, st);
    console.log(line(name, r, true));
    if (name === 'equilibrada' || name === 'equilibrada SIN apoyo') { console.log(leakLine(r)); console.log(dmgLine(r)); }
  }
  if (QUICK) continue;

  const eq = STRATEGIES.equilibrada;
  console.log('  -- la nieve --');
  const snowIds = ['lemming', 'montes'], saved = snowIds.map((id) => TD.enemies[id].douses);
  snowIds.forEach((id) => { delete TD.enemies[id].douses; });
  console.log(line('sin nieve (no apagan)', runMany(lv, eq), true));
  snowIds.forEach((id, i) => { TD.enemies[id].douses = saved[i]; });
  console.log(line('fuego siempre pegado al camino', runMany(lv, { ...eq, mode: 'frente' }), true));
  console.log(line('prudente (su calor nunca toca)', runMany(lv, { ...eq, mode: 'prudente' }), true));
  console.log(line('atenta (1.er apagado → rojo vivo)', runMany(lv, { ...eq, atenta: true }), true));
  console.log('  -- el hielo, el calor y el gasto --');
  console.log(line('hielo no construible', runMany({ ...lv, cold: { ...lv.cold, ice: false } }, eq), true));
  console.log(line('coloca sin mirar el calor', runMany(lv, { ...eq, blind: true }), true));
  console.log(line('gastadora (plan más largo)', runMany(lv, { ...eq, plan: [...BALANCED_HEAT, ...EXTRA] }), true));
  console.log(line('cap. 4 gastadora (ref.)', runMany(c4, { plan: [...BALANCED, ...EXTRA] }), false));
  console.log('  -- vidas que se arrastran --');
  for (const n of [6, 4, 3]) {
    console.log(line(`llega con ${n}`, runMany(lv, eq, n), true));
    console.log(line(`cap. 4 llega con ${n} (ref.)`, runMany(c4, REFERENCE.equilibrada, n), false));
  }
  console.log('  -- sensibilidad --');
  for (const h of [1.25, 1.45]) console.log(line(`vida ×${h}`, runMany({ ...lv, hpMult: h }, eq), true));
  for (const d of [0.8, 1.2]) {
    console.log(line(`frío ${d} s`, runMany(withCold(lv, d), eq), true));
    console.log(line(`frío ${d} s SIN apoyo`, runMany(withCold(lv, d), STRATEGIES['equilibrada SIN apoyo']), true));
  }
  COLD_RULE.half = true;
  console.log(line('regla «a la mitad» (P1)', runMany(lv, eq), true));
  console.log(line('regla «a la mitad» SIN apoyo', runMany(lv, STRATEGIES['equilibrada SIN apoyo']), true));
  console.log(dmgLine(runMany(lv, eq)));
  COLD_RULE.half = false;
  if (flag('--robustez')) {
    console.log('  -- robustez: otras heurísticas del bot (equilibrada con apoyo) --');
    for (const [k, v] of [['coldPow', 1], ['coldPow', 2], ['risk', 0.5], ['risk', 1], ['wFree', 0.5], ['wFree', 1.5], ['upMin', 0], ['upMin', 40], ['emberBonus', 0], ['emberBonus', 80]]) {
      console.log(line(`${k} = ${v}`, runMany(lv, eq, 9, { ...PARAMS, [k]: v }), true));
    }
  }
}
