// Lectura de los `_links` HAL de los lobbies públicos (partidas y ligas).

/** Extrae el joinCode de `/api/join/{joinCode}`. */
export function joinCodeFromHref(href: string | undefined): string | null {
  if (!href) {
    return null;
  }
  const segment = href.split('/').filter(Boolean).pop();
  return segment ?? null;
}

/** Extrae el cursor `after` de un href de paginación; null si no hay. */
export function cursorFromHref(href: string | undefined): string | null {
  if (!href) {
    return null;
  }
  const query = href.includes('?') ? href.slice(href.indexOf('?') + 1) : '';
  return new URLSearchParams(query).get('after');
}
