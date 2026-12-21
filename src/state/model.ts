import { Sandbox } from '../physics'
export type Mode = 'explore' | 'sandbox'
export const defaultSettings = {
  labels: true,
  orbits: true,
  trails: false,
  effects: true,
  quality: 'High' as 'Low' | 'Medium' | 'High' | 'Ultra',
  adaptive: true,
  realistic: false,
  ephemeris: false,
  cinematic: false,
  fps: false,
}
export type Settings = typeof defaultSettings
export const exploreRates = [1, 10, 100, 1000, 10000, 86400, 604800, 2592000]
export const sandboxRates = [1, 10, 60, 300, 600, 1200, 2400, 4800]
export const epoch = Date.UTC(2026, 0, 1)
export const DAY = 86_400_000
export function supportsDate(days: number) {
  const ms = epoch + days * DAY
  return ms >= Date.UTC(1800, 0, 1) && ms < Date.UTC(2051, 0, 1)
}
export function speedName(rate: number) {
  if (rate >= 86400) return rate / 86400 + ' d/s'
  return rate.toLocaleString('en-US') + '×'
}
export class Simulation {
  photo = false
  hideUi = false
  fov = 38
  exposure = 0
  flight = false
  flightSpeed = 1
  editing = false
  placementSpan = 240 // visible width of the shorter editor viewport dimension, Mm
  // CSS pixels measured by the responsive inspector. Zero when no sheet is open.
  sheetHeight = 0
  sciencePanel = false
  tour = false
  dateWarning = false
  setDays(days: number) {
    if (!Number.isFinite(days)) return
    this.days = Math.min(days, (Date.UTC(10000, 0, 1) - epoch - 1000) / DAY)
    if (this.days < (Date.UTC(1_000, 0, 1) - epoch) / DAY)
      this.days = (Date.UTC(1_000, 0, 1) - epoch) / DAY
    if (this.settings.ephemeris && !supportsDate(this.days)) {
      this.settings.ephemeris = false
      this.dateWarning = true
    }
  }
  mode: Mode = 'explore'
  sandbox = new Sandbox()
  days = 0
  paused = false
  rates = { explore: 10000, sandbox: 600 }
  settings: Settings = { ...defaultSettings }
  selected: string | null = null
  get inLab() {
    return this.mode === 'sandbox'
  }
  get rate() {
    return this.rates[this.mode]
  }
  get speeds() {
    return this.inLab ? sandboxRates : exploreRates
  }
  setRate(value: number) {
    if (this.speeds.includes(value)) this.rates[this.mode] = value
  }
  update(dt: number) {
    if (this.paused || !Number.isFinite(dt) || dt <= 0) return
    if (this.inLab) this.sandbox.advance(dt * this.rate)
    else this.setDays(this.days + (dt * this.rate) / 86400)
  }
  reset() {
    if (this.inLab) this.sandbox.reset()
    else this.days = 0
  }
}
