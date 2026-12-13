# Capítulo 5 · El Invierno Largo — especificación final «Frío y fuego»

Se parte de la propuesta ganadora (P1, «Frío y fuego»), con injertos de P3 (jugador) y P2 (historia). Todo lo que toca reglas está probado en memoria con el motor real en `docs/cap5/prototipo.js`. Ese script reproduce todos los números de la sección 9 y `--exportar` imprime los datos listos para pegar.

## 0. Síntesis: qué viene de dónde y qué problemas de los jueces se resuelven

**Base P1:**
- Hogueras fijas en el mapa y una unidad de calor por bando (Fogonera con brasero, Atizadora con fogata).
- Nieve que el enemigo se sacude **una sola vez** sobre el primer fuego. La brasa viva del nivel 3 se queda con esa nieve sin apagarse, así que hace de señuelo.
- Hielo construible donde no prende fuego.
- Casillas naranjas o azules al colocar, escarcha y copo sobre la unidad fría.
- Temas `nevada` y `helada`, especies persa, chinchilla, lemming y montés, y la hoguera dibujada (todo verificado en PNG por P1).
- Prototipo que **envuelve** `Tower.update` en vez de copiarlo. Sigue intacto tras los commits 0238d26 y e3857f5.

**Injertos de P3:**
- El frío es una **demora fija** («un segundo más entre ataque y ataque»), no «a la mitad». Castiga a los rápidos y crea la decisión de quién se sienta junto al fuego.
- **Rampa**: 0,5 s en las oleadas 1 y 2; desde la 3 («el río terminó de helarse»), 1 s. Se escribe con el campo `cold` por oleada, que sirve también para el deshielo del cap. 6.
- **Radios por patrón**: 3×3, 5×5 sin esquinas, 5×5.
- **Gota** que marca, al colocar un fuego, dónde lo alcanzaría la nieve.
- Perros con collar «como si todavía fueran de alguien», con nieve encima, que miran las latas y no la batalla.

**Injertos de P2:**
- **El Molino** en el margen. Su Rueda gira más lento con el frío y se traba 1,6 s cada vez que pierdes una oportunidad. Solo es dibujo, no regla.
- **Los mismos tres perros** en los dos bandos.
- **Relatos de vida propios del nivel** (campo `deaths`), entre ellos «Te quedaste mirando a los perros de la loma».

**Problemas señalados y su solución:**

| Problema de los jueces | Solución | Medido (10 semillas) |
|---|---|---|
| El hielo era una trampa: sin hielo, 9,0 vidas | Bot que valora bien una casilla fría; mapas rehechos | Hielo no construible: 7,8 contra 7,9 (gatos) y 6,7 contra 7,4 (roedores). Ya no hay trampa |
| Economía floja (463 enemigos, ~1.400 latas sin gastar) | 398 enemigos (−14 %) y vida ×1,35 | Ingreso ~3.750 contra ~3.000 del cap. 4 (la diferencia son los fuegos). La «gastadora» no mejora (7,9 / 7,4): el sobrante no esconde facilidad |
| Multiplicador plano: todos quieren calor por igual | Demora fija | Colocar sin mirar el calor: 0/10 en los dos bandos. En la equilibrada, las que más quedan frías son el Bombardero (20 %) y el Puercoespín (16 %) |
| Curva dura con vidas que se arrastran | Rampa | Llegando con 4: 10/10 y 9/10 (P1: 5/10). Con 3: 10/10 y 9/10 |
| 22 apagones por partida, ruido | Tope de 5 portadores de nieve por oleada | 3,0 y 5,7 apagones por partida |
| La nieve creaba un precipicio | Mismo tope de 5 | Vida ×1,45: 8/10 en los dos (antes 2/10) |
| «Prudente» perdía 0/10 | Regla de la nieve por radio de calor y mapas con «corazón» seguro | Prudente: 10/10 (8,6 / 7,5) |
| «La Rueda se detuvo», cuando TRAMA dice que se frena | Textos corregidos | La Rueda gira cada vez más despacio y no se detiene ni vuelve a girar normal |
| La Guardiana aparecía antes del cap. 7 | Fuera | Nadie dice «Amos»; los perros no hablan |
| El propio bando en tercera persona | Primera del plural | «todos lo pensamos», «Ya no dormimos», «Mañana marchamos» |
| La L cambiaba de sentido según el nivel | Carácter nuevo `H` | Hoguera |
| Las hogueras no se apagaban «aunque la regla dice el primer fuego» | Regla explícita | La nieve solo apaga fuegos de unidades: «el primer brasero cuyo calor pisa». Las hogueras grandes no se apagan |
| `warm` sin recalcular en pausa | `updateWarmth()` | También tras construir, vender y mejorar |
| `scarf` duplicado con poses.js | Pose nueva `warm` | Usa el `art.scarf` existente |
| Barridos fuera del script final | Todo en un script | `--robustez` |
| Ids pedidos | — | '05-rio-helado' y '15-acequia-helada' |

## 1. La mecánica

**En una frase para el jugador:** «Lejos del fuego tus unidades se entumecen: tardan un segundo más entre ataque y ataque.»

Reglas completas (todas se activan solo si el nivel declara `cold`):
1. **Frío.** Una unidad de ataque que no está al calor suma `coldDelay` segundos a cada ataque: su período pasa de `1/rate` a `1/rate + coldDelay`. Se implementa multiplicando su reloj por `chill = 1/(1 + rate × coldDelay)`, así que su animación también se entumece. Con 1 s, cada unidad conserva este porcentaje de su ritmo:
   - Vigía y Hondera: 48 % (41 % en nivel 3).
   - Zarpas y Puercoespín: 62 %.
   - Maullador, Silbadora, Lanzasardinas y Bombardero: 67 %.
   - Lince y Jerbo: 74 %.
   - Los enemigos no se entumecen.
2. **Rampa.** `level.cold.delay` es el frío inicial (0,5 s). Una oleada con `cold: 1` lo cambia desde que empieza y el valor se mantiene en las siguientes. Una oleada con `cold: 0` es el deshielo (para el cap. 6).
3. **Calor.** Está al calor lo que queda a ≤ `fireRadius` casillas de una hoguera `H` (1,5, las 8 vecinas) o a ≤ `range` casillas de una unidad de calor **encendida**. La tolerancia es de +0,5 px.
4. **Hielo.** Con `cold.ice`, el agua `~` se puede construir. Las unidades de ataque sí; los fuegos no («El fuego no prende sobre el hielo»). El camino no cambia.
5. **Nieve.** Un enemigo con `douses` se sacuda la nieve **una vez** sobre la primera unidad de calor encendida **cuyo calor pisa**: su centro queda a ≤ `range` del fuego. Ese fuego se apaga `douses.time` segundos (8 s). Una brasa viva (`ember`, nivel 3) no se apaga, pero igual le quita la nieve: es un señuelo. Las hogueras `H` nunca se apagan.
   - Con radio 1,5, un fuego que tiene un camino entre sus 8 vecinas está expuesto. Uno a dos casillas está a salvo, hasta que lo agrandas a 2,25 y su calor toca el camino.
