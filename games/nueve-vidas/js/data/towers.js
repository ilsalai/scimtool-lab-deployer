/* Nueve Vidas · las unidades defensoras de cada bando (las "torres").
 * Campos:
 *  id             identificador único; es el que listan los niveles en "towers"
 *  faction        bando que puede comprarla
 *  role           basic, melee, control, splash, sniper o support (apoyo: da calor y no ataca): el rótulo
 *                 de la tienda y lo que compra el simulador
 *  name, desc, hotkey   nombre, descripción de la tarjeta y tecla (1 a 6) que la elige
 *  cost           precio
 *  attack         'projectile' (dispara), 'lob' (lanza en arco con daño en área),
 *                 'melee' (salta y golpea a corta distancia), 'pulse' (onda en área),
 *                 'heat' (no ataca: en los niveles con frío abriga a las unidades que tiene a "range"
 *                 casillas; sus niveles solo llevan range, cost y, si acaso, ember)
 *  projectile     aspecto del proyectil: piedra, bellota, dardo, sardina, nuez
 *  projSpeed      velocidad del proyectil en casillas por segundo
 *  pulseColor     color de la onda de las unidades 'pulse'
 *  pierce         ignora la armadura del enemigo
 *  detectsHidden  ve a los enemigos ocultos (topos bajo tierra, gatos entre sombras)
 *  targeting      prioridad por defecto: 'first' (más adelantado), 'last', 'strong' (más vida), 'near',
 *                 'loot' (ladrones primero). El jugador puede cambiarla en el panel de la unidad.
 *  base           dónde se sienta (js/sprites.js → base): post, rock, stump, catapult, tallrock, mound;
 *                 brasero y fogata llevan fuego animado (y un cuadro apagado, 'off') para las unidades de calor
 *  look           especie (ver js/sprites.js → SPECIES)
 *  art            cómo se ve en el tablero (js/poses.js): pose (stand, crouch, howl,
 *                 aim, operate, warm), gear (honda, garras, megafono, catapulta, cerbatana,
 *                 pajita, silbato, puas, atizador, rama) y adornos que aparecen con las mejoras
 *                 (scarf, helmet, goggles: nivel en que aparecen, cape)
 *  levels[]       estadísticas por nivel. "cost" en los niveles 2 y 3 es el precio de la mejora.
 *     damage, range (casillas), rate (ataques por segundo), splash (radio en casillas),
 *     slow (fracción de velocidad que quita: 0.4 es un 40 %, nunca 1 o más), slowDuration (segundos; 2 si falta),
 *     ember (unidades de calor: brasa viva, la nieve de lemmings y monteses ya no la apaga)
 */
