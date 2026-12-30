import { useEffect, useLayoutEffect, useRef } from 'react'
import { publicAssetUrl } from '@/shared/config/assetUrl'
import { useSimSelector } from '@/entities/simulation/react'
import { World } from '../lib/scene/world'
import { bodyName } from '@/shared/i18n'
import { useI18n } from '@/shared/i18n/context'
import { isNarrow, useOrbitalRuntime } from '../model/runtime'

/** Mounts the single WebGL canvas and simulation frame loop independently of active routes. */
export function SceneHost() {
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
      instance.rig.sidebar = !isNarrow()
      worldRef.current = instance
      const mq = matchMedia('(max-width:879px)')
      const resize = () => sidebarTo(!mq.matches)
      mq.addEventListener('change', resize)
      return () => {
        mq.removeEventListener('change', resize)
        instance.dispose()
        worldRef.current = null
      }
    } catch (e) {
      console.error(e)
      setError(true)
    }
  }, [sim, worldRef, setProgress, setWorld, setError, sidebarTo])

  useEffect(() => {
    if (worldRef.current) {
      worldRef.current.labelFor = (id, fallback) => bodyName(locale, id, fallback)
    }
  }, [locale, worldRef])

  return (
    <>
      <canvas
        ref={canvasRef}
        tabIndex={editing ? -1 : 0}
        aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown + -"
        onClick={() => {
          if (sim.photo && sim.hideUi) hide()
        }}
        aria-label={t.meta.canvasAria}
      />
      <div className="markers" ref={overlayRef} />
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