6. Sin `cold`, nada cambia. El motor parcheado da **exactamente** los mismos resultados que tools/simulate.js en el cap. 4 (la comprobación de equivalencia del script, siempre activa).

## 2. Cambios de motor, archivo por archivo

### js/registry.js
- `registerTower`, antes de validar los niveles:
  ```js
  if (def.attack === 'heat') for (const l of def.levels) { if (l.damage == null) l.damage = 0; if (l.rate == null) l.rate = 1; }
  ```
  Admite `role: 'support'`.
- `registerEnemy`:
  ```js
  if (def.douses != null && !(def.douses && Number.isFinite(def.douses.time) && def.douses.time > 0)) throw new Error(`registerEnemy: "${def.id}" tiene "douses" inválido ({ time }: segundos mayores que 0)`);
  ```
- `registerLevel`: si hay `cold`, exige que `cold.delay ?? 1` sea un número ≥ 0 y que el `cold` de cada oleada sea un número ≥ 0. Los campos nuevos `watchers`, `landmark` y `deaths` son opcionales y solo los leen render, ui y campaign.

### js/map.js
- `const KNOWN_CHARS = new Set(['.', ':', '#', 'S', 'E', '~', 'T', 'R', 'C', 'L', 'H']);` La `H` bloquea igual que la `L` (el BFS no cambia).
- En el constructor, `this.fires = [];`; en el bucle, `if (ch === 'H') this.fires.push({ c, r });`; tras el parse, `this.iceBuildable = !!(level.cold && level.cold.ice);`.
- `isBuildable(c, r) { const ch = this.tile(c, r); return BUILD_CHARS.has(ch) || (this.iceBuildable && ch === '~'); }`
- Nuevo `isIce(c, r) { return this.iceBuildable && this.tile(c, r) === '~'; }`
- terrain.js ya pinta `H` como suelo, igual que `L`.

### js/entities.js
- **Tower**, al final del constructor (después de `this.seed`, sin consumir rng):
  ```js
  this.warm = true;          // lo recalcula Game.updateWarmth()
  this.dousedUntil = 0;      // un fuego apagado vuelve a prender en este instante (game.time)
  if (def.attack === 'heat') this.cooldown = 1.5 + (this.seed % 1);
  ```
- **Tower**, getters nuevos:
  ```js
  get lit() { return this.def.attack === 'heat' && !(this.dousedUntil > this.game.time); }
  get chill() { const d = this.game.coldDelay || 0; return !d || this.warm ? 1 : 1 / (1 + this.stats.rate * d); }
  ```
- `Tower.update(dt)`, primeras líneas:
  ```js
  if (this.def.attack === 'heat') {            // no ataca: de vez en cuando atiza (solo se ve y suena)
    this.anim = Math.max(0, this.anim - dt * 3);
    this.cooldown -= dt;
    if (this.cooldown <= 0) { this.cooldown = 2.5 + (this.seed % 1); if (this.lit) { this.anim = 1; this.game.emit('stoke', this); } }
    return;
  }
  dt *= this.chill;                            // entumecido: su reloj entero corre más lento
  ```
  El resto del cuerpo no cambia (enfriamiento, WINDUP, `_land`, pulso, proyectil). Como compone con el código actual, sigue valiendo tras e3857f5.
- **Enemy**: en el constructor, `this.shook = false;`. El `update` actual pasa a llamarse `_step(dt)` (tiene varios `return`) y se agrega:
  ```js
  update(dt) {
    this._step(dt);
    if (this.def.douses && !this.shook && this.alive && !this.hidden) this.douse();
  }
  douse() {
    const d = this.def.douses;
    for (const t of this.game.towers) {
      if (!t.lit || dist(this.x, this.y, t.x, t.y) > t.rangePx + 0.5) continue;
      this.shook = true;
      const resisted = !!t.stats.ember;
      if (!resisted) { t.dousedUntil = this.game.time + d.time; this.game.stats.doused++; }
      this.game.addEffect({ type: 'steam', x: t.x, y: t.y - 10, life: 0.9 });
      this.game.emit('douse', { enemy: this, tower: t, resisted });
      return;
    }
  }
  ```

### js/game.js
- Constructor: agregar `doused: 0` al objeto `this.stats`, y
  ```js
  this.cold = level.cold ? { delay: 1, fireRadius: 1.5, ice: false, ...level.cold } : null;
  this.coldDelay = this.cold ? this.cold.delay : 0;
  ```
- `startNextWave`, tras `const wave = this.waves[this.waveIndex];`:
  ```js
  if (this.cold && wave.cold != null && wave.cold !== this.coldDelay) { const prev = this.coldDelay; this.coldDelay = wave.cold; this.emit('cold', { delay: wave.cold, prev }); }
  ```
  `normalizeWaves` ya conserva `wave.cold` porque copia el objeto.
- Métodos nuevos:
  ```js
  isWarmAt(x, y) {
    if (!this.cold) return true;
    const fr = this.cold.fireRadius * TILE + 0.5;
    for (const f of this.map.fires) { const p = this.map.center(f.c, f.r); if (TD.util.dist(x, y, p.x, p.y) <= fr) return true; }
    for (const t of this.towers) if (t.lit && TD.util.dist(x, y, t.x, t.y) <= t.rangePx + 0.5) return true;
    return false;
  }
  isWarmTile(c, r) { const p = this.map.center(c, r); return this.isWarmAt(p.x, p.y); }
  updateWarmth() { for (const t of this.towers) t.warm = !this.cold || t.def.attack === 'heat' || this.isWarmAt(t.x, t.y); }
  ```
  Costo: unidades × (hogueras + fuegos) por tick; es despreciable.
- `update(dt)`, primera línea: `if (this.cold && !this.finished) this.updateWarmth();`
- `buildReason`, justo después de la línea de `isBuildable`: `if (def.attack === 'heat' && this.map.isIce(c, r)) return 'El fuego no prende sobre el hielo';`
- `build`, `upgrade` y `sell`, cuando tienen éxito: `if (this.cold) this.updateWarmth();`. Así el panel y las marcas lo ven aunque el juego esté en pausa.

