# Capitán Muzza — investigación

Lo más nuevo va arriba. [V] = fecha verificada. [M] = fecha sin verificar.

## 2026-12-23 · ¿Cómo se toma velocidad? (reemplaza a las rampas, que Lutte rechazó)
- **Se premia pasar cerca de lo que te puede matar.** Superflight (GrizzlyGames, 2017): los puntos salen de volar casi tocando el terreno, y tocarlo termina la partida. Leído solo en el resumen del buscador. https://store.steampowered.com/app/732430/SUPERFLIGHT/ [M]. Regla: rozar edificios u obstáculos a menos de 4 m suma velocidad, y a menos de 1,5 m suma el doble.
- **Burnout hace lo mismo: pasar casi tocando otros autos llena el turbo.** Reseña de Dangerous Driving, su sucesor (2019), también por resumen del buscador. https://digitalchumps.com/dangerous-driving [M]
- **Picada que se convierte en velocidad.** Marchiafava, sobre Batman: Arkham City. https://gameinformer.com/games/batman_arkham_city/b/xbox360/archive/2011/06/09/batman-39-s-new-moves-make-traveling-around-arkham-city-a-breeze (2011) [V]. Regla: volar hacia abajo suma, hacia arriba resta.
- **Velocidad y control van juntos.** Adderley, tesis en Game Developer, sin datos. https://gamedeveloper.com/design/maneuverability-in-games-the-importance-of-speed-and-control (2020) [V]. Regla: la curva mide lo mismo a cualquier velocidad; lo que cuesta es reaccionar a tiempo.
- Tilford (2016, ya registrado): de reojo se perciben tamaño y contraste. Por eso el número crece y está cerca del héroe.
- Decisión propia, sin fuente: cada pizza empuja 5 m/s; el piso y el agua no cuentan como roce porque ahí no se choca; tope de 75 % más; la curva a fondo gasta y chocar borra todo. Las estrellas se miden sin impulso.

## 2026-12-23 · Parpadeo de calles y texturas
- Causa, comprobada en el código y con un mapa de pixeles: el salto de vértices deformaba por separado pasto, calle y líneas, que están a centímetros, y se atravesaban. Arreglo: el piso no lleva salto de vértices y cada capa se dibuja con su propio desplazamiento. En el resto el salto es la mitad.
- Las texturas lejanas se muestreaban sin suavizar. Ahora son pixeladas de cerca y suaves de lejos.
- Se mide con `pruebas/parpadeo.mjs`: de 4,1 a 2,1 pixeles por mil. Lo que queda son bordes en movimiento.

