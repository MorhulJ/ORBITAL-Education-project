import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Spherical, Vector3 } from 'three'
import { CameraRig } from '../src/widgets/viewport/lib/controls/camera'
import {
  BASE_FOV,
  contentRect,
  fitSpan,
  overviewAxis,
  placementDistance,
} from '../src/widgets/viewport/lib/controls/framing'
import type { Target } from '../src/widgets/viewport/lib/scene/solar'
import { Simulation } from '../src/entities/simulation/model/simulation'

type Listener = (event: unknown) => void

function makeCanvas(width: number, height: number) {
  const listeners = new Map<string, Set<Listener>>()
  const target = {
    clientWidth: width,
    clientHeight: height,
    style: {} as Record<string, string>,
    parentNode: null as unknown,
    ownerDocument: {
      addEventListener: () => {},
      removeEventListener: () => {},
    },
    getRootNode() {
      return this.ownerDocument
    },
    getBoundingClientRect() {
      return {
        left: 0,
        top: 0,
        right: this.clientWidth,
        bottom: this.clientHeight,
        width: this.clientWidth,
        height: this.clientHeight,
      }
    },
    setPointerCapture() {},
    releasePointerCapture() {},
    addEventListener(type: string, cb: Listener) {
      if (!listeners.has(type)) listeners.set(type, new Set())
      listeners.get(type)!.add(cb)
    },
    removeEventListener(type: string, cb: Listener) {
      listeners.get(type)?.delete(cb)
    },
  }
  return target as unknown as HTMLCanvasElement & { clientWidth: number; clientHeight: number }
}

function withDom<T>(fn: () => T): T {
  const prevWindow = (globalThis as { window?: unknown }).window
  const prevMatchMedia = (globalThis as { matchMedia?: unknown }).matchMedia
  const prevDocument = (globalThis as { document?: unknown }).document
  const stubWindow = {
    addEventListener: () => {},
    removeEventListener: () => {},
    devicePixelRatio: 1,
  }
  const stubDocument = {
    addEventListener: () => {},
    removeEventListener: () => {},
  }
  ;(globalThis as { window?: unknown }).window = stubWindow
  ;(globalThis as { document?: unknown }).document = stubDocument
  ;(globalThis as { matchMedia?: unknown }).matchMedia = () => ({ matches: false })
  try {
    return fn()
  } finally {
    if (prevWindow === undefined) delete (globalThis as { window?: unknown }).window
    else (globalThis as { window?: unknown }).window = prevWindow
    if (prevDocument === undefined) delete (globalThis as { document?: unknown }).document
    else (globalThis as { document?: unknown }).document = prevDocument
    if (prevMatchMedia === undefined) delete (globalThis as { matchMedia?: unknown }).matchMedia
    else (globalThis as { matchMedia?: unknown }).matchMedia = prevMatchMedia
  }
}

function sandboxTargets(sim: Simulation): Target[] {
  return sim.sandbox.displayBodies.map((b) => ({
    id: b.id,
    name: b.name,
    color: b.color,
    radius: b.radius,
    position: new Vector3(...b.position),
  }))
}

function projectSphere(camera: PerspectiveCamera, target: Target, w: number, h: number) {
  const eye = target.position.clone().applyMatrix4(camera.matrixWorldInverse)
  const depth = -eye.z
  const ndc = eye.clone().applyMatrix4(camera.projectionMatrix)
  const focal = h / (2 * Math.tan((camera.fov * Math.PI) / 360))
  const rPx =
    depth > target.radius
      ? (focal * target.radius) / Math.sqrt(depth * depth - target.radius * target.radius)
      : Infinity
  const x = ((ndc.x + 1) * w) / 2
  const y = ((1 - ndc.y) * h) / 2
  return {
    x,
    y,
    rPx,
    depth,
    visible: depth > target.radius && x - rPx >= 0 && x + rPx <= w && y - rPx >= 0 && y + rPx <= h,
  }
}

function simulateDrag(rig: CameraRig, deltaTheta: number, deltaPhi: number) {
  // Trigger the same OrbitControls start path as a real pointer drag.
  rig.controls.dispatchEvent({ type: 'start' } as never)
  const offset = rig.camera.position.clone().sub(rig.controls.target)
  const spherical = new Spherical().setFromVector3(offset)
  spherical.theta += deltaTheta
  spherical.phi = Math.max(0.05, Math.min(Math.PI - 0.05, spherical.phi + deltaPhi))
  rig.camera.position.copy(rig.controls.target).add(new Vector3().setFromSpherical(spherical))
  rig.controls.update(1 / 60)
  return spherical
}

function runFrames(rig: CameraRig, count: number, focus?: Target) {
  for (let i = 0; i < count; i++) rig.update(1 / 60, focus)
}

function resizeRig(
  rig: CameraRig,
  canvas: { clientWidth: number; clientHeight: number },
  width: number,
  height: number,
) {
  canvas.clientWidth = width
  canvas.clientHeight = height
  rig.sidebar = width >= 880
}

