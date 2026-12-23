const http = require('node:http'),
  fs = require('node:fs'),
  path = require('node:path');
const { dhmz } = require('./dhmz.cjs');
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.ttf': 'font/ttf',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};
const base = path.resolve(__dirname, '../dist');
if (!fs.existsSync(path.join(base, 'index.html'))) throw Error('Prvo pokreni npm run web:build');
const port = Number(process.env.PORT || 4173);
http
  .createServer((req, res) =>
    dhmz(req, res, () => {
      const pathname = new URL(req.url, 'http://localhost').pathname;
      const file = path.resolve(base, '.' + (pathname === '/' ? '/index.html' : pathname));
      if (!file.startsWith(base + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
        res.writeHead(404);
        return res.end();
      }
      res.setHeader('content-type', types[path.extname(file)] || 'application/octet-stream');
      fs.createReadStream(file).pipe(res);
    }),
  )
  .listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port));
