# Capitán Muzza

Juego 3D low poly, estilo primera PlayStation, para celular en vertical. Todo va en un archivo: `CapitanMuzza.html`.

- **Link: https://mdpgames.github.io/capitan-muzza/**
- En la compu: doble clic en `CapitanMuzza.html`. Se maneja con el mouse, las flechas o WASD.
- En el celular, con el mismo wifi: `node herramientas/servir.mjs` y abrir la dirección que muestra.

## Publicar
`node herramientas/publicar.mjs "qué cambió"` arma el juego, lo sube y espera a que el link muestre la versión nueva. Se hace siempre al terminar un cambio probado (pedido de Lutte, 2026-12-22).

## Trabajar en el código
- `npm install` una vez; `node herramientas/armar.mjs` rehace el HTML.
- `src/sim.js`: vuelo y choques, sin gráficos. `src/hazards.js`: obstáculos. `src/levels.js`: los 100 niveles. `src/world.js` y `src/hero.js`: 3D. `src/ui.js`: pantallas. `src/net.js`: Carrera.
- **Si se toca algo de `sim.js`, `hazards.js` o `levels.js`, correr `node herramientas/validar.mjs`**: un piloto automático juega los 100 niveles y guarda en `src/pars.json` la disposición que se puede terminar sin chocar y su tiempo.
- `node pruebas/flujos.mjs` recorre las pantallas; `node pruebas/red.mjs` prueba la Carrera por internet; `node pruebas/ver.mjs` saca capturas.
- Arte de Codex: láminas en `D:\CODEX\juegos\capitan-muzza\imagenes`, recortadas con `herramientas/recortar-arte.mjs`.

## Cuando haya servidor
Cada resultado del Nivel del día ya se guarda con su recorrido (`save.day.row.track`, 10 posiciones por segundo). Falta subir esa fila y listar las de los demás en `ui.day()`.