### js/anim.js
En `towerPose`:
```js
const fr = def.attack === 'heat' ? (tw.lit ? Math.floor(t * 8 + tw.seed) % 3 : 'off') : def.base === 'catapult' && tw.anim > 0.45 ? 1 : 0;
const base = SPR.baseSprite(def.base, fr);
```
Además, `flip` es falso para `attack === 'heat'`, para que el fuego quede siempre a la derecha.

### js/poses.js
Pose nueva `warm` en `POSES`: la unidad sentada de perfil a tres cuartos, con las patas estiradas hacia la llama. Reusa `legs`, `tail`, `marks`, `chest`, `headFor`, `arm` y `scarf`:
- Cuerpo `p.ellipse(0, by, 5.6k, 7k, fur)` con `by = R(-8.6k) + dip`.
- Cabeza en `hy = R(by − 9.4k)`, con `headFor(..., { closed: st === 'idle', blink: st === 'blink' })`: ojos entornados de gusto.
- `scarf(p, b, R(hy + 5k), art.scarf === 'rojo' ? M.red : M.blue, −1)` desde el nivel 1. La bufanda la distingue de las cinco unidades de ataque.
- Reposo: `arm` de los dos hombros a (8k, by − 1k) y (6.4k, by + 1k).
- Estados `windup` y `strike` (atizar): el brazo derecho lleva la herramienta a (11k, by + 2k).
- Gear `atizador`: varilla de lata `M.tin` de 1 px y 9 px de largo, con la punta 2×1 en `#ff8a3a`.
- Gear `rama`: ramita `M.woodD` con una horquilla y una brasa en la punta.
- Sin poses.js funciona igual con `SPR.sit()`.

### js/sprites.js
- **SPECIES**, nuevas (fichas de P1, verificadas en PNG):
  ```js
  persa:      { kind: 'cat', fur: '#ead2b0', fur2: '#b98a5a', belly: '#fff6e8', eye: '#e8892c', pattern: 'plain', fluffy: true, size: 1.08, label: 'gata persa' }
  chinchilla: { kind: 'rodent', fur: '#a9b1bc', fur2: '#6f7784', belly: '#f1f3f6', eye: '#1c1c22', ear: 'round', earSize: 1.45, tail: 'bushy', size: 1.0, chubby: true, label: 'chinchilla' }
  lemming:    { kind: 'rodent', fur: '#b98a52', fur2: '#2f2724', belly: '#efe0c4', eye: '#1c1c22', ear: 'small', tail: 'stub', size: 0.92, chubby: true, label: 'lemming' }
  montes:     { kind: 'cat', fur: '#9d9283', fur2: '#4b4037', belly: '#e2d8c9', eye: '#d8c23c', pattern: 'tabby', fluffy: true, size: 1.06, label: 'gato montés' }
  SPECIES.lemming_nieve = { ...SPECIES.lemming, snowcoat: true }; SPECIES.montes_nieve = { ...SPECIES.montes, snowcoat: true };
  ```
- `sit()` y `walk()`: `if (sp.snowcoat) return snowy(sit|walk(look.replace('_nieve', ''), …), 5 | frame + 3);`
- `base('brasero' | 'fogata', fr)`: `fr === 'off'` dibuja brasas `#5a3a2e`, sin llama y con `smoke(p, 12, −17)` (fogata: −7). El cojín verde del brasero pasa a una manta `#7a5a44`.
- Nuevas:
  - `smoke(p, x, y)`: 6 píxeles `#b9c1ca` / `#8e97a2` en zigzag hacia arriba.
  - `hoguera(fr)`: Px 56×72, origen (28, 60). Siete piedras de 3×2 `#7f868d` separadas del fondo, dos leños cruzados `#6b4a2e` de 17 px, brasas de 10×3 `#ff7a2a` con dos píxeles `#ffd27a`, `flames(p, 0, −7, 8, fr)` y contorno 0,66.
  - `molino(fr)`, 6 cuadros: Px 72×80, origen (36, 70).
    - Casa de piedra de 24×20 (rampa `#8b9299`), techo a dos aguas de tablas `#6b4a2e` y puerta oscura de 4×7.
    - Rueda a la derecha: aro de radio 13 en `#5e4027` con luz arriba a la izquierda, 8 rayos y 8 paletas de 3×5 en el aro, eje `#3a2a1e`. El cuadro `fr` gira 7,5° × fr (45°/6).
    - Cinco carámbanos `#dceaf6` bajo el alero, agua helada `#a8d3ea` bajo la rueda, y todo pasado por `snowy()`.
- Exportar `hogueraSprite: (fr) => get('hoguera|' + fr, () => hoguera(fr))` y `molinoSprite: (fr) => get('molino|' + fr, () => molino(fr))`.

### js/terrain.js
- `THEMES.nevada` y `THEMES.helada` (sección 6).
- `GROUND.stubble`: código de P1, verificado.
- `paint()` no cambia.

### js/render.js
- **buildProps**:
  - `ch === 'H'`: prop `{ fire: true, spr: SPR.hogueraSprite(0) }` y luz estática `{ r: 1.5 * ART * 1.7, rgb: '255,150,70', a: 1, flicker: true, bulb }`.
  - En el bucle de sprites, un prop `fire` usa `SPR.hogueraSprite(Math.floor(t * 8 + x) % 3)`.
- **Molino**:
  - Si `level.landmark`: `this.landmark = { x: Math.round(level.landmark.x * cols * ART), y: -6, phase: 0, stall: 0, leaked: 0 }`. `sowMargin` lo agrega a `placed` para no sembrar escenario ahí.
  - Cada cuadro:
    ```js
    if (g.stats.leaked !== lm.leaked) { lm.leaked = g.stats.leaked; lm.stall = 1.6; }
    lm.stall = Math.max(0, lm.stall - dt);
    if (!lm.stall) lm.phase += dt * 6 * (1 - 0.55 * (g.coldDelay || 0));
    ```
    Gira a 6 cuadros/s sin frío, 4,35 con 0,5 s y 2,7 con 1 s. Se dibuja con `molinoSprite(Math.floor(lm.phase) % 6)` en `items` y sin sombra.
