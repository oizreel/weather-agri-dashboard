/** כניסה בסיסמה אחת: עוגייה חתומה ל-90 יום. החלפת הסיסמה מנתקת את כל המכשירים. */
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

const DAYS = 90;
const digest = (s) => createHash('sha256').update(s).digest();
const same = (a, b) => timingSafeEqual(digest(a), digest(b));

export function createAuth(password, now = Date.now) {
  const sign = (exp) => createHmac('sha256', digest(password)).update(String(exp)).digest('base64url');
  const fails = new Map();

  const loggedIn = (req) => {
    const [exp, mac] = (req.headers.cookie ?? '').match(/(?:^|;\s*)wx_auth=([^;]+)/)?.[1].split('.') ?? [];
    return !!mac && Number(exp) > now() && same(mac, sign(exp));
  };

  const page = (res, status, message = '') => {
    res.writeHead(status, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
    res.end(`<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>כניסה</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0a1120;color:#eef3fb;font-family:system-ui,sans-serif}form{display:flex;flex-direction:column;gap:12px;width:min(320px,86vw)}input,button{font-size:16px;padding:12px;border-radius:10px;border:1px solid #233250}input{background:#111b2e;color:#eef3fb}button{background:#3b82f6;color:#fff;border:0}</style></head>
<body><form method="post" action="/login"><h1>מזג אוויר וחקלאות</h1><input type="hidden" name="username" value="owner" autocomplete="username"><input type="password" name="password" aria-label="סיסמה" placeholder="סיסמה" autocomplete="current-password" required autofocus><button>כניסה</button><div role="alert">${message}</div></form></body></html>`);
  };

  async function login(req, res) {
    // הכתובת האחרונה היא זו שהפרוקסי של האחסון הוסיף
    const ip = String(req.headers['x-forwarded-for'] ?? req.socket.remoteAddress).split(',').at(-1).trim();
    const f = fails.get(ip);
    if (f && f.until > now() && f.count >= 10) return page(res, 429, 'יותר מדי ניסיונות. נסו שוב בעוד רבע שעה.');
    let body = '';
    for await (const chunk of req) { body += chunk; if (body.length > 2000) return page(res, 413, 'בקשה גדולה מדי'); }
    if (!same(new URLSearchParams(body).get('password') ?? '', password)) {
      const cur = fails.get(ip);
      fails.set(ip, cur && cur.until > now() ? { ...cur, count: cur.count + 1 } : { count: 1, until: now() + 15 * 60_000 });
      return page(res, 401, 'סיסמה שגויה');
    }
    fails.delete(ip);
    const exp = now() + DAYS * 86400_000;
    const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
    res.writeHead(303, { location: '/', 'set-cookie': `wx_auth=${exp}.${sign(exp)}; Path=/; Max-Age=${DAYS * 86400}; HttpOnly; SameSite=Lax${secure}` });
    res.end();
  }

  /** true אם הבקשה טופלה כאן (לא מחוברים) */
  return async function guard(req, res, path) {
    if (path === '/login' && req.method === 'POST') { await login(req, res); return true; }
    if (loggedIn(req)) return false;
    if (path.startsWith('/api/')) { res.writeHead(401, { 'content-type': 'application/json' }); res.end('{"error":"נדרשת כניסה מחדש"}'); }
    else page(res, 200);
    return true;
  };
}
