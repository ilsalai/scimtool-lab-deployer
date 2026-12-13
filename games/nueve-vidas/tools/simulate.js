#!/usr/bin/env node
/* Nueve Vidas · simulador de balance.
 * Carga la lógica del juego (sin DOM) y juega cada nivel con un "jugador"
 * heurístico para estimar la dificultad. Uso:
 *   node tools/simulate.js            → todos los niveles, varias estrategias
 *   node tools/simulate.js jardin-olvidado --seeds 5
 *   node tools/simulate.js 5 --vidas  → cada victoria, con las vidas que quedaron (✓7)
 *   node tools/simulate.js --list     → solo valida y lista los niveles
 * En los niveles con frío ("cold") el jugador sabe de calor: sienta a sus unidades junto al fuego,
 * enciende los suyos con la unidad de apoyo y cuida que la nieve no se los apague. Esos niveles
 * suman una fila («equilibrada SIN apoyo») y cuatro columnas: fuegos, al calor, apagados e ingreso.
 * En los demás juega y escribe exactamente igual que antes. */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const levelFiles = fs.readdirSync(path.join(root, 'js/levels')).filter((f) => f.endsWith('.js') && !f.startsWith('_')).sort();
for (const f of ['js/util.js', 'js/registry.js', 'js/data/factions.js', 'js/data/enemies.js', 'js/data/towers.js', ...levelFiles.map((f) => `js/levels/${f}`), 'js/map.js', 'js/entities.js', 'js/game.js']) {
  require(path.join(root, f));
}
const TD = globalThis.TD;
const TILE = TD.TILE;
const { dist } = TD.util;

const args = process.argv.slice(2);
const seedsIdx = args.indexOf('--seeds');
const seeds = seedsIdx >= 0 ? Number(args[seedsIdx + 1]) || 3 : 3;
const onlyLevel = args.find((a, i) => !a.startsWith('--') && (seedsIdx < 0 || i !== seedsIdx + 1));
const listOnly = args.includes('--list');
const showLives = args.includes('--vidas');

if (listOnly) {
  for (const lv of TD.levels) {
    const map = new TD.GameMap(lv);
    const game = new TD.Game(lv);
    // Quién ataca depende del bando que defiende: roedores en los niveles de gatos y gatos en los de roedores.
    const attackers = TD.factions[game.faction.enemy].unitsWord.toLowerCase();
    console.log(`${lv.order}. ${lv.name} (${lv.id}) · ${map.cols}x${map.rows} · caminos: ${map.paths.map((p) => Math.round(p.length / TILE)).join(', ')} casillas · ${game.totalWaves} oleadas · ${game.waves.reduce((s, w) => s + w.total, 0)} ${attackers}`);
  }
  process.exit(0);
}

/** Cuántos puntos del camino (uno cada media casilla) caen dentro del alcance desde una casilla. */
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

/* ------------------------------------------------------------------ frío */
/** Distancia (en casillas) del centro de una casilla al punto más cercano por donde pasa un enemigo. */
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
const carriesSnow = (g) => !!(TD.enemies[g.enemy] && TD.enemies[g.enemy].douses);
/** ¿El nivel trae enemigos con nieve en el lomo? */
const hasSnow = (level) => level.waves.some((w) => (Array.isArray(w) ? w : w.groups).some(carriesSnow));
const wavesSnow = (w) => !!w && w.groups.some(carriesSnow);
/** ¿El calor de un fuego en (c, r) con este radio toca el camino? Entonces la nieve lo alcanza. */
const reachesPath = (map, c, r, radius) => exposure(map, c, r) <= radius + 0.5 / TILE;
/** El frío más fuerte que anuncia el nivel (el inicial o el de alguna oleada). */
function maxDelay(level) {
  if (!level.cold) return 0;
  let m = level.cold.delay ?? 1;
  for (const w of level.waves) if (w && !Array.isArray(w) && w.cold != null) m = Math.max(m, w.cold);
  return m;
}
/** Cuánto de su ritmo conserva una unidad con d segundos de frío. */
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

