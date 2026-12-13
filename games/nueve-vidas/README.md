# Nueve Vidas

Tower defense de gatos y roedores en una tierra que evolucionó sin humanos. Pixel art de alta
densidad con iluminación en alta resolución (estilo HD-2D), sin una sola imagen: todo el arte y
todo el sonido se generan por código.

**Jugar:** abre `index.html` en un navegador moderno. No necesita instalación, servidor ni
dependencias. Si prefieres servirlo:

```bash
cd games/nueve-vidas
python3 -m http.server 8080     # o: npx serve .
# → http://localhost:8080
```

Documentos: la historia completa está en [TRAMA.md](TRAMA.md) y el diseño del juego en
[DISEÑO.md](DISEÑO.md).

## La regla que lo cambia todo: la Rueda

- Eres **un personaje**, no un ejército. Un gato tiene **nueve vidas**; un roedor, **nueve escapes milagrosos**.
- Cada enemigo que llega a tu base (la Despensa o el Granero) gasta una. **No se recuperan entre niveles.**
- Cada una tiene su relato en pantalla y queda escrita en la **Crónica**.
- Cuando pierdes la novena, **el otro bando gana la guerra y la Rueda gira**: despiertas como un personaje nuevo del bando contrario, con nueve oportunidades y su propia campaña.
- El progreso de cada bando se conserva aunque la Rueda gire.
- Si ya viviste en el otro bando, tu vida anterior vuelve como **eco**: un enemigo con tu antiguo nombre, una vez por nivel.
- Al ganar todos los niveles de tu bando puedes seguir o **dejar que la Rueda gire** por voluntad propia.

## Cómo se juega

1. Elige una unidad en la tienda (o pulsa `1`-`6`) y toca una casilla libre junto al camino.
2. Pulsa **Iniciar oleada**. Entre oleadas hay una cuenta regresiva; enviar la siguiente antes de tiempo da un bono.
3. Selecciona una unidad en el mapa para **mejorarla** (dos veces), **venderla** (70 %) o cambiar a quién apunta.
4. Cada bando tiene cinco unidades con los mismos roles: tirador, cuerpo a cuerpo (detecta ocultos, rompe armaduras), control (frena en área), daño en área y francotirador (ignora armadura).
5. Desde el capítulo 4 hay **ladrones**: no gastan oportunidades; roban 30 latas o semillas y vuelven por donde entraron. Si caen antes de salir, lo robado vuelve.
6. Desde el capítulo 5 hace **frío**: lejos del fuego, tus unidades tardan hasta un segundo más entre ataque y ataque. Dan calor las hogueras del mapa y la sexta unidad (la Fogonera o la Atizadora), que no ataca. Al colocar, las casillas al calor se ven naranjas y las frías, azules. Sobre el agua helada se construye, pero no prende fuego. Lemmings y monteses traen nieve y apagan ocho segundos el primer fuego cuyo calor pisan; al rojo vivo (nivel 3), ya no.

| Tecla | Acción |
|---|---|
| `1`-`6` | elegir unidad |
| clic | colocar / seleccionar |
| clic derecho, `Esc` | cancelar / quitar selección |
| `Espacio` | enviar la siguiente oleada |
| `P`, `Esc` | pausa |
| `U` / `X` | mejorar / vender la unidad seleccionada |
| `+` / `-` | velocidad ×1 ×2 ×3 |
| `M` | sonido |

En pantalla táctil, el primer toque muestra el alcance y el segundo coloca; en un teléfono se
juega en horizontal. El progreso se guarda en el navegador (`localStorage`) y, cuando el juego corre
como artefacto de claude.ai, también en la nube: la partida sigue al jugador del teléfono a la
computadora. En el menú de pausa se eligen la calidad de los efectos visuales (si el equipo va
lento, baja sola), el sonido, la música y la sacudida de los golpes.

## Estructura

