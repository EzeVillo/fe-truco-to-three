# Terminología del dominio — Truco a 3

> Este documento fija los nombres de los conceptos del juego para evitar confusiones entre frontend, backend y UI.

## Conceptos del juego

| Concepto (español) | Backend event | Frontend / Código | Significado |
|---|---|---|---|
| **Partida** | `MATCH_FINISHED` | `match` | Todo el enfrentamiento, al mejor de 1, 3 o 5 sets. La gana quien se lleva la mayoría de los sets. |
| **Set** | `SET_STARTED` / `SET_SCORE_CHANGED` | `set` | Se juega hasta **3 puntos exactos**. Si te pasás de 3, lo perdés. |
| **Mano / Repartida** | `ROUND_STARTED` / `ROUND_ENDED` | `round` | Una sola repartida de cartas dentro de un set. Contiene hasta 3 bazas. Termina cuando un jugador llega a 2 bazas o se resuelve el truco/envido. |
| **Baza** | `HAND_RESOLVED` | `hand` / `playedHand` | Una jugada de una carta de cada jugador dentro de una mano. |
| **Cartas del jugador** | `HAND_DEALT` | `myCards` | Las 3 cartas repartidas al jugador local al inicio de una mano. |

## Reglas clave que afectan al producto

- **Un set se gana llegando a exactamente 3 puntos**. Pasarse de 3 implica perder inmediatamente.
- **Las partidas** son "al mejor de 1, 3 o 5 sets". El default es **mejor de 3**.
- El modal que muestra el progreso de la partida (`SetWonDialogComponent`) debe abrirse cuando cambia `SET_SCORE_CHANGED`, **no** en `ROUND_ENDED`.
  - `ROUND_ENDED` solo indica que terminó una mano/repartida. El marcador de sets (`setsWonPlayerOne/Two`) todavía no cambió.
  - `SET_SCORE_CHANGED` indica que alguien ganó (o perdió por pasarse) un set, por lo tanto el marcador de sets avanza.

## Anti-patrones a evitar

| ❌ Evitar | ✅ Usar |
|---|---|
| Llamar "ronda", "game" o "partida" a un set | Llamarlo **set** |
| Llamar "serie" o "match" a la partida en la interfaz | Llamarla **partida**; `match` es sólo para el código |
| Llamar "mano" a una baza | Llamarla **baza**; **mano** es la repartida completa |
| Abrir modal de progreso de la partida en `ROUND_ENDED` | Abrirlo en `SET_SCORE_CHANGED` |
| `RoundWonDialog` para progreso de la partida | `SetWonDialog` |

## Eventos WebSocket — resumen

| Evento | ¿Cuándo llega? | ¿Abre modal? |
|---|---|---|
| `ROUND_STARTED` | Empieza una nueva mano/repartida | No |
| `ROUND_ENDED` | Terminó la mano actual | No |
| `HAND_DEALT` | Se repartieron cartas al jugador | No |
| `HAND_RESOLVED` | Terminó una baza | No |
| `SET_STARTED` | Empieza un nuevo set | No |
| `SET_SCORE_CHANGED` | Cambió el marcador de sets | Sí (`SetWonDialog`) |
| `MATCH_FINISHED` | Terminó la partida completa | Sí (`SetWonDialog` con `matchFinished=true`) |
| `ENVIDO_RESOLVED` | Se resolvió un envido | Sí (`EnvidoResultDialog`) |

## Ubicaciones de código relevantes

- `src/app/features/match/models/match-ws-events.ts` — definición de eventos y payloads del contrato WebSocket.
- `src/app/features/match/services/match-state.service.ts` — emite `setWon$` cuando detecta `SET_SCORE_CHANGED`.
- `src/app/features/match/components/set-won-dialog/` — modal de progreso de la partida / fin de partida.
- `src/app/features/match/reducers/match-event.reducer.ts` — reducer de estado; `ROUND_ENDED` actualiza `currentRound.status = 'FINISHED'` pero no toca el marcador de sets.
