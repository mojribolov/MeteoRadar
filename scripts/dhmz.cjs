// Dev-only, fixed upstreams. No user-controlled hosts, query strings or redirects.
const names = [
  'hrvatska_n.xml',
  'europa_n.xml',
  'oborina.xml',
  'more_n.xml',
  'uvi.xml',
  'snijeg_n.xml',
  'prognoza_danas.xml',
  'prognoza_sutra.xml',
  'prognoza_izgledi.xml',
  'cap_hr_today.xml',
  'anim_kompozit.gif',
  'kompozit-stat.png',
];
const routes = new Map(
  names.map((name) => [
    name,
    'https://' +
      (name.startsWith('prognoza_')
        ? 'prognoza.hr/'
        : name.startsWith('cap_')
          ? 'meteo.hr/upozorenja/'
          : 'vrijeme.hr/') +
      name,
  ]),
);
routes.set('7d_graf_i_simboli.xml', 'https://meteo.hr/7d_graf_i_simboli.xml');
const cache = new Map(),
  pending = new Map();
async function request(name) {
  const res = await fetch(routes.get(name), { signal: AbortSignal.timeout(12000), redirect: 'error' });
  if (!res.ok) throw Error('HTTP ' + res.status);
  const bytes = Buffer.from(await res.arrayBuffer());
  const type = name.endsWith('.gif')
    ? 'image/gif'
    : name.endsWith('.png')
      ? 'image/png'
      : 'application/xml';
  if (
    bytes.length > 8000000 ||
    !bytes.length ||
    (type === 'image/gif' && !bytes.toString('ascii', 0, 3).startsWith('GIF'))
  )
    throw Error('Invalid response');
  const item = { bytes, type, modified: res.headers.get('last-modified'), until: Date.now() + 60000 };
  cache.set(name, item);
  return item;
}
async function dhmz(req, res, next) {
  const url = new URL(req.url, 'http://localhost');
  if (!url.pathname.startsWith('/dhmz/')) return next();
  const name = url.pathname.slice(6);
  if (!routes.has(name) || !['GET', 'HEAD'].includes(req.method)) {
    res.writeHead(404);
    res.end();
    return;
  }
  try {
    let item = cache.get(name);
    if (!item || item.until < Date.now()) {
      if (!pending.has(name))
        pending.set(
          name,
          request(name).finally(() => pending.delete(name)),
        );
      item = await pending.get(name);
    }
    res.setHeader('content-type', item.type);
    if (item.modified) res.setHeader('last-modified', item.modified);
    res.setHeader('cache-control', 'no-store');
    res.end(req.method === 'HEAD' ? undefined : item.bytes);
  } catch (e) {
    console.error(name, e.message);
    res.writeHead(502);
    res.end();
  }
}
module.exports = { dhmz, routes };
