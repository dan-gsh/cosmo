// Settings. Everything is saved as you change it; the forest has a window of its own.
import { api, device, duration, firstWeekday, html, localDay, percent, phone, useData, useEffect, useRef, useState, weekdayName, whenOf } from './lib.js'
import { Button, Choice, Field, Num, Switch, Time, ask, attempt, failed, toast } from './ui.js'
import { openForestSettings } from './forest-settings.js'
import { Figures } from './charts.js'
import { chime } from './sound.js'
import { timer } from './timer-client.js'

const Section = ({ title, text, children }) => html`<section class="card settings"><div><h2>${title}</h2>${text && html`<p class="faint">${text}</p>`}</div><div class="stack">${children}</div></section>`

/** A text field that is saved when you leave it. */
function Text({ value, onSave, ...rest }) {
  const [v, set] = useState(value)
  useEffect(() => set(value), [value])
  return html`<input value=${v} onInput=${e => set(e.target.value)} onChange=${() => onSave(v.trim())} ...${rest} />`
}

const Slide = ({ label, value, min, max, step, show, onChange }) => { const [v, set] = useState(value); useEffect(() => set(value), [value]); return html`<label class="field"><span class="label">${label}: ${show(v)}</span><input type="range" min=${min} max=${max} step=${step} value=${v} onInput=${e => set(Number(e.target.value))} onChange=${() => onChange(v)} /></label>` }

/** Which Cosmo this is, and whether there is a newer one. */
function About({ version }) {
  const [found, set] = useState(null), [busy, wait] = useState(false)
  async function look() { wait(true); set(null); try { set(await api('POST', '/update/check')) } catch (e) { failed(e) } wait(false) }
  return html`<${Figures} list=${[['Version', version ?? '–'], ['Owner', html`<a href="https://github.com/dan-gsh" target="_blank" rel="noreferrer">dan-gsh</a>`], ['Licence', html`<a href="/LICENSE" target="_blank">AGPL-3.0</a>`]]} />
    <p class="hint">Cosmo is free software. <a href="https://github.com/dan-gsh/cosmo" target="_blank" rel="noreferrer">Its source</a> is on GitHub.</p>
    <div class="row"><${Button} busy=${busy} onClick=${look}>Check for updates<//><span role="status">${busy ? 'Looking…' : found && (!found.latest ? 'You have the newest version.'
      : found.ready ? `Cosmo ${found.latest} is ready. ${phone ? 'Today has a button that installs it.' : 'It installs when you close Cosmo.'}`
      : found.coming ? `There is a newer one, ${found.latest}. Cosmo fetches it now, and Today says when it is ready.`
      : html`There is a newer one, ${found.latest}. <a href="https://github.com/dan-gsh/cosmo/releases/latest" target="_blank" rel="noreferrer">Download it</a>`)}</span></div>`
}

const GRADES = [['again', 'forgotten', 'It starts over, and comes back within days.'], ['hard', 'hard', 'The next gap grows only a little.'], ['good', 'good', 'The gap grows as planned.']]
function Cuts({ cuts, onChange }) {
  const from = [1, cuts.again + 1, cuts.hard + 1, cuts.good + 1], to = [cuts.again, cuts.hard, cuts.good, 10], range = i => (from[i] === to[i] ? from[i] : `${from[i]}–${to[i]}`)
  return html`<div class="field"><span class="label">What your ratings mean</span>
    ${GRADES.map(([key, name, does], i) => html`<div class="cut" key=${key}><span>${range(i)} counts as <b>${name}</b></span><${Num} value=${cuts[key]} min=${from[i]} max=${7 + i} width=${1} aria-label=${`Highest rating that counts as ${name}`} onChange=${n => { if (Number.isInteger(n) && n >= from[i] && n <= 7 + i && (i === 2 || n < to[i + 1])) onChange({ ...cuts, [key]: n }) }} /><span class="hint">${does}</span></div>`)}
    <div class="cut"><span>${range(3)} counts as <b>easy</b></span><span></span><span class="hint">The gap grows fastest.</span></div></div>`
}

