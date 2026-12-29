// How Cosmos are counted, from the app to the numbers on /admin: server/pulse.mjs, api/ and vercel.json. Nothing here goes online.
import { after, beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomBytes } from 'node:crypto'
import { openDb } from '../server/db.mjs'
import { createStore } from '../server/store.mjs'
import { crashOf, createPulse } from '../server/pulse.mjs'
import { createRedis, createSite } from '../tools/site.mjs'
import { dayOf, keyOf, slotAt } from '../api/_counts.mjs'
import * as pulse from '../api/pulse.mjs'
import * as get from '../api/get.mjs'
import * as admin from '../api/admin.mjs'

const real = globalThis.fetch, clock = Date.now, folder = mkdtempSync(join(tmpdir(), 'cosmo-counting-')), redis = await createRedis(), secret = randomBytes(12).toString('hex')
let now = 0, github = 0; const MIN = 60_000, at = text => { now = Date.parse(`${text}+05:30`) }
Date.now = () => now; process.env.ADMIN_PASSWORD = secret
globalThis.fetch = (url, how) => (String(url).startsWith('https://api.github.com/') ? Promise.resolve(Response.json([{ assets: [{ name: 'Cosmo-Setup.exe', download_count: github }, { name: 'latest.yml', download_count: 999 }] }, { assets: [{ name: 'Cosmo-Setup.exe', download_count: 5 }, { name: 'Cosmo.apk', download_count: 3 }] }])) : real(url, how))
after(() => { globalThis.fetch = real; Date.now = clock; redis.close(); rmSync(folder, { recursive: true, force: true }) })
beforeEach(() => { redis.data.clear(); at('2027-03-10T10:00') }) // a Wednesday

const post = (work, body, headers = {}) => work.POST(new Request('http://x/api', { method: 'POST', headers, body: typeof body === 'string' ? body : JSON.stringify(body) })), field = (f, day = dayOf(slotAt(now))) => Number(redis.data.get(keyOf(day))?.get(f) ?? 0)
function cosmo(app = 'windows') {
  const store = createStore(openDb(':memory:')), crash = join(folder, `${Math.random()}.json`), said = []
  return { store, crash, said, ...createPulse({ store, app, version: '1.4.0', crash, fetch: (url, how) => { said.push(JSON.parse(how.body)); return post(pulse, how.body) } }) }
}

test('a Cosmo counts once for each slot, day, week and month, without a number of its own', async () => {
  const a = cosmo(), b = cosmo(), phone = cosmo('android'); for (const c of [a, b, phone, a]) await c.send()
  assert.deepEqual(['on:windows:60', 'day:windows', 'week:windows', 'month:windows', 'day:android'].map(f => field(f)), [2, 2, 2, 2, 1])
  now += 10 * MIN; await a.send(); assert.deepEqual([field('on:windows:61'), field('day:windows')], [1, 2])
  at('2027-03-11T00:05'); await a.send(); assert.deepEqual([field('on:windows:0'), field('day:windows'), field('week:windows')], [1, 1, 0], 'midnight is India’s')
  at('2027-03-15T09:00'); await a.send(); assert.deepEqual([field('week:windows'), field('month:windows')], [1, 0], 'Monday')
  at('2027-04-01T09:00'); await a.send(); assert.deepEqual([field('week:windows'), field('month:windows')], [1, 1])
  assert.deepEqual(Object.keys(a.said[1]).sort(), ['app', 'last', 'version'], 'that is all it says'); assert.ok([...redis.data.keys()].every(k => k.startsWith('day:')))
})

test('switched off it says nothing, and without the website nothing happens', async () => {
  const c = cosmo(); c.store.saveSettings({ counted: false }); await c.send(); assert.equal(c.said.length, 0)
  const lonely = createPulse({ store: c.store, app: 'windows', version: '1.4.0', crash: c.crash, fetch: () => Promise.reject(new Error('offline')) }); c.store.saveSettings({ counted: true }); await lonely.send(); assert.equal(c.store.read('pulse'), null)
  for (const x of [c, lonely]) x.stop()
})

test('a crash is told once: its kind and place, never its words', async () => {
  const c = cosmo(), e = new TypeError('C:\\Users\\Asha\\notes about Deadlock'); e.stack = `TypeError: ${e.message}\n    at work (file:///C:/Users/Asha/AppData/Local/Programs/cosmo/resources/app.asar/server/timer.mjs:41:9)`
  assert.deepEqual(crashOf(e, '1.4.0'), { version: '1.4.0', kind: 'TypeError', at: 'server/timer.mjs:41' }); assert.deepEqual(crashOf('odd', '1.4.0'), { version: '1.4.0', kind: 'Error', at: 'unknown:0' })
  assert.equal(crashOf(new Error('x'), '1.4.0').at.startsWith('unknown'), true, 'a place outside Cosmo is not told')
  writeFileSync(c.crash, JSON.stringify(crashOf(e, '1.4.0'))); await c.send(); assert.equal(existsSync(c.crash), false); await c.send()
  assert.equal(field('crash:windows'), 1); assert.equal(JSON.parse(redis.data.get('crashes')[0]).at, 'server/timer.mjs:41')
})

