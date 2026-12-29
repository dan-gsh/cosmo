// The app's own settings (the forest keeps its own, in forest/config.mjs).
import { DEFAULT_CUTS } from './memory.mjs'
import { EXAM } from './syllabus.mjs'
import { DAY_MS, dayNumber, isDay } from './days.mjs'
import { need } from './errors.mjs'

const int = (min, max) => v => Number.isInteger(v) && v >= min && v <= max
const num = (min, max) => v => typeof v === 'number' && v >= min && v <= max
const oneOf = (...list) => v => list.includes(v)
const text = max => v => typeof v === 'string' && v.length <= max
const bool = v => typeof v === 'boolean'

const TEN_YEARS = 3653
// name: [default, is it valid?, what to say if it isn't]
const FIELDS = {
  examName: [EXAM.name, text(80)],
  examDay: [EXAM.day, v => v === '' || (isDay(v) && Math.abs(dayNumber(v) - Date.now() / DAY_MS) < TEN_YEARS), 'Choose an exam day in the next ten years.'],
  retention: [0.9, num(0.7, 0.97)],
  cuts: [DEFAULT_CUTS, v => v && int(1, 7)(v.again) && int(v.again + 1, 8)(v.hard) && int(v.hard + 1, 9)(v.good)],
  rollover: [4, int(0, 12)],
  studyDays: [Array(7).fill(true), v => Array.isArray(v) && v.length === 7 && v.every(bool) && v.some(Boolean)],
  targetMinutes: [240, int(15, 1200)],
  theme: ['auto', oneOf('auto', 'light', 'dark')],
  youtubeKey: ['', text(200)],
  updates: [true, bool], // newer versions install themselves
  counted: [true, bool], // the website may count this Cosmo: pulse.mjs

  focusMinutes: [90, int(1, 480)],
  breakMinutes: [5, int(1, 120)],
  longBreakMinutes: [20, int(1, 180)],
  longBreakEvery: [0, int(0, 12)], // 0: never
  atZero: ['break', oneOf('break', 'overtime')], // the break begins by itself, or the clock runs on until you stop it
  autoFocus: [false, bool],
  warnMinutes: [5, int(0, 60)],
  chime: ['bell', oneOf('bell', 'bowl', 'wood', 'off')],
  volume: [0.6, num(0, 1)],
  notify: [false, bool],
  keepAwake: [true, bool],
  focusForest: [true, bool], // your forest behind the countdown
  noise: ['off', oneOf('off', 'brown', 'pink', 'white')],
  noiseVolume: [0.3, num(0, 1)],
}

export const DEFAULT_SETTINGS = Object.fromEntries(Object.entries(FIELDS).map(([k, [v]]) => [k, v]))

export function cleanSettings(patch) {
  need(patch && typeof patch === 'object' && !Array.isArray(patch), 'Settings must be an object.')
  for (const [k, v] of Object.entries(patch)) {
    need(Object.hasOwn(FIELDS, k), `There is no setting called ${k}.`)
    need(FIELDS[k][1](v), FIELDS[k][2] ?? `${JSON.stringify(v)} is not a possible value for ${k}.`)
  }
  return patch
}

/** Of settings from elsewhere, those this Cosmo knows. One that is gone, or that means something else by now, starts at its default. */
export const knownSettings = given => Object.fromEntries(Object.entries(given ?? {}).filter(([k, v]) => Object.hasOwn(FIELDS, k) && FIELDS[k][1](v)))

/** What a page may see: whether there is an API key, never the key. */
export const publicSettings = ({ youtubeKey, ...rest }) => ({ ...rest, youtubeKeySet: Boolean(youtubeKey) })
