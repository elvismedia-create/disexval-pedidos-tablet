// Para probar en el ordenador sin Vercel: `node dev-server.js` y abrir http://localhost:3000
// Sin WC_KEY arranca en modo demostración (PIN 1234). No hace falta instalar nada.
const http = require('http'), fs = require('fs'), path = require('path');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const PUB = path.join(__dirname, 'public');
http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  res.status = c => { res.statusCode = c; return res; };
  res.json = o => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };
  if (url.pathname.startsWith('/api/')) {
    const nombre = path.basename(url.pathname);
    const f = path.join(__dirname, 'api', nombre + '.js');
    if (nombre.startsWith('_') || !fs.existsSync(f)) return res.status(404).json({ error: 'no existe' });
    req.query = Object.fromEntries(url.searchParams);
    try { await require(f)(req, res); } catch (e) { res.status(500).json({ error: e.message }); }
    return;
  }
  let f = path.join(PUB, url.pathname === '/' ? 'index.html' : path.normalize(url.pathname));
  if (!f.startsWith(PUB) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(PUB, 'index.html');
  res.setHeader('Content-Type', TIPOS[path.extname(f)] || 'application/octet-stream');
  fs.createReadStream(f).pipe(res);
}).listen(process.env.PORT || 3000, () => console.log('App en http://localhost:' + (process.env.PORT || 3000)));
