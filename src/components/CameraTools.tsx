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
type Props = { world: World; sim: Simulation; close: () => void; update: () => void }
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
export function FlightTools({ sim, world, close, update }: Props) {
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
    <section className="flight-hud glass" aria-label="Flight controls">
      <div>
        <h3>
          <Navigation size={14} />
          Free flight
        </h3>
        <p className="note">Drag to look · WASD to fly · Q / E for height · Shift to boost</p>
      </div>
      {hold('w', 'Fly forward')}
      {hold('s', 'Fly backward')}
      {slider('Speed', sim.flightSpeed + '×', -3, 4, 1, Math.log2(sim.flightSpeed), (v) => {
        sim.flightSpeed = 2 ** v
        update()
      })}
      <Close title="Exit free flight" close={close} />
    </section>
  )
}

export function PhotoTools({
  sim,
  world,
  close,
  update,
  capture,
  hide,
  pause,
}: Props & { capture: () => void; hide: () => void; pause: () => void }) {
  const s = sim.settings
  return (
    <section className="photo-hud glass" aria-label="Photo controls">
      <div className="photo-heading">
        <h3>Photo mode</h3>
        <p className="note">{world.dimensions}</p>
      </div>
      {slider('Field of view', sim.fov + '°', 15, 75, 1, sim.fov, (v) => {
        sim.fov = v
        update()
      })}
      {slider(
        'Exposure',
        (sim.exposure > 0 ? '+' : '') + sim.exposure.toFixed(1) + ' EV',
        -3,
        3,
        0.1,
        sim.exposure,
        (v) => {
          sim.exposure = v
          update()
        },
      )}
      <div className="photo-actions">
        <IconButton
          title="Reset lens"
          onClick={() => {
            sim.exposure = 0
            sim.fov = 38
            update()
          }}
        >
          <RotateCcw />
        </IconButton>
        <IconButton title={sim.paused ? 'Resume time' : 'Pause time'} onClick={pause}>
          {sim.paused ? <Play /> : <Pause />}
        </IconButton>
        {!sim.flight && (
          <IconButton
            title="Automatic orbit"
            aria-pressed={s.cinematic}
            onClick={() => {
              s.cinematic = !s.cinematic
              update()
            }}
          >
            <Orbit />
          </IconButton>
        )}
        <IconButton title="Hide controls (H)" onClick={hide}>
          <EyeOff />
        </IconButton>
        <button className="primary" title="Save PNG (P)" onClick={capture}>
          <Camera size={17} />
          Save PNG
        </button>
        <Close title="Exit Photo Mode" close={close} />
      </div>
    </section>
  )
}
