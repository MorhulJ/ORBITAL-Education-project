import { Sandbox, type Body, type Vec3 } from '@/shared/lib/physics'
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
  reducedMotion: false,
  projector: false,
  shortcuts: true,
  fps: false,
}
export type Settings = typeof defaultSettings
export type SimulationChannel =
  | 'shell'
  | 'playback'
  | 'clock'
  | 'settings'
  | 'camera'
  | 'roster'
  | 'telemetry'
  | 'overlays'
  | 'fps'
  | 'notice'

export interface ShellSnapshot {
  readonly mode: Mode
  readonly inLab: boolean
  readonly selected: string | null
  readonly flight: boolean
  readonly photo: boolean
  readonly hideUi: boolean
  readonly editing: boolean
  readonly sciencePanel: boolean
  readonly tour: boolean
}

export interface PlaybackSnapshot {
  readonly mode: Mode
  readonly inLab: boolean
  readonly paused: boolean
  readonly rate: number
}

export interface ClockSnapshot {
  readonly mode: Mode
  readonly inLab: boolean
  readonly days: number
  readonly sandboxTime: number
  readonly paused: boolean
  readonly rate: number
  readonly ephemeris: boolean
}

export interface CameraSnapshot {
  readonly fov: number
  readonly exposure: number
  readonly flightSpeed: number
  readonly placementSpan: number
}

export interface RosterItem {
  readonly id: string
  readonly name: string
  readonly color: string
}

export interface RosterSnapshot {
  readonly mode: Mode
  readonly scenarioId: string
  readonly bodies: readonly RosterItem[]
}

export interface TelemetrySnapshot {
  readonly time: number
  readonly substeps: number
  readonly initialEnergy: number
  readonly samplesCount: number
  readonly lastSampleTime: number | null
  readonly bodyCount: number
  readonly revision: number
}

export interface OverlaysSnapshot {
  readonly velocity: boolean
  readonly acceleration: boolean
  readonly center: boolean
}

export interface NoticeSnapshot {
  readonly dateWarning: boolean
}

export interface SimulationSnapshots {
  shell: ShellSnapshot
  playback: PlaybackSnapshot
  clock: ClockSnapshot
  settings: Readonly<Settings>
  camera: CameraSnapshot
  roster: RosterSnapshot
  telemetry: TelemetrySnapshot
  overlays: OverlaysSnapshot
  fps: number
  notice: NoticeSnapshot
}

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

type Listener = () => void

export class Simulation {
  private _photo = false
  private _hideUi = false
  private _fov = 38
  private _exposure = 0
  private _flight = false
  private _flightSpeed = 1
  private _editing = false
  private _placementSpan = 240 // visible width of the shorter editor viewport dimension, Mm
  // CSS pixels measured by the responsive inspector. Zero when no sheet is open.
  sheetHeight = 0
  private _sciencePanel = false
  private _tour = false
  private _dateWarning = false
  private _mode: Mode = 'explore'
  private _paused = false
  private _selected: string | null = null
  private _fps = 0
  private sandboxRevision = 0

  sandbox = new Sandbox()
  days = 0
  rates = { explore: 10000, sandbox: 600 }
  settings: Settings = { ...defaultSettings }

  private listeners: Record<SimulationChannel, Set<Listener>> = {
    shell: new Set(),
    playback: new Set(),
    clock: new Set(),
    settings: new Set(),
    camera: new Set(),
    roster: new Set(),
    telemetry: new Set(),
    overlays: new Set(),
    fps: new Set(),
    notice: new Set(),
  }

  private shellSnapshot: ShellSnapshot
  private playbackSnapshot: PlaybackSnapshot
  private clockSnapshot: ClockSnapshot
  private settingsSnapshot: Readonly<Settings>
  private cameraSnapshot: CameraSnapshot
  private rosterSnapshot: RosterSnapshot
  private telemetrySnapshot: TelemetrySnapshot
  private overlaysSnapshot: OverlaysSnapshot
  private noticeSnapshot: NoticeSnapshot

