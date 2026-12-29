// Cosmo as an app: one window, and beside it the program that keeps your data (program.mjs). The window shows what the program
// serves, to this computer only, as a browser would. Everything of yours stays in the files named here.
import { app, BrowserWindow, Menu, dialog, nativeTheme, screen, session, shell, utilityProcess } from 'electron'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createUpdates } from './update.mjs'

const here = path => fileURLToPath(new URL(path, import.meta.url)), ELSEWHERE = process.env.COSMO_DATA
/** Only the Cosmo somebody installed works on their data. One started from the source, built to try something out (npm run app:try) or sent
 *  elsewhere with COSMO_DATA shares nothing with it: not the data, the copies, the port, or the name Windows knows it by. */
const INSTALLED = app.isPackaged && app.getName() === 'Cosmo' && !ELSEWHERE
const DATA = ELSEWHERE || (app.isPackaged ? app.getPath('userData') : here('../data')), PORT = INSTALLED ? 4747 : 4830
const FILES = { data: DATA, copies: INSTALLED ? join(app.getPath('documents'), 'Cosmo backups') : join(DATA, 'backups'), bank: app.isPackaged || ELSEWHERE ? join(DATA, 'questions.db') : here('../pyq/questions.db') }
const PLACE = join(DATA, 'window.json'), ICON = here('icon.ico')
/** Only the installed Cosmo updates itself, and one that was built to try exactly that out. */
const UPDATES = INSTALLED || (app.isPackaged && Boolean(process.env.COSMO_UPDATES))

mkdirSync(DATA, { recursive: true })
app.setPath('userData', DATA); app.setPath('sessionData', join(DATA, 'browser')) // what the browser engine keeps for itself has a folder of its own
app.setAppUserModelId(INSTALLED ? 'io.github.dan-gsh.cosmo' : 'io.github.dan-gsh.cosmo.try') // Windows shows notifications only under the name the installer gave the shortcut

let window = null, program = null, url = null, closing = false, lost = false, stopped = []
/** Newer versions, and whether Cosmo opens again once it has closed. It isn't the time to install any while a block or a test is running, or when Windows itself is shutting down. */
let updates = null, again = false, busy = false, ending = false, late = null

// ---- the program

function run() {
  program = utilityProcess.fork(here('program.mjs'), [], { serviceName: 'Cosmo' })
  const start = more => program.postMessage({ start: { ...FILES, port: url ? Number(new URL(url).port) : PORT, counted: INSTALLED && !process.env.CI, ...more } }); start()
  program.on('message', async m => {
    if (m.ready) { const moved = url !== m.ready; url = m.ready; if (!window) open(); else if (moved) window.loadURL(url) } // begun again, the page goes on by itself
    else if (m.missing) { const without = await missing(m); if (without) start({ without }); else { lost = closing = true; program.kill(); app.exit(0) } }
    else if (m.failed) giveUp(`${m.failed}\n\nYour data: ${join(DATA, 'cosmo.db')}\nIts daily copies: ${FILES.copies}, or the folder you chose\n\nIf the file is damaged, give the latest copy its name and put it in its place.`)
    else if (m.theme) nativeTheme.themeSource = m.theme === 'auto' ? 'system' : m.theme // the title bar is Windows' own, and goes with the rest
    else if (m.open) /\.db$/.test(m.open) ? shell.showItemInFolder(m.open) : shell.openPath(m.open)
    else if (m.link) outside(m.link)
    else if (m.updates !== undefined) updates?.want(m.updates)
    else if (m.look) updates?.look()
    else if (m.restart) { again = true; window?.close() }
    else if (m.busy !== undefined) busy = m.busy
    else if (m.front) front()
    else if (m.choose) answer(m, { title: 'Where should the daily copies go?', buttonLabel: 'Put them here', defaultPath: m.choose, properties: ['openDirectory', 'createDirectory'] }, files => files[0])
    else if (m.pick) answer(m, { title: 'GATE Overflow’s three books', buttonLabel: 'Read them', filters: [{ name: 'PDF, or questions.db', extensions: ['pdf', 'db'] }], properties: ['openFile', 'multiSelections'] }, files => files)
  })
  program.on('exit', () => {
    if (lost) return
    clearTimeout(late)
    // The data file is closed now. A version that is ready is installed after this; if that doesn't even begin, Cosmo closes all the same.
    if (closing) return !ending && !busy && updates?.install(again) ? setTimeout(() => app.exit(0), 5000) : leave()
    stopped = [...stopped.filter(t => Date.now() - t < 60_000), Date.now()]
    if (stopped.length > 3) return giveUp(`It stopped several times in a row. ${join(DATA, 'cosmo.log')} says why. Your data is in cosmo.db beside it.`)
    run()
  })
}
async function answer({ n }, question, from) { const { canceled, filePaths } = await dialog.showOpenDialog(window, question); program.postMessage({ n, answer: canceled ? null : from(filePaths) }) }

