// The numbers: api/admin.mjs gives them to whoever is signed in, and this draws them. Everything that comes from there is set as text, never as markup.
const APPS = [['windows', 'Windows'], ['android', 'Android']], $ = id => document.getElementById(id)
const el = (name, props = {}, ...inside) => { const e = Object.assign(document.createElement(name), props); e.append(...inside); return e }
const draw = (name, set = {}, ...inside) => { const e = document.createElementNS('http://www.w3.org/2000/svg', name); for (const [k, v] of Object.entries(set)) e.setAttribute(k, v); e.append(...inside); return e }
const count = n => (n == null ? '–' : n.toLocaleString('en-IN')), sum = v => (APPS.every(([a]) => v[a] == null) ? null : APPS.reduce((n, [a]) => n + (v[a] ?? 0), 0))
const date = (day, how = { day: 'numeric', month: 'short' }) => new Date(`${day}T00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', ...how })
const table = (heads, rows) => el('table', {}, el('thead', {}, el('tr', {}, ...heads.map(h => el('th', { scope: 'col' }, h)))), el('tbody', {}, ...rows.map(r => el('tr', {}, ...r.map(c => el('td', {}, String(c)))))))

/** The round number at the top of an axis for values up to this one, always one that halves well. */
function top(most) { if (most <= 2) return 2; const ten = 10 ** Math.floor(Math.log10(most)); return [1, 2, 4, 6, 8, 10].map(n => n * ten).find(n => n >= most && n % 2 === 0) }

/** Two lines over time. `views` are the ways to look at them: [name, rows], and a row is { label, windows, android }. */
function chart(title, about, views) {
  const plot = el('div', { className: 'plot' }), rest = el('div', { className: 'wide' }), choice = el('div', { className: 'choice' }); let rows = views[0][1], at = null
  function paint() {
    const width = plot.clientWidth, height = 200, left = 40, right = 12, base = height - 24, over = 10; if (!width) return
    const high = top(Math.max(0, ...rows.flatMap(r => APPS.map(([a]) => r[a] ?? 0)))), x = i => left + (rows.length < 2 ? (width - left - right) / 2 : i * (width - left - right) / (rows.length - 1)), y = n => base - n / high * (base - over)
    const svg = draw('svg', { viewBox: `0 0 ${width} ${height}`, role: 'img', tabindex: 0, 'aria-label': `${title}. The arrow keys go through it, and the table below has the same numbers.` })
    for (const n of [0, high / 2, high]) svg.append(draw('line', { class: 'grid', x1: left, x2: width - right, y1: y(n), y2: y(n) }), draw('text', { x: left - 8, y: y(n) + 4, 'text-anchor': 'end' }, count(n)))
    const marks = Math.min(rows.length, width > 420 ? 4 : 3); for (let k = 0; k < marks; k++) { const i = marks < 2 ? 0 : Math.round(k * (rows.length - 1) / (marks - 1)); svg.append(draw('text', { x: x(i), y: height - 6, 'text-anchor': marks < 2 ? 'middle' : k === 0 ? 'start' : k === marks - 1 ? 'end' : 'middle' }, rows[i].label)) }
    for (const [a] of APPS) {
      const d = rows.map((r, i) => (r[a] == null ? '' : `${i && rows[i - 1][a] != null ? 'L' : 'M'}${x(i).toFixed(1)} ${y(r[a]).toFixed(1)}`)).join(''), last = rows.findLastIndex(r => r[a] != null)
      svg.append(draw('path', { class: `curve ${a}`, d })); if (last >= 0) svg.append(draw('circle', { class: `dot ${a}`, cx: x(last), cy: y(rows[last][a]), r: 5 }))
    }
    const cross = draw('g'), tip = el('div', { className: 'tip', hidden: true }); svg.append(cross); plot.replaceChildren(svg, tip)
    const point = i => {
      at = i; cross.replaceChildren(); tip.hidden = i === null; if (i === null) return
      const r = rows[i]; cross.append(draw('line', { class: 'cross', x1: x(i), x2: x(i), y1: over, y2: base })); for (const [a] of APPS) if (r[a] != null) cross.append(draw('circle', { class: `dot ${a}`, cx: x(i), cy: y(r[a]), r: 5 }))
      tip.replaceChildren(el('div', {}, r.long ?? r.label), ...APPS.map(([a, name]) => el('span', {}, el('i', { className: a }), el('b', {}, count(r[a])), name)))
      tip.style.left = `${Math.max(0, x(i) > width / 2 ? x(i) - tip.offsetWidth - 12 : x(i) + 12)}px`
    }
    svg.addEventListener('pointermove', e => point(Math.max(0, Math.min(rows.length - 1, Math.round((e.clientX - svg.getBoundingClientRect().left - left) / (width - left - right) * (rows.length - 1))))))
    svg.addEventListener('pointerleave', () => point(null)); svg.addEventListener('blur', () => point(null)); svg.addEventListener('focus', () => point(rows.length - 1))
    svg.addEventListener('keydown', e => { const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (by) { e.preventDefault(); point(Math.max(0, Math.min(rows.length - 1, (at ?? rows.length) + by))) } })
  }
  const fill = () => rest.replaceChildren(table(['When', ...APPS.map(([, name]) => name)], rows.toReversed().map(r => [r.long ?? r.label, ...APPS.map(([a]) => count(r[a]))])))
  const show = i => { rows = views[i][1]; [...choice.children].forEach((b, k) => b.setAttribute('aria-pressed', k === i)); paint(); fill() }
  if (views.length > 1) choice.append(...views.map(([name], i) => { const b = el('button', { type: 'button' }, name); b.addEventListener('click', () => { chosen.set(title, i); show(i) }); return b }))
  const card = el('section', { className: 'card' }, el('div', { className: 'title' }, el('h2', {}, title), choice), el('p', { className: 'about' }, about), el('div', { className: 'key' }, ...APPS.map(([a, name]) => el('span', {}, el('i', { className: a }), name))), plot, el('details', {}, el('summary', {}, 'As a table'), rest))
  new ResizeObserver(paint).observe(plot); show(chosen.get(title) ?? 0)
  return card
}
/** Which view of a chart you chose: it stays when the numbers are fetched anew. */
const chosen = new Map()

/** Days put together to weeks or months: `of` says to which one a day belongs. */
function together(days, field, of, label) {
  const parts = new Map(); for (const d of days) { const k = of(d.day), p = parts.get(k) ?? { ...label(k), windows: 0, android: 0 }; for (const [a] of APPS) p[a] += d[a][field]; parts.set(k, p) }
  return [...parts.values()]
}
const monday = day => { const d = new Date(`${day}T00:00Z`); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); return d.toISOString().slice(0, 10) }

function show({ shown, days, online, website, github, crashes }) {
  const range = days.slice(-shown), whole = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }, daily = field => range.map(d => ({ label: date(d.day), long: date(d.day, whole), windows: d.windows[field], android: d.android[field] }))
  const weeks = together(days.filter(d => monday(d.day) >= monday(range[0].day)), 'week', monday, k => ({ label: date(k), long: `Week from ${date(k, whole)}` })), months = together(days.filter(d => d.day.slice(0, 7) >= range[0].day.slice(0, 7)), 'month', day => day.slice(0, 7), k => ({ label: date(`${k}-01`, { month: 'short', year: 'numeric' }) }))
  const time = slot => new Date(slot * 600_000).toLocaleTimeString('en-GB', { timeZone: 'UTC', hour: '2-digit', minute: '2-digit' }) // slots are in India's time already
  const today = days.at(-1), active = field => Object.fromEntries(APPS.map(([a]) => [a, today[a][field]]))
  $('figures').replaceChildren(...[['Online now', online.at(-1)], ['Active today', active('day')], ['Active this week', weeks.at(-1)], ['Active this month', months.at(-1)], ['Website downloads', website], ['GitHub downloads', github]]
    .map(([name, v]) => el('div', {}, el('dt', {}, name), el('dd', { className: 'sum' }, count(sum(v))), el('dd', { className: 'parts' }, ...APPS.map(([a, app]) => el('span', {}, `${app} ${count(v[a])}`))))))
  $('charts').replaceChildren(...[
    chart('Active users', 'Cosmos that were opened at least once.', [['Days', daily('day')], ['Weeks', weeks], ['Months', months]]),
    chart('Online', 'Cosmos open at the same time, within ten minutes.', [['Last 24 hours', online.map(o => ({ label: time(o.slot), ...o }))], ['Most on a day', daily('peak')]]),
    chart('Downloads from the website', 'Clicks on the two download buttons.', [['Days', daily('website')]]),
    chart('Downloads from GitHub', 'All of them: from the website, from GitHub itself, and by Cosmos that update themselves.', [['Days', daily('github')]]),
    chart('Crashes', 'How often Cosmo’s program stopped by mistake.', [['Days', daily('crashes')]])], $('latest'))
  $('crashes').replaceChildren(crashes.length ? table(['Day', 'App', 'Version', 'Error', 'Where'], crashes.map(c => [date(c.day, whole), APPS.find(([a]) => a === c.app)?.[1] ?? '–', c.version, c.kind, c.at])) : el('p', { className: 'about' }, 'None so far.'))
}

async function ask(method, body) {
  const r = await fetch(`/api/admin${method === 'GET' ? `?days=${$('range').value}` : ''}`, { method, ...(body && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }) }).catch(() => null), said = await r?.json().catch(() => null)
  return { status: r?.status ?? 0, said, error: r?.ok ? '' : said?.error ?? 'The website doesn’t answer.' }
}
async function load() {
  $('numbers').classList.add('waiting'); const { status, said, error } = await ask('GET'); $('numbers').classList.remove('waiting')
  const inside = status === 200; $('trouble').textContent = status === 401 ? '' : error
  if (inside || status === 401) { $('door').hidden = inside; $('tools').hidden = $('numbers').hidden = !inside }
  if (inside) show(said); else if (status === 401) $('password').focus()
}
$('door').addEventListener('submit', async e => { e.preventDefault(); const { error } = await ask('POST', { password: $('password').value }); $('password').value = ''; if (error) $('trouble').textContent = error; else await load() })
$('out').addEventListener('click', async () => { await ask('DELETE'); await load() })
$('range').addEventListener('change', load)
setInterval(() => { if (!document.hidden && !$('numbers').hidden) load() }, 600_000)
load()
