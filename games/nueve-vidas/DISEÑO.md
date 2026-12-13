# Nueve Vidas · documento de diseño

La historia está en [TRAMA.md](TRAMA.md). Este documento cubre las reglas, el contenido, el arte y
lo que sigue.

## La idea en tres líneas

Un tower defense donde el jugador no es un general sino **un animal con nueve oportunidades**.
Gatos y roedores se disputan lo que dejaron los humanos al desaparecer. Perder no es el fin: es
despertar del otro lado de la guerra.

## La Rueda (mecánica central)

| | Gato | Roedor |
|---|---|---|
| Oportunidades | 9 vidas | 9 escapes milagrosos |
| Se gasta una cuando | un roedor llega a la Despensa | un gato llega al Granero |
| Al perder la novena | la Colonia gana la guerra; despiertas como roedor | el Clan gana la guerra; despiertas como gato |
| Se recuperan | nunca; solo un personaje nuevo nace con nueve | igual |

- Cada oportunidad perdida tiene **su relato** y queda en la **Crónica**.
- La novena tiene pantalla propia; luego nace el personaje nuevo, con nombre, especie y retrato.
  La especie se nombra según el nombre que le tocó: Frida es una gata; Romeo, un gato.
- El **progreso de cada bando se conserva** entre encarnaciones.
- **Ecos**: si ya viviste en el bando que ahora ataca, tu vida anterior aparece una vez por nivel
  como enemigo con nombre. Es más dura que el resto y pesa más cuanto más avanzado el nivel.
- Ganar todos los niveles de un bando permite seguir o **dejar que la Rueda gire** por elección.
  La opción queda disponible en la lista de niveles.
- Los jefes cuestan **las nueve**.

## Economía y oleadas

- Cada baja deja latas o semillas. Completar el envío de una oleada paga un bono (12 + 4 × número
  de oleada). Adelantar la siguiente paga los segundos que faltaban de la cuenta regresiva.
- Vender devuelve el 70 %. Las unidades se mejoran dos veces.
- **Tres estrellas** exigen no perder oportunidades ni botín. Dos, perder hasta dos oportunidades.

## Unidades (espejo entre bandos)

| Rol | Gato | Roedor | Qué hace |
|---|---|---|---|
| Tirador | **Vigía** | **Hondera** (ardilla) | barato, fiable, 50 |
| Cuerpo a cuerpo | **Zarpas** | **Puercoespín** | golpe brutal, poco alcance, detecta ocultos, 80 |
| Control | **Maullador** | **Silbadora** (marmota) | onda que frena en área, 70 |
| Área | **Lanzasardinas** | **Bombardero** (hámster) | daño en área contra enjambres, 110 |
| Francotirador | **Lince** | **Jerbo** | alcance enorme, ignora armadura, lento, 160 |
| Apoyo | **Fogonera** (persa, con su brasero) | **Atizadora** (chinchilla, con su fogata) | no ataca: da calor a las que tiene cerca, 60. Solo en los niveles con frío |

Cada unidad colocada recibe un nombre propio y lleva su cuenta de bajas. Prioridades de disparo:
más adelantado, más atrasado, más fuerte, más cercano y **ladrones primero**.

Los frenos no se suman: sobre un mismo enemigo manda el más fuerte, y uno más débil pero más largo
toma el relevo cuando ese vence. Dos unidades de control valen por cobertura, no por acumulación.

## Enemigos (espejo entre bandos)