- **Unidades de calor**: el cuadro lo elige anim.js. Luz en `collectLights`: cada fuego encendido suma `{ r: tw.rangePx * S * 1.6, rgb: '255,150,70', a: 0.85 + 0.1 * Math.sin(t * 11 + tw.seed) }`; con `ember`, además, un núcleo `'255,240,210'` de r 14. Apagado no da luz.
- **Unidades frías**:
  - En niveles con `cold`, `unitGlow` solo enciende la lucecita de `tw.warm`.
  - `drawTower`: si `g.cold && !tw.warm && def.attack !== 'heat'`, se blitea `SPR.mask(st.unit, 'frost', pack(176, 212, 255))` al 38 %.
  - `drawOverlay`: un copo de 5×5 (`#e8f4ff` con borde `#203050`) sobre la cabeza.
  - Opcional: vaho cada 2,6 s (3 píxeles `#eef4ff` que suben 4 px).
- **Marcas al colocar** (`ui.placing`) en un nivel con frío:
  - Las casillas libres al calor se pintan `rgba(255,170,90, pulso + 0.06)` y las frías `rgba(160,200,255, pulso × 0.8)`.
  - Si lo que se coloca es un fuego: el hielo no se marca, las unidades frías que abrigaría llevan una elipse naranja a los pies y, si el nivel trae nieve, cada casilla cuyo calor de nivel 1 tocaría el camino lleva una gota de 3×4 (`#9fd0f0` con un píxel blanco): «aquí te lo apagan».
  - El círculo del alcance de un fuego es su radio de calor.
- **drawEffect**: tipo `steam`, seis bocanadas `#dfe6ee` que suben 14 px en 0,9 s. Un fuego apagado muestra además un arco de cuenta regresiva (`(dousedUntil − time) / douses.time`).
- **enemySprite**: `if (e.def.douses && !e.shook && SPR.SPECIES[look + '_nieve']) look += '_nieve';`
- **Partículas**:
  - `frost` (44): `x += dt·(3 + 2·sp)`, `y += sin(0.6t + ph)·2·dt + 1.5·dt`, alfa `max(0, sin(2.2·sp·t + 7·ph))^6`, píxel `#eef6ff` y cruz de 3 px al 60 % si `r > 1.4`, sin mezcla aditiva.
  - `snow`: en niveles con frío se dibujan solo `n × min(1, 0.5 + coldDelay/2)` copos; la nevada se espesa con la rampa.
- **Perros**: `watcherSprite` usa la versión nevada en temas `snowy` (`SPR.get(key + '|nieve', () => ({ px: SPR.snowy(spr.px, 7) }))`). Sus ojos ya devuelven la luz con `unitGlow`.

### js/ui.js
- `ROLE_LABEL.support = 'Apoyo · calor'`. `CHRON_ICON.fieles = '◉'`, `CHRON_ICON.rueda = '❄'`. La tecla 6 ya funciona (`/^[1-9]$/` y `def.hotkey`).
- HUD: chip `#hud-cold` (❄ «+½ s» / «+1 s»), visible solo si `level.cold`. Se actualiza en el evento `'cold'`. Tooltip: «Frío: lejos del fuego, tus unidades tardan N s más entre ataque y ataque».
- `refreshTowerPanel`:
  - Unidad de calor: oculta Daño, Cadencia y `#tp-targeting`, y muestra:
    - Calor: «las 8 de alrededor» / «5×5 sin esquinas» / «5×5», con la siguiente.
    - Abriga: N unidades.
    - Especial: «Al rojo vivo: la nieve no la apaga».
    - Estado: «Apagada · vuelve en N s».
  - Unidad de ataque en nivel con frío: Cadencia «1,1/s · con frío 0,5/s» y fila Calor: «Al calor» o «Entumecida: +1 s por ataque».
- Vista previa de oleada: clase `snow` para enemigos con `douses`.
- `handleEvent`:
  - `'douse'`: un aviso por oleada y sonido `hiss`.
  - `'stoke'`: `crackle` a volumen bajo, como mucho uno cada 2 s.
  - `'cold'`: aviso.
  - `'build'`: la primera unidad de ataque fría del nivel da un aviso, una sola vez.
- Crónica:
  - `waveStart`: la primera oleada con `level.watchers` llama a `campaign.logOnce('fieles', …)`.
  - `onLeak`: la primera oportunidad perdida en un nivel con frío llama a `logOnce('rueda', …)`.
  - `onLeak` pasa `this.levelDeaths` a `loseLives`. En `startLevel`: `this.levelDeaths = [...(level.deaths || [])];`.
- `showHelp`: párrafo «Frío» y atajos «1-6».

### js/campaign.js
`loseLives(lost, levelName, special = null, levelDeaths = null)`:
```js
if (!ninth && i === 0 && special) text = special;
else if (!ninth && k <= 7 && levelDeaths && levelDeaths.length) text = levelDeaths.shift();
```
La octava y la novena conservan sus relatos.

### js/audio.js, css/style.css e index.html
- audio.js:
  - `hiss: (c, d, t) => { noise(c, d, { t0: t, dur: 0.5, vol: 0.22, filter: 3000, type: 'highpass' }); tone(c, d, { type: 'sine', f0: 300, f1: 120, t0: t, dur: 0.3, vol: 0.12 }); }`
  - `crackle`: tres ruidos de 30 ms a 1.800 Hz.
- style.css: `.pv.snow { outline: 1px solid rgba(200,225,255,.7); }` y `.stat.cold`.
- index.html: `<script src="js/levels/05-rio-helado.js">`, `<script src="js/levels/15-acequia-helada.js">` y el chip del HUD.
- Los temas `nevada` y `helada` traen `music: 'invierno'` (music.js ya lo tiene).

### tools/simulate.js
Adoptar el bot del prototipo:
- `coverage` con caché, `exposure`, `reachesPath`, `maxDelay`, `keepOf`, `planWarm`.
- `bestTile` con calor: una casilla fría vale cobertura × conservado^1,5.
- `heatValue`, `bestFireTile`, y los pasos `'fire'` / `'upF'` (`upF` solo si abriga unidades frías o pasa a rojo vivo un fuego expuesto).
- El plan `BALANCED_HEAT`, la fila «equilibrada SIN apoyo» en niveles con frío, y las columnas fuegos, al calor %, apagados e ingreso.

En niveles sin frío juega idéntico (comprobado).

### Documentos
- README: punto 6 de «Cómo se juega», teclas 1-6, `H` en la leyenda («hoguera: bloqueada; da luz, y calor en los niveles con frío»), `~` («en un nivel con frío y hielo, se construye encima, pero no prende fuego») y temas nevada y helada.
- DISEÑO: fila Apoyo, fila Nieve, niveles 5 y 15, sección «El frío» y balance.
- TRAMA: cap. 5 [hecho] y «La Rueda que se frena [hecho]».
- _plantilla.js: `cold`, `hpMult`, `watchers`, `landmark`, `deaths`, `H` y los ids nuevos.
- tools/sprites.html: sección «Capítulo 5».