test('what doesn’t come from a Cosmo is not counted', async () => {
  const good = { app: 'windows', version: '1.4.0' }
  for (const bad of ['', '[]', 'null', '{', 'x'.repeat(2000), { ...good, app: 'on' }, { ...good, version: '<b>' }, { ...good, last: 'x' }, { ...good, crash: { version: '1.4.0', kind: 'a b', at: 'x:1' } }, { ...good, crash: { version: '1.4.0', kind: 'E', at: '<img>:1' } }]) assert.equal((await post(pulse, bad)).status, 400, JSON.stringify(bad).slice(0, 60))
  assert.equal(redis.data.size, 0)
})

test('a download is counted and begins, also when nothing can be counted', async () => {
  const click = (app, agent = 'Mozilla/5.0') => get.GET(new Request(`http://x/api/get?app=${app}`, { headers: { 'user-agent': agent } })), r = await click('android')
  assert.deepEqual([r.status, r.headers.get('location')], [302, 'https://github.com/dan-gsh/cosmo/releases/latest/download/Cosmo.apk']); await click('android', 'Googlebot/2.1'); assert.equal(field('get:android'), 1)
  const url = process.env.KV_REST_API_URL; delete process.env.KV_REST_API_URL; const say = console.error; console.error = () => {}
  try { assert.equal((await click('windows')).status, 302); assert.equal((await post(pulse, { app: 'windows', version: '1.4.0' })).status, 503) } finally { process.env.KV_REST_API_URL = url; console.error = say }
  assert.equal((await click('mac')).status, 404)
})

test('only the password opens the numbers, and not after ten wrong ones', async () => {
  const look = cookie => admin.GET(new Request('http://x/api/admin?days=7', { headers: cookie ? { cookie } : {} })), from = { 'x-real-ip': '192.0.2.1' }
  assert.equal((await look()).status, 401); for (const bad of [{ password: 'wrong' }, {}, 'null', '{']) assert.equal((await post(admin, bad, from)).status, 401)
  const r = await post(admin, { password: secret }, from), set = r.headers.get('set-cookie'), cookie = set.split(';')[0]; assert.match(set, /HttpOnly; Secure; SameSite=Strict/); assert.equal((await look(cookie)).status, 200)
  assert.equal((await look(cookie.replace(/=(\d+)/, (_, n) => `=${Number(n) + 1}`))).status, 401, 'nobody lengthens it'); process.env.ADMIN_PASSWORD = `${secret}2`; assert.equal((await look(cookie)).status, 401, 'a new password signs out'); process.env.ADMIN_PASSWORD = secret
  now += 8 * 86_400_000; assert.equal((await look(cookie)).status, 401, 'it ends')
  for (let i = 0; i < 10; i++) await post(admin, { password: 'wrong' }, from); assert.equal((await post(admin, { password: secret }, from)).status, 429); assert.equal((await post(admin, { password: secret }, { 'x-real-ip': '192.0.2.2' })).status, 200)
  for (const none of ['', 'short']) { process.env.ADMIN_PASSWORD = none; assert.equal((await look(cookie)).status, 503); assert.equal((await post(admin, { password: none }, from)).status, 503) } process.env.ADMIN_PASSWORD = secret
})

test('the numbers: whole weeks and months, the last whole slot, and what GitHub counted each day', async () => {
  const see = async days => { const cookie = (await post(admin, { password: secret })).headers.get('set-cookie').split(';')[0]; return (await admin.GET(new Request(`http://x/api/admin?days=${days}`, { headers: { cookie } }))).json() }
  at('2027-05-10T12:00'); github = 100; await cosmo().send(); at('2027-05-12T12:00'); github = 107; const c = cosmo(); await c.send(); now += 10 * MIN
  const n = await see(3), day = d => n.days.find(x => x.day === d).windows
  assert.deepEqual([n.days[0].day, n.days.at(-1).day, n.shown], ['2027-05-01', '2027-05-12', 3]); assert.deepEqual(n.online.at(-1), { slot: slotAt(now) - 1, windows: 1, android: 0 }); assert.equal(n.online.length, 144)
  assert.deepEqual([day('2027-05-10').github, day('2027-05-11').github, day('2027-05-12').github], [null, null, 7]); assert.deepEqual(n.github, { windows: 112, android: 3 }); assert.deepEqual([day('2027-05-12').peak, day('2027-05-12').day], [1, 1])
})

test('the website: its buttons count, and only /admin may run a script', async () => {
  const page = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8'); for (const app of ['windows', 'android']) assert.match(page, new RegExp(`href="/api/get\\?app=${app}"`))
  const site = createSite(); await new Promise(done => site.listen(0, '127.0.0.1', done)); const see = async path => { const r = await real(`http://127.0.0.1:${site.address().port}${path}`); await r.arrayBuffer(); return [r.status, /script-src/.test(r.headers.get('content-security-policy')), r.headers.get('x-content-type-options')] }
  try { for (const path of ['/', '/terms', '/style.css']) assert.deepEqual(await see(path), [200, false, 'nosniff']); for (const path of ['/admin', '/admin/admin.js']) assert.deepEqual(await see(path), [200, true, 'nosniff']); assert.deepEqual((await see('/api/_counts'))[0], 404) } finally { site.close(); site.closeAllConnections() }
})