| Rol | Roedor (ataca a gatos) | Gato (ataca a roedores) | Rasgo |
|---|---|---|---|
| Enjambre | Ratón | Callejero | 30 de vida, rápido, viene de a muchos |
| Infantería | Rata | Cazador | 75 de vida |
| Veloz | Ardilla | Siamés | 2,6 casillas/s |
| Oculto | Topo (bajo tierra) | Sombra (entre sombras) | invisible por ratos; solo el cuerpo a cuerpo lo ve |
| Tanque | Capibara | Peludo | 420 de vida, armadura 5, cuesta 2 oportunidades |
| Ladrón | Listada | Ratero | 400 de vida, entra a 3 casillas/s, roba 30 y vuelve a 1,9; no gasta oportunidades |
| Nieve | Lemming | Montés | 110 de vida, armadura 1, 1,3 casillas/s; trae nieve en el lomo y apaga ocho segundos el primer fuego cuyo calor pisa |
| Eco | Eco de tu vida roedora | Eco de tu vida gatuna | 320 de vida base, escala con el nivel, cuesta 1 |
| Jefe | Rey Rata Colagris | Reina Lince Ojos de Ámbar | 2200 de vida, invoca refuerzos, cuesta las nueve |

### Cómo funciona el ladrón

- Entra rápido y aguanta: casi siempre llega. No pasa por la regla de vidas.
- En la base roba 30 (o lo que haya) y da media vuelta. Vuelve más lento, con el saco a cuestas.
- Si muere antes de salir del mapa, lo robado vuelve. Si sale, se pierde.
- Para las unidades, "más adelantado" significa "al que menos le falta para hacer daño": un ladrón
  que vuelve es urgente cerca de la entrada y poco urgente cerca de la base. La prioridad
  "ladrones primero" lo fuerza.
- Decisiones nuevas: defender la entrada, que antes nadie cubría; qué unidades cambian de
  prioridad; gastar antes de una oleada de ladrones o guardar reserva.

## El frío (capítulo 5)

La regla, como la lee quien juega: **lejos del fuego, tus unidades tardan un segundo más entre
ataque y ataque**.

- El frío no resta daño ni alcance: suma tiempo. Una unidad que ataca 1,1 veces por segundo pasa
  a atacar cada 1,9 s; a una que ya tardaba casi tres, el segundo le pesa mucho menos. Por eso las
  rápidas van junto al fuego y el francotirador aguanta lejos.
- Empieza en medio segundo y la oleada 3 lo sube a uno, cuando el agua termina de helarse. El
  nivel lo declara con `cold` y cada oleada puede cambiarlo.
- **Dan calor** las hogueras del mapa (`H`, las ocho casillas de alrededor) y la unidad de apoyo:
  nivel 1, las ocho de alrededor; nivel 2 (+45), un 5×5 sin esquinas; nivel 3 (+50), el 5×5
  entero y **al rojo vivo**.
- **El hielo** se pisa y se construye: el agua helada abre un segundo camino y casillas nuevas en
  medio del mapa, pero ahí no prende ningún fuego. Quien se sienta en el hielo necesita un fuego
  en la orilla.
- **La nieve**: lemmings y monteses se sacuden el lomo sobre el primer fuego de apoyo cuyo calor
  pisan y lo apagan ocho segundos (las hogueras del mapa no se apagan). Cada uno apaga uno solo.
  Un fuego al rojo vivo no se apaga y se queda con la nieve de todos los que pasan.
- Decisiones nuevas: fuego seguro (su calor no toca el camino, abriga menos) o expuesto (abriga
  más, se apaga); agrandar o no un fuego seguro, porque al crecer puede quedar expuesto; pagar un
  rojo vivo como señuelo; a quién sentar en las pocas casillas al calor.

Cómo se lee en pantalla:

- Al colocar, las casillas al calor se ven naranjas y las frías, azules. Con un fuego en la mano
  se ve lo que abrigaría, un aro naranja bajo las unidades que dejarían de tiritar y, si el nivel
  trae nieve, una gota en las casillas donde se lo apagarían.
- Una unidad con frío lleva escarcha, echa vaho y tiene un copo encima. Su ficha dice la cadencia
  con frío y sin él.
- Un fuego apagado humea, no alumbra y muestra el tiempo que le falta para volver.
- El HUD lleva un copo con los segundos de frío de la oleada.
- De noche, la única luz cálida es el fuego: lo que queda dentro del naranja está al calor.

Sin `cold` en el nivel nada de esto existe: los ocho niveles anteriores se juegan exactamente
igual que antes.

