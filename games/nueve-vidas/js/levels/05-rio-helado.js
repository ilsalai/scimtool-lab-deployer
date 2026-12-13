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
