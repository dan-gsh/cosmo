// The program as an app runs it: in a process beside the window, so that nothing it works out ever holds the window up. The two talk in small messages.
// The window says where the files are and when to close, the program asks for what only the window can do. How the messages travel is the app's own matter:
// desktop/program.mjs and android/program.mjs.
import { appendFileSync, mkdirSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { format } from 'node:util'
import { start } from './main.mjs'
import { crashOf } from './pulse.mjs'
import about from '../package.json' with { type: 'json' }

const LONG = 1_000_000

/** What goes wrong is written to cosmo.log beside the data: an app has no console to say it in. */
function keepLog(data) {
  const file = join(data, 'cosmo.log'), write = text => { try { appendFileSync(file, `${new Date().toISOString()} ${text}\n`) } catch { /* no room, no log */ } }
  mkdirSync(data, { recursive: true })
  try { if (statSync(file).size > LONG) renameSync(file, join(data, 'cosmo.old.log')) } catch { /* the first time */ }
  for (const kind of ['warn', 'error']) { const say = console[kind].bind(console); console[kind] = (...what) => { say(...what); write(format(...what)) } }
  process.on('uncaughtException', e => { console.error('Stopped:', e); try { writeFileSync(join(data, 'crash.json'), JSON.stringify(crashOf(e, about.version))) } catch { /* no room */ } process.exit(1) }) // the window starts it again
}

/** `say` sends a message to the window. What comes back is for the messages from there. `own` is what this app does in another way than by asking its window. */
export function createProgram(say, own = () => ({})) {
  const waiting = new Map(); let cosmo = null, asked = 0, logged = false
  const ask = what => new Promise(done => { waiting.set(++asked, done); say({ ...what, n: asked }) })
  const desk = {
    open: path => say({ open: path }), link: url => say({ link: url }), theme: theme => say({ theme }), front: () => say({ front: true }),
    updates: on => say({ updates: on }), look: () => say({ look: true }), restart: () => say({ restart: true }),
    choose: from => ask({ choose: from }), pick: () => ask({ pick: true }),
  }
  Object.assign(desk, own({ ask, update: version => cosmo?.update(version) }))
  return async m => {
    if (m.start) {
      try { if (!logged) { keepLog(m.start.data); logged = true } } catch { /* start says what is wrong */ }
      try { cosmo = await start({ ...m.start, desk }); say({ ready: cosmo.url }) } catch (e) { console.error('Could not start:', e); say(e.lost ? { missing: e.message, lost: e.lost } : { failed: e.message }) }
    } else if (m.log) console.warn(m.log)
    else if (m.update !== undefined) cosmo?.update(m.update)
    else if (m.clock) cosmo?.clock(m.clock.action ?? null, m.clock.id)
    else if (m.n) { waiting.get(m.n)?.(m.answer); waiting.delete(m.n) } else if (m.close) { say({ busy: cosmo?.busy ?? false }); await cosmo?.close(); process.exit(0) }
  }
}
