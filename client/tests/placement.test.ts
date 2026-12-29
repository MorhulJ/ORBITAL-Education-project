import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { Simulation } from '../src/entities/simulation/model/simulation'
import { suggestBody, type Body } from '../src/shared/lib/physics'
import {
  placementDistance,
  contentRect,
  BASE_FOV,
  fitSpan,
  MAX_SPAN,
  MIN_SPAN,
  overviewAxis,
} from '../src/widgets/viewport/lib/controls/framing'
import {
  PlacementView,
  minimumPlacementSpan,
  planePoint,
  wheelSpan,
  velocityScale,
} from '../src/widgets/viewport/lib/controls/placement'

test('wheel zoom limits a single large event and reverses cleanly', () => {
  for (const [delta, mode] of [
    [2, 0],
    [100, 0],
    [5, 1],
    [1, 2],
    [1500, 0],
  ]) {
    const out = wheelSpan(240, delta, mode)
    assert.ok(out > 240 && out < 295)
    assert.ok(Math.abs(wheelSpan(out, -delta, mode) - 240) < 1e-9)
  }
  assert.equal(wheelSpan(MAX_SPAN, 10, 1), MAX_SPAN)
  assert.equal(wheelSpan(MIN_SPAN, -150, 0), MIN_SPAN)
})

test('toolbar zoom keeps the draft visible between the editor and the viewport edge', () => {
  const sim = new Simulation()
  sim.mode = 'sandbox'
  sim.editing = true
  const view = new PlacementView()
  const giant: Body = {
    ...suggestBody(sim.sandbox),
    kind: 'gas',
    mass: 95,
    radius: 11,
    position: [320, 0, 0],
  }
  const large: Body = { ...giant, radius: 60, position: [-480, 60, -90] }
  for (const body of [giant, large, suggestBody(sim.sandbox)]) {
    const original = structuredClone(body)
    const fit = fitSpan([...sim.sandbox.bodies, body])
    const close = minimumPlacementSpan(body.radius)
    for (const [w, h] of [
      [980, 947],
      [1280, 720],
      [731, 947],
      [390, 844],
    ]) {
      const area = contentRect(w, h, sim, false)
      const camera = new PerspectiveCamera(BASE_FOV, w / h, 0.01, 500000)
      const axis = overviewAxis(w, h, true)
      const offsetX = area.x + area.width / 2 - w / 2,
        offsetY = area.y + area.height / 2 - h / 2
      camera.setViewOffset(w, h, -offsetX, -offsetY, w, h)
      view.reset(fit)
      for (const goal of [fit / 1.5, fit / 2.25, close, fit, MAX_SPAN, close, fit]) {
        for (let i = 0; i < 55; i++) {
          view.update(1 / 60, goal, body)
          camera.position.copy(view.center).addScaledVector(axis, placementDistance(h, area, view.span))
          camera.lookAt(view.center)
          camera.updateMatrixWorld()
          const eye = new Vector3().fromArray(body.position).applyMatrix4(camera.matrixWorldInverse)
          const radius =
            (body.radius * h) / (2 * Math.tan((BASE_FOV * Math.PI) / 360) * (-eye.z - body.radius))
          const point = eye.applyMatrix4(camera.projectionMatrix)
          const x = ((1 + point.x) * w) / 2,
            y = ((1 - point.y) * h) / 2
          assert.ok(x - radius > area.x && x + radius < area.x + area.width)
          assert.ok(y - radius > area.y && y + radius < area.y + area.height)
        }
      }
      assert.equal(view.span, fit)
      assert.equal(view.center.length(), 0)
    }
    assert.deepEqual(body, original)
  }
})

test('movement during placement never drags the camera and vector scaling stays continuous', () => {
  const view = new PlacementView()
  const sim = new Simulation()
  const body = suggestBody(sim.sandbox)
  view.reset(240)
  for (let i = 0; i < 60; i++) view.update(1 / 60, 100, body)
  const center = view.center.clone()
  body.position[0] += 12
  view.update(1 / 60, 100, body)
  assert.deepEqual(view.center, center)
  for (const span of [60, 100, 240, 339.41, 339.42, 360, 877.15, 50000]) {
    assert.ok(Math.abs(velocityScale(span) / span - 1 / 240) < 1e-12)
  }
})

test('cursor zoom stays anchored during reversals and panning moves a grid point by the drag distance', () => {
  const sim = new Simulation()
  sim.mode = 'sandbox'
  sim.editing = true
  const draft = suggestBody(sim.sandbox)
  draft.position[1] = 12
  const original = structuredClone(draft)
  for (const [width, height] of [
    [980, 947],
    [1440, 900],
    [731, 947],
    [390, 844],
  ]) {
    const area = contentRect(width, height, sim, false)
    const rect = { width, height, left: 16, top: 8 }
    const view = new PlacementView()
    view.reset(240)
    const camera = new PerspectiveCamera(BASE_FOV, width / height, 0.01, 500000)
    camera.setViewOffset(
      width,
      height,
      width / 2 - area.x - area.width / 2,
      height / 2 - area.y - area.height / 2,
      width,
      height,
    )
    function frame(goal: number) {
      view.update(1 / 60, goal, draft)
      camera.position
        .copy(view.center)
        .addScaledVector(overviewAxis(width, height, true), placementDistance(height, area, view.span))
      camera.lookAt(view.center)
      camera.updateMatrixWorld()
    }
    frame(240)
    const hit = (x: number, y: number) => planePoint(camera, rect, x, y, 12)!
    const x = rect.left + area.x + area.width * 0.73,
      y = rect.top + area.y + area.height * 0.3
    const anchor = hit(x, y)
    for (const goal of [120, 320, 145, 60, 850]) {
      view.zoomAt(goal, hit(x, y))
      for (let i = 0; i < 6; i++) {
        frame(goal)
        assert.ok(anchor.distanceTo(hit(x, y)) < 1e-7)
      }
    }
    const span = view.span
    view.panBy(hit(x, y), hit(x - 85, y + 64))
    for (let i = 0; i < 20; i++) frame(span)
    assert.ok(anchor.distanceTo(hit(x - 85, y + 64)) < 1e-7)
    assert.equal(view.span, span)
    view.reframe()
    frame(span)
    assert.equal(view.center.length(), 0)
    assert.deepEqual(original, draft)
  }
})