## 3. Unidades de apoyo (role 'support', tecla 6)

Datos exactos en dataCode. Las dos son iguales, en espejo:
- **Nivel 1**: 60, calor 1,5 = las 8 vecinas.
- **Nivel 2**: +45, calor 2,25 = 5×5 sin esquinas (20).
- **Nivel 3**: +50, calor 2,9 = 5×5 (24) y **brasa viva** (`ember`).
- Se vende al 70 %. No ataca ni tiene prioridad.

**Fogonera** (gatos):
- Especie `persa`: crema, ojos cobre, pelo largo.
- Asiento `brasero`: tacho de lata agujereado con llama de 3 cuadros, ya existente, más el cuadro `'off'`.
- Pose `warm` con bufanda roja y atizador.

**Atizadora** (roedores):
- Especie `chinchilla`: gris perla, orejas enormes, cola de plumero.
- Asiento `fogata` (+ `'off'`).
- Bufanda azul y rama.

**Cómo se ve su calor:**
- La llama late a 8 cuadros/s y cada 2,5-3,5 s la unidad atiza (pose de golpe y un crujido).
- Abre un charco de luz naranja de 1,6 × su radio: lo que queda dentro del naranja está al calor.
- Al elegirla o colocarla, el círculo es su radio de calor, y las unidades que abrigaría llevan un aro naranja.
- Apagada: cuadro `'off'` con humo, vapor, sin luz, arco de cuenta regresiva y «Apagada · vuelve en N s».
- Brasa viva: núcleo blanco en el resplandor.

## 4. Enemigos nuevos (sí aportan una decisión)

| | **Lemming** (roedores, ataca a los gatos) | **Montés** (gatos, ataca a los roedores) |
|---|---|---|
| Estadísticas | hp 110 · 1,3 casillas/s · armadura 1 · premio 8 · 1 vida · radio 0,28 | Igual, radio 0,32, `article: 'un'` |
| Nieve | `douses: { time: 8 }` | `douses: { time: 8 }` |
| Aspecto | Variante `_nieve` hasta que se sacude, igual que `_loot` en los ladrones | Variante `_nieve`, igual |

En los mapas van **como mucho 5 por oleada**, delante de los rápidos.

Es el único enemigo que ataca la regla y no tus vidas. Crea cuatro decisiones:
- fuego seguro (su calor no toca el camino) contra fuego expuesto (abriga más);
- agrandar o no un fuego seguro, porque al crecer puede quedar expuesto;
- comprar una brasa viva como señuelo;
- prioridad de disparo.

Medido: la nieve cuesta 0,8 y 1,2 vidas a la equilibrada, y 1,6 y 1,0 más a quien deja siempre el fuego pegado al camino.

## 5. Los Fieles que miran

**Cuándo y dónde.** Se usa el campo `watchers`, que ya existe en render: margen de arriba de 60 px, fundido de 1,6 s, desenfoque, parpadeo y jadeo, sin interacción.
- Son los **mismos tres perros en los dos bandos**: mastín (oleada 4, x 0,16), pastor (7, x 0,74) y galgo (10, x 0,88, volteado).
- Son las especies `kind: 'dog'` existentes, con collar y chapita dorada.
- En temas nevados llevan nieve encima: «llevan horas ahí».
- Sus ojos devuelven la luz de los fuegos (`unitGlow`).
- La Guardiana y el lobero quedan para los capítulos 6 y 7.

**Qué cuentan.** No hablan y nadie dice «Amos».
- Oleada 4: «En la loma se sentó un perro. No ataca. Mira.»
- Oleada 7: «Ya son dos perros. Tienen collar, como si todavía fueran de alguien.»
- Oleada 10: «Tres perros. No miran a los ratones: miran las latas.» (roedores: «…a los gatos: miran los sacos.»)
- Crónica `fieles` (◉, en la primera oleada con perros):
  - Gatos: «En El Río Helado, unos perros se sentaron en la loma a mirar. No miraban la batalla: miraban las latas. Tenían la lengua afuera, como la cara de las latas del fondo.»
  - Roedores: lo mismo con La Acequia Helada y «los sacos».
- Outro: «los perros no se movieron: siguieron mirando las latas / los sacos». Coincide con render, donde siguen sentados al ganar.

## 6. Temas, texturas y luz

**`nevada`** (gatos, noche nevada):
- `ground: 'snow', floor: 'snowpath', wob: 2.2, tree: 'nevado', block: 'tree', pole: 'lamp', frozen: true, snowy: true, music: 'invierno'`
- `scenery: [['tree', 7], ['car', 2], ['rubble', 2], ['lamp', 1]]`
- grass `['#7f90ad','#b6c3d8','#c9d4e4','#dde5f0']`
- path `['#4a5160','#646d7e','#7c8597','#939cad']`, wall `'#55607a'`, slush `'#6e6454'`
- concrete `['#6a737e','#838c97','#9aa3ad','#b1b9c2']`
- water (hielo cian) `['#4f8fb4','#7fb6d6','#a8d3ea','#e4f4fc']`
- `mood: { ambient: [104,120,172], sun: [170,195,255,0.2], shadow: { c: -0.9, d: -0.36, a: 0.3 }, shafts: null, particles: 'snow', haze: '150,170,220', vignette: 0.55, unitGlow: true, lamps: false }`
- Los faroles están muertos: la única luz cálida es el fuego.

**`helada`** (roedores, madrugada de escarcha):
- `ground: 'stubble', floor: 'snowpath', wob: 2.4, tree: 'nevado', block: 'sacks', pole: 'lamp', frozen: true, snowy: true, music: 'invierno'`
- `scenery: [['sacks', 5], ['tree', 4], ['bush', 2]]`
- grass `['#8f8aa6','#b8b3c9','#d8d2e2','#f1ecf4']`, stalks `['#8a6f3a','#b8954e']`
- path `['#5b4f48','#76695f','#908276','#a99b8e']`, wall `'#4a3f3a'`, slush `'#7a6046'`
- concrete `['#77737f','#8f8b97','#a6a2ad','#bdb9c3']`
- water `['#7c98b6','#a2bcd4','#c2d6e8','#eef5fb']`
- `mood: { ambient: [148,138,178], sun: [255,178,140,0.34], shadow: { c: -1.6, d: -0.44, a: 0.32 }, shafts: { rgb: '255,190,160', a: 0.08, n: 3 }, particles: 'frost', haze: '255,200,200', vignette: 0.5, unitGlow: true, lamps: false }`

