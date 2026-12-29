// The download buttons of the website: counts the click, and sends the browser on to the file on GitHub. The download never waits for the counting, or fails with it.
import { APPS, dayOf, keyOf, redis, slotAt } from './_counts.mjs'

const FROM = 'https://github.com/dan-gsh/cosmo/releases/latest/download/', FILES = { windows: 'Cosmo-Setup.exe', android: 'Cosmo.apk' }
const ROBOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|curl|wget/i

export async function GET(request) {
  const app = new URL(request.url).searchParams.get('app')
  if (!APPS.includes(app)) return new Response('There is no such download.', { status: 404 })
  if (!ROBOT.test(request.headers.get('user-agent') ?? 'bot')) await redis([['HINCRBY', keyOf(dayOf(slotAt(Date.now()))), `get:${app}`, 1], ['HINCRBY', 'total', `get:${app}`, 1]], 1500).catch(e => console.error(e.message))
  return new Response(null, { status: 302, headers: { location: FROM + FILES[app], 'cache-control': 'no-store' } })
}
