// La app instalada queda abierta en segundo plano y no vuelve a pedir la página.
// Al volver después de un rato, compara la versión cargada con la publicada.

const AWAY_MS = 30 * 60_000; // Con menos tiempo afuera no se toca: puede haber algo a medio cargar.
const BUILD = /\/assets\/index-[\w-]+\.js/;

type Options = {
  fetchHtml?: () => Promise<string>;
  reload?: () => void;
  now?: () => number;
};

export function watchForNewVersion({
  fetchHtml = () => fetch('/', { cache: 'no-store' }).then(r => r.text()),
  reload = () => window.location.reload(),
  now = Date.now,
}: Options = {}): () => void {
  const loaded = document.querySelector('script[src*="/assets/index-"]')?.getAttribute('src')?.match(BUILD)?.[0];
  if (!loaded) return () => {};

  let hiddenAt: number | null = null;

  const onVisibilityChange = async () => {
    if (document.visibilityState === 'hidden') {
      hiddenAt = now();
      return;
    }
    const wasAway = hiddenAt !== null && now() - hiddenAt >= AWAY_MS;
    hiddenAt = null;
    if (!wasAway) return;

    try {
      const published = (await fetchHtml()).match(BUILD)?.[0];
      const busy = document.activeElement?.matches('input, textarea, select');
      if (published && published !== loaded && !busy) reload();
    } catch {
      // Sin conexión: se vuelve a intentar la próxima vez.
    }
  };

  document.addEventListener('visibilitychange', onVisibilityChange);
  return () => document.removeEventListener('visibilitychange', onVisibilityChange);
}