/** The data file is gone, or there is nothing in it, but there are copies. Nothing is begun anew without asking. */
async function missing({ missing: what, lost: { path, day } }) {
  const date = new Date(`${day}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
  const { response } = await dialog.showMessageBox({ type: 'warning', title: 'Cosmo', message: 'Your study data is missing', detail: `${what}\n\nThe newest copy is from ${date}: ${path}\n\nCosmo can go on from that copy. Or close it now, and look for the file first.`, buttons: ['Go on from the copy', 'Begin with nothing', 'Close'], defaultId: 0, cancelId: 2, noLink: true })
  return ['copy', 'new'][response] ?? null
}

const PAGE = 'https://github.com/dan-gsh/cosmo/releases/latest'
/** Cosmo can't open. A newer version may be the repair, so it looks for one first; nobody else could tell this Cosmo. It asks, as the switch for updates is in the data it can't read. */
async function giveUp(why) {
  if (lost) return
  lost = closing = true; program.kill() // lets go of the data file, should it have it open
  const ask = (message, detail, buttons) => dialog.showMessageBox({ type: 'error', title: 'Cosmo', message, detail, buttons, defaultId: 0, cancelId: buttons.length - 1, noLink: true }).then(r => r.response), name = `Cosmo ${app.getVersion()} can’t go on`
  const page = async more => { if (await ask(name, `${more}${why}`, ['Open the download page', 'Close']) === 0) await shell.openExternal(PAGE); app.exit(1) }
  const version = await updates?.newer()
  if (!version) return page('')
  if (await ask(name, `Version ${version} is out, and may put this right. Installing it leaves your data as it is.\n\n${why}`, ['Install it', 'Close'])) return app.exit(1)
  const wait = new BrowserWindow({ width: 380, height: 110, useContentSize: true, resizable: false, minimizable: false, maximizable: false, closable: false, icon: ICON, title: 'Cosmo' }); wait.setMenuBarVisibility(false)
  wait.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(`<title>Cosmo</title><meta name="color-scheme" content="light dark"><body style="font:16px 'Segoe UI';display:grid;place-content:center;gap:12px;height:90vh;margin:0">Getting Cosmo ${version}<progress style="width:300px"></progress>`)}`)
  try { await updates.fetch(part => { if (!wait.isDestroyed()) wait.webContents.executeJavaScript(`document.querySelector('progress').value = ${Number(part)}`).catch(() => {}) }) } catch { wait.destroy(); return page('The newer version could not be fetched. You can download it yourself.\n\n') }
  updates.install(true); setTimeout(() => app.exit(0), 5000)
}

/** The page has said its last words by now, such as how far a video was. A moment for them to arrive, and the data file is closed. */
function close() {
  closing = true
  setTimeout(() => program.postMessage({ close: true }), 300)
  late = setTimeout(leave, 5000)
}
function leave() { if (again) app.relaunch(); app.exit(0) }

// ---- the window

/** Where it was last, if there is still a screen there. Otherwise in the middle, and no larger than the screen. */
function place() {
  let p = {}; try { p = JSON.parse(readFileSync(PLACE, 'utf8')) } catch { /* the first time */ }
  if (screen.getAllDisplays().some(({ workArea: s }) => p.x < s.x + s.width - 100 && p.x + p.width > s.x + 100 && p.y >= s.y - 10 && p.y < s.y + s.height - 60)) return p
  const { width, height } = screen.getPrimaryDisplay().workAreaSize
  return { width: Math.min(p.width ?? 1280, width), height: Math.min(p.height ?? 900, height), big: p.big }
}

const DOCUMENT = /\.(pdf|docx?|odt|rtf|txt|md|pptx?|odp|xlsx?|ods|one|html?|png|jpe?g|gif|webp|svg)$/i
/** Opens a link with what it is for, never in Cosmo's window. A file that isn't a document is only shown where it lies: opening it could start something. */
function outside(link) {
  let to; try { to = new URL(link) } catch { return }
  if (/^(https?|mailto|obsidian|notion|onenote):$/.test(to.protocol)) shell.openExternal(link)
  else if (to.protocol === 'file:' && !to.host) { const path = fileURLToPath(to); DOCUMENT.test(path) ? shell.openPath(path) : shell.showItemInFolder(path) }
}