/* Cómo pesa el jugador el calor (medido en docs/cap5):
 *  wFree       cuánto valen las casillas libres que un fuego abrigaría
 *  risk        lo que queda del valor de un fuego al alcance de la nieve, una vez que la vio venir
 *  wExist      cuánto valen las unidades que hoy tiritan
 *  emberBonus  premio por llevar a brasa viva un fuego expuesto
 *  coldPow     una casilla fría vale cobertura × (ritmo conservado)^coldPow: menos de lo que dice su cadencia
 *  upMin       por debajo de este valor no agranda un fuego: esas latas van a unidades */
const PARAMS = { wFree: 1, risk: 0.25, wExist: 1, emberBonus: 30, coldPow: 1.5, upMin: 15 };

/** La mejor casilla para una unidad de ataque. heatAware: en un nivel con frío, una casilla fría vale menos. */
function bestTile(game, def, rng, heatAware) {
  const map = game.map, D = heatAware && game.cold ? maxDelay(game.level) : 0;
  let best = null, bestScore = -1;
  for (let r = 0; r < map.rows; r++) {
    for (let c = 0; c < map.cols; c++) {
      if (!map.isBuildable(c, r) || game.towerAt(c, r)) continue;
      let score = coverage(map, c, r, def.levels[0].range);
      if (D) score *= planWarm(game, c, r) ? 1 : keepOf(def, 0, D) ** PARAMS.coldPow;
      score += rng() * 0.5;
      if (score > bestScore) { bestScore = score; best = { c, r }; }
    }
  }
  return best;
}

/** Valor de calentar, desde (c, r) con radio `radius`, lo que hoy está frío (sin contar el fuego `self`). */
function heatValue(game, c, r, radius, ctx, wFree, self = null, minR = -1) {
  const map = game.map, D = maxDelay(game.level), basic = ctx.basic;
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
    if (t) { if (t.def.attack !== 'heat') v += coverage(map, cc, rr, t.stats.range) * (1 - keepOf(t.def, t.level, D)) * (1 + 0.5 * t.level) * PARAMS.wExist; }
    else free.push(coverage(map, cc, rr, basic.levels[0].range) * kb);
  }
  free.sort((a, b) => b - a);
  v += wFree * ((free[0] || 0) + 0.8 * (free[1] || 0) + 0.6 * (free[2] || 0) + 0.4 * (free[3] || 0));
  return v;
}

/** Dónde encender un fuego: donde abriga unidades que tiritan y las mejores casillas libres frías. */
function bestFireTile(game, def, rng, ctx) {
  const map = game.map, D = maxDelay(game.level), basic = ctx.basic;
  const kb = 1 - keepOf(basic, 0, D);
  let best = null, bestV = -Infinity;
  for (let r = 0; r < map.rows; r++) for (let c = 0; c < map.cols; c++) {
    if (!game.canBuild(def, c, r)) continue;
    let v = heatValue(game, c, r, def.levels[0].range, ctx, PARAMS.wFree);
    v -= coverage(map, c, r, basic.levels[0].range) * kb * 0.5; // la casilla del fuego no dispara
    if (ctx.knowsSnow && ctx.snow && reachesPath(map, c, r, def.levels[0].range)) v *= PARAMS.risk; // ahí se lo apagan
    v += rng() * 0.5;
    if (v > bestV) { bestV = v; best = { c, r }; }
  }
  return best;
}

/** Qué fuego conviene agrandar, o null si ninguno lo vale. */
function bestFireUpgrade(game, ctx) {
  let best = null, bestV = -Infinity;
  for (const t of game.towers) {
    if (t.def.attack !== 'heat' || !t.canUpgrade) continue;
    const next = t.def.levels[t.level + 1];
    // Se agranda un fuego para abrigar unidades que hoy tiritan (las casillas libres pesan poco).
    let v = heatValue(game, t.c, t.r, next.range, ctx, PARAMS.wFree * 0.25, t, t.stats.range);
    const nowExp = ctx.snow && reachesPath(game.map, t.c, t.r, t.stats.range), nextExp = ctx.snow && !next.ember && reachesPath(game.map, t.c, t.r, next.range);
    if (nextExp && !nowExp && ctx.knowsSnow) v *= PARAMS.risk; // agrandarlo lo deja al alcance de la nieve
    if (next.ember && nowExp) v += PARAMS.emberBonus;
    if (v > bestV) { bestV = v; best = t; }
  }
  return bestV < PARAMS.upMin ? null : best;
}

