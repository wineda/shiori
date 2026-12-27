/* YourFumi — Service Worker
   役割：アプリ本体（HTML/CSS/JS/フォント/アイコン/manifest）だけをキャッシュし、
   オフライン起動を可能にする。
   重要：ユーザーデータ（IndexedDB）は SW の管轄外。ここでは一切触れない。
        キャッシュの更新・削除をしても IndexedDB は消えない（別枠）。 */

const CACHE = 'fumi-shell-v75';

// プリキャッシュするアプリ本体。バージョンを上げたら CACHE 名も上げる。
const SHELL = [
  './',
  './index.html',
  './css/tokens.css',
  './css/base.css',
  './css/components.css',
  './css/shell.css',
  './css/screens.css',
  './js/main.js',
  './js/ui/kit.js',
  './js/ui/shell.js',
  './js/ui/share.js',
  './js/ui/utsuroi.js',
  './js/ui/fubako.js',
  './js/ui/enikki.js',
  './js/ui/history.js',
  './js/ui/search.js',
  './js/ui/reflect.js',
  './js/ui/letter.js',
  './js/ui/murmur.js',
  './js/ui/settings.js',
  './js/core/store.js',
  './js/core/dates.js',
  './js/core/i18n.js',
  './js/i18n/en.js',
  './js/core/model.js',
  './js/core/merge.js',
  './js/core/backup.js',
  './js/core/ai.js',
  './js/core/markdown.js',
  './js/core/sync.js',
  './manifest.webmanifest',
  './fonts/KleeOne-400.woff2',
  './fonts/KleeOne-600.woff2',
  './fonts/ZenKakuGothicNew-400.woff2',
  './fonts/ZenKakuGothicNew-500.woff2',
  './fonts/ZenKakuGothicNew-700.woff2',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-192-maskable.png',
  './icons/icon-512-maskable.png',
  './icons/apple-touch-icon.png',
  './icons/mark.svg',
  './icons/favicon.svg'
];

/* index.html が「この版のもの」か確かめる。
   index.html が読む JS / CSS がすべて SHELL にあり、JS を 1 つは読んでいれば、この版の index.html とみなす。
   配信の途中で index.html と service-worker.js の新旧がずれることがある（CDN の持ち越し・更新の確認の失敗）。
   版の違う index.html をキャッシュに入れると、入口の JS や CSS が見つからず、画面が出なくなる。
   ・install：ずれていたら取り込みをやめる（いまの版がそのまま動きつづけ、次に開いたときにやり直す）
   ・ページ遷移の裏の更新：ずれていたらキャッシュを書き換えない（新しい版の Service Worker が一式を入れ替える） */
const SHELL_SET = new Set(SHELL.map((u) => u.replace(/^\.\//, '')));
function indexMatches(html) {
  const refs = [];
  const re = /<(?:script|link)\b[^>]*?\s(?:src|href)\s*=\s*["']([^"'#?]+\.(?:js|css))["']/gi;
  let m;
  while ((m = re.exec(html))) {
    const u = m[1];
    if (/^[a-z][a-z0-9+.-]*:|^\/\//i.test(u)) continue;   // 別オリジンは対象外
    refs.push(u.replace(/^\.\//, ''));
  }
  return refs.some((u) => /\.js$/.test(u)) && refs.every((u) => SHELL_SET.has(u));
}
async function isOwnIndex(res) {
  if (!res || !res.ok || res.type !== 'basic') return false;
  try { return indexMatches(await res.clone().text()); } catch (e) { return false; }
}

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      // cache:'reload' でブラウザのHTTPキャッシュを飛ばし、必ずネットワークから
      // 最新を取る。これが無いと、新バージョンのSWが「HTTPキャッシュに残った
      // 古い JS 等」をプリキャッシュしてしまい、更新が反映されない。
      .then((c) => Promise.all(SHELL.map((u) => c.add(new Request(u, { cache: 'reload' })))).then(() => c))
      .then(async (c) => {
        // 取り込んだ index.html がこの版のものでなければ、取り込みをやめる（いまの版が動きつづける）
        for (const u of ['./index.html', './']) {
          if (!(await isOwnIndex(await c.match(u)))) {
            throw new Error('index.html がこの版（' + CACHE + '）のものではありません。次に開いたときにやり直します。');
          }
        }
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  // GET 以外・別オリジンは素通し（IndexedDB はそもそも fetch を経由しない）。
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // 紹介ページ（lp/）はアプリの外。素通しして、アプリの画面を返したりキャッシュに入れたりしない。
  const lp = new URL('./lp', self.location.href).pathname;
  if (url.pathname === lp || url.pathname.startsWith(lp + '/')) return;

  // ページ遷移（アプリ起動）はキャッシュのシェルを最優先で返し、裏で更新する。
  // 裏の更新でキャッシュを書き換えるのは、この版の index.html のときだけ（版を混ぜない）。
  if (req.mode === 'navigate') {
    const net = fetch(req);
    e.waitUntil(
      net.then((res) => {
        const copy = res.clone();   // ページが本文を読み始める前に写しを取る
        return isOwnIndex(copy).then((own) => own && caches.open(CACHE).then((c) => c.put('./index.html', copy)));
      }).catch(() => {})
    );
    e.respondWith(caches.match('./index.html').then((cached) => cached || net.catch(() => cached)));
    return;
  }

  // それ以外の同一オリジン GET：キャッシュ優先、無ければ取得してキャッシュ。
  e.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      });
    })
  );
});