const CLOCK = { width: 300, height: 190 }
/** Beside the page's own window there is only the small clock, on top of whatever you study in. Every other new window is a link. */
function newWindow({ url: link, frameName }) {
  if (frameName !== 'cosmo-clock' || link !== 'about:blank') { outside(link); return { action: 'deny' } }
  const { x, y, width, height } = screen.getDisplayMatching(window.getBounds()).workArea
  return { action: 'allow', overrideBrowserWindowOptions: { ...CLOCK, x: x + width - CLOCK.width - 24, y: y + height - CLOCK.height - 24, useContentSize: true, alwaysOnTop: true, minimizable: false, maximizable: false, fullscreenable: false, icon: ICON, title: 'Cosmo' } }
}

function menuFor(page) {
  page.on('context-menu', (_, { isEditable, selectionText }) => {
    const items = isEditable ? ['cut', 'copy', 'paste'] : selectionText.trim() ? ['copy'] : []
    if (items.length) Menu.buildFromTemplate(items.map(role => ({ role }))).popup()
  })
}

function open() {
  const { big = false, ...bounds } = place()
  window = new BrowserWindow({ ...bounds, minWidth: 380, minHeight: 480, show: false, icon: ICON, backgroundColor: nativeTheme.shouldUseDarkColors ? '#12161f' : '#f5f7f2', webPreferences: { spellcheck: false } })
  window.setMenuBarVisibility(false)
  window.once('ready-to-show', () => (big ? window.maximize() : window.show()))
  window.on('close', () => { try { writeFileSync(PLACE, JSON.stringify({ ...window.getNormalBounds(), big: window.isMaximized() })) } catch { /* it opens where it did before */ } })
  for (const end of ['query-session-end', 'session-end']) window.on(end, () => { ending = true })
  const page = window.webContents
  page.setWindowOpenHandler(newWindow); menuFor(page)
  page.on('did-create-window', small => { small.setMenuBarVisibility(false); small.setContentSize(CLOCK.width, CLOCK.height); small.webContents.setWindowOpenHandler(() => ({ action: 'deny' })) })
  page.on('will-navigate', e => { if (new URL(e.url).origin !== new URL(url).origin) { e.preventDefault(); outside(e.url) } })
  page.on('did-fail-load', (_, code, __, ___, main) => { if (main && code !== -3 && !closing) setTimeout(() => window?.loadURL(url), 1000) }) // the program is being started again
  page.on('render-process-gone', () => { if (!closing) window?.reload() })
  window.loadURL(url)
}
const front = () => { if (!window) return; if (window.isMinimized()) window.restore(); window.show(); window.focus() }

/** What the page may do beyond showing itself. YouTube's player asks for more, and gets none of it. */
const MAY = new Set(['notifications', 'fullscreen', 'screen-wake-lock', 'clipboard-sanitized-write'])

/** Never shown: it is there for its keys. */
const KEYS = [{ role: 'zoomIn' }, { role: 'zoomIn', accelerator: 'CommandOrControl+=' }, { role: 'zoomOut' }, { role: 'resetZoom' }, { role: 'togglefullscreen' }, { role: 'reload' }, { role: 'reload', accelerator: 'F5' }, { role: 'toggleDevTools' }, { role: 'close' }]

if (!app.requestSingleInstanceLock()) app.exit(0) // it is open already
else {
  app.on('second-instance', () => (closing ? again = true : front()))
  app.on('window-all-closed', () => { if (!lost) close() })
  // Not awaited here: Electron is only ready once this file has been read to its end.
  app.whenReady().then(() => {
    Menu.setApplicationMenu(Menu.buildFromTemplate([{ label: 'Cosmo', submenu: KEYS }]))
    session.defaultSession.setPermissionRequestHandler((_, what, say) => say(MAY.has(what)))
    session.defaultSession.setPermissionCheckHandler((_, what) => MAY.has(what))
    if (UPDATES) updates = createUpdates({ tell: update => { if (!lost) program.postMessage({ update }) }, log: text => { if (!lost) program.postMessage({ log: text }) } })
    run()
  })
}