## 2026-12-22 · Juice: ¿cuánto, dónde y cómo no molestar?
- **Hay un punto justo.** Kao (2020, 3018 personas, un mismo juego con nada, medio, mucho y extremo): nada y extremo empeoraron la experiencia. No pude abrir el estudio; el resultado sale de un trabajo de 2022 que lo resume (https://arxiv.org/pdf/2208.06155). DOI 10.1016/j.entcom.2020.100359 [M]. Regla: el tamaño del efecto depende de la importancia del momento. Última pizza y entrega, al máximo; volar derecho, casi nada.
- **Refuerza algo que ya se entiende.** Hicks y otros, CHI PLAY 2019: el adorno visual acompaña información que ya llegó por otro lado (solo leí el resumen). https://doi.org/10.1145/3311350.3347171 [M]. Regla: ningún dato depende solo de un efecto.
- **Estirar, aplastar, rebotar y sonar en cada interacción; mucha respuesta para poca acción.** Jonasson y Purho, "Juice it or lose it", nota de 2013. https://www.gamedeveloper.com/design/video-is-your-game-juicy-enough- [V]
- **Temblor, líneas de velocidad y efectos de pantalla se tienen que poder apagar.** Xbox Accessibility Guideline 117. La página se actualizó en 2026, posterior al límite de 2022; la uso por ser norma de plataforma. https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/117 [V]. Regla: interruptor Efectos, apagado de entrada si el teléfono pide menos movimiento.
- **Menos de 3 destellos por segundo.** Guideline 118, misma aclaración [V]. Regla: un solo destello por choque, y más tenue que antes (38 %, era 60 %).
- Decisión propia, sin fuente: líneas de velocidad solo en los costados, pausas de 0,05 s (pizza) y 0,11 s (choque), sin pausas en Carrera, y casi choque a menos de 1,5 m.

## 2026-12-22 · Temporizador, niveles iguales y sombra propia
**¿Cómo se nota el tiempo sin dejar de mirar el vuelo?**
- Tilford: de reojo se percibe tamaño, contraste claro/oscuro y movimiento, y casi nada de forma ni de color. Una barra se sigue mejor que los dígitos, y lo amontonado se pierde. Por eso acá: segundos grandes, barra clara sobre fondo oscuro y latido en los últimos 10 segundos. Las pizzas bajan a su propio renglón. https://gamedeveloper.com/design/perceiving-without-looking-designing-huds-for-peripheral-vision (2016) [V]
- Las tres estrellas sobre la barra, que se apagan al pasar su marca: decisión propia, sin fuente.

**¿Cómo se diferencian los primeros niveles?**
- Taylor: cada nivel presenta una mecánica nueva o le da una vuelta a una conocida, y un lugar único lo hace memorable. Por eso cada uno de los 10 primeros tiene su obstáculo, colores, clima y monumento. https://www.gamedeveloper.com/design/ten-principles-of-good-level-design-part-1- (2013) [V]
- Wilson: los monumentos ayudan a ubicarse. Por eso hay uno grande en el mar, visible al arrancar. https://gamedeveloper.com/design/level-design-tricks-of-the-trade (2018) [V]

**¿Cómo se compite contra uno mismo?**
- La sombra translúcida del mejor recorrido es una convención de los juegos de carreras, pero no pude verificar un artículo con fecha que mida su efecto [M]. Que la sombra sea el recorrido más rápido (no el de más puntos) sale del pedido de Lutte.

**Flecha del joystick:** quitada. Lutte la leyó como una indicación a seguir. Pesa más esa prueba real que lo deducido de Vogel y Baudisch.

## 2026-12-22 · ¿Cómo se ve que el joystick responde si el pulgar lo tapa?
- **La información va donde el dedo no tapa.** Vogel y Baudisch: el dedo oculta el objetivo y eso causa errores; su técnica muestra lo tapado al costado. Por eso acá una flecha crema sale por afuera de la base, más intensa cuanto más empujás. No es amarilla para no confundirla con la que señala la próxima pizza. https://projects.csail.mit.edu/hci-reading/papers/chi2007-vogel.pdf (CHI 2007) [V]
- **La base aparece exactamente donde se apoya el dedo.** Pedido de Lutte; coincide con Hoober (2013): el agarre cambia todo el tiempo.

## 2026-12-22 · ¿Cómo se corrige fino con el joystick sin perder las curvas cerradas?
- **Curva en vez de respuesta pareja.** Qureshi: la interpolación lineal arruina los movimientos chicos cerca del centro; usa una curva cuadrática y zona muerta de 0,1. Por eso acá el valor se eleva a 1,75 por defecto y la punta sigue dando el giro máximo. https://www.gamedeveloper.com/design/punity-and-controller-support-getting-thumbsticks-to-feel-good (2015) [V]
- **La curva empieza baja y sube.** Lo mismo describe Juckett para la sensibilidad en INVERSUS. https://www.gamedeveloper.com/design/interpreting-analog-sticks-in-inversus (2016) [V]
- **Al salir de la zona muerta no hay salto.** Sutphin: hay que reescalar desde el borde. Ya estaba hecho así. https://www.gamedeveloper.com/disciplines/doing-thumbstick-dead-zones-right (2013) [V]
- **Slider de sensibilidad en Opciones y en la pausa.** Pedido de Lutte; también lo recomienda "Include an option to adjust the sensitivity of controls". https://gameaccessibilityguidelines.com/full-list/ (2012) [M]
- Decisión propia, sin fuente: el slider cambia la curva y no el giro máximo, para que todos los niveles se puedan terminar con cualquier valor. Exponente de 2,5 a 1. El recorrido del dedo pasó de 51 a 64 px.

## 2026-12-22 · ¿Cómo tienen que ser el control, la interfaz y los niveles?

### Control
- **El joystick marca el ángulo de subida, no la velocidad de subida.** Al soltarlo, el héroe vuela derecho. Teather y MacKenzie compararon control por posición y por velocidad en juegos táctiles: por posición se llegó más lejos (nivel 5,7 contra 4,6). El giro queda por velocidad porque la isla se recorre en 360 grados (decisión propia). https://www.yorku.ca/mack/ie2014.html (2014) [V]
- **El joystick salta al lado que tocás y se queda ahí.** Pedido de Lutte. Lo respalda Hoober: 49 % usa el celular con una mano, de ellos 67 % con el pulgar derecho y 33 % con el izquierdo, y cambian de agarre muy seguido. https://www.uxmatters.com/mt/archives/2013/02/how-do-users-really-hold-mobile-devices.php (2013) [V]
- **Invertir el eje vertical está en Opciones y también en la pausa.** Hay gente que no puede reentrenar ese reflejo. https://www.gamedeveloper.com/design/your-first-person-game-needs-an-invert-y-option (2015) [V]
- **Ayuda suave para embocar el anillo.** "Include assist modes such as auto-aim and assisted steering". https://gameaccessibilityguidelines.com/full-list/ (2012) [M]

### Anillos: qué hizo mal Superman 64
- Las críticas de 1999 hablan de mandos que no responden y de anillos repetidos sin sentido. Por eso acá el control responde en el momento, errar un anillo no hace perder, los anillos llevan la pizza que hay que buscar y cada isla cambia el obstáculo. Resumen con las reseñas originales: https://en.wikipedia.org/wiki/Superman_64 (reseñas de 1999; la página es posterior a 2022, sirve solo de índice) [M]

### Interfaz
- **Un solo botón de color fuerte por pantalla.** Como máximo 2 colores primarios y 2 elementos grandes. Rojo = lo que vas a tocar. Amarillo = a dónde ir. La ciudad va apagada. https://www.nngroup.com/articles/visual-hierarchy-ux-definition/ (2021) [V]
- **Íconos sin texto.** Pedido de Lutte. Ojo: NN/g dice que casi ningún ícono es universal y recomienda etiqueta visible. Para compensar hay solo 3 íconos en el menú, cada pantalla abre con su nombre y todos tienen etiqueta para lectores de pantalla. https://www.nngroup.com/articles/icon-usability/ (2014) [V]
- **El color nunca es la única señal.** El peligro se mueve, titila o tiene rayas; el anillo que sigue late y lleva ícono y flecha. https://gameaccessibilityguidelines.com/full-list/ (2012) [M]

### Niveles
- **Cada isla de 10 niveles: enseñar, complicar, dar vuelta, demostrar.** Es la estructura que cuenta Koichi Hayashida. Nivel 1 de la isla: la mecánica en su versión simple. 2 a 4: más seguido. 5 a 7: variante. 8 a 10: combinada con las anteriores. https://www.gamedeveloper.com/design/the-structure-of-fun-learning-from-i-super-mario-3d-land-i-s-director (2012) [V]

### Decisiones propias, sin fuente
- 3 vidas. Al chocar, el héroe retrocede 1,4 segundos por su propio camino.
- El tiempo es el calor de la pizza. Fría se entrega igual, pero suma menos.
- Puntos: 100 por pizza, hasta 1000 por calor y 150 por vida.
- En la carrera no se pierden vidas: chocar solo cuesta tiempo.
