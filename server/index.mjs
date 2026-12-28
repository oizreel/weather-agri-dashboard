import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { warnings } from './warnings.mjs';
import { stationRain } from './ims.mjs';

try { process.loadEnvFile(fileURLToPath(new URL('../.env', import.meta.url))); } catch { /* אין .env */ }

const DIST = fileURLToPath(new URL('../dist', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const send = (status, body) => { res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(body)); };
  try {
    if (url.pathname.startsWith('/api/')) {
      const lat = Number(url.searchParams.get('lat')), lon = Number(url.searchParams.get('lon'));
      if (!url.searchParams.has('lat') || !(Math.abs(lat) <= 90) || !(Math.abs(lon) <= 180)) return send(400, { error: 'חסר מיקום תקין' });
      if (url.pathname === '/api/warnings') return send(200, await warnings(lat, lon));
      if (url.pathname === '/api/ims/rain') {
        const from = url.searchParams.get('from') ?? '';
        const age = Date.now() - Date.parse(from);
        if (!/^\d{4}-\d{2}-01$/.test(from) || !(age >= 0 && age < 400 * 86400_000)) return send(400, { error: 'תאריך התחלה לא תקין' });
        return send(200, await stationRain(lat, lon, from));
      }
      return send(404, { error: 'לא נמצא' });
    }
    let file = normalize(join(DIST, decodeURIComponent(url.pathname)));
    if (!file.startsWith(DIST + sep) || !extname(file)) file = join(DIST, 'index.html');
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    res.end(body);
  } catch (e) {
    if (url.pathname.startsWith('/api/')) send(e.status ?? 502, { error: e.message === 'fetch failed' || e.name === 'TimeoutError' ? 'אין חיבור למקור הנתונים' : e.message });
    else { res.writeHead(404); res.end('not found'); }
  }
}).listen(Number(process.env.PORT) || 8787, process.env.HOST || '127.0.0.1', function () {
  console.log(`http://localhost:${this.address().port}`);
});
