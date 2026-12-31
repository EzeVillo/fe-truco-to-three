import type { Routes } from '@angular/router';

/**
 * Medición de visitas con Umami, en el mismo sitio que los demás proyectos de ezevillo.com y
 * separada por etiqueta. Sólo cuenta páginas vistas: una vista de `/match/:matchId` es una partida.
 */
const HOSTNAME = 'truco.ezevillo.com';
const WEBSITE_ID = '3a2b42f0-b1a7-4a50-be31-208570e49c88';
const SCRIPT_URL = 'https://cloud.umami.is/script.js';
const TAG = 'truco-a-3';

const CAMPAIGN_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
const UNKNOWN_PATH = '/no-encontrada';

type Payload = Record<string, unknown>;
type BeforeSend = (type: string, payload: Payload) => Payload;

/** Patrón de la ruta que corresponde al path: `/match/abc` → `/match/:matchId`. */
function routePattern(pathname: string, routes: Routes): string {
  const segments = pathname.split('/').filter(Boolean);
  const route = routes.find(({ path }) => {
    if (path === undefined || path === '**') {
      return false;
    }
    const pattern = path.split('/').filter(Boolean);
    return (
      pattern.length === segments.length &&
      pattern.every((part, i) => part.startsWith(':') || part === segments[i])
    );
  });
  return route ? `/${route.path}` : UNKNOWN_PATH;
}

/**
 * Deja la URL sin datos de nadie: las propias llevan usernames, códigos de sala e ids, así que se
 * manda el patrón de la ruta y, del query string, sólo la campaña. De las ajenas (referrer), el
 * origen y el path.
 */
export function anonymizeUrl(value: unknown, routes: Routes): string {
  if (typeof value !== 'string' || !value) {
    return '';
  }
  let url: URL;
  try {
    url = new URL(value, `https://${HOSTNAME}`);
  } catch {
    return '';
  }
  if (url.hostname !== HOSTNAME) {
    return `${url.origin}${url.pathname}`;
  }

  const campaign = new URLSearchParams();
  for (const key of CAMPAIGN_KEYS) {
    const param = url.searchParams.get(key);
    if (param) {
      campaign.set(key, param.slice(0, 100));
    }
  }
  const query = campaign.toString();
  return `${routePattern(url.pathname, routes)}${query ? `?${query}` : ''}`;
}

/**
 * Carga Umami sólo en el dominio público: quedan afuera desarrollo, túneles y las apps de Capacitor.
 * Respeta Do Not Track y Global Privacy Control. Si el script no carga, el juego sigue igual.
 */
export function startUsageAnalytics(routes: Routes, win: Window = window): void {
  const { doNotTrack, globalPrivacyControl } = win.navigator as Navigator & {
    globalPrivacyControl?: boolean;
  };
  if (win.location.hostname !== HOSTNAME || doNotTrack === '1' || globalPrivacyControl) {
    return;
  }

  const beforeSend: BeforeSend = (_type, payload) => ({
    ...payload,
    // El título del perfil lleva el username.
    title: '',
    url: anonymizeUrl(payload['url'], routes),
    referrer: anonymizeUrl(payload['referrer'], routes),
  });
  (win as unknown as { trucoBeforeSend: BeforeSend }).trucoBeforeSend = beforeSend;

  const script = win.document.createElement('script');
  script.src = SCRIPT_URL;
  script.defer = true;
  script.dataset['websiteId'] = WEBSITE_ID;
  script.dataset['domains'] = HOSTNAME;
  script.dataset['tag'] = TAG;
  script.dataset['beforeSend'] = 'trucoBeforeSend';
  script.dataset['excludeHash'] = 'true';
  script.dataset['doNotTrack'] = 'true';
  win.document.head.append(script);
}
