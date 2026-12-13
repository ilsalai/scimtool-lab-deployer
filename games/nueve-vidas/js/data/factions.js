/* Nueve Vidas · los dos bandos y la historia de la Rueda.
 * El jugador siempre es un personaje con nueve oportunidades: un gato tiene
 * nueve vidas; un roedor, nueve escapes milagrosos. Al perder la novena, el
 * otro bando gana la guerra y la Rueda te devuelve... del otro lado. */
(function () {
  const TD = globalThis.TD;

  TD.registerFaction({
    id: 'gatos',
    name: 'Gatos',
    clan: 'el Clan del Muro',
    enemy: 'roedores',
    color: '#f1a53c',
    base: 'la Despensa',
    baseShort: 'Despensa',
    baseTo: 'a la Despensa',            // «llegó a la Despensa»
    baseDefended: 'Despensa defendida',
    currency: 'latas',
    currencyOne: 'lata',
    currencyIcon: 'can',
    exitPhrase: 'vuelva a la madriguera',
    escapedPhrase: 'La Colonia cena esta noche.',
    echoKill: (me, echo) => `${me} derribó al eco de ${echo}, que una vez fue de la Colonia... y antes, quién sabe. Algo le dolió en el pecho sin saber por qué.`,
    echoLeak: (echo) => `El eco de ${echo} cruzó sin mirarte. Eras tú, con otros bigotes, y no te reconociste.`,
    unitsWord: 'Gatos',
    unitWord: 'gato',
    livesWord: 'vida',
    livesPlural: 'vidas',
    livesOne: 'una',                    // «gasta una», «a la novena»
    ninthAt: 'A la novena',
    lostVerb: 'perdida',
    campaignTitle: 'La guerra de las Despensas',
    names: [
      'Bigotes', 'Michi', 'Pelusa', 'Garfio', 'Nube', 'Tizón', 'Canela', 'Olivo', 'Mora', 'Ceniza',
      'Trueno', 'Lúa', 'Félix', 'Noa', 'Tigre', 'Mancha', 'Pirata', 'Salem', 'Ámbar', 'Musgo',
      'Trufa', 'Sombra', 'Chispa', 'Nácar', 'Rufo', 'Brisa', 'Coco', 'Simba', 'Misifú', 'Pancho',
      'Kiwi', 'Zarina', 'Bruno', 'Greta', 'Ígor', 'Luna', 'Dante', 'Frida', 'Romeo', 'Olga',
      'Nico', 'Mimi', 'Tom', 'Benito', 'Gala', 'Lolo', 'Odín', 'Pepa', 'Hugo', 'Zoe',
    ],
    // Cómo se lee cada nombre. Los que no figuran (Bigotes, Michi, Kiwi...) le quedan bien a cualquiera.
    nameGender: {
      m: ['Garfio', 'Tizón', 'Olivo', 'Trueno', 'Félix', 'Tigre', 'Musgo', 'Rufo', 'Simba', 'Pancho',
        'Bruno', 'Ígor', 'Dante', 'Romeo', 'Nico', 'Tom', 'Benito', 'Lolo', 'Odín', 'Hugo'],
      f: ['Pelusa', 'Nube', 'Canela', 'Mora', 'Ceniza', 'Lúa', 'Mancha', 'Trufa', 'Sombra', 'Chispa',
        'Brisa', 'Zarina', 'Greta', 'Luna', 'Frida', 'Olga', 'Mimi', 'Gala', 'Pepa', 'Zoe'],
    },
    // Aspectos posibles del personaje y cómo se lo nombra. El nombre manda: "f" (o "m") es la forma
    // para los nombres de ese género, así «Frida» nace gata y «Romeo», gato (ver js/campaign.js).
    looks: [
      { look: 'tabby', label: 'gato atigrado', article: 'un', f: { label: 'gata atigrada', article: 'una' } },
      { look: 'black', label: 'gato negro de patas blancas', article: 'un', f: { label: 'gata negra de patas blancas', article: 'una' } },
      { look: 'grey', label: 'gato gris', article: 'un', f: { label: 'gata gris', article: 'una' } },
      { look: 'calico', label: 'gata calicó', article: 'una', m: { label: 'gato calicó', article: 'un' } },
      { look: 'white', label: 'gato blanco', article: 'un', f: { label: 'gata blanca', article: 'una' } },
      { look: 'siamese', label: 'gato siamés', article: 'un', f: { label: 'gata siamesa', article: 'una' } },
    ],
    // Texto de cada vida perdida (1ª a 8ª). La 9ª tiene su propio texto.
    // Ninguno le pone género a quien juega («te dormiste», no «te quedaste dormido»): puede ser gato o gata.
    deaths: [
      'Un ratón te pasó entre las patas y, del susto, caíste del muro. Volviste con el orgullo herido.',
      'Te dormiste al sol. Al despertar, el camino olía a rata. Juraste no volver a cerrar los ojos.',
      'Una ardilla te hizo correr hasta que el corazón dijo basta. Esta vida es más lenta... y más lista.',
      'Las ratas te rodearon en la curva. Peleaste bien. No alcanzó. Despertaste tres noches después, entre helechos.',
      'Una capibara ni siquiera te vio: te pasó por encima como una nube con patas.',
      'Caíste al agua persiguiendo a un topo. Los gatos no están hechos para el agua. Ya lo sabías.',
      'La horda cantó tu nombre mientras cruzaba. Lo tomaste como un cumplido. Después, oscuridad.',
      'Perdiste media oreja y toda la paciencia. Te queda una sola vida y el peso de las otras ocho.',
    ],
    ninth: (name, level) =>
      `La novena vida de ${name} se apagó en ${level}. Los roedores celebran entre las latas y la Colonia ` +
      'declara ganada la guerra. El Clan del Muro cantará tu nombre bajo la luna... y la Rueda gira.',
    awaken: (name, species) =>
      `Despiertas en tierra tibia. Tus manos son pequeñas, tu cola es larga y tu corazón late deprisa. Eres ${name}, ` +
      `${species.article} ${species.label} de la Colonia. Los gatos vienen por el Granero, y hoy no tienes nueve vidas: tienes nueve milagros.`,
    firstLife: (name, species) =>
      `Eres ${name}, ${species.article} ${species.label} del Clan del Muro. Hace diez mil estaciones los Bípedos ` +
      'desaparecieron y dejaron sus Despensas llenas de latas que no se pudren. Los roedores las quieren. ' +
      'Tienes nueve vidas para impedirlo. Gástalas bien.',
    warWon: (name) =>
      `${name} defendió todas las Despensas. El Clan del Muro gana la guerra... por ahora. Pero el viento trae un ` +
      'olor nuevo desde las puertas de los Bípedos, grande y paciente. En esta tierra nada termina: puedes seguir ' +
      'patrullando tus Despensas o dejar que la Rueda gire y ver el mundo con otros ojos.',
  });

  TD.registerFaction({
    id: 'roedores',
    name: 'Roedores',
    clan: 'la Colonia',
    enemy: 'gatos',
    color: '#9bd36b',
    base: 'el Granero',
    baseShort: 'Granero',
    baseTo: 'al Granero',
    baseDefended: 'Granero defendido',
    currency: 'semillas',
    currencyOne: 'semilla',
    currencyIcon: 'seed',
    exitPhrase: 'salte el muro',
    escapedPhrase: 'El Clan cena esta noche.',
    echoKill: (me, echo) => `${me} derribó al eco de ${echo}, que una vez fue del Clan... y antes, quién sabe. Algo le dolió en el pecho sin saber por qué.`,
    echoLeak: (echo) => `El eco de ${echo} cruzó sin mirarte. Eras tú, con otras garras, y no te reconociste.`,
    unitsWord: 'Roedores',
    unitWord: 'roedor',
    livesWord: 'escape',
    livesPlural: 'escapes',
    livesOne: 'uno',
    ninthAt: 'Al noveno',
    lostVerb: 'gastado',
    campaignTitle: 'La guerra del Granero',
    names: [
      'Pizca', 'Roque', 'Migaja', 'Bolita', 'Nuez', 'Semilla', 'Orejas', 'Rasguño', 'Trigo', 'Pipo',
      'Cuca', 'Hilacha', 'Tuco', 'Remache', 'Grano', 'Ñoqui', 'Pelusín', 'Cholo', 'Rufina', 'Avena',
      'Mosca', 'Tapón', 'Chicle', 'Fidel', 'Perla', 'Mendrugo', 'Lupe', 'Tito', 'Nata', 'Colita',
      'Bellota', 'Raspa', 'Pancracio', 'Tila', 'Birra', 'Lenteja', 'Ñato', 'Pulga', 'Cebada', 'Quino',
    ],
    nameGender: {
      m: ['Roque', 'Rasguño', 'Trigo', 'Pipo', 'Tuco', 'Remache', 'Grano', 'Ñoqui', 'Pelusín', 'Cholo',
        'Tapón', 'Chicle', 'Fidel', 'Mendrugo', 'Tito', 'Pancracio', 'Ñato', 'Quino'],
      f: ['Pizca', 'Migaja', 'Bolita', 'Nuez', 'Semilla', 'Cuca', 'Hilacha', 'Rufina', 'Avena', 'Mosca',
        'Perla', 'Lupe', 'Nata', 'Colita', 'Bellota', 'Raspa', 'Tila', 'Birra', 'Lenteja', 'Pulga', 'Cebada'],
    },
    // Rata, ardilla, hámster, marmota y jerbo se dicen igual para cualquiera; solo el ratón tiene ratona.
    looks: [
      { look: 'mouse', label: 'ratón de campo', article: 'un', f: { label: 'ratona de campo', article: 'una' } },
      { look: 'rat', label: 'rata de alcantarilla', article: 'una' },
      { look: 'squirrel', label: 'ardilla roja', article: 'una' },
      { look: 'hamster', label: 'hámster de mejillas llenas', article: 'un' },
      { look: 'marmot', label: 'marmota silbadora', article: 'una' },
      { look: 'jerboa', label: 'jerbo saltarín', article: 'un' },
    ],
    deaths: [
      'El gato te tenía entre los dientes. Estornudó. Corriste.',
      'Te escondiste en una lata vacía. El gato miró la lata durante una hora. Los gatos son así.',
      'Saltaste al agua. El gato no. Nunca lo hacen.',
      'Una raíz, un agujero y una zarpa que no llegó por un pelo. Milagro número cuatro.',
      'El gato se distrajo con una mariposa. Juraste no burlarte nunca más de las mariposas.',
      'No moviste ni un bigote y el gato te creyó piedra. Fuiste piedra hasta el amanecer.',
      'Dos gatos se pelearon por ti. Mientras discutían, te fuiste.',
      'Caíste del tejado sobre un montón de hojas. El gato cayó del otro lado del muro. Te queda un milagro.',
    ],
    ninth: (name, level) =>
      `Esta vez no hubo milagro. En ${level} el gato cerró las fauces y ${name} dejó de correr. El Clan del ` +
      'Muro declara ganada la guerra y la Colonia recordará tus nueve escapes... y la Rueda gira.',
    awaken: (name, species) =>
      `Abres los ojos y tienes garras. Un ronroneo que no sabías que llevabas dentro te sacude el pecho. Eres ${name}, ` +
      `${species.article} ${species.label} del Clan del Muro. Tienes nueve vidas. Gástalas bien.`,
    firstLife: (name, species) =>
      `Eres ${name}, ${species.article} ${species.label} de la Colonia. El Granero guarda el grano de mil ` +
      'inviernos y los gatos vienen a quitárselo. No tienes nueve vidas, pero tienes nueve milagros. No los desperdicies.',
    warWon: (name) =>
      `${name} defendió el Granero hasta el final. La Colonia gana la guerra... por ahora. Pero bajo la tierra ` +
      'se oyen pasos pesados que no son de gato, yendo y viniendo frente a las puertas de los Bípedos. Puedes ' +
      'seguir vigilando tus túneles o dejar que la Rueda gire y descubrir qué se siente tener garras.',
  });
})();
