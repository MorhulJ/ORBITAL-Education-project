import { useState } from 'react'
import { DAY, epoch, supportsDate, type Simulation } from '@/entities/simulation'
import { useI18n } from '@/shared/i18n/context'
import { Modal } from '@/shared/ui'
import { Clock3 } from 'lucide-react'

const datePart = (ms: number) => new Date(ms).toISOString().slice(0, 10)
export function Calendar({
  sim,
  apply,
  close,
}: {
  sim: Simulation
  apply: (days: number, dated: boolean) => void
  close: () => void
}) {
  const { t } = useI18n()
  const [stamp, setStamp] = useState(() => epoch + Math.round(sim.days * DAY))
  const [date, setDate] = useState(() => datePart(stamp))
  const [time, setTime] = useState(() => new Date(stamp).toISOString().slice(11, 19))
  const [dated, setDated] = useState(sim.settings.ephemeris)
  const ms = Date.parse(date + 'T' + time + 'Z')
  const valid = Number.isFinite(ms) && ms >= Date.UTC(1000, 0) && ms < Date.UTC(10000, 0)
  const days = (ms - epoch) / DAY
  const allowed = valid && supportsDate(days)
  function jump(next: number) {
    const clamped = Math.max(Date.UTC(1000, 0), Math.min(Date.UTC(10000, 0) - 1000, next))
    setDate(datePart(clamped))
    setStamp(clamped)
    setTime(new Date(clamped).toISOString().slice(11, 19))
  }
  function step(n: number) {
    const d = new Date(valid ? ms : stamp)
    if (Math.abs(n) === 1) d.setUTCDate(d.getUTCDate() + n)
    else d.setUTCFullYear(d.getUTCFullYear() + Math.sign(n))
    jump(+d)
  }
  return (
    <Modal title={t.calendar.title} close={close} closeTitle={t.shortcuts.close}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (valid) apply(days, allowed && dated)
        }}
      >
        <div className="grid date-edit">
          <label>
            {t.calendar.date}
            <input
              type="date"
              min="1000-01-01"
              max="9999-12-31"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <label>
            {t.calendar.timeUtc}
            <input
              type="time"
              required
              step={1}
              value={time}
              onChange={(e) => setTime(e.target.value)}
            />
          </label>
        </div>
        <div className="step-date">
          {[-365, -1, 0, 1, 365].map((n, i) => (
            <button
              type="button"
              className={n ? 'secondary' : 'goldlink'}
              key={n}
              onClick={() => (n ? step(n) : jump(Date.now()))}
            >
              {!n && <Clock3 size={14} />}
              {t.calendar.steps[i]}
            </button>
          ))}
        </div>
        <h3>{t.calendar.planetaryPositions}</h3>
        <div className="choice">
          <button type="button" aria-pressed={!allowed || !dated} onClick={() => setDated(false)}>
            {t.calendar.illustrative}
          </button>
          <button
            type="button"
            disabled={!allowed}
            aria-pressed={allowed && dated}
            onClick={() => setDated(true)}
          >
            {t.calendar.byDate}
          </button>
        </div>
        <p className="note">
          {!allowed
            ? t.calendar.outOfRangeNote
            : dated
              ? t.calendar.datedNote
              : t.calendar.illustrativeNote}
        </p>
        <div className="actions">
          <button type="button" className="secondary" onClick={close}>
            {t.calendar.cancel}
          </button>
          <button className="primary" disabled={!valid}>
            {t.calendar.goToDate}
          </button>
        </div>
      </form>
    </Modal>
  )
}
