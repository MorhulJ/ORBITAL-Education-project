import {
  CalendarDays,
  ChevronDown,
  Check,
  Pause,
  Play,
  Rewind,
  FastForward,
  RotateCcw,
  Scan,
  Clock3,
} from 'lucide-react'
import { useState, useEffect, useRef } from 'react'
import { Simulation, epoch, speedName } from '../state/model'
import { IconButton } from './Elements'
const calendar = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
})
function time(seconds: number) {
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, Math.floor(seconds) % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
}
export function Controls({
  sim,
  reset,
  pause,
  home,
  calendarOpen,
  rate,
}: {
  sim: Simulation
  reset: () => void
  pause: () => void
  home: () => void
  calendarOpen: () => void
  rate: (n: number) => void
}) {
  const [menu, setMenu] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    function out(e: PointerEvent) {
      if (!ref.current?.contains(e.target as Node)) setMenu(false)
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') setMenu(false)
    }
    document.addEventListener('pointerdown', out)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', out)
      document.removeEventListener('keydown', escape)
    }
  }, [])
  const speeds = sim.speeds,
    i = speeds.indexOf(sim.rate)
  const date = new Date(epoch + sim.days * 86400000)
  return (
    <section className="dock glass" aria-label="Simulation controls">
      <button
        disabled={sim.inLab}
        onClick={calendarOpen}
        aria-label={sim.inLab ? 'Simulated time elapsed' : 'Simulation calendar (T)'}
        className="date"
        title={
          sim.inLab
            ? 'Simulated time elapsed'
            : 'Simulation calendar · ' +
              (sim.settings.ephemeris
                ? 'Approximate planetary positions'
                : 'Illustrative starting positions')
        }
      >
        {sim.inLab ? <Clock3 size={19} /> : <CalendarDays size={19} />}
        <div>
          <strong>{sim.inLab ? time(sim.sandbox.time) : calendar.format(date)}</strong>
          <small>
            {sim.inLab ? 'Elapsed time' : date.toISOString().split('T')[1].slice(0, 8) + ' UTC'}
          </small>
        </div>
      </button>
      <div className="divider" />
      <div className="playback">
        <IconButton title="Reset simulation (R)" onClick={reset}>
          <RotateCcw size={17} />
        </IconButton>
        <IconButton title="Slower ([)" disabled={i === 0} onClick={() => rate(i - 1)}>
          <Rewind size={16} fill="currentColor" />
        </IconButton>
        <IconButton
          className="play"
          title={sim.paused ? 'Play (Space)' : 'Pause (Space)'}
          onClick={pause}
        >
          {sim.paused ? (
            <Play fill="currentColor" />
          ) : (
            <Pause size={18} fill="currentColor" strokeWidth={3} />
          )}
        </IconButton>
        <IconButton title="Faster (])" disabled={i === speeds.length - 1} onClick={() => rate(i + 1)}>
          <FastForward size={16} fill="currentColor" />
        </IconButton>
      </div>
      <div className="speed" ref={ref}>
        <input
          aria-label="Simulation speed"
          title="Simulation speed"
          aria-valuetext={speedName(sim.rate)}
          type="range"
          min={0}
          max={speeds.length - 1}
          value={i}
          style={{ '--fill': (i / (speeds.length - 1)) * 100 + '%' } as React.CSSProperties}
          onChange={(e) => rate(Number(e.target.value))}
        />
        <button
          className="rate"
          title="Speed presets"
          aria-expanded={menu}
          onClick={() => setMenu(!menu)}
        >
          {speedName(sim.rate)}
          <ChevronDown size={14} />
        </button>
        {menu && (
          <div className="speed-menu glass">
            {speeds.map((s, n) => (
              <button
                key={s}
                onClick={() => {
                  rate(n)
                  setMenu(false)
                }}
                aria-pressed={i === n}
              >
                {speedName(s)}
                {i === n && <Check size={14} />}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="divider" />
      <button className="overview" title="Return to overview (Home)" onClick={home}>
        <Scan size={18} />
        <span>Overview</span>
      </button>
    </section>
  )
}
