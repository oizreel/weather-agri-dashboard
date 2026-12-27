import { spawn, spawnSync } from 'node:child_process';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const env = { ...process.env, PORT: '0', HOST: '127.0.0.1', APP_PASSWORD: 'correct-horse-9' };
let proc: ReturnType<typeof spawn>;
let base = '';

beforeAll(async () => {
  proc = spawn('node', ['server/index.mjs'], { env });
  base = await new Promise((ok) => proc.stdout!.on('data', (d) => ok(String(d).trim())));
});
afterAll(() => { proc.kill(); });

const login = (password: string) => fetch(`${base}/login`, { method: 'POST', redirect: 'manual', body: new URLSearchParams({ password }) });

describe('password gate', () => {
  it('blocks pages and API without a session', async () => {
    expect(await (await fetch(base)).text()).toContain('name="password"');
    expect((await fetch(`${base}/api/warnings?lat=32&lon=35`)).status).toBe(401);
    expect((await fetch(`${base}/healthz`)).status).toBe(200);
  });
  it('accepts the right password and rejects a forged cookie', async () => {
    const res = await login('correct-horse-9');
    expect(res.status).toBe(303);
    const cookie = res.headers.get('set-cookie')!.split(';')[0];
    expect((await fetch(`${base}/api/nothing?lat=1&lon=1`, { headers: { cookie } })).status).toBe(404);
    expect((await fetch(`${base}/api/nothing?lat=1&lon=1`, { headers: { cookie: cookie.slice(0, -2) + 'xx' } })).status).toBe(401);
  });
  it('locks out after repeated failures', async () => {
    for (let i = 0; i < 10; i++) expect((await login('nope')).status).toBe(401);
    expect((await login('correct-horse-9')).status).toBe(429);
  });
  it('refuses to listen publicly without a password', () => {
    const r = spawnSync('node', ['server/index.mjs'], { env: { ...env, HOST: '0.0.0.0', APP_PASSWORD: '' }, timeout: 5000 });
    expect(r.status).toBe(1);
  });
});
