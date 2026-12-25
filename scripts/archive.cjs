// Bundle a dated copy of genuine DHMZ responses for offline design review.
// Never runs in the Expo application or the live preview server.
const fs = require('node:fs'),
  path = require('node:path');
const { routes } = require('./dhmz.cjs');
const { gzipSync } = require('node:zlib');
async function run() {
  const target = process.argv[2] || 'build/RasoWeather.html';
  const base = path.resolve('dist');
  const read = (p) => fs.readFileSync(path.join(base, p), 'utf8');
  const archive = {};
  await Promise.all(
    [...routes].map(async ([name, url]) => {
      const res = await fetch(url, { signal: AbortSignal.timeout(20000), redirect: 'error' });
      if (!res.ok) throw Error('HTTP ' + res.status + ' ' + name);
      const bytes = Buffer.from(await res.arrayBuffer());
      if (!bytes.length || bytes.length > 8000000) throw Error('Invalid size ' + name);
      // A raw national meteogram would add almost 9 MB of Base64 to the preview.
      const compress = name === '7d_graf_i_simboli.xml';
      archive['/dhmz/' + name] = [
        (compress ? gzipSync(bytes) : bytes).toString('base64'),
        res.headers.get('content-type'),
        res.headers.get('last-modified'),
        compress,
      ];
    }),
  );
  const time = new Intl.DateTimeFormat('hr-HR', {
    timeZone: 'Europe/Zagreb',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date());
  const shim = `<script>
   window.__MR_ARCHIVE__=${JSON.stringify(time)};
   (function(){
     const entries=${JSON.stringify(archive).replace(/</g, '\\u003c')};
     const fallback=window.fetch.bind(window);
     window.fetch=async (url,options)=>{
       const item=entries[String(url)];
       if(!Array.isArray(item))return fallback(url,options);
       const [body,type,modified,compressed]=item;
       const bytes=Uint8Array.from(atob(body),c=>c.charCodeAt(0));
       const data=compressed?new Response(bytes).body.pipeThrough(new DecompressionStream('gzip')):bytes;
       return new Response(data,{headers:{'Content-Type':type,...(modified?{'Last-Modified':modified}:{})}});
     };
   })();
  </script>`;
  let html = read('index.html').replace('lang="en"', 'lang="hr"');
  const tag = /<script src="(\/_expo\/static\/js\/web\/[^"]+\.js)" defer><\/script>/;
  const entry = html.match(tag)?.[1];
  if (!entry) throw Error('Expo entry not found');
  let js = read(entry).replace(/"\/assets\/[^"]+?\.ttf"/g, (s) =>
    JSON.stringify(
      'data:font/ttf;base64,' + fs.readFileSync(path.join(base, JSON.parse(s))).toString('base64'),
    ),
  );
  js = js.replace(/<\/script/gi, '<\\/script');
  html = html.replace(tag, () => shim + '<script>' + js + '\n</script>');
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, html);
  console.log(target, time);
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
