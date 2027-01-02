import { useEffect, useLayoutEffect, useRef } from 'react'
import { publicAssetUrl } from '@/shared/config/assetUrl'
import { useSimSelector } from '@/entities/simulation/react'
import { World } from '../lib/scene/world'
import { bodyName } from '@/shared/i18n'
import { useI18n } from '@/shared/i18n/context'
import { isNarrow, useOrbitalRuntime } from '../model/runtime'

// Track only chrome geometry. Marker motion and clock text must not trigger panel layout reads.
function watchPanels(world: World, overlay: HTMLElement) {
  const root = overlay.closest('main')!
  const selector = 'header,.glass,#camera-tools,[popover]'
  const panels = new Set<Element>()
  function measure() {
    const origin = overlay.getBoundingClientRect()
    world.panelBounds = Array.from(panels, (el) => el.getBoundingClientRect())
      .filter((r) => r.width && r.height)
      .map((r) => new DOMRect(r.x - origin.x, r.y - origin.y, r.width, r.height))
  }
  const sizes = new ResizeObserver(measure)
  sizes.observe(root)
  function sync() {
    for (const el of panels)
      if (!root.contains(el) || !el.matches(selector)) {
        sizes.unobserve(el)
        panels.delete(el)
      }
    for (const el of root.querySelectorAll(selector))
      if (!panels.has(el)) {
        panels.add(el)
        sizes.observe(el)
      }
    measure()
  }
  const changes = new MutationObserver((records) => {
    if (
      records.some((record) => {
        if (overlay.contains(record.target)) return false
        if (record.type === 'attributes')
          return (
            record.target === root || (record.target instanceof Element && panels.has(record.target))
          )
        return [...record.addedNodes, ...record.removedNodes].some(
          (node) => node instanceof Element && (node.matches(selector) || node.querySelector(selector)),
        )
      })
    )
      sync()
  })
  changes.observe(root, {
    subtree: true,
    childList: true,
    attributeFilter: ['class', 'data-projector', 'hidden', 'popover'],
  })
  root.addEventListener('animationend', measure, true)
  root.addEventListener('transitionend', measure, true)
  root.addEventListener('toggle', measure, true)
  sync()
  return () => {
    changes.disconnect()
    sizes.disconnect()
    root.removeEventListener('animationend', measure, true)
    root.removeEventListener('transitionend', measure, true)
    root.removeEventListener('toggle', measure, true)
  }
}

/** Mounts the single WebGL canvas and simulation frame loop independently of active routes. */
export function SceneHost({ active = true }: { active?: boolean }) {
  const runtime = useOrbitalRuntime()
  const { locale, t } = useI18n()
  const { sim, worldRef, setProgress, setWorld, setError, sidebarTo, hide } = runtime
  const editing = useSimSelector(sim, 'shell', (s) => s.editing)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const overlayRef = useRef<HTMLDivElement>(null)
  const callbackRef = useRef({ select: runtime.select, stopTour: runtime.stopTour })
  useLayoutEffect(() => {
    callbackRef.current = { select: runtime.select, stopTour: runtime.stopTour }
  }, [runtime.select, runtime.stopTour])

  useEffect(() => {
    try {
      const instance = new World(canvasRef.current!, overlayRef.current!, sim, {
        progress: (count, total) => setProgress(count + ' / ' + total),
        ready: () => setWorld(instance),
        pick: (id) => callbackRef.current.select(id),
        manual: () => callbackRef.current.stopTour(),
        fail: () => setError(true),
      })
      const stopWatching = watchPanels(instance, overlayRef.current!)
      instance.rig.sidebar = !isNarrow()
      worldRef.current = instance
      const mq = matchMedia('(max-width:879px)')
      const resize = () => sidebarTo(!mq.matches)
      mq.addEventListener('change', resize)
      return () => {
        mq.removeEventListener('change', resize)
        stopWatching()
        instance.dispose()
        worldRef.current = null
      }
    } catch (e) {
      console.error(e)
      setError(true)
    }
  }, [sim, worldRef, setProgress, setWorld, setError, sidebarTo])

  useEffect(() => {
    worldRef.current?.setActive(active)
  }, [active, worldRef])

  useEffect(() => {
    if (worldRef.current) {
      worldRef.current.labelFor = (id, fallback) => bodyName(locale, id, fallback)
    }
  }, [locale, worldRef])

  return (
    <>
      <canvas
        ref={canvasRef}
        hidden={!active}
        tabIndex={active && !editing ? 0 : -1}
        aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown + -"
        onClick={() => {
          if (sim.photo && sim.hideUi) hide()
        }}
        aria-label={t.meta.canvasAria}
      />
      <div className="markers" ref={overlayRef} hidden={!active} />
    </>
  )
}

export function LoadingOverlay() {
  const { ready, error, progress } = useOrbitalRuntime()
  const { t } = useI18n()
  if (ready && !error) return null
  return (
    <div className="loading">
      <div className="brand">
        <img src={publicAssetUrl('orbital.svg')} alt="" />
        ORBITAL
      </div>
      {error ? (
        <>
          <p>{t.loading.webglError}</p>
          <button className="primary" onClick={() => location.reload()}>
            {t.loading.reload}
          </button>
        </>
      ) : (
        <>
          <div className="progress" />
          <p>{t.loading.preparing.replace('{progress}', progress)}</p>
        </>
      )}
    </div>
  )
}
