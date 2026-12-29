// A Cosmo says that it is open: server/pulse.mjs. It brings along the slot of the last time it did, so that days, weeks and months can be counted without knowing who it is.
import { APPS, PER_DAY, askGitHub, dayOf, keyOf, monthOf, redis, slotAt, weekOf } from './_counts.mjs'

const KEPT = 200 // crashes
const isSlot = n => Number.isInteger(n) && n > 0, isVersion = v => typeof v === 'string' && /^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(v)
/** Only the kind of error and a place in Cosmo's own code. What an error says could have something of the student's in it. */
const isCrash = c => c && isVersion(c.version) && /^\w{1,60}$/.test(c.kind) && /^[\w@./-]{1,160}:\d{1,6}$/.test(c.at)

export async function POST(request) {
  const text = await request.text(); let said = null
  try { said = text.length < 1000 ? JSON.parse(text) : null } catch { /* not from Cosmo */ }
  const { app, version, last = null, crash = null } = said ?? {}
  if (!APPS.includes(app) || !isVersion(version) || (last !== null && !isSlot(last)) || (crash !== null && !isCrash(crash))) return Response.json({ error: 'That is not from Cosmo.' }, { status: 400 })

  const now = Date.now(), slot = slotAt(now), today = dayOf(slot), before = last === null ? null : dayOf(last), commands = [], count = field => commands.push(['HINCRBY', keyOf(today), field, 1])
  if (last === null || last < slot) count(`on:${app}:${slot % PER_DAY}`)
  if (before === null || before < today) {
    count(`day:${app}`)
    if (before === null || weekOf(before) < weekOf(today)) count(`week:${app}`)
    if (before === null || monthOf(before) < monthOf(today)) count(`month:${app}`)
  }
  if (crash) { count(`crash:${app}`); commands.push(['LPUSH', 'crashes', JSON.stringify({ day: today, app, version: crash.version, kind: crash.kind, at: crash.at })], ['LTRIM', 'crashes', 0, KEPT - 1]) }
  try { if (commands.length) await redis(commands) } catch (e) { console.error(e.message); return Response.json({ error: 'It could not be counted.' }, { status: 503 }) }
  await askGitHub(now)
  return Response.json({ slot })
}