```
games/nueve-vidas/
├── index.html              página única; aquí se listan los <script> de los niveles
├── privacidad.html         política de privacidad (página suelta; la piden las tiendas)
├── css/
│   ├── style.css           la partida: tablero, HUD, tienda y panel de unidad
│   └── menus.css           los menús «de retablo»: hojas de pergamino, tablones y marcos de píxel
├── js/
│   ├── util.js             utilidades y TD.TILE (tamaño lógico de casilla)
│   ├── nativo.js           puente con la app de las tiendas (Capacitor); en el navegador no hace nada
│   ├── registry.js         TD.registerLevel / registerTower / registerEnemy / registerFaction, TD.g();
│   │                       valida el contenido al cargarlo
│   ├── data/
│   │   ├── factions.js     los dos bandos, nombres, aspectos y textos de la historia
│   │   ├── enemies.js      bestiario (roedores y gatos, ladrones, ecos, jefes)
│   │   └── towers.js       unidades defensoras de cada bando (cinco de ataque y una de calor)
│   ├── levels/             un archivo por nivel (+ _plantilla.js comentada)
│   ├── map.js              parsea el mapa ASCII y calcula los caminos (BFS desde cada S hasta la E)
│   ├── entities.js         Enemy, Tower, Projectile
│   ├── game.js             reglas: oleadas, economía, vidas, robos, ecos, frío y calor (sin DOM)
│   ├── campaign.js         personaje, Rueda, vidas pasadas, progreso y Crónica (localStorage)
│   ├── pixel.js            motor de pixel art: rampas de color, formas sombreadas, contorno, ruido
│   ├── sprites.js          especies (sentadas y caminando), asientos, proyectiles y escenario
│   ├── poses.js            las unidades en el tablero: postura, equipo y mejoras que se ven
│   ├── walkers.js          los enemigos en marcha con su equipo (receta `art` de cada enemigo)
│   ├── terrain.js          temas visuales y pintor de terreno píxel a píxel, con margen decorativo
│   ├── art.js              retratos de sprites para la interfaz
│   ├── render.js           renderizador HD-2D: sombras, luz, brillos, partículas, desenfoque
│   ├── anim.js             animación de combate: anticipación, salto, estampón, retroceso, sacudida
│   ├── audio.js            efectos sintetizados con WebAudio
│   ├── music.js            música procedural: un estilo por bando y capas que suben con la oleada
│   ├── font.js             la letra de píxel de los rótulos: se arma como fuente al arrancar
│   ├── menu-art.js         arte de los menús: texturas, marcos, iconos, el logotipo y el plano de cada nivel
│   ├── menu-scenes.js      telones vivos de los menús: el diorama del título y la Rueda
│   ├── ui.js               pantallas, HUD, tienda, panel de unidad
│   ├── nube.js             partida en la nube; solo hace algo dentro de claude.ai
│   └── main.js             arranque y validación del contenido
└── tools/
    ├── sprites.html        hoja con todos los sprites ampliados, para revisar el arte
    ├── unidades.html       cada unidad en sus tres niveles y en sus cuadros de ataque
    ├── pruebas.js          pruebas del motor (Node, sin navegador)
    ├── simulate.js         simulador de balance (Node, sin navegador)
    ├── smoke.mjs           prueba de humo con Chromium (Playwright)
    ├── galeria.mjs         capturas de la hoja de sprites y de cada nivel a mitad de una oleada
    ├── combate.mjs         fotos de los cuadros de un ataque, para revisar la animación
    ├── menus.mjs           fotografía y revisa cada menú en escritorio y en teléfono
    ├── artefacto.mjs       arma la página que se publica como artefacto de claude.ai
    ├── prueba-nativo.mjs   prueba del puente con la app, con un Capacitor de mentira
    ├── icono.mjs           ícono y pantalla de inicio de la app, dibujados con el arte del juego
    ├── capturas-tienda.mjs capturas para las fichas de App Store y Google Play
    └── png.mjs             PNG a mano (sin canal alfa) para las dos anteriores
```

El motor (`map.js`, `entities.js`, `game.js`, `campaign.js`, `registry.js`, `data/` y `levels/`) no
toca el DOM: emite eventos que la interfaz y el sonido interpretan, y por eso corre igual en Node.

## Agregar un nivel

1. Copia `js/levels/_plantilla.js` como `js/levels/NN-mi-nivel.js` (los números solo ordenan los archivos).
2. Edita `id`, `faction` (`'gatos'` o `'roedores'`), `name`, `difficulty`, `theme`, `intro`, `outro`, `startCans`, `towers`, el **mapa** y las **oleadas**. `difficulty` va de 1 a 5: son las patitas de la ficha y también cuánto aguanta el eco (su vida va de ×1 a ×2,8).
3. Agrega la línea `<script src="js/levels/NN-mi-nivel.js"></script>` en `index.html`, junto a los demás niveles.
4. Abre el juego. Si el nivel tiene un error (filas de distinto largo, sin `E`, camino cortado, un enemigo que no existe…) lo verás en pantalla con el motivo.