**`GROUND.stubble(x, y, g, s, th)`**, píxel a píxel:
1. Escarcha: `n = vnoise(x, y/1.5, 19)·0.7 + vnoise(x, y, 6)·0.3` → g1 / g2 / g3 con cortes en 0,34 y 0,72.
2. Surco ondulado: `yy = y + round((vnoise(x, 0, 23) − 0.5)·6)`, `row = yy mod 11`, `band = ⌊yy/11⌋`.
3. Sombra del surco: en `row 10`, a tramos de 4 px (`hash2(x>>2, band) < 0.62`): `tone(c, −0.12)`.
4. Tallos cortados de 2 px de ancho, en las filas 7-9 si `tuft = hash2(x>>1, band) < 0.16`: fila 9 = stalks[0], fila 8 = stalks[1], fila 7 = stalks[1] solo si `tuft < 0.08`.
5. 0,5 % de destellos `#ffffff`.

Las demás texturas (`snow`, `snowpath`, `iceAt`, grietas de hielo, `snowy()`, pino `nevado`) ya existen desde c523752. El tema provisional `invierno` (de día) queda para el cap. 6.

## 7. Niveles

Datos completos en dataCode; los mapas están validados con el parser real (`H`→`L` en el parser sin tocar, mismos caminos) y con el parser con `H`.

**05-rio-helado** (gatos, order 5, tema nevada):
- Camino 0, la tierra (S en col 0, fila 1): 37 casillas. Camino 1, el río helado (S en col 0, fila 6), desde la oleada 3: 32 casillas. Comparten 25 celdas sobre el hielo y la U final.
- Despensa en (4,8). Hogueras en (2,3) y (2,8), en las entradas, y en (17,9).
- Construibles: 119 en tierra (41 pegadas al camino) y 36 de hielo.
- Bolsillo de 3 de ancho (12-14, 7-9) con un **corazón seguro** en (13,8): a dos casillas de los cuatro tramos. Ahí un fuego de nivel 1 no se apaga y abriga el bolsillo; agrandarlo lo expone.

**15-acequia-helada** (roedores, order 15, tema helada):
- Camino 0, la acequia (S en col 8, fila 0): 32 casillas. Camino 1, la tierra (S en col 0, fila 2): 38 casillas. Comparten 29 celdas.
- Granero en (6,10): el camino cruza la acequia helada por segunda vez para llegar.
- Hogueras en (6,2), (1,4) y (17,7).
- Construibles: 139 en tierra (56 pegadas al camino) y 22 de hielo.
- Bolsillo (12-14, 6-9) con corazón seguro en (13,7) y (13,8).

**Comunes a los dos niveles:**
- 12 oleadas y 398 enemigos (el cap. 4 tenía 314).
- `hpMult: 1.35`, `startCans: 330`, `countdown: 25`, `difficulty: 5`.
- `cold: { delay: 0.5, fireRadius: 1.5, ice: true }`; la oleada 3 trae `cold: 1`.
- Oleadas en espejo exacto, con los mismos roles y tiempos.

## 8. Textos

- **Intro** (89 y 85 palabras) y **outro** (3 frases cada uno; empujan a la marcha al Molino y dejan a los perros mirando): en dataCode.
- **Avisos de oleada**, también en dataCode:
  - 1: la regla y la tecla 6;
  - 3: rampa a un segundo, el río se cruza y el hielo;
  - 4, 7 y 10: los perros;
  - 5: la nieve («si su calor no toca el camino, no lo alcanzan»);
  - 6: los ladrones;
  - 8: los ocultos;
  - 9: la brasa viva «se queda con la nieve de todos»;
  - 12: «Río arriba, la Rueda casi no gira».
- **Avisos en partida:**
  - Primera unidad fría: «Canela está lejos del fuego: tardará un segundo más entre ataque y ataque.» (roedores: «Pizca…»).
  - Apagón: «¡Un lemming apagó el brasero de Canela! Vuelve a prender en ocho segundos.» / «¡Un montés apagó la fogata de Pizca!…»
  - Brasa viva que resiste: «El brasero de Canela está al rojo vivo: la nieve se hizo vapor.»
  - Evento `'cold'`: «El río terminó de helarse: ahora es un segundo entero.»
  - Al intentar un fuego sobre el hielo: «El fuego no prende sobre el hielo».
- **Crónica:**
  - `fieles`: sección 5.
  - `rueda` (❄), con la primera oportunidad perdida en un nivel con frío. Gatos: «La Rueda gira cada noche más despacio y, aun así, volviste. En el Clan nadie sabe qué pensar.» Roedores: «…y, aun así, hubo milagro. En la Colonia nadie sabe qué pensar.»
  - Es la primera grieta en la doctrina de los monarcas, sin decir que la Rueda se detuvo.
- **Relatos propios del nivel** (`deaths`): tres por bando, de dos frases y con una consecuencia concreta. En dataCode.
- **Ayuda**: «Frío. Desde el capítulo 5 es invierno: lejos del fuego, tus unidades tardan hasta un segundo más entre ataque y ataque, y a las que disparan rápido es a las que más les pesa. Dan calor las hogueras del mapa y la Fogonera o la Atizadora (tecla 6), que no atacan. Al colocar, las casillas al calor se ven naranjas. Sobre el agua helada se construye, pero no prende fuego. Lemmings y monteses se sacuden la nieve sobre el primer fuego cuyo calor pisan y lo apagan ocho segundos; al rojo vivo (nivel 3), ya no.»

## 9. Balance (resumen; detalle en tuning)

Con 10 semillas: la equilibrada con apoyo gana 10/10 en los dos niveles (7,9 y 7,4 vidas, contra 9,0 y 8,3 del cap. 4). Sin apoyo pierde 10/10, entre las oleadas 4 y 6. Perezosa, agresiva y soloBasicas pierden 10/10, antes que en el cap. 4. La nieve, el hielo, la gastadora, las vidas que se arrastran y la sensibilidad están en tuning.

## 10. Plan de verificación

1. `node tools/simulate.js --list`: los dos niveles nuevos validan.
2. `node tools/simulate.js`, tras portar el bot:
   - capítulos 1-4 idénticos byte a byte a la versión anterior;
   - capítulo 5 igual a `cap5.js --seeds 10 --rapido`.