function viewAngles(rig: CameraRig) {
  const s = new Spherical().setFromVector3(rig.camera.position.clone().sub(rig.controls.target))
  return { theta: s.theta, phi: s.phi, radius: s.radius }
}

test('dragged paused sandbox orbit keeps both bodies visible through 1440x900 -> 390x844 -> landscape without resetting angle', () => {
  withDom(() => {
    const sim = new Simulation()
    sim.mode = 'sandbox'
    sim.paused = true
    const canvas = makeCanvas(1440, 900)
    const rig = new CameraRig(canvas, sim, () => {})
    rig.sidebar = true
    rig.targets = sandboxTargets(sim)
    rig.jumpTo(undefined, true)
    runFrames(rig, 10)

    // Verify both bodies are framed initially on desktop
    for (const t of rig.targets) {
      const p = projectSphere(rig.camera, t, 1440, 900)
      assert.ok(
        p.visible,
        `expected ${t.name} visible on 1440x900 before drag, got ${JSON.stringify(p)}`,
      )
    }

    // Drag camera (rotate azimuth and tilt) as a user would
    simulateDrag(rig, 0.45, -0.15)
    runFrames(rig, 10)
    const afterDrag = viewAngles(rig)
    const targetAfterDrag = rig.controls.target.clone()

    for (const t of rig.targets) {
      const p = projectSphere(rig.camera, t, 1440, 900)
      assert.ok(p.visible, `expected ${t.name} visible on 1440x900 after drag, got ${JSON.stringify(p)}`)
    }

    // Resize 1440x900 -> 390x844 (portrait mobile)
    resizeRig(rig, canvas, 390, 844)
    runFrames(rig, 90)
    const onPortrait = viewAngles(rig)
    assert.ok(
      Math.abs(
        Math.atan2(
          Math.sin(onPortrait.theta - afterDrag.theta),
          Math.cos(onPortrait.theta - afterDrag.theta),
        ),
      ) < 1e-3,
      `expected azimuth preserved on portrait resize: ${onPortrait.theta} vs ${afterDrag.theta}`,
    )
    assert.ok(
      Math.abs(onPortrait.phi - afterDrag.phi) < 1e-3,
      `expected elevation preserved on portrait resize: ${onPortrait.phi} vs ${afterDrag.phi}`,
    )
    assert.ok(
      rig.controls.target.distanceTo(targetAfterDrag) < 1e-3,
      'expected target preserved on portrait resize',
    )
    assert.ok(Math.abs(rig.camera.aspect - 390 / 844) < 1e-6, 'expected portrait aspect ratio')
    for (const t of rig.targets) {
      const p = projectSphere(rig.camera, t, 390, 844)
      const labelHalf = 10 + t.name.length * 3.65
      assert.ok(
        p.visible && p.x > labelHalf && p.x < 390 - labelHalf,
        `expected ${t.name} and label visible on 390x844 portrait without reset, got ${JSON.stringify(p)}`,
      )
    }

    // Resize 390x844 -> 844x390 (landscape mobile)
    resizeRig(rig, canvas, 844, 390)
    runFrames(rig, 90)
    const onLandscape = viewAngles(rig)
    assert.ok(
      Math.abs(
        Math.atan2(
          Math.sin(onLandscape.theta - afterDrag.theta),
          Math.cos(onLandscape.theta - afterDrag.theta),
        ),
      ) < 1e-3,
      `expected azimuth preserved on landscape resize: ${onLandscape.theta} vs ${afterDrag.theta}`,
    )
    assert.ok(
      Math.abs(onLandscape.phi - afterDrag.phi) < 1e-3,
      `expected elevation preserved on landscape resize: ${onLandscape.phi} vs ${afterDrag.phi}`,
    )
    assert.ok(Math.abs(rig.camera.aspect - 844 / 390) < 1e-6, 'expected landscape aspect ratio')
    for (const t of rig.targets) {
      const p = projectSphere(rig.camera, t, 844, 390)
      assert.ok(
        p.visible,
        `expected ${t.name} visible on 844x390 landscape without reset, got ${JSON.stringify(p)}`,
      )
    }

    // Resize back to 1440x900 desktop
    resizeRig(rig, canvas, 1440, 900)
    runFrames(rig, 90)
    const backDesktop = viewAngles(rig)
    assert.ok(
      Math.abs(
        Math.atan2(
          Math.sin(backDesktop.theta - afterDrag.theta),
          Math.cos(backDesktop.theta - afterDrag.theta),
        ),
      ) < 1e-3,
      'expected azimuth preserved returning to desktop',
    )
    assert.ok(
      Math.abs(backDesktop.radius - afterDrag.radius) / afterDrag.radius < 0.05,
      `expected distance to return near user distance ${afterDrag.radius}, got ${backDesktop.radius}`,
    )
    for (const t of rig.targets) {
      const p = projectSphere(rig.camera, t, 1440, 900)
      assert.ok(p.visible, `expected ${t.name} visible back on 1440x900, got ${JSON.stringify(p)}`)
    }

    rig.dispose()
  })
})

