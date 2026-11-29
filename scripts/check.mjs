// Checks for app/index.html, no dependencies: `node scripts/check.mjs`
// 1. the page's module script parses; 2. curlFetch handles real curl output shapes;
// 3. token refresh is single-flight. Lint separately: `npx @biomejs/biome@2.2.0 lint scripts/.app.mjs`.
import { readFileSync, writeFileSync } from 'node:fs';
import { EventEmitter } from 'node:events';
import { execFileSync } from 'node:child_process';

const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8');
const script = html.split('<script type="module">')[1].split('</script>')[0];
const out = new URL('./.app.mjs', import.meta.url);
writeFileSync(out, script);
execFileSync(process.execPath, ['--check', out.pathname]);
console.log('✓ module script parses');

const slice = (from, to) => script.slice(script.indexOf(from), script.indexOf(to));
let failures = 0;
const expect = (name, ok, got) => { console.log(`${ok ? '✓' : '✗'} ${name}${ok ? '' : ` (got ${got})`}`); if (!ok) failures++; };

// --- curlFetch against a fake curl process -------------------------------------------------
let lines = [];
const desktop = { childProcess: { spawn: () => {
  const p = new EventEmitter();
  p.stdout = new EventEmitter();
  p.stdin = { write: async () => {}, end: async () => {} };
  p.kill = () => { p.killed = true; setTimeout(() => p.emit('close', null), 0); };
  setTimeout(async () => {
    for (const c of lines) {
      if (p.killed) return;
      if (c === 'WAIT') { await new Promise((r) => setTimeout(r, 50)); continue; }
      p.stdout.emit('data', c);
    }
    if (!p.killed) p.emit('close', 0);
  }, 0);
  return p;
} } };
const curlFetch = new Function('desktop', `${slice('function curlFetch(', 'const hf =')}; return curlFetch;`)(desktop);
const settle = (pr) => Promise.race([pr.then((v) => ['ok', v], (e) => ['err', e.name]), new Promise((r) => setTimeout(() => r(['hang']), 1500))]);
const NL = '\r\n';

lines = [`HTTP/2 200${NL}content-type: text/event-stream${NL}${NL}data: a`, `${NL}${NL}data: b`];
let [k, v] = await settle(curlFetch('x').then((r) => r.text()));
expect('streams the body after the headers', k === 'ok' && v === `data: a${NL}${NL}data: b`, v);

lines = [`HTTP/1.1 100 Continue${NL}${NL}HTTP/2 402${NL}${NL}{"error":"credits"}`];
[k, v] = await settle(curlFetch('x').then(async (r) => `${r.status} ${await r.text()}`));
expect('skips 100 Continue and keeps the real status', v === '402 {"error":"credits"}', v);

lines = [`HTTP/1.1 200 Connection established${NL}${NL}HTTP/2 201${NL}${NL}ok`];
[k, v] = await settle(curlFetch('x').then((r) => r.status));
expect('skips a proxy CONNECT preamble', v === 201, v);

lines = [`not http${NL}${NL}x`];
[k, v] = await settle(curlFetch('x'));
expect('rejects an unparsable status instead of hanging', k === 'err', k);

lines = [`HTTP/2 200${NL}${NL}part `, 'WAIT', 'WAIT', 'WAIT', 'rest'];
[k, v] = await settle((async () => { const ac = new AbortController(); const r = await curlFetch('x', { signal: ac.signal }); setTimeout(() => ac.abort(), 60); return r.text(); })());
expect('an abort errors the stream (AbortError)', k === 'err' && v === 'AbortError', `${k} ${v}`);

lines = [];
[k] = await settle(curlFetch('x'));
expect('no output rejects like a network error', k === 'err', k);

// --- refresh() is single-flight ------------------------------------------------------------
let grants = 0;
const refreshFn = new Function('ctx', `let { session, hy, save, showAuth, CLIENT_ID } = ctx; ${slice('let refreshing = null;', 'async function token()')}; return refresh;`);
const ctx = { session: { refresh_token: 'r1' }, CLIENT_ID: 'c', showAuth: () => {}, save: () => {},
  hy: async () => { grants++; await new Promise((r) => setTimeout(r, 20)); return grants === 1 ? { access_token: 'a' } : { error: 'invalid_grant' }; } };
const refresh = refreshFn(ctx);
const results = await Promise.allSettled([refresh(), refresh(), refresh()]);
expect('three parallel refreshes send one grant', grants === 1 && results.every((r) => r.status === 'fulfilled'), grants);

process.exit(failures ? 1 : 0);
