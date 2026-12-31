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
import { Simulation, epoch } from '@/entities/simulation'
import { useSimSnapshot } from '@/entities/simulation/react'
import { formatSpeedName, formatUtcDate, formatUtcTime } from '@/shared/i18n'
import { useI18n } from '@/shared/i18n/context'
import { IconButton } from '@/shared/ui'

function time(seconds: number) {
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, Math.floor(seconds) % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
}
function ClockReadout({ sim, calendarOpen }: { sim: Simulation; calendarOpen: () => void }) {
  const { locale, t } = useI18n()
  const clock = useSimSnapshot(sim, 'clock')
  const ms = epoch + clock.days * 86400000
  return (
    <button
      disabled={clock.inLab}
      onClick={calendarOpen}
      aria-label={clock.inLab ? t.controls.elapsedAria : t.controls.calendarAria}
      className="date"
      title={
        clock.inLab
          ? t.controls.elapsedAria
          : clock.ephemeris
            ? t.controls.calendarTitleApproximate
            : t.controls.calendarTitleIllustrative
      }
    >
      {clock.inLab ? <Clock3 size={19} /> : <CalendarDays size={19} />}
      <div>
        <strong>{clock.inLab ? time(clock.sandboxTime) : formatUtcDate(locale, ms)}</strong>
        <small>{clock.inLab ? t.controls.elapsedTime : formatUtcTime(ms) + ' UTC'}</small>
      </div>
    </button>
  )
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
  const { locale, t } = useI18n()
  const playback = useSimSnapshot(sim, 'playback')
  const [menu, setMenu] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    function out(e: PointerEvent) {
      if (!ref.current?.contains(e.target as Node)) setMenu(false)
    }
    function escape(e: KeyboardEvent) {
      if (menu && e.key === 'Escape') {
        e.preventDefault()
        setMenu(false)
        ref.current?.querySelector('button')?.focus()
      }
    }
    document.addEventListener('pointerdown', out)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', out)
      document.removeEventListener('keydown', escape)
    }
  }, [menu])
  const speeds = sim.speeds,
    i = speeds.indexOf(playback.rate)
  return (
    <section className="dock glass" aria-label={t.controls.aria}>
      <ClockReadout sim={sim} calendarOpen={calendarOpen} />
      <div className="divider" />
      <div className="playback">
        <IconButton title={t.controls.reset} onClick={reset}>
          <RotateCcw size={17} />
        </IconButton>
        <IconButton title={t.controls.slower} disabled={i === 0} onClick={() => rate(i - 1)}>
          <Rewind size={16} fill="currentColor" />
        </IconButton>
        <IconButton
          className="play"
          title={playback.paused ? t.controls.play : t.controls.pause}
          onClick={pause}
        >
          {playback.paused ? (
            <Play fill="currentColor" />
          ) : (
            <Pause size={18} fill="currentColor" strokeWidth={3} />
          )}
        </IconButton>
        <IconButton
          title={t.controls.faster}
          disabled={i === speeds.length - 1}
          onClick={() => rate(i + 1)}
        >
          <FastForward size={16} fill="currentColor" />
        </IconButton>
      </div>
      <div className="speed" ref={ref}>
        <input
          aria-label={t.controls.speedAria}
          title={t.controls.speedAria}
          aria-valuetext={formatSpeedName(locale, playback.rate)}
          type="range"
          min={0}
          max={speeds.length - 1}
          value={i}
          style={{ '--fill': (i / (speeds.length - 1)) * 100 + '%' } as React.CSSProperties}
          onChange={(e) => rate(Number(e.target.value))}
        />
        <button
          className="rate"
          aria-label={t.controls.speedPresets + ' · ' + formatSpeedName(locale, playback.rate)}
          title={t.controls.speedPresets}
          aria-expanded={menu}
          onClick={() => setMenu(!menu)}
        >
          {formatSpeedName(locale, playback.rate)}
          <ChevronDown size={14} />
        </button>
        {menu && (
          <div className="speed-menu glass">
            {speeds.map((s, n) => (
              <button
                key={s}
                onClick={() => {
                  rate(n)
                  ref.current?.querySelector('button')?.focus()
                  setMenu(false)
                }}
                aria-pressed={i === n}
              >
                {formatSpeedName(locale, s)}
                {i === n && <Check size={14} />}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="divider" />
      <button className="overview" title={t.controls.overviewTitle} onClick={home}>
        <Scan size={18} />
        <span>{t.controls.overview}</span>
      </button>
    </section>
  )
}