test('top-down rotated sandbox orbit stays visible on 844x390 landscape resize', () => {
  withDom(() => {
    const sim = new Simulation()
    sim.mode = 'sandbox'
    sim.paused = true
    const canvas = makeCanvas(1440, 900)
    const rig = new CameraRig(canvas, sim, () => {})
    rig.sidebar = true
    rig.targets = sandboxTargets(sim)
    rig.jumpTo(undefined, true)
    runFrames(rig, 10)

    // Rotate 90 degrees so the orbit line runs vertically across the shorter axis in landscape
    simulateDrag(rig, Math.PI / 2, -0.5)
    runFrames(rig, 10)
    const afterDrag = viewAngles(rig)

    resizeRig(rig, canvas, 390, 844)
    runFrames(rig, 90)
    for (const t of rig.targets) {
      const p = projectSphere(rig.camera, t, 390, 844)
      assert.ok(p.visible, `expected ${t.name} visible on 390x844 rotated, got ${JSON.stringify(p)}`)
    }

    resizeRig(rig, canvas, 844, 390)
    runFrames(rig, 90)
    const onLandscape = viewAngles(rig)
    assert.ok(
      Math.abs(
        Math.atan2(
          Math.sin(onLandscape.theta - afterDrag.theta),
          Math.cos(onLandscape.theta - afterDrag.theta),
        ),
      ) < 1e-3,
      'expected azimuth preserved on rotated landscape resize',
    )
    for (const t of rig.targets) {
      const p = projectSphere(rig.camera, t, 844, 390)
      assert.ok(p.visible, `expected ${t.name} visible on 844x390 rotated, got ${JSON.stringify(p)}`)
    }

    rig.dispose()
  })
})

test('manual close zoom in sandbox keeps only previously framed body visible on resize', () => {
  withDom(() => {
    const sim = new Simulation()
    sim.mode = 'sandbox'
    sim.paused = true
    const canvas = makeCanvas(1440, 900)
    const rig = new CameraRig(canvas, sim, () => {})
    rig.sidebar = true
    rig.targets = sandboxTargets(sim)
    rig.jumpTo(undefined, true)
    runFrames(rig, 10)

    // Zoom in close on Solis so Aeris is already outside the viewport
    rig.zoom(0.32)
    runFrames(rig, 120)
    const solis = rig.targets.find((t) => t.id === 'solis')!
    const aeris = rig.targets.find((t) => t.id === 'aeris')!
    assert.ok(
      projectSphere(rig.camera, solis, 1440, 900).visible,
      'Solis should be visible before resize',
    )
    assert.ok(
      !projectSphere(rig.camera, aeris, 1440, 900).visible,
      'Aeris should already be clipped before resize',
    )
    const zoomedRadius = viewAngles(rig).radius

    resizeRig(rig, canvas, 390, 844)
    runFrames(rig, 90)
    assert.ok(
      projectSphere(rig.camera, solis, 390, 844).visible,
      'Solis should stay visible on portrait resize',
    )
    assert.ok(
      viewAngles(rig).radius < zoomedRadius * 2.5,
      `should not zoom all the way out to re-include unframed body (got ${viewAngles(rig).radius} vs ${zoomedRadius})`,
    )

    rig.dispose()
  })
})

test('editor camera placement zoom remains intact across desktop and mobile sizes', () => {
  withDom(() => {
    const sim = new Simulation()
    sim.mode = 'sandbox'
    sim.paused = true
    sim.editing = true
    sim.placementSpan = fitSpan(sim.sandbox.bodies)
    const canvas = makeCanvas(1440, 900)
    const rig = new CameraRig(canvas, sim, () => {})
    rig.sidebar = true
    rig.targets = sandboxTargets(sim)
    rig.jumpTo(undefined, true)
    runFrames(rig, 30)

    const initialSpan = rig.placement.span
    sim.placementSpan = initialSpan / 1.5
    runFrames(rig, 60)
    assert.ok(
      Math.abs(rig.placement.span - initialSpan / 1.5) < 1e-2,
      'editor zoom in should update placement span',
    )

    resizeRig(rig, canvas, 390, 844)
    runFrames(rig, 30)
    const expectedDist = placementDistance(844, contentRect(390, 844, sim, false), rig.placement.span)
    assert.ok(
      Math.abs(rig.controls.getDistance() - expectedDist) < 1e-2,
      'editor distance should track portrait resize',
    )
    assert.equal(rig.camera.fov, BASE_FOV)
    assert.ok(Math.abs(rig.camera.aspect - 390 / 844) < 1e-6)
    const expectedAxis = overviewAxis(390, 844, true)
    const actualAxis = rig.camera.position.clone().sub(rig.controls.target).normalize()
    assert.ok(actualAxis.distanceTo(expectedAxis) < 1e-4)

    rig.dispose()
  })
})
