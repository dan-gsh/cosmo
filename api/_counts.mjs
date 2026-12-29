// What the website counts, and where it keeps it: one hash for each day in a Redis at Upstash, with nothing in it but numbers. Nobody has a number of their own there.
// Vercel makes no address of a file that begins with _.
export const APPS = ['windows', 'android']

/** Ten minutes. Each Cosmo that is open says so once in every slot. Days are India's, wherever somebody studies. */
export const SLOT = 600_000, PER_DAY = 144
const INDIA = 5.5 * 3_600_000, DAY = 86_400_000

export const slotAt = ms => Math.floor((ms + INDIA) / SLOT), dayOf = slot => Math.floor(slot / PER_DAY)
export const dateOf = day => new Date(day * DAY).toISOString().slice(0, 10), weekOf = day => Math.floor((day + 3) / 7), monthOf = day => dateOf(day).slice(0, 7) // weeks begin on Monday
export const keyOf = day => `day:${dateOf(day)}`

/** Sends commands to Redis in one go, and gives back what each came to. */
export async function redis(commands, wait = 5000) {
  const { env } = process, url = env.KV_REST_API_URL ?? env.UPSTASH_REDIS_REST_URL, token = env.KV_REST_API_TOKEN ?? env.UPSTASH_REDIS_REST_TOKEN
  if (!url || !token) throw new Error('There is no Redis: connect one to the project on Vercel')
  const r = await fetch(`${url}/pipeline`, { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify(commands), signal: AbortSignal.timeout(wait) })
  if (!r.ok) throw new Error(`Redis answered ${r.status}`)
  return (await r.json()).map(({ result, error }) => { if (error) throw new Error(`Redis: ${error}`); return result })
}

const RELEASES = 'https://api.github.com/repos/dan-gsh/cosmo/releases?per_page=100', FILES = { windows: 'Cosmo-Setup.exe', android: 'Cosmo.apk' }
let next = 0
/** GitHub only says how often each file was fetched up to now. So that there is a history, today's hash gets that number about once an hour, whenever somebody comes by. */
export async function askGitHub(now = Date.now()) {
  if (now < next) return
  next = now + SLOT
  try {
    const { GITHUB_TOKEN: token } = process.env, r = await fetch(RELEASES, { headers: { accept: 'application/vnd.github+json', 'user-agent': 'cosmo-website', ...(token && { authorization: `Bearer ${token}` }) }, signal: AbortSignal.timeout(5000) })
    if (!r.ok) throw new Error(`GitHub answered ${r.status}`)
    const files = (await r.json()).flatMap(release => release.assets), of = name => files.filter(f => f.name === name).reduce((n, f) => n + f.download_count, 0)
    await redis([['HSET', keyOf(dayOf(slotAt(now))), ...APPS.flatMap(app => [`github:${app}`, of(FILES[app])])]])
    next = now + 6 * SLOT
  } catch (e) { console.error(`The downloads from GitHub could not be counted: ${e.message}`) }
}
