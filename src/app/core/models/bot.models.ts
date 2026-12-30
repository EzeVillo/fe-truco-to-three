// Modelos de bots — feature 003-lobby-bots
// Fuente: specs/003-lobby-bots/data-model.md §Bot

export interface BotPersonality {
  /** 0–100. Tendencia a bluffear (cantar truco/envido con mano débil). */
  mentiroso: number;
  /** 0–100. Espera que el rival cante envido primero. */
  pescador: number;
  /** 0–100. Velocidad para escalar apuestas (retruco, vale cuatro). */
  temerario: number;
  /** 0–100. Agresividad al cantar envido. */
  envidoso: number;
  /** 0–100. Reserva cartas fuertes para manos posteriores. */
  aguantador: number;
  /** 0–100. Porcentaje de decisiones que toma el solver. Falta en backends anteriores a 3.2.0. */
  pragmatico?: number;
}

export interface Bot {
  /** UUID provisto por el BE. Único en el catálogo. */
  botId: string;
  /** Nombre legible para mostrar en la tarjeta. */
  name: string;
  /** Se muestra al elegir el bot. Los de campaña bloqueados no la traen. */
  personality?: BotPersonality;
}

/**
 * Respuesta de `GET /api/bots` (CONTRATOS_API §9.1). Depende del jugador: la API
 * requiere Bearer token. `casual` son los bots de siempre; `campaignUnlocked` son
 * los bots de campaña que **ese** jugador desbloqueó (historial neto `>= 3` a favor,
 * §7.7). El BE garantiza que un bot de campaña nunca aparece en `casual`.
 */
export interface BotCatalog {
  casual: Bot[];
  campaignUnlocked: Bot[];
}
