/**
 * Nombre con el que los demás ven al jugador. Los invitados no tienen username:
 * el backend los muestra como `Invitado-` y el principio de su id.
 */
export function displayNameOf(username: string | null, playerId: string | null): string | null {
  if (username) {
    return username;
  }
  return playerId ? `Invitado-${playerId.slice(0, 8)}` : null;
}