  constructor() {
    this.shellSnapshot = this.buildShellSnapshot()
    this.playbackSnapshot = this.buildPlaybackSnapshot()
    this.clockSnapshot = this.buildClockSnapshot()
    this.settingsSnapshot = Object.freeze({ ...this.settings })
    this.cameraSnapshot = this.buildCameraSnapshot()
    this.rosterSnapshot = this.buildRosterSnapshot()
    this.telemetrySnapshot = this.buildTelemetrySnapshot()
    this.overlaysSnapshot = this.buildOverlaysSnapshot()
    this.noticeSnapshot = this.buildNoticeSnapshot()
  }

  subscribe(channel: SimulationChannel, listener: Listener): () => void {
    const set = this.listeners[channel]
    set.add(listener)
    return () => {
      set.delete(listener)
    }
  }

  listenerCount(channel?: SimulationChannel): number {
    if (channel) return this.listeners[channel].size
    let total = 0
    for (const key of Object.keys(this.listeners) as SimulationChannel[]) {
      total += this.listeners[key].size
    }
    return total
  }

  private emit(channel: SimulationChannel) {
    const set = this.listeners[channel]
    if (!set.size) return
    for (const listener of set) listener()
  }

  private buildShellSnapshot(): ShellSnapshot {
    return Object.freeze({
      mode: this._mode,
      inLab: this.inLab,
      selected: this._selected,
      flight: this._flight,
      photo: this._photo,
      hideUi: this._hideUi,
      editing: this._editing,
      sciencePanel: this._sciencePanel,
      tour: this._tour,
    })
  }

  private buildPlaybackSnapshot(): PlaybackSnapshot {
    return Object.freeze({
      mode: this._mode,
      inLab: this.inLab,
      paused: this._paused,
      rate: this.rate,
    })
  }

  private buildClockSnapshot(): ClockSnapshot {
    return Object.freeze({
      mode: this._mode,
      inLab: this.inLab,
      days: this.days,
      sandboxTime: this.sandbox.time,
      paused: this._paused,
      rate: this.rate,
      ephemeris: this.settings.ephemeris,
    })
  }

  private buildCameraSnapshot(): CameraSnapshot {
    return Object.freeze({
      fov: this._fov,
      exposure: this._exposure,
      flightSpeed: this._flightSpeed,
      placementSpan: this._placementSpan,
    })
  }

  private buildRosterSnapshot(): RosterSnapshot {
    return Object.freeze({
      mode: this._mode,
      scenarioId: this.sandbox.scenarioId,
      bodies: Object.freeze(
        this.sandbox.bodies.map((b) => Object.freeze({ id: b.id, name: b.name, color: b.color })),
      ),
    })
  }

  private buildTelemetrySnapshot(): TelemetrySnapshot {
    return Object.freeze({
      time: this.sandbox.time,
      substeps: this.sandbox.substeps,
      initialEnergy: this.sandbox.initialEnergy,
      samplesCount: this.sandbox.samples.length,
      lastSampleTime: this.sandbox.samples.at(-1)?.time ?? null,
      bodyCount: this.sandbox.bodies.length,
      revision: this.sandboxRevision,
    })
  }

  private buildOverlaysSnapshot(): OverlaysSnapshot {
    return Object.freeze({
      velocity: this.sandbox.overlays.velocity,
      acceleration: this.sandbox.overlays.acceleration,
      center: this.sandbox.overlays.center,
    })
  }

  private buildNoticeSnapshot(): NoticeSnapshot {
    return Object.freeze({
      dateWarning: this._dateWarning,
    })
  }

  private syncShell() {
    const prev = this.shellSnapshot
    if (
      prev.mode === this._mode &&
      prev.selected === this._selected &&
      prev.flight === this._flight &&
      prev.photo === this._photo &&
      prev.hideUi === this._hideUi &&
      prev.editing === this._editing &&
      prev.sciencePanel === this._sciencePanel &&
      prev.tour === this._tour
    )
      return
    this.shellSnapshot = this.buildShellSnapshot()
    this.emit('shell')
  }

