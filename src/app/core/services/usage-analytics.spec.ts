import { routes } from '../../app.routes';
import { anonymizeUrl, startUsageAnalytics } from './usage-analytics';

type FakeWindow = Window & {
  trucoBeforeSend?: (type: string, payload: Record<string, unknown>) => Record<string, unknown>;
};

function fakeWindow(hostname: string, navigator: Record<string, unknown> = {}): FakeWindow {
  return {
    location: { hostname },
    navigator,
    document: document.implementation.createHTMLDocument(),
  } as unknown as FakeWindow;
}

describe('anonymizeUrl', () => {
  it.each([
    ['https://truco.ezevillo.com/', '/'],
    ['https://truco.ezevillo.com/reglas', '/reglas'],
    ['https://truco.ezevillo.com/lobby/vs-bots', '/lobby/vs-bots'],
    ['https://truco.ezevillo.com/match/8f1c-22', '/match/:matchId'],
    ['https://truco.ezevillo.com/spectate/8f1c-22', '/spectate/:matchId'],
    ['https://truco.ezevillo.com/join/ABC123', '/join/:joinCode'],
    ['https://truco.ezevillo.com/league/77', '/league/:leagueId'],
    ['https://truco.ezevillo.com/cup/77', '/cup/:cupId'],
    ['https://truco.ezevillo.com/profile/juancho', '/profile/:username'],
    ['/profile/juancho', '/profile/:username'],
    ['https://truco.ezevillo.com/algo/juancho', '/no-encontrada'],
  ])('%s se manda como %s', (url, expected) => {
    expect(anonymizeUrl(url, routes)).toBe(expected);
  });

  it('del query string conserva sólo la campaña', () => {
    expect(
      anonymizeUrl(
        'https://truco.ezevillo.com/login?returnUrl=%2Fjoin%2FABC123&utm_source=reddit#x',
        routes,
      ),
    ).toBe('/login?utm_source=reddit');
    expect(
      anonymizeUrl('https://truco.ezevillo.com/lobby/online?inviteFriend=juancho', routes),
    ).toBe('/lobby/online');
  });

  it('de un sitio ajeno conserva origen y path', () => {
    expect(anonymizeUrl('https://www.reddit.com/r/argentina/?q=algo#x', routes)).toBe(
      'https://www.reddit.com/r/argentina/',
    );
  });

  it('sin una URL válida no manda nada', () => {
    expect(anonymizeUrl('', routes)).toBe('');
    expect(anonymizeUrl(undefined, routes)).toBe('');
    expect(anonymizeUrl('https://', routes)).toBe('');
  });
});

describe('startUsageAnalytics', () => {
  it('en el dominio público carga Umami con la etiqueta de Truco', () => {
    const win = fakeWindow('truco.ezevillo.com');
    startUsageAnalytics(routes, win);

    const script = win.document.querySelector('script');
    expect(script?.src).toBe('https://cloud.umami.is/script.js');
    expect(script?.getAttribute('data-tag')).toBe('truco-a-3');
    expect(script?.getAttribute('data-domains')).toBe('truco.ezevillo.com');
    expect(script?.getAttribute('data-before-send')).toBe('trucoBeforeSend');
  });

  it('limpia la URL, el referrer y el título antes de mandarlos', () => {
    const win = fakeWindow('truco.ezevillo.com');
    startUsageAnalytics(routes, win);

    expect(
      win.trucoBeforeSend?.('event', {
        title: 'Perfil de juancho — Truco a 3',
        url: 'https://truco.ezevillo.com/match/8f1c-22',
        referrer: '/profile/juancho',
      }),
    ).toEqual({ title: '', url: '/match/:matchId', referrer: '/profile/:username' });
  });

  it.each([
    ['desarrollo y Capacitor', 'localhost', {}],
    ['otro dominio', 'algo.trycloudflare.com', {}],
    ['Do Not Track', 'truco.ezevillo.com', { doNotTrack: '1' }],
    ['Global Privacy Control', 'truco.ezevillo.com', { globalPrivacyControl: true }],
  ])('no carga nada con %s', (_case, hostname, navigator) => {
    const win = fakeWindow(hostname, navigator);
    startUsageAnalytics(routes, win);
    expect(win.document.querySelector('script')).toBeNull();
  });
});
