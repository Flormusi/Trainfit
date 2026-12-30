import { watchForNewVersion } from '../autoUpdate';

const MIN = 60_000;
const html = (file: string) => `<script type="module" src="/assets/${file}"></script>`;

function setup(published: string | Error, loaded = 'index-old.js') {
  document.head.innerHTML = loaded ? html(loaded) : '';
  document.body.innerHTML = '<input id="campo">';
  let time = 0;
  const reload = jest.fn();
  const fetchHtml = jest.fn(() =>
    published instanceof Error ? Promise.reject(published) : Promise.resolve(html(published)));
  const stop = watchForNewVersion({ fetchHtml, reload, now: () => time });
  const visibility = async (state: string, minutes = 0) => {
    time += minutes * MIN;
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
    document.dispatchEvent(new Event('visibilitychange'));
    await new Promise(r => setTimeout(r, 0));
  };
  const away = async (minutes: number) => { await visibility('hidden'); await visibility('visible', minutes); };
  return { reload, fetchHtml, away, stop };
}

let current: { stop: () => void };
afterEach(() => current.stop());

test('recarga si al volver hay una versión nueva', async () => {
  const t = (current = setup('index-new.js'));
  await t.away(31);
  expect(t.reload).toHaveBeenCalledTimes(1);
});

test('no recarga si la versión es la misma', async () => {
  const t = (current = setup('index-old.js'));
  await t.away(31);
  expect(t.reload).not.toHaveBeenCalled();
});

test('una salida corta no toca la pantalla', async () => {
  const t = (current = setup('index-new.js'));
  await t.away(29);
  expect(t.fetchHtml).not.toHaveBeenCalled();
  expect(t.reload).not.toHaveBeenCalled();
});

test('no recarga mientras hay un campo en uso', async () => {
  const t = (current = setup('index-new.js'));
  document.getElementById('campo')!.focus();
  await t.away(31);
  expect(t.reload).not.toHaveBeenCalled();
});

test('sin conexión no hace nada', async () => {
  const t = (current = setup(new Error('offline')));
  await t.away(31);
  expect(t.reload).not.toHaveBeenCalled();
});

test('en desarrollo, sin archivos publicados, no vigila', async () => {
  const t = (current = setup('index-new.js', ''));
  await t.away(31);
  expect(t.fetchHtml).not.toHaveBeenCalled();
});