  private syncPlayback() {
    const prev = this.playbackSnapshot
    if (prev.mode === this._mode && prev.paused === this._paused && prev.rate === this.rate) return
    this.playbackSnapshot = this.buildPlaybackSnapshot()
    this.emit('playback')
  }

  private syncClock() {
    const prev = this.clockSnapshot
    if (
      prev.mode === this._mode &&
      prev.days === this.days &&
      prev.sandboxTime === this.sandbox.time &&
      prev.paused === this._paused &&
      prev.rate === this.rate &&
      prev.ephemeris === this.settings.ephemeris
    )
      return
    this.clockSnapshot = this.buildClockSnapshot()
    this.emit('clock')
  }

  private syncSettings() {
    const prev = this.settingsSnapshot
    const next = this.settings
    let changed = false
    for (const key of Object.keys(defaultSettings) as (keyof Settings)[]) {
      if (!Object.is(prev[key], next[key])) {
        changed = true
        break
      }
    }
    if (!changed) return
    this.settingsSnapshot = Object.freeze({ ...next })
    this.emit('settings')
    if (prev.ephemeris !== next.ephemeris) this.syncClock()
  }

  private syncCamera() {
    const prev = this.cameraSnapshot
    if (
      prev.fov === this._fov &&
      prev.exposure === this._exposure &&
      prev.flightSpeed === this._flightSpeed &&
      prev.placementSpan === this._placementSpan
    )
      return
    this.cameraSnapshot = this.buildCameraSnapshot()
    this.emit('camera')
  }

  private syncRoster() {
    const prev = this.rosterSnapshot
    const bodies = this.sandbox.bodies
    let changed =
      prev.mode !== this._mode ||
      prev.scenarioId !== this.sandbox.scenarioId ||
      prev.bodies.length !== bodies.length
    if (!changed) {
      for (let i = 0; i < bodies.length; i++) {
        const a = prev.bodies[i]
        const b = bodies[i]
        if (a.id !== b.id || a.name !== b.name || a.color !== b.color) {
          changed = true
          break
        }
      }
    }
    if (!changed) return
    this.rosterSnapshot = this.buildRosterSnapshot()
    this.emit('roster')
  }

  private syncTelemetry() {
    const prev = this.telemetrySnapshot
    const lastSampleTime = this.sandbox.samples.at(-1)?.time ?? null
    if (
      prev.time === this.sandbox.time &&
      prev.substeps === this.sandbox.substeps &&
      prev.initialEnergy === this.sandbox.initialEnergy &&
      prev.samplesCount === this.sandbox.samples.length &&
      prev.lastSampleTime === lastSampleTime &&
      prev.bodyCount === this.sandbox.bodies.length &&
      prev.revision === this.sandboxRevision
    )
      return
    this.telemetrySnapshot = this.buildTelemetrySnapshot()
    this.emit('telemetry')
  }

  private syncOverlays() {
    const prev = this.overlaysSnapshot
    const next = this.sandbox.overlays
    if (
      prev.velocity === next.velocity &&
      prev.acceleration === next.acceleration &&
      prev.center === next.center
    )
      return
    this.overlaysSnapshot = this.buildOverlaysSnapshot()
    this.emit('overlays')
  }

  private syncNotice() {
    if (this.noticeSnapshot.dateWarning === this._dateWarning) return
    this.noticeSnapshot = this.buildNoticeSnapshot()
    this.emit('notice')
  }

  getShellSnapshot = (): ShellSnapshot => this.shellSnapshot
  getPlaybackSnapshot = (): PlaybackSnapshot => this.playbackSnapshot
  getClockSnapshot = (): ClockSnapshot => this.clockSnapshot
  getSettingsSnapshot = (): Readonly<Settings> => this.settingsSnapshot
  getCameraSnapshot = (): CameraSnapshot => this.cameraSnapshot
  getRosterSnapshot = (): RosterSnapshot => this.rosterSnapshot
  getTelemetrySnapshot = (): TelemetrySnapshot => this.telemetrySnapshot
  getOverlaysSnapshot = (): OverlaysSnapshot => this.overlaysSnapshot
  getFpsSnapshot = (): number => this._fps
  getNoticeSnapshot = (): NoticeSnapshot => this.noticeSnapshot

