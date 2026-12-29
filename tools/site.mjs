// The website on this computer, with made-up numbers: npm run site. The files are served as vercel.json says, and api/ runs as it does on Vercel, with a small Redis of its own in memory.
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname } from 'node:path'
import { fileURLToPath } from 'node:url'

/** As much of Upstash's Redis as api/ uses. */
export async function createRedis() {
  const data = new Map(), of = (key, empty) => data.get(key) ?? (data.set(key, empty), empty)
  const does = {
    HINCRBY: (k, f, n) => { const h = of(k, new Map()), v = Number(h.get(f) ?? 0) + Number(n); h.set(f, String(v)); return v }, HSET: (k, ...pairs) => { const h = of(k, new Map()); for (let i = 0; i < pairs.length; i += 2) h.set(pairs[i], String(pairs[i + 1])); return pairs.length / 2 },
    HGETALL: k => [...(data.get(k) ?? [])].flat(), LPUSH: (k, v) => of(k, []).unshift(v), LTRIM: (k, a, b) => { of(k, []).splice(b + 1); return 'OK' }, LRANGE: k => data.get(k) ?? [],
    INCR: k => { const v = Number(data.get(k) ?? 0) + 1; data.set(k, String(v)); return v }, EXPIRE: () => 1, DEL: k => Number(data.delete(k)),
  }
  const token = randomBytes(12).toString('hex'), server = createServer(async (q, a) => { let text = ''; for await (const part of q) text += part; if (q.headers.authorization !== `Bearer ${token}` || q.url !== '/pipeline') { a.writeHead(401); return a.end('{}') } a.end(JSON.stringify(JSON.parse(text).map(([name, ...rest]) => ({ result: does[name](...rest) })))) })
  await new Promise(done => server.listen(0, '127.0.0.1', done)); server.unref()
  process.env.KV_REST_API_URL = `http://127.0.0.1:${server.address().port}`; process.env.KV_REST_API_TOKEN = token
  return { data, run: (...command) => does[command[0]](...command.slice(1)), close: () => server.close() }
}

/** A made-up year in which Cosmo becomes known. */
async function makeUp(redis) {
  const { PER_DAY, dayOf, keyOf, slotAt } = await import('../api/_counts.mjs'), now = slotAt(Date.now()), today = dayOf(now), about = n => Math.max(0, Math.round(n * (0.75 + Math.random() / 2)))
  const files = { windows: 40, android: 0 }
  for (let day = today - 364; day <= today; day++) for (const [app, size, since] of [['windows', 60, 0], ['android', 90, 150]]) {
    const age = day - today + 364 - since; if (age < 0) continue
    const users = about(4 + size * age / (365 - since)), key = keyOf(day), set = (f, n) => { if (n) redis.run('HINCRBY', key, f, n) }, got = about(users / 12), monday = (day + 3) % 7 === 0, first = keyOf(day).endsWith('-01')
    set(`day:${app}`, users); set(`week:${app}`, monday ? users : about(users / 8)); set(`month:${app}`, first ? users : about(users / 14)); set(`get:${app}`, got); redis.run('HINCRBY', 'total', `get:${app}`, got)
    files[app] += got + about(users / 20); redis.run('HSET', key, `github:${app}`, files[app])
    for (let s = 0; s < PER_DAY && day * PER_DAY + s < now; s++) set(`on:${app}:${s}`, about(users * 0.3 * Math.max(0.04, Math.sin((s - 36) / 100 * Math.PI))))
    if (Math.random() < 0.06) { set(`crash:${app}`, 1); redis.run('LPUSH', 'crashes', JSON.stringify({ day, app, version: '1.3.0', kind: 'TypeError', at: 'server/example.mjs:12' })) }
  }
  return files
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain' }, here = path => fileURLToPath(new URL(`../${path}`, import.meta.url))
/** Answers as Vercel would. */
export function createSite() {
  const rules = JSON.parse(readFileSync(here('vercel.json'), 'utf8')).headers.map(({ source, headers }) => [new RegExp(`^${source}$`), headers])
  return createServer(async (q, a) => {
    const url = new URL(q.url, `http://${q.headers.host}`), path = url.pathname.replace(/(.)\/$/, '$1'), api = path.match(/^\/api\/([a-z]+)$/)?.[1]
    for (const [source, headers] of rules) if (source.test(path)) for (const { key, value } of headers) a.setHeader(key, value)
    try {
      if (api) {
        const parts = []; for await (const part of q) parts.push(part)
        const work = (await import(`../api/${api}.mjs`))[q.method]; if (!work) { a.writeHead(405); return a.end() }
        const r = await work(new Request(url, { method: q.method, headers: { ...q.headers, 'x-real-ip': q.socket.remoteAddress }, ...(parts.length && { body: Buffer.concat(parts) }) })); a.writeHead(r.status, Object.fromEntries(r.headers)); return a.end(Buffer.from(await r.arrayBuffer()))
      }
      const file = extname(path) ? path : `${path === '/' ? '' : path}/index.html`, bytes = readFileSync(here(`site${file}`)); a.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }); a.end(bytes)
    } catch (e) { if (e.code !== 'ENOENT' && e.code !== 'ERR_MODULE_NOT_FOUND') console.error(e); a.writeHead(404); a.end('Not found') }
  })
}

if (import.meta.main) {
  const files = await makeUp(await createRedis()), real = globalThis.fetch, assets = [{ name: 'Cosmo-Setup.exe', download_count: files.windows }, { name: 'Cosmo.apk', download_count: files.android }]
  globalThis.fetch = (url, how) => (String(url).startsWith('https://api.github.com/') ? Promise.resolve(Response.json([{ assets }])) : real(url, how)) // GitHub's true numbers would not fit the made-up ones
  process.env.ADMIN_PASSWORD ??= randomBytes(9).toString('base64url')
  const port = Number(process.env.PORT) || 4849; createSite().listen(port, '127.0.0.1', () => console.log(`The website: http://localhost:${port}\nThe numbers, made up: http://localhost:${port}/admin\nThe password, for this time only: ${process.env.ADMIN_PASSWORD}`))
}