/** Where your data is, and the way out of it and back in. */
function Data() {
  const file = useRef(), { data: at } = useData('/data')
  async function save() {
    if (phone && at?.app) return void await attempt('POST', '/save', {}).then(out => out?.saved && toast('Exported.'))
    try {
      const url = URL.createObjectURL(new Blob([JSON.stringify(await api('GET', '/export'))], { type: 'application/json' }))
      Object.assign(document.createElement('a'), { href: url, download: `cosmo-${new Date().toISOString().slice(0, 10)}.json` }).click()
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch (e) { failed(e) }
  }
  async function load(e) {
    const [f] = e.target.files
    e.target.value = ''
    if (f && timer.get().state?.phase === 'focus') return toast('The clock is running. Stop it first, so that this block is saved, then import.', { bad: true })
    if (!f || !await ask('Replace everything with this file?', { yes: 'Replace', danger: true, text: `All goals, sessions, ratings and settings now in Cosmo give way to what is in ${f.name}. How it is now is kept first, with the daily copies.` })) return
    if (/\.db$/i.test(f.name)) return void await attempt('POST', '/import', f, 'Your data is in.')
    try { await attempt('POST', '/import', JSON.parse(await f.text()), 'Your data is in.') } catch { toast('That isn’t a file from Cosmo.', { bad: true }) }
  }
  const act = path => body => api('POST', path, body).catch(failed), show = act('/data/open'), last = at?.last && whenOf(at.last, localDay(Date.now()))
  return html`${at?.file && html`<dl class="files">
      <dt>Everything you enter</dt><dd><code>${phone ? 'In the app itself. Uninstalling Cosmo deletes it.' : at.file}</code>${at.app && !phone && html`<${Button} kind="quiet" onClick=${() => show({ what: 'data' })}>Show the file<//>`}</dd>
      <dt>A copy for each day, the last 14</dt><dd><code>${at.folder.replace(/^\/storage\/emulated\/\d+\//, '')}</code>${at.app && !phone && html`<${Button} kind="quiet" onClick=${() => show({ what: 'copies' })}>Open the folder<//><${Button} kind="quiet" onClick=${() => attempt('POST', '/data/copies')}>Another folder…<//>`}
        ${at.nowhere ? html`<p class="bad-text small" role="alert">No copy can be made: Cosmo can’t write to this folder, nor to the one beside your data. Is the disk full?</p>` : at.instead ? html`<p class="bad-text small" role="alert">That folder can’t be written to. The copies go to ${at.instead} until it can.</p>` : last && html`<p class="small faint">Last copy: ${last}.</p>`}</dd></dl>`}
    <div class="row"><${Button} onClick=${save}>Export everything<//><${Button} onClick=${() => file.current.click()}>Import…<//><input ref=${file} type="file" accept=".json,.db" hidden onChange=${load} /></div>
    <p class="hint">Import takes an exported file or one of the daily copies, so you can go back to any of those days.</p>`
}

export function Settings() {
  const { data: v } = useData('/settings'), usual = useData('/today').data?.usual, files = useData('/data').data
  if (!v || usual === undefined) return null
  const save = patch => attempt('PATCH', '/settings', patch), whole = (key, min, max) => n => { if (Number.isInteger(n) && n >= min && n <= max) save({ [key]: n }) }
  const order = Array.from({ length: 7 }, (_, i) => (i + firstWeekday) % 7), days = v.studyDays.filter(Boolean).length
  async function notify(on) {
    if (on && Notification.permission !== 'granted' && await Notification.requestPermission() !== 'granted') return toast('Your browser does not allow notifications for Cosmo. You can change that in its site settings.', { bad: true })
    save({ notify: on })
  }
  return html`<div class="head"><h1>Settings</h1></div>
    <${Section} title="Exam" text="Reviews are timed so that everything is fresh for it. GATE 2028 has no date yet: change this once it does.">
      <div class="fields"><${Field} label="Exam"><${Text} maxlength="80" value=${v.examName} onSave=${examName => save({ examName })} /><//>
        <${Field} label="Date"><input type="date" value=${v.examDay} onChange=${e => save({ examDay: e.target.value })} /><//></div>
    <//>
    <${Section} title="Study plan" text="Reviews come on these days. A day off is never a missed one.">
      <div class="field"><span class="label">Daily target</span><${Time} value=${v.targetMinutes * 60} onChange=${n => { if (n >= 900 && n <= 72_000) save({ targetMinutes: Math.round(n / 60) }) }} /><span class="hint">You usually study ${duration(usual)} a day. Reviews get up to half of that.</span></div>
      <div class="field"><span class="label">Study days</span><div class="weekdays">${order.map(d => html`<label key=${d}><input type="checkbox" checked=${v.studyDays[d]} disabled=${v.studyDays[d] && days === 1} onChange=${e => save({ studyDays: v.studyDays.map((x, i) => (i === d ? e.target.checked : x)) })} /><span>${weekdayName(d)}</span></label>`)}</div></div>
    <//>
    <${Section} title="Focus timer">
      <div class="fields"><${Field} label="Focus"><${Num} value=${v.focusMinutes} min=${1} max=${480} width=${3} suffix="min" onChange=${whole('focusMinutes', 1, 480)} /><//><${Field} label="Break"><${Num} value=${v.breakMinutes} min=${1} max=${120} width=${3} suffix="min" onChange=${whole('breakMinutes', 1, 120)} /><//></div>
      <div class="field"><span class="label">When the countdown reaches zero</span><${Choice} label="When the countdown reaches zero" value=${v.atZero} onChange=${atZero => save({ atZero })} options=${[['break', 'Begin the break'], ['overtime', 'Keep counting until I stop']]} /></div>
      <div class="field"><span class="label">Chime</span><${Choice} label="Chime" value=${v.chime} onChange=${name => { chime(name, v.volume); save({ chime: name }) }} options=${[['bell', 'Bell'], ['bowl', 'Singing bowl'], ['wood', 'Wood block'], ['off', 'None']]} /></div>
      ${v.chime !== 'off' && html`<${Slide} label="Chime volume" value=${v.volume} min=${0} max=${1} step=${0.05} show=${percent} onChange=${volume => { chime(v.chime, volume); save({ volume }) }} />`}
      <div class="field"><span class="label">Background noise</span><${Choice} label="Background noise" value=${v.noise} onChange=${noise => save({ noise })} options=${[['off', 'None'], ['brown', 'Brown'], ['pink', 'Pink'], ['white', 'White']]} /><span class="hint">Plays while a focus block runs.</span></div>
      ${v.noise !== 'off' && html`<${Slide} label="Noise volume" value=${v.noiseVolume} min=${0} max=${1} step=${0.05} show=${percent} onChange=${noiseVolume => save({ noiseVolume })} />`}
      ${!phone && html`<${Switch} value=${v.notify} onChange=${notify}>Send a notification when a block or a break ends<//>`}
    <//>
    <${Section} title="Looks"><div class="field"><span class="label">Theme</span><${Choice} label="Theme" value=${v.theme} onChange=${theme => save({ theme })} options=${[['auto', 'Like my system'], ['light', 'Light'], ['dark', 'Dark']]} /></div>
      <div class="row"><${Button} icon="gear" onClick=${() => openForestSettings()}>Forest and heatmap…<//></div><p class="hint">Scenery, weather, what plants a tree, heatmap colours, layout. Cosmo’s own colours follow the scenery.</p>
    <//>
    ${files?.app && html`<${Section} title="Updates"><${Switch} value=${v.updates} onChange=${updates => save({ updates })}>${phone ? 'Fetch new versions by themselves' : 'Install new versions by themselves'}<//>
      <p class="hint">Cosmo asks GitHub a few times a day whether there is one, and fetches it${phone ? ' over Wi-Fi. Today then has a button that installs it' : '. It installs when you close Cosmo'}, and your data stays.</p><//>
    <${Section} title="Counting"><${Switch} value=${v.counted} onChange=${counted => save({ counted })}>Count this Cosmo<//>
      <p class="hint">So that its makers know how many people use Cosmo, it tells their website every ten minutes that it is open: whether it is on Windows or Android, its version, and when it last said so. After a crash it also says where in the code that was. Never what you enter, and nothing that says who you are.</p><//>`}
    <${Section} title="Your data" text=${files && (files.file ? `${phone ? 'On this phone' : 'In plain files on this computer'}, and nowhere else.` : 'This is a demo. Nothing you do here is kept.')}><${Data} /><//>
    <details class="more"><summary>Advanced</summary><div class="stack">
    <${Section} title="Reviews" text="Dated by FSRS, the model Anki uses, fitted to how you rate.">
      <${Slide} label="Review when the chance of remembering falls to" value=${v.retention} min=${0.7} max=${0.97} step=${0.01} show=${percent} onChange=${retention => save({ retention })} />
      <p class="hint">Higher means more reviews and fewer gaps. 90% suits most people; 85% saves about a third of the reviews.</p>
      <${Cuts} cuts=${v.cuts} onChange=${cuts => save({ cuts })} />
      <${Field} label="A new day begins at" hint="Studying past midnight still counts for the evening before."><select class="short" value=${v.rollover} onChange=${e => save({ rollover: Number(e.target.value) })}>${Array.from({ length: 13 }, (_, h) => html`<option value=${h}>${String(h).padStart(2, '0')}:00</option>`)}</select><//>
    <//>
    <${Section} title="Timer">
      <div class="fields"><${Field} label="A longer break"><select value=${v.longBreakEvery} onChange=${e => save({ longBreakEvery: Number(e.target.value) })}><option value="0">Never</option>${[2, 3, 4, 5, 6].map(n => html`<option value=${n}>After every ${n} blocks</option>`)}</select><//>
        ${v.longBreakEvery > 0 && html`<${Field} label="Its length"><${Num} value=${v.longBreakMinutes} min=${1} max=${180} width=${3} suffix="min" onChange=${whole('longBreakMinutes', 1, 180)} /><//>`}</div>
      <${Switch} value=${v.autoFocus} onChange=${autoFocus => save({ autoFocus })}>Begin the next block by itself when a break is over<//>
      <${Field} label="Quiet reminder before the end"><select class="short" value=${v.warnMinutes} onChange=${e => save({ warnMinutes: Number(e.target.value) })}><option value="0">None</option>${[2, 5, 10, 15].map(n => html`<option value=${n}>${n} min before</option>`)}</select><//>
      <${Switch} value=${v.keepAwake} onChange=${keepAwake => save({ keepAwake })}>Keep the screen on during a block<//>
      <${Switch} value=${v.focusForest} onChange=${focusForest => save({ focusForest })}>Show my forest behind the countdown<//>
    <//>
    <${Section} title="YouTube" text="Playlists are read without an account. If that ever stops working, a key of your own does it officially.">
      <${Field} label="YouTube Data API key" hint=${v.youtubeKeySet ? 'A key is saved. Type a new one to replace it.' : 'Optional. Free, from the Google Cloud console. It stays on this device.'}><${Text} key=${`key${v.youtubeKeySet}`} type="password" autocomplete="off" value="" placeholder=${v.youtubeKeySet ? '••••••••' : ''} onSave=${async key => { if (key) await save({ youtubeKey: key }) }} /><//>
      ${v.youtubeKeySet && html`<div class="row"><${Button} kind="quiet" icon="trash" onClick=${() => save({ youtubeKey: '' })}>Forget the key<//></div>`}
    <//>
    </div></details>
    <${Section} title="About Cosmo"><${About} version=${files?.version} /><//>
    <p class="small faint">The forest and its heatmap are <a href="https://github.com/baraklevy20/memory-forest" target="_blank" rel="noreferrer">Memory Forest</a> by Barak Levy (<a href="/forest/LICENSE" target="_blank">MIT licence</a>). Scheduling by <a href="https://github.com/open-spaced-repetition" target="_blank" rel="noreferrer">Open Spaced Repetition</a>. The questions are <a href="https://gateoverflow.in" target="_blank" rel="noreferrer">GATE Overflow</a>’s; their books are read with <a href="https://mupdf.com" target="_blank" rel="noreferrer">MuPDF</a>. Set in Atkinson Hyperlegible Next, by the Braille Institute.</p>`
}