  getSnapshot<C extends SimulationChannel>(channel: C): SimulationSnapshots[C] {
    switch (channel) {
      case 'shell':
        return this.shellSnapshot as SimulationSnapshots[C]
      case 'playback':
        return this.playbackSnapshot as SimulationSnapshots[C]
      case 'clock':
        return this.clockSnapshot as SimulationSnapshots[C]
      case 'settings':
        return this.settingsSnapshot as SimulationSnapshots[C]
      case 'camera':
        return this.cameraSnapshot as SimulationSnapshots[C]
      case 'roster':
        return this.rosterSnapshot as SimulationSnapshots[C]
      case 'telemetry':
        return this.telemetrySnapshot as SimulationSnapshots[C]
      case 'overlays':
        return this.overlaysSnapshot as SimulationSnapshots[C]
      case 'fps':
        return this._fps as SimulationSnapshots[C]
      case 'notice':
        return this.noticeSnapshot as SimulationSnapshots[C]
    }
  }

  /** Publish any pending sampled simulation updates without notifying unchanged channels. */
  flush() {
    this.syncClock()
    this.syncRoster()
    this.syncTelemetry()
  }

  setFps(value: number) {
    if (!Number.isFinite(value)) return
    const next = Math.max(0, Math.round(value))
    if (next === this._fps) return
    this._fps = next
    this.emit('fps')
  }

  get photo() {
    return this._photo
  }
  set photo(value: boolean) {
    if (this._photo === value) return
    this._photo = value
    this.syncShell()
  }

  get hideUi() {
    return this._hideUi
  }
  set hideUi(value: boolean) {
    if (this._hideUi === value) return
    this._hideUi = value
    this.syncShell()
  }

  get fov() {
    return this._fov
  }
  set fov(value: number) {
    if (this._fov === value || !Number.isFinite(value)) return
    this._fov = value
    this.syncCamera()
  }

  get exposure() {
    return this._exposure
  }
  set exposure(value: number) {
    if (this._exposure === value || !Number.isFinite(value)) return
    this._exposure = value
    this.syncCamera()
  }

  get flight() {
    return this._flight
  }
  set flight(value: boolean) {
    if (this._flight === value) return
    this._flight = value
    this.syncShell()
  }

  get flightSpeed() {
    return this._flightSpeed
  }
  set flightSpeed(value: number) {
    if (this._flightSpeed === value || !Number.isFinite(value)) return
    this._flightSpeed = value
    this.syncCamera()
  }

  get editing() {
    return this._editing
  }
  set editing(value: boolean) {
    if (this._editing === value) return
    this._editing = value
    this.syncShell()
  }

  get placementSpan() {
    return this._placementSpan
  }
  set placementSpan(value: number) {
    if (this._placementSpan === value || !Number.isFinite(value)) return
    this._placementSpan = value
    this.syncCamera()
  }

  get sciencePanel() {
    return this._sciencePanel
  }
  set sciencePanel(value: boolean) {
    if (this._sciencePanel === value) return
    this._sciencePanel = value
    this.syncShell()
  }

  get tour() {
    return this._tour
  }
  set tour(value: boolean) {
    if (this._tour === value) return
    this._tour = value
    this.syncShell()
  }

  get dateWarning() {
    return this._dateWarning
  }
  set dateWarning(value: boolean) {
    if (this._dateWarning === value) return
    this._dateWarning = value
    this.syncNotice()
  }

  get mode() {
    return this._mode
  }
  set mode(value: Mode) {
    if (this._mode === value) return
    this._mode = value
    this.syncShell()
    this.syncPlayback()
    this.syncClock()
    this.syncRoster()
  }

