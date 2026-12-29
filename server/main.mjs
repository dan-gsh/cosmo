// Cosmo's program: it opens the data file, keeps a daily copy of it, and serves the screens to this computer only.
// The app starts it beside its window (desktop/program.mjs). Run by itself it serves a browser: npm run demo, or npm run dev.
import { spawn } from 'node:child_process'
import { statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { makeFolder, openDb } from './db.mjs'
import { beginWith, createCopies, lostData } from './copies.mjs'
import { createStore } from './store.mjs'
import { createTimer } from './timer.mjs'
import { createForest } from './forest/forest.mjs'
import { createWeather } from './forest/weather.mjs'
import { createWeb } from './api.mjs'
import { createPractice, openBank } from './practice.mjs'
import { createMixed } from './mixed.mjs'
import { createBooks } from './books.mjs'
import { createVersion } from './version.mjs'
import { createPulse } from './pulse.mjs'
import about from '../package.json' with { type: 'json' }

const HOST = '127.0.0.1', HOUR = 3_600_000

/** Listens on this port, or on one of the next if another program has it. */
const listen = (web, port, last = port + 10) => new Promise((done, fail) => {
  web.on('error', e => (e.code === 'EADDRINUSE' && port < last ? web.listen(++port, HOST) : fail(e)))
  web.on('listening', () => done(web.address().port)); web.listen(port, HOST)
})

/**
 * `port` is any free one unless you say so: 4747 is that of the installed app, and only the app may take it. `data` is the folder for everything Cosmo writes, `bank` the file with the questions, `copies` the folder for the daily copies until
 * you choose another. `desk` is what only the app can do: come to the front, open a folder, ask for one, open a link, wear the theme, install a newer version. A demo is a made-up
 * year in memory.
 * When the data file is gone or empty and there are copies, it doesn't begin with a blank one: the error has the newest copy as `lost`, and `without` says what to do, 'copy' or 'new'.
 * With a `key` it answers only who brings that along. On a phone every other app can reach this one's address.
 * Only a Cosmo that somebody installed is `counted`: see pulse.mjs.
 * A `phone` has its screen off most of the time, and the app beside this program shows the clock then: `desk.clock` hears of every change of it.
 */
export async function start({ data, bank, copies: folder = join(data, 'backups'), port = 0, demo = false, desk = null, without = null, key = null, phone = false, counted = false }) {
  if (!demo) makeFolder(data)
  const file = join(data, 'cosmo.db'), lost = demo ? null : lostData(file, [folder, join(data, 'backups')]), empty = demo || !(statSync(file, { throwIfNoEntry: false })?.size > 0)
  if (lost && !['copy', 'new'].includes(without)) throw Object.assign(new Error(`Your data file is ${statSync(file, { throwIfNoEntry: false }) ? 'empty' : 'missing'}: ${file}`), { lost })
  if (!demo && empty) beginWith(without === 'copy' ? lost?.path : null, file)
  const first = empty && !(lost && without === 'copy'), db = openDb(demo ? ':memory:' : file, { keep: join(data, 'backups') }), clock = { skew: 0 }, store = createStore(db, { clock: () => Date.now() + clock.skew }), weather = createWeather(store), questions = openBank(bank)
  if (demo) await (await import('./demo.mjs')).fillDemo(store, clock, questions) // the app is built without it
  const copies = demo ? null : createCopies({ db, store, file, folder, beside: join(data, 'backups') }), daily = copies && setInterval(copies.keep, HOUR).unref()
  const version = createVersion(store, { version: about.version, first })
  const pulse = counted && !demo ? createPulse({ store, app: phone ? 'android' : 'windows', version: about.version, crash: join(data, 'crash.json') }) : null
  copies?.keep(); desk?.theme(store.settings().theme); desk?.updates(store.settings().updates)
  const timer = createTimer(store, { alive: phone ? Date.now() : null }), practice = createPractice({ store, bank: questions, timer }), mixed = createMixed({ store, practice, timer }), books = createBooks({ file: bank, folder: join(data, 'books'), practice })
  const web = createWeb({ store, weather, forest: createForest(store, weather), timer, practice, mixed, books, copies, version, desk, key, phone, changed: () => face() }), at = await listen(web, port)
  let shown = null; const face = () => { if (!desk?.clock) return; const now = timer.face(), text = JSON.stringify(now); if (text !== shown) { shown = text; desk.clock(now) } }, seen = desk?.clock && setInterval(() => { if (timer.current()?.phase === 'focus') timer.act('seen'); face() }, 30_000).unref()
  face()
  mixed.running() // one whose time ran out while Cosmo was closed is written down now
  return {
    port: at, url: `http://localhost:${at}/`,
    /** A newer version is ready to be installed, or null: none is any more. */
    update: version.ready,
    /** A button beside the page was pressed, or the time is up: null. */
    clock(action, id) { try { action ? timer.act(action, { id }) : timer.due() } catch (e) { if (!e.status) throw e } face() },
    /** A block or a test is running, and goes on when Cosmo is closed: whoever comes back to it shouldn't have to wait for an update. */
    get busy() { return timer.current()?.phase === 'focus' || mixed.running() != null },
    /** Hears out the last request, a page that closes sends one, and leaves the data file whole. */
    async close() {
      clearInterval(daily); clearInterval(seen); pulse?.stop()
      await new Promise(done => { web.close(done); web.closeIdleConnections(); setTimeout(done, 1000).unref() })
      practice.use(null); db.close()
    },
  }
}

function openBrowser(url) {
  const [cmd, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '""', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]]
  // Detached on Windows would flash a second console window.
  spawn(cmd, args, { stdio: 'ignore', detached: process.platform !== 'win32', windowsVerbatimArguments: true }).on('error', () => {}).unref()
}

if (import.meta.main) {
  const demo = process.argv.includes('--demo'), port = Number(process.env.PORT) || (demo ? 4848 : 4810), here = path => fileURLToPath(new URL(path, import.meta.url)), data = process.env.COSMO_DATA || here('../data')
  const show = url => { if (process.argv.includes('--open')) openBrowser(url) }, running = `http://localhost:${port}/`
  // Two of them writing one data file would be asking for trouble: if Cosmo is running, show that one.
  if (await fetch(`${running}api/ping`, { signal: AbortSignal.timeout(1500) }).then(r => r.json()).then(b => b.app === 'cosmo').catch(() => false)) { console.log(`Cosmo is already running at ${running}`); show(running) } else {
    if (demo) console.log('Making up a year of study. This takes a few seconds.')
    const cosmo = await start({ data, bank: here('../pyq/questions.db'), port, demo, without: ['copy', 'new'].find(w => process.argv.includes(`--${w}`)) }).catch(e => { console.error(`Could not start: ${e.message}${e.lost ? `\nThe newest copy is from ${e.lost.day}: ${e.lost.path}\nStart again with --copy to go on from it, or with --new to begin with nothing.` : ''}`); process.exit(1) })
    console.log(`Cosmo is running at ${cosmo.url}\n${demo ? 'This is a demo with made-up data. Nothing you do here is kept.' : `Your data: ${join(data, 'cosmo.db')}`}\nClose this window to stop it.`)
    show(cosmo.url)
    for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => cosmo.close().then(() => process.exit(0)))
  }
}
