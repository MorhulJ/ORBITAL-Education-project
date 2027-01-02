import * as T from 'three'
import { TapGesture } from '../controls/tap'
import { SolarScene, type Target } from './solar'
import { LabScene } from './lab'
import { Sky } from './sky'
import type { Simulation } from '@/entities/simulation'
import { CameraRig } from '../controls/camera'

import type { Shot } from '../controls/framing'
import { AdaptiveResolution } from './resolution'
import { PhotoPass, exportFrame } from './photo'
import { bodies } from '@/shared/lib/astronomy'
interface Hooks {
  progress: (loaded: number, total: number) => void
  pick: (id: string) => void
  ready: () => void
  manual: () => void
  fail: () => void
}
type Marker = { el: HTMLButtonElement; x: number; y: number; r: number; z: number; visible: boolean }
const point = new T.Vector3()

/** Imperative frame updates keep the React UI independent of the display rate. */
export class World {
  private labList: Target[] = []
  private resolution = new AdaptiveResolution()
  private photo = new PhotoPass()
  private renderer: T.WebGLRenderer
  private scene = new T.Scene()
  private solar: SolarScene
  private lab: LabScene
  private sky: Sky
  rig: CameraRig
  labelFor?: (id: string, fallback: string) => string
  private last = 0
  private frames = 0
  private fps = 0
  private fpsAt = 0
  private hudAt = 0
  private started = 0
  private first = true
  private seconds = 0
  private ratio = 0
  private w = 0
  private h = 0
  panelBounds: readonly DOMRect[] = []
  private readonly labelWidths = new WeakMap<Element, number>()
  private readonly labelSizes = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const width = entry.borderBoxSize[0]?.inlineSize
      if (width) this.labelWidths.set(entry.target, width / 2)
    }
  })
  private markers = new Map<string, Marker>()
  private labTargets = new Map<string, Target>()
  private current: Target[] = []
  private signal = new AbortController()
  private readonly tap = new TapGesture()
  private hover?: string
  private frameId = 0
  private loaded = false
  private active = true
  private disposed = false
  constructor(
    private canvas: HTMLCanvasElement,
    private overlay: HTMLDivElement,
    private sim: Simulation,
    private hooks: Hooks,
  ) {
    const context = canvas.getContext('webgl2', {
      alpha: false,
      antialias: true,
      powerPreference: 'high-performance',
    })
    if (!context) throw new Error('WebGL 2 unavailable')
    this.renderer = new T.WebGLRenderer({ canvas, context, antialias: true })
    this.renderer.setClearColor(0x04070c)
    T.DefaultLoadingManager.onProgress = (_, loaded, total) => {
      if (this.first) this.hooks.progress(loaded, total)
    }
    T.DefaultLoadingManager.onLoad = () => {
      this.loaded = true
    }
    // Choose economy once at startup. A manual quality change always takes precedence.
    const device = navigator as Navigator & {
      deviceMemory?: number
      connection?: { saveData?: boolean }
    }
    if (
      sim.settings.quality === 'High' &&
      (device.connection?.saveData ||
        (device.deviceMemory ?? 8) <= 4 ||
        navigator.hardwareConcurrency <= 2)
    )
      sim.setSetting('quality', 'Low')
    this.sky = new Sky(sim.settings.quality)
    this.solar = new SolarScene(this.renderer)
    this.lab = new LabScene()
    this.scene.add(this.sky.group, this.solar.group, this.lab.group, new T.AmbientLight(0xffffff, 0.18))
    this.rig = new CameraRig(canvas, sim, hooks.manual)
    this.updateObjects()
    this.events()
    this.frameId = requestAnimationFrame(this.frame)
  }
  private events() {
    const { canvas } = this,
      { signal } = this.signal
    canvas.addEventListener(
      'pointerdown',
      (e) => {
        if (this.sim.editing || this.sim.flight || this.sim.photo) return
        this.tap.start(e.pointerId, e.clientX, e.clientY, e.isPrimary && e.button === 0)
      },
      { signal },
    )
    canvas.addEventListener(
      'pointermove',
      (e) => {
        if (this.sim.editing || this.sim.flight || this.sim.photo) return
        this.tap.move(e.pointerId, e.clientX, e.clientY)
        const hit = this.hit(e)
        this.hover = hit
        canvas.style.cursor = e.buttons ? 'grabbing' : hit ? 'pointer' : 'grab'
      },
      { signal },
    )
    canvas.addEventListener(
      'pointerup',
      (e) => {
        if (this.sim.editing || this.sim.flight || this.sim.photo) return
        const id = this.hit(e)
        if (this.tap.finish(e.pointerId, e.clientX, e.clientY) && id) this.hooks.pick(id)
        this.tap.cancel()
        this.hover = undefined
        canvas.style.cursor = 'grab'
      },
      { signal },
    )
    canvas.addEventListener('pointercancel', () => this.tap.cancel(), { signal })
    canvas.addEventListener(
      'pointerleave',
      () => {
        this.hover = undefined
        this.tap.cancel()
      },
      { signal },
    )
    canvas.addEventListener(
      'webglcontextlost',
      (e) => {
        e.preventDefault()
        this.hooks.fail()
      },
      { signal },
    )
    document.addEventListener(
      'visibilitychange',
      () => {
        this.last = 0
      },
      { signal },
    )
  }
  private hit(e: PointerEvent) {
    const rect = this.canvas.getBoundingClientRect()
    let nearest = Infinity,
      hit: string | undefined
    for (const [id, m] of this.markers) {
      if (!m.visible || m.z >= nearest) continue
      const x = e.clientX - rect.left - m.x,
        y = e.clientY - rect.top - m.y
      if (
        Math.hypot(x, y) <= Math.max(e.pointerType === 'touch' ? 22 : 11, m.r) ||
        (id === 'saturn' && Math.hypot(x * 0.47, y + x * 0.34) < m.r)
      ) {
        hit = id
        nearest = m.z
      }
    }
    return hit
  }
  private resize() {
    const { canvas, sim, renderer } = this
    const ratio = this.resolution.ratio(
      sim.settings,
      sim.photo,
      devicePixelRatio,
      canvas.clientWidth,
      canvas.clientHeight,
    )
    if (this.ratio !== ratio || canvas.clientWidth !== this.w || canvas.clientHeight !== this.h) {
      this.ratio = ratio
      this.w = canvas.clientWidth
      this.h = canvas.clientHeight
      renderer.setPixelRatio(ratio)
      renderer.setSize(this.w, this.h, false)
    }
  }
  private updateObjects() {
    const { sim, solar, lab } = this
    if (solar.group.visible && sim.inLab) solar.releaseDetail()
    solar.group.visible = !sim.inLab
    lab.group.visible = sim.inLab
    if (!sim.inLab) {
      solar.update(sim, this.seconds, this.rig.controls.getDistance(), this.rig.camera)
      this.current = solar.targets
    } else {
      lab.update(sim, this.seconds)
      this.current = this.labList
      this.current.length = 0
      for (const b of sim.sandbox.displayBodies) {
        let t = this.labTargets.get(b.id)
        if (!t) {
          t = { id: b.id, radius: b.radius, color: b.color, name: b.name, position: new T.Vector3() }
          this.labTargets.set(t.id, t)
        }
        t.color = b.color
        t.radius = b.radius
        t.name = b.name
        t.position.fromArray(b.position)
        this.current.push(t)
      }
      for (const id of this.labTargets.keys())
        if (!this.current.some((t) => t.id === id)) this.labTargets.delete(id)
    }
    this.rig.targets = this.current
    for (const [id, m] of this.markers)
      if (!this.current.some((t) => t.id === id)) {
        this.labelSizes.unobserve(m.el)
        m.el.remove()
        this.markers.delete(id)
      }
  }
  focus(id: string | null, instant = false, shot: Shot = 'default') {
    this.sim.selected = id
    this.updateObjects()
    this.rig.jumpTo(
      this.current.find((t) => t.id === id),
      instant,
      shot,
    )
  }
  private labels() {
    const { camera } = this.rig
    const focal = this.h / (2 * Math.tan((camera.fov * Math.PI) / 360))
    const { sim } = this
    this.overlay.hidden = sim.photo || sim.editing || sim.flight
    if (this.overlay.hidden) return
    for (const t of this.current) {
      let m = this.markers.get(t.id)
      if (!m) {
        const el = document.createElement('button')
        el.className = 'object-label'
        // Moving overlays duplicate the complete, stable keyboard catalog.
        el.tabIndex = -1
        el.style.setProperty('--pin', t.color)
        el.addEventListener('click', () => this.hooks.pick(t.id))
        this.overlay.append(el)
        this.labelSizes.observe(el)
        m = { el, x: 0, y: 0, r: 0, z: 0, visible: true }
        this.markers.set(t.id, m)
      }
      const label = !sim.inLab && this.labelFor ? this.labelFor(t.id, t.name) : t.name
      if (m.el.textContent !== label) m.el.textContent = label
      if (t.hidden) {
        m.visible = false
        continue
      }
      if (m.el.style.getPropertyValue('--pin') !== t.color) m.el.style.setProperty('--pin', t.color)
      point.copy(t.position).applyMatrix4(camera.matrixWorldInverse)
      m.z = -point.z
      point.applyMatrix4(camera.projectionMatrix)
      m.x = ((point.x + 1) * this.w) / 2
      m.y = ((1 - point.y) * this.h) / 2
      m.r = (focal * (t.apparentRadius ?? t.radius)) / m.z
      m.visible =
        point.z >= -1 &&
        point.z <= 1 &&
        m.z > 0 &&
        m.x > -m.r &&
        m.x < this.w + m.r &&
        m.y > -m.r &&
        m.y < this.h + m.r
    }
    const occupied: number[][] = []
    for (const [id, m] of this.markers) {
      const focused = sim.selected === id
      const active = this.hover === id || focused
      let y = m.y + Math.max(4, m.r * (id === 'saturn' ? 1.28 : 1)) + 8
      const obj = !sim.inLab && bodies.find((b) => b.id === id)
      const small = obj && (obj.parent || obj.kind === 'Dwarf planet' || obj.kind === 'Comet')
      const width =
        this.labelWidths.get(m.el) ??
        Math.max(22, 9 + m.el.textContent.length * (sim.settings.projector ? 5.5 : 4))
      let visible =
        m.visible &&
        sim.settings.labels &&
        m.x > width &&
        m.x < this.w - width &&
        y > 61 &&
        y < this.h - 109 &&
        (active ||
          (obj &&
            obj.parent === sim.selected &&
            (this.rig.shot === 'pair' || this.rig.shot === 'system')) ||
          (!small && !sim.selected) ||
          (small && m.r > 2.8 && (sim.selected || m.r > 6)) ||
          (sim.selected && !small && m.r > 2))
      if (visible && !active) {
        // Allow a short downward offset before dropping a crowded label.
        // Reserve the full hit target, including transparent padding.
        const limit = Math.min(y + 15, this.h - 109)
        for (const [ox, oy, ow] of occupied) {
          if (Math.abs(ox - m.x) < width + ow && Math.abs(oy - y) < 44) y = oy + 44
        }
        if (y > limit) visible = false
        for (const other of this.markers.values()) {
          if (other === m || !other.visible) continue
          if (
            (other.z < m.z && Math.hypot(m.x - other.x, m.y - other.y) < other.r + 2) ||
            Math.hypot(m.x - other.x, y + 8 - other.y) < other.r + 10
          ) {
            visible = false
            break
          }
        }
        if (occupied.some(([ox, oy, ow]) => Math.abs(ox - m.x) < width + ow && Math.abs(oy - y) < 44))
          visible = false
      }
      // The 44px hit area begins 13px above the projected text anchor.
      if (
        visible &&
        this.panelBounds.some(
          (box) =>
            m.x + width + 2 > box.left &&
            m.x - width - 2 < box.right &&
            y + 33 > box.top &&
            y - 15 < box.bottom,
        )
      )
        visible = false
      if (m.el.hidden !== !visible) m.el.hidden = !visible
      if (!visible) continue
      occupied.push([m.x, y, width])
      m.el.classList.toggle('highlight', active)
      m.el.classList.toggle('pin', m.r < 2)
      m.el.style.transform = 'translate3d(' + m.x + 'px,' + y + 'px,0) translateX(-50%)'
    }
  }
  private frame = (now: number) => {
    if (!this.active || this.disposed) return
    this.frameId = requestAnimationFrame(this.frame)
    if (document.hidden || !this.canvas.clientWidth || !this.canvas.clientHeight) return
    if (!this.started) this.started = this.fpsAt = now
    const dt = this.last ? Math.min(0.25, (now - this.last) / 1000) : 1 / 60
    this.last = now
    this.frames++
    if (now - this.fpsAt >= 800) {
      this.fps = Math.round((this.frames * 1000) / (now - this.fpsAt))
      if (!this.first && !this.sim.photo) this.resolution.sample(this.fps)
      this.frames = 0
      this.fpsAt = now
    }
    this.resize()
    if (!this.first) this.sim.update(dt, false)
    this.seconds += dt
    this.updateObjects()
    const focus = this.current.find((t) => t.id === this.sim.selected)
    if (!focus && this.sim.selected !== null) this.focus(null)
    this.rig.update(dt, focus)
    if (this.sim.inLab) this.lab.updateOverlay(this.sim, this.rig.placement.span)
    this.sky.update(this.rig.camera, this.seconds, this.sim.settings.effects, this.sim.settings.quality)
    this.draw()
    this.labels()
    if (this.first && ((this.loaded && now - this.started > 450) || now - this.started > 3200)) {
      this.hooks.ready()
      this.first = false
    }
    if (now - this.hudAt > 130) {
      this.hudAt = now
      this.sim.setFps(this.fps)
      this.sim.flush()
    }
  }
  private draw() {
    if (this.sim.photo) this.photo.render(this.renderer, this.scene, this.rig.camera, this.sim.exposure)
    else {
      this.photo.release()
      this.renderer.render(this.scene, this.rig.camera)
    }
  }
  get dimensions() {
    return this.canvas.width + ' × ' + this.canvas.height
  }
  capture() {
    this.draw()
    return exportFrame(this.canvas, this.sim.selected || this.sim.mode)
  }
  setActive(next: boolean) {
    if (this.disposed || this.active === next) return
    this.active = next
    if (!next) {
      cancelAnimationFrame(this.frameId)
      this.frameId = 0
      return
    }
    this.last = 0
    this.fpsAt = 0
    this.frames = 0
    this.frameId = requestAnimationFrame(this.frame)
  }
  dispose() {
    this.disposed = true
    this.photo.dispose()
    T.DefaultLoadingManager.onProgress = () => {}
    cancelAnimationFrame(this.frameId)
    this.signal.abort()
    this.labelSizes.disconnect()
    this.overlay.replaceChildren()
    this.rig.dispose()
    this.sky.dispose()
    this.solar.dispose()
    this.lab.dispose()
    this.renderer.dispose()
    T.DefaultLoadingManager.onLoad = () => {}
  }
}