/**
 * Estrategias: lista de compras en orden (roles de unidad o 'up' = mejorar la
 * unidad con más cobertura). 'early' adelanta las oleadas en cuanto puede.
 * Los roles (basic, melee, control, splash, sniper) se traducen a la unidad de
 * la facción del nivel, así la misma estrategia sirve para gatos y roedores.
 * Donde el nivel ofrece una unidad de apoyo (role 'support') se sigue heatPlan:
 * el mismo plan con tres fuegos ('fire') y tres mejoras de fuego ('upF': agranda
 * el que más abrigo suma, si alguno lo vale). noSupport juega sin ella.
 */
const BALANCED = ['basic', 'basic', 'melee', 'control', 'basic', 'up', 'splash', 'melee', 'up', 'basic', 'sniper', 'up', 'up', 'splash', 'up', 'melee', 'up', 'up', 'basic', 'up', 'sniper', 'up', 'up', 'up', 'basic', 'up', 'up'];
const BALANCED_HEAT = ['basic', 'fire', 'basic', 'melee', 'control', 'basic', 'up', 'splash', 'fire', 'melee', 'up', 'basic', 'sniper', 'up', 'upF', 'up', 'splash', 'up', 'melee', 'fire', 'up', 'up', 'basic', 'up', 'sniper', 'upF', 'up', 'up', 'up', 'basic', 'up', 'up', 'upF', 'up', 'up'];
const STRATEGIES = {
  equilibrada: { plan: BALANCED, heatPlan: BALANCED_HEAT, early: false },
  agresiva: { plan: BALANCED, heatPlan: BALANCED_HEAT, early: true },
  soloBasicas: { plan: Array(30).fill('basic'), early: false },
  perezosa: { plan: ['basic', 'basic', 'basic'], early: false },
};
// Solo en los niveles con frío: la misma partida sin la unidad de apoyo, para medir cuánto decide el calor.
const NO_SUPPORT = { 'equilibrada SIN apoyo': { plan: BALANCED, early: false, noSupport: true } };

function play(level, strat, seed) {
  const rng = TD.util.rng(seed);
  const game = new TD.Game(level, { rng });
  const byRole = {};
  for (const t of game.availableTowers) byRole[t.role] = t.id;
  const support = !strat.noSupport && byRole.support ? TD.towers[byRole.support] : null;
  const plan = ((support && strat.heatPlan) || strat.plan).map((p) => (p === 'up' ? 'up' : p === 'upF' ? (support ? 'upF' : null) : p === 'fire' ? (support ? support.id : null) : byRole[p])).filter(Boolean);
  const ctx = { basic: TD.towers[byRole.basic], snow: hasSnow(level), knowsSnow: false };
  const D = game.cold ? maxDelay(level) : 0;
  const fighters = () => game.towers.filter((t) => t.def.attack !== 'heat');
  let step = 0;
  const dt = 1 / 30;
  let acc = 0;
  let warmAcc = 0, warmN = 0;

  while (!game.finished && game.time < 3600) {
    if (game.cold && game.state === 'wave') { // qué parte de las unidades de ataque pasa la oleada al calor
      const f = fighters();
      if (f.length) { warmAcc += f.filter((t) => t.warm).length / f.length; warmN++; }
    }
    acc += dt;
    if (acc >= 0.25) {
      acc = 0;
      // La nieve se ve venir: en la oleada en curso, en la vista previa de la siguiente o cuando ya apagó algo.
      if (!ctx.knowsSnow && (game.stats.doused > 0 || wavesSnow(game.waves[game.waveIndex]) || wavesSnow(game.nextWave))) ctx.knowsSnow = true;
      // Compras
      let guard = 0;
      while (step < plan.length && guard++ < 5) {
        const action = plan[step];
        if (action === 'up') {
          // La unidad con más cobertura; una que tirita rinde menos y espera su turno.
          const val = (t) => coverage(game.map, t.c, t.r, t.stats.range) * (D && !planWarm(game, t.c, t.r) ? keepOf(t.def, t.level, D) : 1);
          const cands = game.towers.filter((t) => t.canUpgrade && t.def.attack !== 'heat').sort((a, b) => val(b) - val(a));
          if (!cands.length) { step++; continue; }
          if (game.cans >= cands[0].upgradeCost) { game.upgrade(cands[0]); step++; } else break;
        } else if (action === 'upF') {
          const fire = bestFireUpgrade(game, ctx);
          if (!fire) { step++; continue; } // no hace falta: esas latas van a unidades
          if (game.cans >= fire.upgradeCost) { game.upgrade(fire); step++; } else break;
        } else {
          const def = TD.towers[action];
          if (game.cans < def.cost) break;
          const tile = def.attack === 'heat' ? bestFireTile(game, def, rng, ctx) : bestTile(game, def, rng, true);
          if (!tile) { step++; continue; }
          game.build(def, tile.c, tile.r);
          step++;
        }
      }
      // Lanzar oleadas
      if (game.state === 'build' && (fighters().length >= 2 || step >= plan.length || game.cans < 50)) game.startNextWave(false);
      else if (game.state === 'countdown' && strat.early) game.startNextWave(true);
    }
    game.update(dt);
  }
  return {
    result: game.state,
    lives: game.lives,
    wave: game.currentWaveNumber,
    towers: game.towers.length,
    heaters: game.towers.length - fighters().length,
    invested: game.towers.reduce((s, t) => s + t.invested, 0),
    cans: game.cans,
    time: Math.round(game.time),
    kills: game.stats.kills,
    earned: game.stats.earned + (level.startCans ?? 150),
    stolen: game.stats.stolen,
    recovered: game.stats.recovered,
    escaped: game.stats.escaped,
    doused: game.stats.doused,
    warm: warmN ? warmAcc / warmN : 1,
  };
}