(function () {
  const TD = globalThis.TD;
  const T = TD.registerTower;

  /* ------------------------------------------------------------------ Gatos */
  T({ id: 'vigia', role: 'basic', faction: 'gatos', name: 'Vigía', hotkey: '1', cost: 50, look: 'tabby', base: 'post',
    desc: 'Gato de puesto alto. Lanza piedras con una honda. Barato y fiable.',
    attack: 'projectile', projectile: 'piedra', projSpeed: 9, targeting: 'first',
    art: { pose: 'stand', gear: 'honda', scarf: 'rojo' },
    levels: [
      { damage: 9, range: 2.6, rate: 1.1 },
      { damage: 14, range: 2.9, rate: 1.25, cost: 45 },
      { damage: 22, range: 3.2, rate: 1.45, cost: 80 },
    ] });

  T({ id: 'zarpas', role: 'melee', faction: 'gatos', name: 'Zarpas', hotkey: '2', cost: 80, look: 'black', base: 'rock',
    desc: 'Salta sobre lo que pasa cerca. Golpes brutales, poco alcance. Huele a los topos bajo tierra.',
    attack: 'melee', detectsHidden: true, targeting: 'strong',
    art: { pose: 'crouch', gear: 'garras' },
    levels: [
      { damage: 40, range: 1.4, rate: 0.6 },
      { damage: 62, range: 1.5, rate: 0.65, cost: 65 },
      { damage: 95, range: 1.6, rate: 0.75, cost: 110 },
    ] });

  T({ id: 'maullador', role: 'control', faction: 'gatos', name: 'Maullador', hotkey: '3', cost: 70, look: 'grey', base: 'stump',
    desc: 'Su maullido eriza a cualquier roedor: los frena en un área. Poco daño, mucho control.',
    attack: 'pulse', pulseColor: 'rgba(170,200,255,0.85)', targeting: 'first',
    art: { pose: 'howl', gear: 'megafono', scarf: 'azul' },
    levels: [
      { damage: 3, range: 2.2, rate: 0.5, slow: 0.4, slowDuration: 2.2 },
      { damage: 5, range: 2.5, rate: 0.55, slow: 0.5, slowDuration: 2.4, cost: 60 },
      { damage: 9, range: 2.8, rate: 0.6, slow: 0.6, slowDuration: 2.6, cost: 100 },
    ] });

  T({ id: 'lanzasardinas', role: 'splash', faction: 'gatos', name: 'Lanzasardinas', hotkey: '4', cost: 110, look: 'calico', base: 'catapult',
    desc: 'Catapulta sardinas pasadas que explotan y salpican a todo lo que esté cerca. Ideal contra enjambres.',
    attack: 'lob', projectile: 'sardina', projSpeed: 6, targeting: 'first',
    art: { pose: 'operate', gear: 'catapulta', helmet: 'pescador' },
    levels: [
      { damage: 20, range: 3.0, rate: 0.5, splash: 0.9 },
      { damage: 30, range: 3.2, rate: 0.55, splash: 1.0, cost: 85 },
      { damage: 45, range: 3.4, rate: 0.6, splash: 1.15, cost: 140 },
    ] });

  T({ id: 'lince', role: 'sniper', faction: 'gatos', name: 'Lince', hotkey: '5', cost: 160, look: 'lynx', base: 'tallrock',
    desc: 'Francotirador de las colinas. Alcance enorme, golpe letal, muy lento. Su dardo atraviesa cualquier pellejo.',
    attack: 'projectile', projectile: 'dardo', projSpeed: 14, pierce: true, targeting: 'strong',
    art: { pose: 'aim', gear: 'cerbatana', goggles: 1, cape: true },
    levels: [
      { damage: 75, range: 4.5, rate: 0.35 },
      { damage: 120, range: 4.8, rate: 0.4, cost: 130 },
      { damage: 185, range: 5.2, rate: 0.45, cost: 210 },
    ] });

  T({ id: 'fogonera', role: 'support', faction: 'gatos', name: 'Fogonera', hotkey: '6', cost: 60, look: 'persa', base: 'brasero',
    desc: 'Gata persa que cuida un brasero en un tacho de los Bípedos. No ataca: los gatos a su calor no se entumecen. Al rojo vivo, la nieve ya no lo apaga.',
    attack: 'heat', targeting: 'first',
    art: { pose: 'warm', gear: 'atizador', scarf: 'rojo' },
    levels: [
      { range: 1.5 },                          // las 8 casillas de alrededor
      { range: 2.25, cost: 45 },               // 5×5 sin las esquinas (20 casillas)
      { range: 2.9, cost: 50, ember: true },   // 5×5 completo (24) y brasa viva: la nieve no la apaga
    ] });

  /* --------------------------------------------------------------- Roedores */
  T({ id: 'hondera', role: 'basic', faction: 'roedores', name: 'Hondera', hotkey: '1', cost: 50, look: 'squirrel', base: 'stump',
    desc: 'Ardilla con honda de bellotas. Barata, rápida y con buena puntería.',
    attack: 'projectile', projectile: 'bellota', projSpeed: 9, targeting: 'first',
    art: { pose: 'stand', gear: 'honda', helmet: 'bellota' },
    levels: [
      { damage: 9, range: 2.6, rate: 1.1 },
      { damage: 14, range: 2.9, rate: 1.25, cost: 45 },
      { damage: 22, range: 3.2, rate: 1.45, cost: 80 },
    ] });

  T({ id: 'puas', role: 'melee', faction: 'roedores', name: 'Puercoespín', hotkey: '2', cost: 80, look: 'porcupine', base: 'rock',
    desc: 'Embiste con las púas a lo que pasa cerca. Golpes brutales, poco alcance. Sus púas sienten a los gatos entre las sombras.',
    attack: 'melee', detectsHidden: true, targeting: 'strong',
    art: { pose: 'crouch', gear: 'puas' },
    levels: [
      { damage: 40, range: 1.4, rate: 0.6 },
      { damage: 62, range: 1.5, rate: 0.65, cost: 65 },
      { damage: 95, range: 1.6, rate: 0.75, cost: 110 },
    ] });

  T({ id: 'silbadora', role: 'control', faction: 'roedores', name: 'Silbadora', hotkey: '3', cost: 70, look: 'marmot', base: 'mound',
    desc: 'Marmota centinela. Su silbido de alarma paraliza de susto a los gatos en un área. Poco daño, mucho control.',
    attack: 'pulse', pulseColor: 'rgba(250,230,120,0.85)', targeting: 'first',
    art: { pose: 'stand', gear: 'silbato', helmet: 'gorra' },
    levels: [
      { damage: 3, range: 2.2, rate: 0.5, slow: 0.4, slowDuration: 2.2 },
      { damage: 5, range: 2.5, rate: 0.55, slow: 0.5, slowDuration: 2.4, cost: 60 },
      { damage: 9, range: 2.8, rate: 0.6, slow: 0.6, slowDuration: 2.6, cost: 100 },
    ] });

  T({ id: 'bombardero', role: 'splash', faction: 'roedores', name: 'Bombardero', hotkey: '4', cost: 110, look: 'hamster', base: 'catapult',
    desc: 'Hámster artillero. Catapulta nueces podridas que explotan y salpican a todo lo que esté cerca.',
    attack: 'lob', projectile: 'nuez', projSpeed: 6, targeting: 'first',
    art: { pose: 'operate', gear: 'catapulta', helmet: 'nuez' },
    levels: [
      { damage: 20, range: 3.0, rate: 0.5, splash: 0.9 },
      { damage: 30, range: 3.2, rate: 0.55, splash: 1.0, cost: 85 },
      { damage: 45, range: 3.4, rate: 0.6, splash: 1.15, cost: 140 },
    ] });

  T({ id: 'jerbo', role: 'sniper', faction: 'roedores', name: 'Jerbo', hotkey: '5', cost: 160, look: 'jerboa', base: 'tallrock',
    desc: 'Francotirador del desierto con cerbatana de espinas. Alcance enorme, golpe letal, muy lento. Atraviesa cualquier pelaje.',
    attack: 'projectile', projectile: 'dardo', projSpeed: 14, pierce: true, targeting: 'strong',
    art: { pose: 'aim', gear: 'pajita', scarf: 'turquesa', goggles: 2 },
    levels: [
      { damage: 75, range: 4.5, rate: 0.35 },
      { damage: 120, range: 4.8, rate: 0.4, cost: 130 },
      { damage: 185, range: 5.2, rate: 0.45, cost: 210 },
    ] });

  T({ id: 'atizadora', role: 'support', faction: 'roedores', name: 'Atizadora', hotkey: '6', cost: 60, look: 'chinchilla', base: 'fogata',
    desc: 'Chinchilla de las montañas que atiza una fogata entre piedras. No ataca: los roedores a su calor no se entumecen. Al rojo vivo, la nieve ya no la apaga.',
    attack: 'heat', targeting: 'first',
    art: { pose: 'warm', gear: 'rama', scarf: 'azul' },
    levels: [
      { range: 1.5 },
      { range: 2.25, cost: 45 },
      { range: 2.9, cost: 50, ember: true },
    ] });
})();
