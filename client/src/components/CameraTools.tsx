import {
  ArrowDown,
  ArrowUp,
  Camera,
  EyeOff,
  RotateCcw,
  Orbit,
  Pause,
  Play,
  Navigation,
} from 'lucide-react'
import type { World } from '../scene/world'
import type { Simulation } from '../state/model'
import { useSimSelector } from '../hooks/useSimulation'
import { useI18n } from '../i18n/context'
import type { BodyId } from '../data/astronomy'
import type { Shot } from '../controls/framing'
import { IconButton, Close } from './Elements'
export const route: [BodyId, Shot, string][] = [
  ['sun', 'corona', 'Solar corona'],
  ['mercury', 'horizon', 'Mercury’s horizon'],
  ['venus', 'default', 'Veiled in cloud'],
  ['earth', 'sunrise', 'Earth at dawn'],
  ['earth', 'pair', 'Earth and Moon'],
  ['moon', 'horizon', 'Lunar highlands'],
  ['mars', 'default', 'The red planet'],
  ['jupiter', 'system', 'Galilean moons'],
  ['jupiter', 'default', 'Jupiter’s cloud belts'],
  ['saturn', 'ring', 'Across the rings'],
  ['titan', 'default', 'Titan’s haze'],
  ['uranus', 'polar', 'Ice giant'],
  ['neptune', 'horizon', 'Outer reaches'],
  ['pluto', 'default', 'Beyond Neptune'],
]
type Props = { world: World; sim: Simulation; close: () => void }
function slider(
  title: string,
  label: string,
  min: number,
  max: number,
  step: number,
  value: number,
  onValue: (v: number) => void,
) {
  return (
    <label className="camera-slider">
      <span>
        {title}
        <b>{label}</b>
      </span>
      <input
        aria-label={title}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ '--fill': ((value - min) / (max - min)) * 100 + '%' } as React.CSSProperties}
        onChange={(e) => onValue(+e.target.value)}
      />
    </label>
  )
}
export function FlightTools({ sim, world, close }: Props) {
  const { t } = useI18n()
  const flightSpeed = useSimSelector(sim, 'camera', (c) => c.flightSpeed)
  function hold(key: string, name: string) {
    const keys = world.rig.pilot.keys
    return (
      <IconButton
        title={name}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          keys.add(key)
        }}
        onLostPointerCapture={() => keys.delete(key)}
      >
        {key === 'w' ? <ArrowUp /> : <ArrowDown />}
      </IconButton>
    )
  }
  return (
    <section className="flight-hud glass" aria-label={t.camera.flightAria}>
      <div>
        <h3>
          <Navigation size={14} />
          {t.camera.flightTitle}
        </h3>
        <p className="note">{t.camera.flightNote}</p>
      </div>
      {hold('w', t.camera.flyForward)}
      {hold('s', t.camera.flyBackward)}
      {slider(t.camera.speed, flightSpeed + '×', -3, 4, 1, Math.log2(flightSpeed), (v) => {
        sim.flightSpeed = 2 ** v
      })}
      <Close title={t.camera.exitFlight} close={close} />
    </section>
  )
}

export function PhotoTools({
  sim,
  world,
  close,
  capture,
  hide,
  pause,
}: Props & { capture: () => void; hide: () => void; pause: () => void }) {
  const { t } = useI18n()
  const fov = useSimSelector(sim, 'camera', (c) => c.fov)
  const exposure = useSimSelector(sim, 'camera', (c) => c.exposure)
  const paused = useSimSelector(sim, 'playback', (p) => p.paused)
  const flight = useSimSelector(sim, 'shell', (sh) => sh.flight)
  const cinematic = useSimSelector(sim, 'settings', (st) => st.cinematic)
  return (
    <section className="photo-hud glass" aria-label={t.camera.photoAria}>
      <div className="photo-heading">
        <h3>{t.camera.photoTitle}</h3>
        <p className="note">{world.dimensions}</p>
      </div>
      {slider(t.camera.fov, fov + '°', 15, 75, 1, fov, (v) => {
        sim.fov = v
      })}
      {slider(
        t.camera.exposure,
        (exposure > 0 ? '+' : '') + exposure.toFixed(1) + ' EV',
        -3,
        3,
        0.1,
        exposure,
        (v) => {
          sim.exposure = v
        },
      )}
      <div className="photo-actions">
        <IconButton
          title={t.camera.resetLens}
          onClick={() => {
            sim.exposure = 0
            sim.fov = 38
          }}
        >
          <RotateCcw />
        </IconButton>
        <IconButton title={paused ? t.camera.resumeTime : t.camera.pauseTime} onClick={pause}>
          {paused ? <Play /> : <Pause />}
        </IconButton>
        {!flight && (
          <IconButton
            title={t.camera.autoOrbit}
            aria-pressed={cinematic}
            onClick={() => {
              sim.setSetting('cinematic', !cinematic)
            }}
          >
            <Orbit />
          </IconButton>
        )}
        <IconButton title={t.camera.hideControls} onClick={hide}>
          <EyeOff />
        </IconButton>
        <button className="primary" title={t.camera.savePngTitle} onClick={capture}>
          <Camera size={17} />
          {t.camera.savePng}
        </button>
        <Close title={t.camera.exitPhoto} close={close} />
      </div>
    </section>
  )
}
