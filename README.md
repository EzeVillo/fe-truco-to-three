# Truco a 3 puntos

Truco argentino con una vuelta de tuerca: cada set se gana llegando **justo a 3 puntos**. Si te pasás, perdés.

**[Jugar en truco.ezevillo.com](https://truco.ezevillo.com/)**

<p align="center"><img src="docs/demo.gif" width="320" alt="Partida en el celular: a Cande le falta un punto y canta truco; EzeVillo responde «Quiero y me voy al mazo», Cande se pasa de 3 y pierde el set"></p>

Este repositorio es el frontend, hecho con Angular. El backend, con las reglas del juego y el tiempo real, está en [api-truco-to-three](https://github.com/EzeVillo/api-truco-to-three).

## Qué podés hacer

- **Jugar contra bots** o avanzar en el modo campaña.
- **Jugar con otra persona:** partida rápida, partidas públicas o privadas con un código o un enlace.
- **Armar torneos:** ligas y copas.
- **Ver tu perfil,** con estadísticas y logros.
- **Usar el anotador** cuando jugás con cartas de verdad.

## Desarrollo local

Necesitás [pnpm](https://pnpm.io/) y el [backend](https://github.com/EzeVillo/api-truco-to-three) corriendo en `http://localhost:8080`.

```bash
pnpm install
pnpm start
```

La app queda en `http://localhost:4200/` y se recarga al guardar cambios.

| Comando | Para qué |
|---|---|
| `pnpm start` | Servidor de desarrollo, conectado al backend local |
| `pnpm test` | Tests unitarios con Vitest |
| `pnpm lint` | ESLint |
| `pnpm build` | Compilación de producción en `dist/` |

## Partidas privadas

- El anfitrión crea la partida desde `http://localhost:4200/lobby/online`.
- Desde la sala de espera puede copiar el código o compartir el enlace directo.
- El enlace canónico de invitación es `http://localhost:4200/join/{joinCode}` y abre el flujo de unión con el código cargado.
- Si quien abre el enlace no está logueado, el front lo manda a autenticación y después vuelve al mismo `join` para completar la entrada a la sala.

## Partida rápida

- El lobby ofrece **Partida rápida** en `http://localhost:4200/lobby/quick-match`.
- El jugador elige una partida al **Mejor de 1**, **Mejor de 3** o **Mejor de 5**; el default es **Mejor de 3**.
- Si hay rival disponible, la app navega directo a la partida. Si no, muestra el estado de búsqueda y permite cancelar.

## Reglas de la variante

- El lobby muestra una sección con las reglas especiales del Truco a 3 puntos.
- El contenido visible se basa en `docs/REGLAS_VARIANTE.md` y vive en el frontend, sin pedir reglas al backend.
- El lobby ofrece un CTA de reglas que navega a `/lobby/reglas`.

## Audios de cantos

Los cantos de partida usan grabaciones locales ubicadas en `public/audio/calls/`. Para reemplazar una voz, mantener el mismo nombre de archivo:

```text
envido.mp3
falta-envido.mp3
me-voy-al-mazo.mp3
no-quiero.mp3
quiero.mp3
quiero-y-me-voy-al-mazo.mp3
real-envido.mp3
retruco.mp3
truco.mp3
vale-cuatro.mp3
```

Recomendaciones de grabación: usar archivos cortos, recortar silencios iniciales y finales, y normalizar el volumen para que todos los cantos suenen parejos. Estos audios son assets del frontend; no cambian el contrato documentado en `docs/CONTRATOS_API.md`.

## Perfil y logros

- Los usuarios registrados tienen perfil público en `/profile/{username}` con estadísticas agregadas y logros desbloqueados.
- El header muestra el `username` registrado y permite abrir el perfil propio.
- Los invitados no tienen perfil de logros propio.
- Las partidas contra bots no generan tracking ni avisos de logros.
- Cuando el backend informa un logro desbloqueado en tiempo real, el front muestra un aviso global y actualiza el perfil propio si está abierto.

## Diseño responsivo

La aplicación soporta dos tamaños de pantalla. El ancho mínimo soportado es **360 px**.

| Nombre  | Resolución de referencia | Rango de ancho   |
|---------|--------------------------|------------------|
| Mobile  | 360 × 780                | 360 px – 1023 px |
| Desktop | 1440 × 900               | 1024 px+         |

> El modo paisaje en mobile (landscape) no es un caso de uso contemplado en este proyecto.

## Producción

El juego se publica en `https://truco.ezevillo.com/` con Cloudflare Workers y archivos estáticos, independiente del portfolio. En [Migración y producción](docs/PRODUCCION.md) está cómo configurar el proxy, publicar y coordinar los cambios con el backend.
