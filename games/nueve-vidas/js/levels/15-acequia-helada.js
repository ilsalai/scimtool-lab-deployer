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

