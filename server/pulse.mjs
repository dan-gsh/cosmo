// Tells Cosmo's website that a Cosmo is open, so that it can be counted: api/pulse.mjs. It says which app and version this is and when it last said so, and after a crash
// where in the code that was. Nothing a student enters, and no number that stands for them. Settings has a switch for it.
import { readFileSync, rmSync } from 'node:fs'

const TO = 'https://cosmo-gate.vercel.app/api/pulse', FIRST = 30_000, EVERY = 600_000

/** What can be told of an error to somebody else: its kind, and the place in Cosmo's code. Not what it says, which could name a folder or a topic. */
export function crashOf(e, version) {
  const [, file, line] = String(e?.stack).replaceAll('\\', '/').match(/\/((?:server|android|desktop|node_modules)\/[\w@./-]+\.[cm]?js):(\d+)/) ?? [], kind = [e?.code, e?.name].find(k => typeof k === 'string' && /^\w{1,60}$/.test(k))
  return { version, kind: kind ?? 'Error', at: file ? `${file.slice(-150)}:${line}` : 'unknown:0' }
}

/** `crash` is the file that the last crash left: see program.mjs. */
export function createPulse({ store, app, version, crash, fetch = globalThis.fetch }) {
  async function send() {
    if (!store.settings().counted) return
    let crashed = null; try { crashed = JSON.parse(readFileSync(crash, 'utf8')) } catch { /* there was none */ }
    try {
      const r = await fetch(TO, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ app, version, last: store.read('pulse'), ...(crashed && { crash: crashed }) }), signal: AbortSignal.timeout(15_000) })
      if (crashed && (r.ok || r.status === 400)) rmSync(crash, { force: true })
      const { slot } = r.ok ? await r.json() : {}; if (Number.isInteger(slot)) store.write('pulse', slot)
    } catch { /* no network, or Cosmo is closing: the next time will do */ }
  }
  const first = setTimeout(send, FIRST).unref(), clock = setInterval(send, EVERY).unref()
  return { send, stop() { clearTimeout(first); clearInterval(clock) } }
}