  get paused() {
    return this._paused
  }
  set paused(value: boolean) {
    if (this._paused === value) return
    this._paused = value
    this.syncPlayback()
    this.syncClock()
  }

  get selected() {
    return this._selected
  }
  set selected(value: string | null) {
    if (this._selected === value) return
    this._selected = value
    this.syncShell()
  }

  // UI commands use the existing accessors so snapshot notifications stay centralized.
  setControl<
    K extends
      | 'mode'
      | 'tour'
      | 'sciencePanel'
      | 'paused'
      | 'editing'
      | 'photo'
      | 'hideUi'
      | 'dateWarning'
      | 'sheetHeight'
      | 'placementSpan'
      | 'flightSpeed'
      | 'fov'
      | 'exposure',
  >(key: K, value: this[K]) {
    this[key] = value
  }

  setSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
    if (Object.is(this.settings[key], value)) return
    this.settings[key] = value
    this.syncSettings()
  }

  assignSettings(patch: Partial<Settings>) {
    let changed = false
    for (const key of Object.keys(patch) as (keyof Settings)[]) {
      const value = patch[key]
      if (value !== undefined && !Object.is(this.settings[key], value)) {
        ;(this.settings as Record<keyof Settings, unknown>)[key] = value
        changed = true
      }
    }
    if (changed) this.syncSettings()
  }

  setOverlay(key: keyof OverlaysSnapshot, value: boolean) {
    if (this.sandbox.overlays[key] === value) return
    this.sandbox.overlays[key] = value
    this.syncOverlays()
  }

  setDays(days: number, notify = true) {
    if (!Number.isFinite(days)) return
    this.days = Math.min(days, (Date.UTC(10000, 0, 1) - epoch - 1000) / DAY)
    if (this.days < (Date.UTC(1_000, 0, 1) - epoch) / DAY)
      this.days = (Date.UTC(1_000, 0, 1) - epoch) / DAY
    if (this.settings.ephemeris && !supportsDate(this.days)) {
      this.settings.ephemeris = false
      this._dateWarning = true
      this.settingsSnapshot = Object.freeze({ ...this.settings })
      this.emit('settings')
      this.syncNotice()
    }
    if (notify) this.syncClock()
  }

  private emitSandboxMutation() {
    this.sandboxRevision++
    this.syncClock()
    this.syncRoster()
    this.syncTelemetry()
  }

  loadScenario(id: string) {
    this.sandbox.load(id)
    this.emitSandboxMutation()
  }

  restoreScenario(data: unknown) {
    this.sandbox.restore(data)
    this.emitSandboxMutation()
  }

  addBody(body: Body, recoil?: Vec3) {
    this.sandbox.add(body, recoil)
    this.emitSandboxMutation()
  }

  editBody(body: Body) {
    this.sandbox.edit(body)
    this.emitSandboxMutation()
  }

  removeBody(id: string) {
    this.sandbox.remove(id)
    this.emitSandboxMutation()
  }

  get inLab() {
    return this._mode === 'sandbox'
  }
  get rate() {
    return this.rates[this._mode]
  }
  get speeds() {
    return this.inLab ? sandboxRates : exploreRates
  }
  setRate(value: number) {
    if (this.speeds.includes(value) && this.rates[this._mode] !== value) {
      this.rates[this._mode] = value
      this.syncPlayback()
      this.syncClock()
    }
  }
  update(dt: number, notify = true) {
    if (this._paused || !Number.isFinite(dt) || dt <= 0) return
    if (this.inLab) {
      this.sandbox.advance(dt * this.rate)
      if (notify) {
        this.syncClock()
        this.syncRoster()
        this.syncTelemetry()
      }
    } else {
      this.setDays(this.days + (dt * this.rate) / 86400, notify)
    }
  }
  reset() {
    if (this.inLab) {
      this.sandbox.reset()
      this.emitSandboxMutation()
    } else {
      this.days = 0
      this.syncClock()
    }
  }
}
