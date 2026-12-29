import type { AchievementDefinition } from '../../../core/models/profile.models';

export const ACHIEVEMENT_CATALOG: Record<string, AchievementDefinition> = {
  WIN_SET_AS_PIE_WITH_0_MANO_BUSTS_ON_ENVIDO_AT_2_2: {
    code: 'WIN_SET_AS_PIE_WITH_0_MANO_BUSTS_ON_ENVIDO_AT_2_2',
    name: 'El pie de las figuras',
    description:
      'Con el set 2-2, eras pie y tenías 0 tantos (todas figuras): el mano te ganó el envido, se pasó de 3 con esos puntos y ganaste el set.',
  },
  WIN_SET_AS_MANO_WITH_33_VIA_FALTA_ENVIDO_AT_2_2: {
    code: 'WIN_SET_AS_MANO_WITH_33_VIA_FALTA_ENVIDO_AT_2_2',
    name: 'El mano manda',
    description: 'Ganaste siendo mano con falta envido querida y 33 tantos, con el set 2-2.',
  },
  WIN_SET_BUST_OPPONENT_VIA_QUIERO_Y_ME_VOY_AL_MAZO: {
    code: 'WIN_SET_BUST_OPPONENT_VIA_QUIERO_Y_ME_VOY_AL_MAZO',
    name: 'Quiero y me voy',
    description:
      'El rival te cantó truco y respondiste "quiero y me voy al mazo": se llevó los puntos, se pasó de 3 y ganaste el set.',
  },
  WIN_HAND_UNCONTESTED_WITH_ANCHO_DE_ESPADA: {
    code: 'WIN_HAND_UNCONTESTED_WITH_ANCHO_DE_ESPADA',
    name: 'El macho manda',
    description:
      'Jugaste el ancho de espada y el round terminó ahí, a tu favor, sin que el rival llegara a tirar su carta.',
  },
  FOLD_BEFORE_ANY_CARD_IS_PLAYED: {
    code: 'FOLD_BEFORE_ANY_CARD_IS_PLAYED',
    name: 'Retirada anticipada',
    description: 'Te fuiste al mazo en un round antes de que ninguno de los dos jugara una carta.',
  },
  WIN_SET_THREE_ZERO_VIA_ACCEPTED_RETRUCO: {
    code: 'WIN_SET_THREE_ZERO_VIA_ACCEPTED_RETRUCO',
    name: 'One Shot I',
    description: 'Ganaste un set 3 a 0 desde 0-0 mediante un retruco aceptado.',
  },
  WIN_SET_THREE_ZERO_VIA_REAL_OR_FALTA_ENVIDO: {
    code: 'WIN_SET_THREE_ZERO_VIA_REAL_OR_FALTA_ENVIDO',
    name: 'One Shot II',
    description: 'Ganaste un set 3 a 0 desde 0-0 con un único canto de real envido o falta envido.',
  },
  WIN_SET_FROM_2_2_WITHOUT_CALLS_IN_ROUND: {
    code: 'WIN_SET_FROM_2_2_WITHOUT_CALLS_IN_ROUND',
    name: 'A cartas limpias',
    description: 'Ganaste un set desde 2-2 en un round donde no se cantó ni envido ni truco.',
  },
  WIN_SET_BUST_OPPONENT_VIA_VALE_CUATRO_LOSS_AT_0_0: {
    code: 'WIN_SET_BUST_OPPONENT_VIA_VALE_CUATRO_LOSS_AT_0_0',
    name: 'Ambición fatal',
    description:
      'Con el set 0-0, el rival ganó el round con un vale cuatro querido: sumó 4 puntos, se pasó de 3 y ganaste el set.',
  },
  WIN_SET_BUST_RIVAL_VIA_FOLD_AFTER_ACCEPTED_TRUCO_WITH_NO_CARDS: {
    code: 'WIN_SET_BUST_RIVAL_VIA_FOLD_AFTER_ACCEPTED_TRUCO_WITH_NO_CARDS',
    name: 'No cards, no win',
    description:
      'Cantaste truco cuando el rival ya no tenía cartas, lo quiso y te fuiste al mazo: se llevó los puntos, se pasó de 3 y ganaste el set.',
  },
  REACH_CAMPAIGN_TOP_ONE: {
    code: 'REACH_CAMPAIGN_TOP_ONE',
    name: 'La cima',
    description: 'Alcanzaste el puesto #1 del ranking del modo campaña.',
  },
  DEFEAT_ALL_CAMPAIGN_RIVALS: {
    code: 'DEFEAT_ALL_CAMPAIGN_RIVALS',
    name: 'Cien de cien',
    description: 'Le ganaste al menos una vez a cada uno de los 100 bots del modo campaña.',
  },
  UNLOCK_ALL_CAMPAIGN_BOTS_IN_CASUAL: {
    code: 'UNLOCK_ALL_CAMPAIGN_BOTS_IN_CASUAL',
    name: 'Colección completa',
    description:
      'Desbloqueaste los 100 bots de campaña para el modo casual: les sacaste 3 victorias de ventaja o más a cada uno.',
  },
};