3. `node docs/cap5/prototipo.js` con `NV_ROOT` apuntando al repositorio ya implementado: su comprobación de equivalencia debe seguir dando «IGUAL».
4. Pruebas unitarias rápidas en Node:
   - sin frío, `chill === 1`;
   - una Vigía fría con 1 s dispara cada 1/1,1 + 1 s;
   - un fuego no se construye sobre `~`;
   - un lemming apaga un fuego cuyo radio pisa una sola vez;
   - la brasa viva no se apaga y deja `shook = true`;
   - `H` bloquea la construcción y da calor;
   - una oleada con `cold: 0` deshiela.
5. tools/sprites.html:
   - persa y chinchilla en su asiento (cuadros 0-2 y `off`), lemming y montés con y sin nieve, hoguera, molino (6 cuadros) y perros nevados;
   - tools/smoke.mjs con capturas de los dos niveles en las oleadas 1, 5 y 10: casillas naranjas y azules, gotas, copos y Molino.
6. Lectura: 3 personas por bando juegan el capítulo llegando con 9 y con 4 vidas. Anotar si entienden por qué una unidad tira lento y si descubren el corazón seguro del bolsillo.

## 11. Orden de implementación y costo

1. Núcleo de reglas (~90 líneas): registry, map, entities, game, anim, datos y niveles.
2. Legibilidad, imprescindible (~120 líneas): marcas, escarcha y copo, luz del fuego, panel, HUD, avisos, sprites de especies y asientos `off`, hoguera.
3. Temas (~60): nevada, helada, stubble y frost.
4. Narrativa (~110): Molino, perros nevados, `deaths`, Crónica, pose `warm`.
5. Bot de simulate.js y documentos.

Extensible: `cold` por nivel y por oleada (deshielo en el cap. 6); `attack: 'heat'` como primera aura; `douses` reutilizable para la Jauría del cap. 7; en el cap. 8 el calor no mira el bando.

## 12. Riesgos

- **Precipicio residual.** Vida ×1,25 da 9,0 vidas y ×1,45 da 8/10 (2,6 y 4,7 vidas). Si con personas resulta duro, la primera palanca es `hpMult` 1,3, que vuelve a 9,0.
- **El río es sensible a cómo el bot elige el fuego.** Con el peso de las casillas libres a 0,5 gana 7/10 con 3,5 vidas; a 1,5, 10/10 con 4,2. La acequia es estable (6,7-7,6).
- **Valorar el frío solo por la cadencia** (`coldPow` 1) pierde: 4/10 en el río y 6/10 en la acequia. Una unidad fría vale menos de lo que dice su ritmo. La capa de casillas naranjas y azules no es opcional.
- **La brasa viva comprada al primer apagón** gana 10/10, pero cuesta vidas: 7,9 en el río (igual que la equilibrada) y 5,0 en la acequia. Es un seguro caro, no un arma; vigilarlo con personas.
- **Ids pedidos con número** ('05-…', '15-…'). La convención del repositorio no usa número en el id; las dos formas funcionan con `?nivel=`.
- **El repositorio se mueve.** En esta sesión pasó de 834813f a e3857f5. El parche compone con `Tower.update` y la equivalencia se volvió a comprobar en el HEAD actual.
- **El eco** (dificultad 5, ×2,8) no se simula, igual que en simulate.js.

---

## Anexo A. Datos listos para pegar

```js
// ===== js/data/towers.js (al final de la lista de cada bando) =====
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

// ===== js/data/enemies.js (con los demás de cada bando) =====
TD.registerEnemy({ id: 'lemming', faction: 'roedores', name: 'Lemming', plural: 'Lemmings', look: 'lemming',
  desc: 'Baja del norte con nieve en el lomo. Al pisar el calor de un brasero encendido se sacude y lo apaga ocho segundos. Lo hace una sola vez.',
  hp: 110, speed: 1.3, armor: 1, reward: 8, lives: 1, radius: 0.28,
  douses: { time: 8 } });

TD.registerEnemy({ id: 'montes', faction: 'gatos', name: 'Montés', plural: 'Monteses', look: 'montes', article: 'un',
  desc: 'Gato de los montes con nieve en el lomo. Al pisar el calor de una fogata encendida se sacude y la apaga ocho segundos. Lo hace una sola vez.',
  hp: 110, speed: 1.3, armor: 1, reward: 8, lives: 1, radius: 0.32,
  douses: { time: 8 } });

// ===== js/levels/05-rio-helado.js =====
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

// ===== js/levels/15-acequia-helada.js =====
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
```

## Anexo B. Mapas

### 05-rio-helado (gatos)

```
TT....T......T..TT
S####.............
....#.............
..H.#.............
....#####.........
~~~~~~~~#~~~~~~~~~
S###############~~
~~~~~~~~~~~~~~~#~~
..H.E#######...#..
...........#...#.H
...........#####..
TT....T.......T.TT
```

Largo de los caminos (casillas): 37, 32

### 15-acequia-helada (roedores)

```
TT.....~S~......TT
.......~#~........
S###..H~#~........
...#...~#~........
.H.######~........
.......~#~.#####..
.......~#~.#...#..
.......~#~.#...#.H
.......~####...#..
.......~~~.....#..
......E#########..
TT.....~~~.....TTT
```

Largo de los caminos (casillas): 32, 38

## Anexo C. Ajuste y método

Método. `docs/cap5/prototipo.js` hace lo siguiente sin modificar el repositorio:
- Carga el motor real en el HEAD e3857f5. `map.js` se evalúa con una sola línea cambiada (KNOWN_CHARS con H) y se extiende con subclases de GameMap, Tower, Enemy y Game y con envoltorios de registry: exactamente los cambios de la especificación.
- Juega con el bot de tools/simulate.js extendido:
  - una casilla fría vale cobertura × conservado^1,5;
  - pasos `fire` y `upF`;
  - un fuego cuyo calor toca el camino vale ×0,25 cuando ya vio nieve en la oleada en curso o en la vista previa.
- Semilla = s × 7919 + order. Marcas: ✓N = ganó con N vidas; ✗oN = perdió en la oleada N.
- El resultado completo está en resultados.txt, en la misma carpeta. Se corrió dos veces y salió idéntico.

EQUIVALENCIA. En el capítulo 4, el motor parcheado contra tools/simulate.js sin tocar, en las 4 estrategias y los 2 bandos, da IGUAL: los niveles sin frío no cambian.

