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
 *    ~  agua         → bloqueado
 *    T  bloque del tema (árbol, tubería, chimenea, cajas, sacos) → bloqueado
 *    R  escombros    → bloqueado
 *    C  auto oxidado → bloqueado
 *    L  farol o antena → bloqueado; en los temas de noche da luz
 *  Alrededor del mapa el juego pinta solo un margen decorativo con el escenario del tema.
 *  El camino se calcula solo: desde cada S hasta la E siguiendo las casillas #.
 *  Las S se numeran en orden de lectura (arriba→abajo, izquierda→derecha): la
 *  primera es el camino 0, la segunda el 1, etc. Eso es lo que usa el 5º
 *  parámetro de TD.g(...) para decidir por dónde entra cada grupo.
 *
 *  OLEADAS (waves): una lista; cada oleada es una lista de grupos o un objeto
 *  { text: 'mensaje al empezar', groups: [...] }.
 *  TD.g(roedor, cantidad, segundosEntreCadaUno, retrasoInicial = 0, camino = 0)
 *  Enemigos (ver js/data/enemies.js):
 *    en niveles de gatos atacan roedores: raton, rata, ardilla, topo, capibara, listada (ladrona), reyrata
 *    en niveles de roedores atacan gatos: callejero, cazador, siames, sombra, peludo, ratero (ladrón), reinalince
 *    Los ladrones no gastan oportunidades: roban 30 y vuelven por donde entraron.
 *
 *  UNIDADES (towers): ids de las unidades que se pueden comprar en este nivel (ver js/data/towers.js).
 *    gatos: vigia, zarpas, maullador, lanzasardinas, lince
 *    roedores: hondera, puas, silbadora, bombardero, jerbo
 *
 *  VIDAS: no se definen por nivel. Son las nueve del personaje y se arrastran de
 *  nivel en nivel; cada enemigo que llega a la base gasta una (ver js/data/factions.js).
 *
 *  OPCIONALES que esta plantilla no usa:
 *    hpMult: 1.2      multiplica la vida de todos los enemigos del nivel
 *    waveBonus: 12    base del bono por oleada enviada (se le suman 4 por número de oleada)
 *    watchers: [{ look: 'mastin', wave: 3, x: 0.3, flip: true }]
 *                     perros que miran desde el borde de arriba a partir de esa oleada; no atacan ni
 *                     se pueden tocar (x: de 0 a 1 a lo ancho; looks: mastin, pastor, galgo, lobero,
 *                     guardiana). Es la siembra del capítulo 5: todavía ningún nivel los usa.
 */
TD.registerLevel({
  id: 'mi-nivel',                 // único, sin espacios
  faction: 'gatos',               // quién defiende: 'gatos' (atacan roedores) o 'roedores' (atacan gatos)
  order: 99,                      // posición en la campaña de esa facción (opcional)
  name: 'Mi nivel',
  subtitle: 'Capítulo X',
  difficulty: 2,                  // 1 a 5 patitas en la ficha; también endurece al eco (vida ×1 con una, ×2,8 con cinco)
  theme: 'jardin',                // jardin | autopista | despensa | campo | alcantarilla | tejado | patio | silo | invierno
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