## Niveles

Campaña de los gatos (*La guerra de las Despensas*):

1. **El Jardín Olvidado** · sendero en S de 33 casillas, 8 oleadas, de mañana.
2. **La Autopista Rota** · tres carriles con vueltas, 49 casillas, 10 oleadas, atardecer. Topos y Lanzasardinas.
3. **La Gran Despensa** · dos pasillos que se juntan, 12 oleadas, penumbra. Lince y el Rey Rata.
4. **El Patio de Carga** · un zigzag con una franja central que cubre dos tramos, 39 casillas, 12 oleadas, noche con lluvia. Listadas.
5. **El Río Helado** · dos entradas, por tierra (37 casillas) y por el río hecho hielo (32, desde la oleada 3), 12 oleadas, noche nevada. Frío, tres hogueras, Fogonera y lemmings. El Molino al fondo y tres perros que miran.

Campaña de los roedores (*La guerra del Granero*):

1. **El Terraplén** · trigal, 44 casillas, 8 oleadas, mediodía.
2. **Las Alcantarillas** · túneles y canales, 40 casillas, 10 oleadas, a oscuras. Sombras y Bombardero.
3. **El Tejado del Templo** · dos aleros, 12 oleadas, anochecer. Jerbo y la Reina Lince.
4. **El Silo** · espiral con el Granero en el centro, 36 casillas, 12 oleadas, interior cálido. Rateros.
5. **La Acequia Helada** · dos entradas, por la acequia (32 casillas) y por el rastrojo (38), que cruzan el hielo dos veces, 12 oleadas, madrugada de escarcha. Frío, tres hogueras, Atizadora y monteses.

Los dos niveles de invierno son espejo: 398 enemigos con la vida ×1,35, 330 iniciales, y un
bolsillo de tres casillas de ancho entre los tramos finales del camino con un **corazón seguro**:
ahí un fuego de nivel 1 no se apaga y abriga el bolsillo; agrandarlo lo expone.

## Dirección de arte: HD-2D

- **Pixel art de alta densidad**: 32 píxeles por casilla, el doble que un juego de 16 bits. Las
  unidades miden unos 22×28 píxeles; un jefe, más de 40.
- **Todo procedural**: cada especie es una ficha de colores y rasgos; el motor la dibuja sentada de
  frente y caminando de perfil, con rampas de color que viran a violeta en la sombra y a amarillo
  en la luz, sombreado por volumen y contorno del color del propio pelaje.
- **Terreno pintado píxel a píxel**: bordes ondulados, caminos hundidos con pared y sombra,
  texturas por tema, y un margen decorativo fuera del tablero.
- **Luz en alta resolución encima del pixel art**: sombras proyectadas con la silueta de cada
  sprite, mapa de luz por nivel, faroles y lucecitas de las unidades en los niveles oscuros,
  resplandores, rayos de sol, partículas, desenfoque del margen y viñeta.
- **Cada capítulo tiene su hora**, y el Acto II es más oscuro que el I. En el invierno los
  faroles están muertos y los fuegos son la única luz cálida: el calor se ve.
- **Cada unidad se reconoce por la silueta**: su postura y su equipo, hecho con lo que dejaron los
  Bípedos (una honda, un megáfono de feria, una catapulta, una cerbatana). Las mejoras se ven:
  bufandas, cascos, gafas, capas.
- **Los golpes pesan**: anticipación antes de atacar, salto y zarpazo del cuerpo a cuerpo, estampón
  de la catapulta, retroceso del que recibe, una sacudida breve y una pausa de impacto de centésimas
  (se pueden apagar en el menú de pausa).
- **En la partida la interfaz es nítida y discreta**, con los mismos sprites como retratos: el
  tablero manda.
- **Los menús son un retablo**: hojas de pergamino clavadas sobre un telón vivo, tablones de nogal
  y una letra de píxel propia. El título es un diorama del bando al atardecer; al morir y al
  nacer, la Rueda gira de fondo; el mapa de la campaña enseña el plano real de cada nivel y el
  personaje espera en la estación que toca. Todo dibujado con el mismo motor de pixel art, sin
  una sola imagen guardada.

