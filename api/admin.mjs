// What /admin shows, for whoever knows the password: ADMIN_PASSWORD, an environment variable on Vercel. Signed in, a browser has a cookie that says until when, and
// is signed with the password. A new password signs everybody out.
import { createHash, createHmac, timingSafeEqual } from 'node:crypto'
import { APPS, PER_DAY, askGitHub, dateOf, dayOf, keyOf, monthOf, redis, slotAt, weekOf } from './_counts.mjs'

const STAYS = 7 * 86_400, TRIES = 10, PAUSE = 900 // seconds
const LONGEST = 366, LEAST = 12
const password = () => { const p = process.env.ADMIN_PASSWORD ?? ''; return p.length >= LEAST ? p : null }
const same = (a, b) => timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest())
const sign = until => createHmac('sha256', password()).update(`cosmo admin ${until}`).digest('base64url')
const cookie = (value, age) => `cosmo_admin=${value}; Path=/api/admin; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict`
const say = (body, status = 200, headers = {}) => Response.json(body, { status, headers: { 'cache-control': 'no-store', ...headers } })
const closed = () => say({ error: `Set ADMIN_PASSWORD on Vercel first, with at least ${LEAST} characters, and deploy again.` }, 503)

function signedIn(request) {
  const [, until, signature] = request.headers.get('cookie')?.match(/(?:^|; )cosmo_admin=(\d{1,12})\.([\w-]+)/) ?? []
  return Boolean(until) && same(signature, sign(until)) && Number(until) > Date.now() / 1000
}

/** Signs in. After ten wrong passwords an address has to wait a quarter of an hour. */
export async function POST(request) {
  if (!password()) return closed()
  const given = (await request.json().catch(() => null))?.password, key = `tries:${request.headers.get('x-real-ip') ?? 'unknown'}`
  try {
    const [tries] = await redis([['INCR', key], ['EXPIRE', key, PAUSE]])
    if (tries > TRIES) return say({ error: 'Too many tries. Wait a quarter of an hour.' }, 429)
    if (typeof given !== 'string' || !same(given, password())) return say({ error: 'That is not the password.' }, 401)
    await redis([['DEL', key]])
  } catch (e) { console.error(e.message); return say({ error: 'The store with the numbers can’t be reached.' }, 503) }
  const until = Math.floor(Date.now() / 1000) + STAYS
  return say({}, 200, { 'set-cookie': cookie(`${until}.${sign(until)}`, STAYS) })
}

export const DELETE = () => say({}, 200, { 'set-cookie': cookie('', 0) })

/** Everything for the last `days`. It begins earlier if a week or a month does, so that those are whole. */
export async function GET(request) {
  if (!password()) return closed()
  if (!signedIn(request)) return say({ error: 'Sign in first.' }, 401)
  const days = Math.min(LONGEST, Math.max(1, Number.parseInt(new URL(request.url).searchParams.get('days'), 10) || 30)), slot = slotAt(Date.now()), today = dayOf(slot), first = today - days + 1
  let from = first; while (monthOf(from - 1) === monthOf(first) || weekOf(from - 1) === weekOf(first)) from--
  await askGitHub()
  try {
    // One day more than is shown: what GitHub said the day before is where its first day begins.
    const [total, crashes, ...hashes] = await redis([['HGETALL', 'total'], ['LRANGE', 'crashes', 0, -1], ...Array.from({ length: today - from + 2 }, (_, i) => ['HGETALL', keyOf(from - 1 + i)])], 15_000)
    const record = list => Object.fromEntries(Array.from({ length: (list?.length ?? 0) / 2 }, (_, i) => [list[2 * i], Number(list[2 * i + 1])])), all = record(total), byDay = hashes.map(record)
    const online = (app, s) => byDay[dayOf(s) - from + 1]?.[`on:${app}:${s % PER_DAY}`] ?? 0, each = f => Object.fromEntries(APPS.map(app => [app, f(app)]))
    const known = each(() => null), history = byDay.map((h, i) => ({ day: dateOf(from - 1 + i), ...each(app => {
      const count = h[`github:${app}`], was = known[app]; if (count !== undefined) known[app] = count
      return { website: h[`get:${app}`] ?? 0, github: count === undefined || was === null ? null : Math.max(0, count - was), day: h[`day:${app}`] ?? 0, week: h[`week:${app}`] ?? 0, month: h[`month:${app}`] ?? 0, crashes: h[`crash:${app}`] ?? 0,
        peak: Object.entries(h).reduce((most, [k, n]) => (k.startsWith(`on:${app}:`) ? Math.max(most, n) : most), 0) }
    }) })).slice(1)
    // The slot that runs now is still filling up. The one before it is whole.
    return say({ shown: days, days: history, online: Array.from({ length: PER_DAY }, (_, i) => slot - PER_DAY + i).map(s => ({ slot: s, ...each(app => online(app, s)) })), website: each(app => all[`get:${app}`] ?? 0), github: known, crashes: (crashes ?? []).map(c => JSON.parse(c)).map(c => ({ ...c, day: dateOf(c.day) })) })
  } catch (e) { console.error(e.message); return say({ error: 'The store with the numbers can’t be reached.' }, 503) }
}