El mapa es un dibujo: un string por fila, todas del mismo largo.

| Carácter | Casilla |
|---|---|
| `.` | suelo del tema: pasto, trigo, piedra, tejas (se puede construir) |
| `:` | hormigón de los Bípedos (se puede construir) |
| `#` | camino |
| `S` | entrada de los enemigos (puede haber varias) |
| `E` | tu base: la Despensa o el Granero (solo una) |
| `~` | agua (bloqueado); en un nivel con frío y hielo, se construye encima, pero no prende fuego |
| `T` | bloque del tema: árbol, tubería, chimenea, cajas, sacos (bloqueado) |
| `R` | escombros (bloqueado) |
| `C` | auto oxidado (bloqueado) |
| `L` | farol o antena; de noche da luz (bloqueado) |
| `H` | hoguera: bloqueada; da luz, y calor en los niveles con frío |

El camino se calcula solo: desde cada `S` hasta la `E` siguiendo las casillas `#`. Las `S` se
numeran en orden de lectura (de arriba abajo, de izquierda a derecha) y ese es el índice de camino
que usa el quinto parámetro de `TD.g(...)`. Alrededor del mapa el juego pinta un margen decorativo
con el escenario del tema; no hay que dibujarlo.

Las oleadas son una lista. Cada oleada es una lista de grupos, o `{ text: '...', groups: [...] }`
si quieres mostrar un mensaje al empezar:

```js
TD.g(enemigo, cantidad, segundosEntreCadaUno, retrasoInicial = 0, camino = 0)

waves: [
  [TD.g('raton', 6, 1.4)],
  { text: '¡Capibara!', groups: [TD.g('capibara', 1), TD.g('raton', 12, 0.6, 2)] },
  [TD.g('rata', 8, 1.2, 0, 0), TD.g('ardilla', 8, 0.7, 2, 1)],   // dos caminos
]
```

Temas disponibles (cualquier nivel puede usar cualquiera):

| Tema | Ambiente |
|---|---|
| `jardin` | pasto y sendero de tierra, mañana |
| `autopista` | asfalto con líneas, atardecer dorado |
| `despensa` | tienda invadida por el musgo, penumbra con rayos de luz |
| `campo` | trigal, mediodía |
| `alcantarilla` | ladrillo y agua turbia, a oscuras con faroles |
| `tejado` | tejas y canaletas, anochecer |
| `patio` | hormigón y asfalto, noche con lluvia |
| `silo` | grano y tablones, interior de luz cálida |
| `nevada` | noche nevada con el río hecho hielo; los faroles están muertos y solo alumbra el fuego |
| `helada` | rastrojo con escarcha y acequia helada, madrugada rosada |
| `invierno` | nieve, sendero pisado y agua congelada, de día; el escenario amanece nevado |

`invierno` espera al capítulo 6: ya funciona, pero ningún nivel lo usa todavía.

### El frío

Un nivel tiene frío si lleva el campo `cold`:

```js
cold: { delay: 0.5, fireRadius: 1.5, ice: true },
```

- `delay`: segundos que se le suman a cada ataque de una unidad que está lejos del fuego. Una
  oleada puede cambiarlo con su propio `cold` (`{ cold: 1, text: '...', groups: [...] }`); con
  `cold: 0` deshiela.
- `fireRadius`: hasta cuántas casillas abriga cada hoguera `H` del mapa (1,5 son las ocho de
  alrededor).
- `ice`: el agua `~` está helada y se puede construir encima, salvo las unidades de calor.

También abrigan las unidades de calor (`attack: 'heat'`), dentro de su alcance. Los enemigos con
`douses` apagan durante un rato el primer fuego cuyo calor pisan. Sin `cold`, nada de esto existe
y el nivel se juega como siempre.

Otros campos opcionales que usan los niveles de invierno: `watchers` sienta perros a mirar desde
el borde de arriba a partir de una oleada (no atacan), `landmark: { kind: 'molino', x: 0.46 }`
pone el Molino en ese borde, con una rueda que gira más despacio cuanto más frío hace, y `deaths`
agrega relatos de vida perdida propios del nivel, que se cuentan antes que los del bando. La
plantilla los explica todos.