## Sonido y música

Sin archivos: todo se sintetiza con WebAudio. Los efectos tienen un sonido por arma, y el fuego
cruje cuando lo atizan y sisea cuando la nieve lo apaga. La música es
un secuenciador por pasos con un estilo por bando (más uno de noche, uno de invierno, el del menú y
el de la Rueda) y tres capas que suben con la partida: calma, oleada y jefe o última oleada. El
motivo de la Rueda son nueve notas que suenan en todos los estilos, en mayor del lado de los gatos
y en menor del de los roedores: la misma melodía desde los dos bandos.

## Balance (según el simulador)

`node tools/simulate.js` juega cada nivel con un bot heurístico:

- *Equilibrada* (mezcla de roles, mejoras, espera la cuenta regresiva): gana los diez niveles con 7 a 9 oportunidades. En los capítulos 4 le roban entre 390 y 470 y recupera casi todo.
- *Agresiva* (adelanta todas las oleadas): gana los capítulos 1 y 2 y cae del 3 en adelante.
- *Solo básicas*: gana los capítulos 1 y 2 con pérdidas y sufre en adelante.
- *Perezosa* (tres unidades): pierde todo.

Capítulo 5, con diez semillas (`node tools/simulate.js 5 --seeds 10 --vidas`, y `15`):

| | El Río Helado | La Acequia Helada |
|---|---|---|
| Equilibrada | gana 10 de 10, quedan 7,9 vidas | gana 10 de 10, quedan 7,4 escapes |
| Fuegos que compra | 3 | 3 |
| Unidades que pelean al calor | 99 % | 94 % |
| Veces que la nieve le apaga un fuego | 3,0 | 5,7 |
| Equilibrada sin apoyo | pierde 10 de 10, entre las oleadas 4 y 6 | pierde 10 de 10, entre las oleadas 4 y 6 |
| Agresiva | pierde en la oleada 7 | pierde en la oleada 7 |
| Solo básicas | pierde en la oleada 8 | pierde en la oleada 5 |
| Perezosa | pierde en la oleada 2 | pierde en la oleada 2 |

En el capítulo 4 la equilibrada terminaba con 9,0 y 8,3: el invierno cuesta alrededor de una
oportunidad más, y sin fuego no se gana. Si con personas resulta duro, la primera palanca es
bajar `hpMult` de 1,35 a 1,3. El método y las variantes que se probaron (sin nieve, fuego siempre
pegado al camino, hielo sin construir, llegar con pocas vidas) están en `docs/cap5/`.

El bot no sabe defender la entrada ni cambiar prioridades, así que un humano que entienda a los
ladrones lo tendrá algo más fácil. Falta calibrar con personas.

## Lo que sigue

En orden:

1. **Capítulo 6 · La marcha al Molino**: los dos bandos en el mismo mapa, desde lados opuestos.
   El frío ya admite deshielo (una oleada con `cold: 0`) y el tema `invierno`, de día, espera a
   ese nivel.
2. **Los Fieles**: tercer bando solo como enemigo, y el nivel final con unidades de los dos
   bandos. La nieve que apaga fuegos (`douses`) queda lista para la Jauría, y el calor no mira
   el bando de quien se sienta cerca.
3. **Rasgos por encarnación**: cada personaje nace con un rasgo pequeño (más alcance, unidades más
   baratas) para que cada vuelta de la Rueda se sienta distinta.
4. **Animación**: vista de frente y de espaldas para los enemigos que suben o bajan. Las unidades
   ya tienen sus propios cuadros de ataque.
5. **Unidades aéreas** y **modo sin fin**, cuando las dos campañas estén completas.
6. **Probar el invierno con personas**: si entienden por qué una unidad tira lento y si
   descubren el corazón seguro del bolsillo, llegando con nueve oportunidades y con cuatro.