const levels = TD.levels.filter((l) => !onlyLevel || l.id === onlyLevel || String(l.order) === onlyLevel);
if (!levels.length) { console.error(`No encuentro el nivel "${onlyLevel}"`); process.exit(1); }

for (const level of levels) {
  // Cada bando cuenta en lo suyo: latas y vidas los gatos, semillas y escapes los roedores.
  const faction = TD.factions[level.faction];
  console.log(`\n=== ${level.order}. ${level.name} [${level.faction}] · ${level.waves.length} oleadas · ${level.startCans ?? 150} ${faction.currency} ===`);
  const pad = level.cold ? 22 : 12;
  for (const [name, strat] of Object.entries(level.cold ? { ...STRATEGIES, ...NO_SUPPORT } : STRATEGIES)) {
    const runs = [];
    for (let s = 1; s <= seeds; s++) runs.push(play(level, strat, s * 7919 + level.order));
    const wins = runs.filter((r) => r.result === 'victory').length;
    const avgLives = (runs.reduce((s, r) => s + r.lives, 0) / runs.length).toFixed(1);
    const waves = runs.map((r) => (r.result === 'victory' ? (showLives ? `✓${r.lives}` : '✓') : `✗o${r.wave}`)).join(' ');
    const r0 = runs[0];
    const avg = (k) => Math.round(runs.reduce((s, r) => s + r[k], 0) / runs.length);
    const loot = runs.some((r) => r.stolen) ? ` · robado ${avg('stolen')} / recuperado ${avg('recovered')} / perdido ${avg('escaped')}` : '';
    // Frío: fuegos encendidos, parte de las unidades que pelea al calor, veces que la nieve apagó uno y todo lo que entró (para ver si el sobrante esconde facilidad).
    const mean = (k) => runs.reduce((s, r) => s + r[k], 0) / runs.length;
    const heat = level.cold ? ` · fuegos ${mean('heaters').toFixed(1)} · al calor ${Math.round(mean('warm') * 100)}% · apagados ${mean('doused').toFixed(1)} · ingreso ${avg('earned')}` : '';
    console.log(`  ${name.padEnd(pad)} victorias ${wins}/${runs.length} · ${faction.livesPlural} prom ${avgLives} · [${waves}] · unidades ${r0.towers} · invertido ${r0.invested} · sobran ${r0.cans} · ${r0.time}s${heat}${loot}`);
  }
}