Para probar un nivel directamente: `index.html?nivel=mi-nivel`. Con `index.html?dev` se
desbloquean todos los niveles y aparece un botón para cambiar de bando.

## Agregar unidades, enemigos, arte o historia

- **Enemigos**: `js/data/enemies.js`. Campos documentados en el encabezado. `hide` lo oculta por
  ratos; `summon` invoca refuerzos; `steals` lo vuelve ladrón; `douses` le pone nieve en el lomo
  para apagar un fuego; `boss` y `lastWords` hacen un jefe.
  `art` dice cómo va vestido (casco, pica, bufanda, saco...): las piezas se dibujan en
  `js/walkers.js` y se revisan en la sección «Enemigos con su equipo» de `tools/sprites.html`.
- **Unidades**: `js/data/towers.js`. Cuatro tipos de ataque (`projectile`, `lob`, `melee`, `pulse`)
  y uno que no ataca (`heat`: da calor en su alcance), tres niveles de mejora y un `role`. La receta `art` dice cómo se ve en el tablero: la postura
  (`pose`), el equipo (`gear`: honda, garras, megáfono, catapulta, cerbatana…) y los adornos que
  aparecen con las mejoras (bufanda, casco, gafas, capa). La dibuja `js/poses.js`; abre
  `tools/unidades.html` para ver cada unidad en sus tres niveles y en sus cuadros de ataque.
- **Aspecto**: `js/sprites.js` → `SPECIES`. Cada especie es una lista de colores y rasgos, y se
  dibuja sola en las dos poses. Abre `tools/sprites.html` para verla ampliada mientras la ajustas.
- **Tema visual**: `js/terrain.js` → `THEMES`. Paleta, textura del suelo y del camino, escenario
  del margen y ambiente de luz (`mood`): color ambiente, sol, sombras, rayos, partículas. Con
  `music` el tema elige su propia música en vez de la del bando.
- **Música**: `js/music.js` → `STYLES`. Cada estilo es una tonalidad, una progresión, un tempo y
  unos instrumentos; las nueve notas de la Rueda suenan en todos.
- **Historia**: `js/data/factions.js` (relatos de cada vida, la novena, el despertar, los ecos) y
  el campo `outro` de cada nivel. Las reglas de tono están en [TRAMA.md](TRAMA.md). El personaje
  nace concordando con su nombre: los nombres que se leen con un género van en `nameGender` y cada
  aspecto puede traer la forma para ese género (`f` o `m`), así «Frida» es una gata y «Romeo», un
  gato. Los relatos, en cambio, no le ponen género a quien juega.

El registro (`js/registry.js`) revisa todo esto al cargar y explica en pantalla lo que rompería la
partida: un enemigo sin vida, un `hide` sin tiempos, un `slow` escrito como porcentaje, una
`difficulty` fuera de rango, un `cold.delay` negativo, una unidad de calor sin alcance.

## Los menús

Los menús tienen su propio estilo, «de retablo»: cada pantalla es una hoja de pergamino clavada
sobre un telón vivo (el diorama del bando en el título, la Rueda girando al morir y al nacer), con
tablones de nogal para los rótulos y la misma letra de píxel en todos los títulos. Nada de eso son
imágenes guardadas: `js/menu-art.js` lo dibuja al arrancar con el motor de pixel art del juego y lo
deja en variables de CSS (`--px-*`) que `css/menus.css` usa como texturas, marcos de nueve partes
e iconos (`.pxi`).

- **Una pantalla nueva** se abre con `ui.setScreen(nombre, html, escena)`. Si el contenido puede
  crecer, va en dos partes: `.cuerpo` (lo que se desliza; se difumina abajo cuando hay más) y
  `.pie` (los botones, siempre a la vista). Así ningún botón queda tapado en un teléfono.
- **Rótulos largos**: `lbl('Cómo se juega', 'Ayuda')` escribe las dos versiones y el CSS muestra
  la corta en teléfonos angostos.
- **El mapa de niveles** dibuja el plano real de cada nivel (`TD.menuArt.routeMap`): su camino,
  su agua y su base, con la paleta del tema. Un nivel nuevo aparece solo. En teléfono las
  estaciones van en fila y el tamaño se mide: si no caben ni en el más chico, la fila se desliza.
- **Iconos**: los de los menús son de píxel (`PIX` en `ui.js`); el HUD y la tienda conservan los
  suyos (`ICONS`), que se leen mejor en chico sobre el tablero.