RESULTADOS CON 10 SEMILLAS (vidas promedio)
- Cap. 4 · El Patio de Carga: equilibrada 10/10 y 9,0 (ingreso 3.016, sobran 431); agresiva 0/10 (o7-o8); soloBasicas 0/10 (o12); perezosa 0/10 (o2).
- Cap. 5 · El Río Helado (gatos):
  - equilibrada con apoyo: 10/10 y 7,9 [9 9 9 8 7 7 9 7 7 7]; 3 fuegos, 99 % al calor, 3,0 apagones; ingreso 3.745, sobran 705;
  - agresiva 0/10 (o7); soloBasicas 0/10 (o8); perezosa 0/10 (o2);
  - equilibrada SIN apoyo: 0/10 (o4-o6), con 41 % al calor y fugas desde la oleada 2.
- Cap. 4 · El Silo: equilibrada 10/10 y 8,3 (ingreso 2.993, sobran 412); agresiva 0/10 (o8); soloBasicas 0/10 (o12); perezosa 0/10 (o2).
- Cap. 5 · La Acequia Helada (roedores):
  - equilibrada con apoyo: 10/10 y 7,4 [7 7 7 9 7 7 9 7 9 5]; 94 % al calor, 5,7 apagones; ingreso 3.776, sobran 720;
  - agresiva 0/10 (o7); soloBasicas 0/10 (o5); perezosa 0/10 (o2);
  - equilibrada SIN apoyo: 0/10 (o4-o6).

CON 3 SEMILLAS (`node cap5.js --seeds 3 --rapido`)
- Río: equilibrada 3/3 y 9,0; agresiva, soloBasicas, perezosa y SIN apoyo 0/3 (o7, o8, o2 y o5).
- Acequia: equilibrada 3/3 y 7,0; agresiva, soloBasicas, perezosa y SIN apoyo 0/3 (o7, o5, o2 y o4-o6).
- Capítulo 4 con 3 semillas: 9,0 y 9,0.

Conclusiones:
- El calor decide: sin la unidad de apoyo se pierde siempre, a mitad del nivel.
- Con calor se gana siempre.
- Es más duro que el capítulo 4: −1,1 y −0,9 vidas para la equilibrada. La agresiva cae antes (o7 contra o8) y soloBasicas mucho antes (o8 y o5 contra o12).

ANÁLISIS CON 10 SEMILLAS (río / acequia)
- Nieve:
  - sin nieve: 8,7 / 8,6 (la nieve cuesta 0,8 / 1,2 vidas);
  - fuego siempre pegado al camino: 6,3 / 6,4, con 6,3 / 10,2 apagones;
  - prudente (su calor nunca toca el camino): 10/10, 8,6 / 7,5;
  - atenta (el primer fuego apagado pasa a brasa viva, con las dos mejoras juntas entre oleadas): 10/10, 7,9 / 5,0.
- Hielo: no construible da 7,8 / 6,7 (9/10). Neutral o un poco útil; ya no es una trampa.
- Quién se sienta junto al fuego:
  - colocar sin mirar el calor: 0/10 / 0/10;
  - en la equilibrada, las que más quedan frías: Bombardero 20 % y Puercoespín 16 % en la acequia; Zarpas 7 % y Lanzasardinas 4 % en el río. El Lince y el Jerbo, 0 %.
- Gasto:
  - gastadora (plan 17 pasos más largo, sobran ~80): 7,9 / 7,4, contra 9,0 / 8,3 del cap. 4 con el mismo plan;
  - el dinero sobrante no esconde facilidad;
  - el ingreso es ~750 mayor que en el cap. 4, lo que cuestan los fuegos y sus mejoras.
- Vidas que se arrastran:
  - llega con 6: 10/10 (4,9) / 10/10 (4,4);
  - con 4: 10/10 (2,9) / 9/10 (2,4);
  - con 3: 10/10 (1,9) / 9/10 (1,5);
  - cap. 4: 10/10 en todos (P1 daba 5/10 llegando con 4).
- Sensibilidad:
  - vida ×1,25: 9,0 / 9,0; ×1,45: 8/10 (2,6) / 8/10 (4,7);
  - frío 0,8 s: 7,9 / 7,4, y SIN apoyo 0/10 / 0/10;
  - frío 1,2 s: 8,6 / 8/10 (4,8), y SIN apoyo 0/10 / 0/10. No es monótono por las decisiones del bot.
- Regla de P1 («a la mitad», mismas oleadas): 6,8 / 3/10 (1,5). La demora fija es más justa con los lentos y con el control.

ROBUSTEZ: otras heurísticas del bot, equilibrada con apoyo (río / acequia)
- coldPow 2: 7,9 / 6,7.
- risk 0,5: 7,9 / 7,4; risk 1: 7,9 / 6,7.
- emberBonus 0 / 80: sin cambios.
- upMin 40: 7,9 / 7,4; upMin 0: 4,2 / 7,4.
- wFree 1,5: 4,2 / 7,2; wFree 0,5: 7/10 (3,5) / 7,6.
- coldPow 1 (valora una casilla fría solo por la cadencia que conserva): 4/10 (0,4) / 6/10 (4,2).
- Lectura: la acequia es estable. El río depende de dónde se ponen los fuegos, pero gana 10/10 en 8 de 10 variantes. Subvalorar el frío se paga caro, y por eso la capa de casillas naranjas y azules es obligatoria.

CÓMO SE LLEGÓ. Cada paso, con lo que se midió:
1. Con los mapas de P1, la demora fija y el bot de P1, la equilibrada ganaba con ~6 vidas, pero el hielo era una trampa: sin hielo, 9,0.
2. Con un bot que valora mejor el frío (conservado^1,5), desapareció la trampa y quedó claro que las oleadas eran blandas.
3. Bolsillos de 3 de ancho con corazón seguro y la Acequia alargada para igualar caminos (32/38 contra 32/37).
4. Regla de la nieve por radio de calor.
5. Mejoras de fuego solo si abrigan unidades frías: el bot de P1 gastaba ~2 vidas en mejoras inútiles.
6. Enemigos ×0,85 (398) y vida ×1,35, para que la economía no flote.
7. Tope de 5 portadores de nieve por oleada (el resto, infantería), que ablandó el precipicio: vida ×1,45 pasó de 2/10 a 8/10.
8. Brasa viva a +50.

Parámetros finales:
- cold { delay 0,5 → 1 en la oleada 3, fireRadius 1,5, ice true }.
- Fogonera y Atizadora: 60 / +45 / +50; radios 1,5 / 2,25 / 2,9; brasa viva en el nivel 3.
- Lemming y montés: 110 de vida, 1,3 casillas/s, armadura 1, premio 8, douses { time 8 }, como mucho 5 por oleada.
- hpMult 1,35; 330 iniciales; 12 oleadas; 398 enemigos; cuenta regresiva 25 s.
