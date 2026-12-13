/* ============================================================================
 *  PLANTILLA DE NIVEL · Nueve Vidas
 *  Copia este archivo como js/levels/NN-nombre.js, edítalo y agrégalo en
 *  index.html con <script src="js/levels/NN-nombre.js"></script>.
 *  (Este archivo NO se carga en el juego; es solo una guía.)
 * ============================================================================
 *
 *  MAPA (map): un string por fila, todas del mismo largo. Cada carácter es una casilla:
 *    .  suelo del tema (pasto, trigo, piedra, tejas) → se puede construir
 *    :  hormigón     → se puede construir (ruinas humanas)
 *    #  camino       → por aquí avanzan los enemigos
 *    S  entrada      → de aquí salen los enemigos (puede haber varias)
 *    E  base         → lo que defiendes: Despensa o Granero (solo una)
 *    ~  agua         → bloqueado. En un nivel con frío y hielo (cold.ice) está helada: se construye
 *                      encima, pero ahí no prende ningún fuego
 *    T  bloque del tema (árbol, tubería, chimenea, cajas, sacos) → bloqueado
 *    R  escombros    → bloqueado
 *    C  auto oxidado → bloqueado
 *    L  farol o antena → bloqueado; en los temas de noche da luz
 *    H  hoguera      → bloqueada; da luz, y calor en los niveles con frío
 *  Alrededor del mapa el juego pinta solo un margen decorativo con el escenario del tema.
 *  El camino se calcula solo: desde cada S hasta la E siguiendo las casillas #.
 *  Las S se numeran en orden de lectura (arriba→abajo, izquierda→derecha): la
 *  primera es el camino 0, la segunda el 1, etc. Eso es lo que usa el 5º
 *  parámetro de TD.g(...) para decidir por dónde entra cada grupo.
 *
 *  OLEADAS (waves): una lista; cada oleada es una lista de grupos o un objeto
 *  { text: 'mensaje al empezar', groups: [...] }. En un nivel con frío la oleada también puede
 *  cambiarlo: { cold: 1, text: '...', groups: [...] } lo deja en un segundo desde esa oleada (0 deshiela).
 *  TD.g(roedor, cantidad, segundosEntreCadaUno, retrasoInicial = 0, camino = 0)
 *  Enemigos (ver js/data/enemies.js):
 *    en niveles de gatos atacan roedores: raton, rata, ardilla, topo, capibara, listada (ladrona), lemming, reyrata
 *    en niveles de roedores atacan gatos: callejero, cazador, siames, sombra, peludo, ratero (ladrón), montes, reinalince
 *    Los ladrones no gastan oportunidades: roban 30 y vuelven por donde entraron.
 *    Lemming y montés traen nieve: apagan ocho segundos el primer fuego de apoyo cuyo calor pisan.
 *    Como mucho cinco por oleada, y delante de los rápidos.
 *
 *  UNIDADES (towers): ids de las unidades que se pueden comprar en este nivel (ver js/data/towers.js).
 *    gatos: vigia, zarpas, maullador, lanzasardinas, lince, fogonera
 *    roedores: hondera, puas, silbadora, bombardero, jerbo, atizadora
 *    fogonera y atizadora no atacan: dan calor. Solo tienen sentido en un nivel con frío.
 *
 *  VIDAS: no se definen por nivel. Son las nueve del personaje y se arrastran de
 *  nivel en nivel; cada enemigo que llega a la base gasta una (ver js/data/factions.js).
 *
 *  OPCIONALES que esta plantilla no usa:
 *    hpMult: 1.2      multiplica la vida de todos los enemigos del nivel
 *    waveBonus: 12    base del bono por oleada enviada (se le suman 4 por número de oleada)
 *    cold: { delay: 0.5, fireRadius: 1.5, ice: true }
 *                     el nivel tiene frío. delay: segundos que se le suman a cada ataque de una unidad
 *                     que está lejos del fuego. fireRadius: casillas que abriga cada hoguera H (1.5 son
 *                     las ocho de alrededor). ice: el agua ~ está helada y se construye encima.
 *                     Sin este campo no hay frío y H solo da luz. Con frío conviene ofrecer la unidad de
 *                     calor del bando en towers y sembrar alguna H junto a las entradas.
 *    watchers: [{ look: 'mastin', wave: 3, x: 0.3, flip: true }]
 *                     perros que miran desde el borde de arriba a partir de esa oleada; no atacan ni
 *                     se pueden tocar (x: de 0 a 1 a lo ancho; looks: mastin, pastor, galgo, lobero,
 *                     guardiana). En los temas nevados llevan nieve encima.
 *    landmark: { kind: 'molino', x: 0.46 }
 *                     el Molino en el borde de arriba (x: de 0 a 1 a lo ancho). Su rueda gira más
 *                     despacio cuanto más frío hace y se traba un momento cuando se pierde una oportunidad.
 *    deaths: ['Relato de dos frases.', '...']
 *                     relatos de vida perdida propios del nivel. Se cuentan en orden, uno por
 *                     oportunidad, antes que los del bando; la octava y la novena conservan los suyos.
 *                     Mismas reglas que en TRAMA.md: dos frases, una consecuencia pequeña y sin género.
 */
TD.registerLevel({
  id: 'mi-nivel',                 // único, sin espacios
  faction: 'gatos',               // quién defiende: 'gatos' (atacan roedores) o 'roedores' (atacan gatos)
  order: 99,                      // posición en la campaña de esa facción (opcional)
  name: 'Mi nivel',
  subtitle: 'Capítulo X',
  difficulty: 2,                  // 1 a 5 patitas en la ficha; también endurece al eco (vida ×1 con una, ×2,8 con cinco)
  theme: 'jardin',                // jardin | autopista | despensa | campo | alcantarilla | tejado | patio | silo | nevada | helada | invierno
  intro: 'Texto que se muestra antes de empezar. Cuenta la historia del lugar.',
  outro: 'Texto opcional que se muestra al ganar. Dos o tres frases que siembren una pista.',
  startCans: 150,                 // latas iniciales
  countdown: 25,                  // segundos entre oleadas (se puede adelantar)
  towers: ['vigia', 'zarpas', 'maullador'],
  map: [
    'TT............TT',
    'S#########.....T',
    '.........#......',
    '.........#......',
    '....######......',
    '....#...........',
    '....###########E',
    'TT............TT',
  ],
  waves: [
    [TD.g('raton', 6, 1.2)],
    [TD.g('raton', 10, 0.9), TD.g('rata', 2, 2.0, 5)],
    { text: '¡Capibara a la vista!', groups: [TD.g('capibara', 1), TD.g('raton', 12, 0.6, 2)] },
  ],
});