- **Menos movimiento**: si el sistema lo pide, los telones se quedan quietos y no hay animaciones.

Después de tocar un menú, corre `node tools/menus.mjs ./capturas` y mira las fotos.

## Herramientas

```bash
node tools/pruebas.js             # pruebas del motor: frenos, registro, ecos, guardados, personaje, frío
node tools/simulate.js            # juega todos los niveles con un bot y resume victorias, vidas y robos
node tools/simulate.js 4 --seeds 5
node tools/simulate.js --list     # solo valida los niveles
node tools/simulate.js 5 --seeds 10 --vidas   # además, la marca de cada semilla (✓7, ✗o5)
node tools/smoke.mjs ./capturas   # recorre el juego en Chromium y guarda capturas
node tools/galeria.mjs ./capturas                    # la hoja de sprites y todos los niveles
node tools/galeria.mjs ./capturas patio-de-carga:7   # un nivel, en la oleada 7
node tools/combate.mjs ./capturas silo 6             # los cuadros de cada ataque, ampliados
node tools/menus.mjs ./capturas                      # todos los menús, en escritorio y en dos teléfonos
SIZES="800x360@2t,820x1180@2t" node tools/menus.mjs ./capturas mapa   # más tamaños; solo las pantallas del mapa
node tools/artefacto.mjs ./salida/nueve-vidas.html   # la página para publicar en claude.ai
node tools/prueba-nativo.mjs      # comprueba el puente con la app: guardado, botón Atrás, pausa, audio
node tools/icono.mjs              # redibuja el ícono y la pantalla de inicio en ../nueve-vidas-app/resources
node tools/capturas-tienda.mjs ../nueve-vidas-app/capturas   # capturas en los tamaños que piden las tiendas
```

`pruebas.js`, `simulate.js` y `artefacto.mjs` solo necesitan Node. `smoke.mjs`, `galeria.mjs`,
`combate.mjs` y `menus.mjs` abren el juego en Chromium y requieren Playwright (`npm i -g playwright`).

- **Pruebas**: una línea por comprobación y código de salida 0 si pasan todas. Cada una vigila un
  defecto que ya ocurrió; si arreglas otro en el motor, deja ahí su prueba.
- **Simulador**: la forma rápida de ver si un nivel nuevo es imposible o trivial antes de jugarlo.
  La estrategia `perezosa` (tres unidades) debería perder y la `equilibrada` debería ganar. En los
  niveles con frío el bot compra fuegos y sienta a los suyos al calor, y hay una fila más, la
  equilibrada sin apoyo, que debería perder: si gana, el frío no pesa.
- **Prueba de humo**: coloca unidades con clics de verdad, hace girar la Rueda y gana un nivel.
  Falla si la página da un error de consola, si una unidad no queda donde se pidió o si no llega
  a la victoria.
- **Menús**: arma una campaña de ejemplo (tres vidas, una guerra ganada, la Crónica llena) y
  fotografía cada pantalla en escritorio, en un teléfono de 852×393 y en el más chico que se
  atiende, 568×320. Avisa con «¡OJO!» si algo se sale de la pantalla, si un botón queda chico
  para el dedo o si una letra baja de tamaño, y sale con error si hubo avisos o errores de consola.
- **Galería y combate**: para mirar el arte como lo ve el jugador. `tools/sprites.html` y
  `tools/unidades.html` se abren directamente en el navegador.

## Publicar

Es un sitio estático. Con GitHub Pages activado sobre la rama principal queda en
`https://<usuario>.github.io/<repo>/games/nueve-vidas/`.

También se publica como artefacto de claude.ai: `node tools/artefacto.mjs <salida.html>` escribe
la página (claude.ai pone el esqueleto) e imprime la lista de archivos `.css` y `.js` que van a su
lado. Ahí el juego guarda la partida en la nube, en un documento privado de cada jugador.

Para App Store y Google Play el mismo juego se empaqueta con Capacitor desde la carpeta hermana:
los pasos, de cero a la tienda, están en [../nueve-vidas-app/README.md](../nueve-vidas-app/README.md).
Dentro de la app, `js/nativo.js` guarda una copia de la partida en el almacenamiento nativo, atiende
el botón Atrás de Android y pausa el juego cuando la app pierde el foco; en el navegador no hace nada.
