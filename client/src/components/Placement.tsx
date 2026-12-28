import { useRef, useCallback, useLayoutEffect, useEffect, type PointerEvent } from 'react'
import { Minus, Plus, Scan, Grid2x2 } from 'lucide-react'
import type { Simulation } from '../state/model'
import { useSimSelector } from '../hooks/useSimulation'
import { formatMessage, formatNumber } from '../i18n'
import { useI18n } from '../i18n/context'
import { fitSpan, gridInterval, MAX_SPAN } from '../controls/framing'
import { IconButton } from './Elements'
import { minimumPlacementSpan, planePoint, wheelSpan } from '../controls/placement'
import type { CameraRig } from '../controls/camera'

type Point = { x: number; y: number }
export function Placement({
  sim,
  radius,
  rig,
  place,
}: {
  sim: Simulation
  radius: number
  rig: CameraRig
  place: (event: PointerEvent<HTMLDivElement>) => void
}) {
  const { locale, t } = useI18n()
  const touches = useRef(new Map<number, Point>())
  const pan = useRef<(Point & { id: number }) | null>(null)
  const surface = useRef<HTMLDivElement>(null)
  const toolbar = useRef<HTMLDivElement>(null)
  const pinching = useRef(false)
  const moving = useRef(false)
  const placementSpan = useSimSelector(sim, 'camera', (c) => c.placementSpan)
  const minSpan = minimumPlacementSpan(radius)
  const zoom = useCallback(
    (span: number) => {
      sim.placementSpan = Math.max(minSpan, Math.min(MAX_SPAN, span))
    },
    [sim, minSpan],
  )
  useLayoutEffect(() => {
    if (sim.placementSpan < minSpan) zoom(minSpan)
  }, [minSpan, sim, zoom])
  useEffect(() => {
    const plane = surface.current!,
      controls = toolbar.current!
    const wheel = (event: WheelEvent) => {
      event.preventDefault()
      if (pan.current || !event.deltaY) return
      if (touches.current.size) pinching.current = true
      const goal = Math.max(minSpan, wheelSpan(sim.placementSpan, event.deltaY, event.deltaMode))
      if (goal === sim.placementSpan) return
      if (event.currentTarget === plane) {
        const anchor = planePoint(
          rig.camera,
          plane.getBoundingClientRect(),
          event.clientX,
          event.clientY,
          sim.sandbox.preview?.position[1] ?? 0,
        )
        if (anchor) rig.placement.zoomAt(goal, anchor)
      }
      zoom(goal)
    }
    plane.addEventListener('wheel', wheel, { passive: false })
    controls.addEventListener('wheel', wheel, { passive: false })
    return () => {
      plane.removeEventListener('wheel', wheel)
      controls.removeEventListener('wheel', wheel)
    }
  }, [sim, zoom, rig, minSpan])
  const distance = () => {
    const [a, b] = touches.current.values()
    return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y))
  }
  function end(event: PointerEvent<HTMLDivElement>) {
    if (pan.current?.id === event.pointerId) {
      pan.current = null
      event.currentTarget.style.cursor = ''
    }
    touches.current.delete(event.pointerId)
    if (!touches.current.size) {
      pinching.current = false
      moving.current = false
    }
  }
  const step = gridInterval(rig.placement.span)
  const percent = (100 * Math.log(MAX_SPAN / placementSpan)) / Math.log(MAX_SPAN / minSpan)
  return (
    <>
      <div
        className="lab-placement"
        ref={surface}
        onContextMenu={(event) => event.preventDefault()}
        onMouseDown={(e) => {
          if (e.button === 1) e.preventDefault()
        }}
        onPointerDown={(event) => {
          if (pan.current) return
          if (event.button === 2 && !touches.current.size) {
            event.preventDefault()
            event.currentTarget.setPointerCapture(event.pointerId)
            pan.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
            event.currentTarget.style.cursor = 'grabbing'
            return
          }
          if (event.button !== 0 || touches.current.size >= 2) return
          event.currentTarget.setPointerCapture(event.pointerId)
          touches.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
          if (touches.current.size > 1) pinching.current = true
        }}
        onPointerMove={(event) => {
          const start = pan.current
          if (start?.id === event.pointerId) {
            if (!(event.buttons & 2)) {
              end(event)
              return
            }
            const bounds = event.currentTarget.getBoundingClientRect()
            const height = sim.sandbox.preview?.position[1] ?? 0
            const from = planePoint(rig.camera, bounds, start.x, start.y, height)
            const to = planePoint(rig.camera, bounds, event.clientX, event.clientY, height)
            if (from && to) {
              rig.placement.panBy(from, to)
              sim.placementSpan = rig.placement.span
            }
            start.x = event.clientX
            start.y = event.clientY
            return
          }
          const pointer = touches.current.get(event.pointerId)
          if (!pointer) return
          if (pinching.current) {
            if (touches.current.size === 2) {
              const before = distance()
              pointer.x = event.clientX
              pointer.y = event.clientY
              zoom((sim.placementSpan * before) / distance())
            }
            return
          }
          if (Math.hypot(pointer.x - event.clientX, pointer.y - event.clientY) > 3) moving.current = true
          if (moving.current) place(event)
        }}
        onPointerUp={(event) => {
          if (!pinching.current && touches.current.has(event.pointerId)) place(event)
          end(event)
        }}
        onPointerCancel={end}
        onLostPointerCapture={end}
      />
      <div ref={toolbar} className="placement-camera glass" role="group" aria-label={t.placement.aria}>
        <span title={t.placement.gridTitle}>
          <Grid2x2 size={14} />
          {formatNumber(locale, step)} {t.units.mm}
        </span>
        <IconButton
          title={t.placement.zoomOut}
          disabled={placementSpan >= MAX_SPAN}
          onClick={() => zoom(placementSpan * 1.5)}
        >
          <Minus />
        </IconButton>
        <input
          aria-label={t.placement.zoomAria}
          title={t.placement.zoomTitle}
          aria-valuetext={formatMessage(t.placement.zoomValue, { step })}
          type="range"
          min={0}
          max={100}
          step={0.1}
          value={percent}
          style={{ '--fill': percent + '%' } as React.CSSProperties}
          onChange={(event) => zoom(MAX_SPAN * (minSpan / MAX_SPAN) ** (+event.target.value / 100))}
        />
        <IconButton
          title={t.placement.zoomIn}
          disabled={placementSpan <= minSpan}
          onClick={() => zoom(placementSpan / 1.5)}
        >
          <Plus />
        </IconButton>
        <IconButton
          title={t.placement.fitAll}
          onClick={() => {
            rig.placement.reframe()
            zoom(fitSpan(sim.sandbox.displayBodies))
          }}
        >
          <Scan />
        </IconButton>
      </div>
    </>
  )
}
