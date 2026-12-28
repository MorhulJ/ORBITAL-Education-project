import { useState } from 'react'
import { DAY, epoch, supportsDate, type Simulation } from '../state/model'
import { Modal } from './Elements'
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
    <Modal title="Simulation calendar" close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (valid) apply(days, allowed && dated)
        }}
      >
        <div className="grid date-edit">
          <label>
            Date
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
            Time · UTC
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
              {['−1 yr', '−1 d', 'Now', '+1 d', '+1 yr'][i]}
            </button>
          ))}
        </div>
        <h3>Planetary positions</h3>
        <div className="choice">
          <button type="button" aria-pressed={!allowed || !dated} onClick={() => setDated(false)}>
            Illustrative
          </button>
          <button
            type="button"
            disabled={!allowed}
            aria-pressed={allowed && dated}
            onClick={() => setDated(true)}
          >
            By date
          </button>
        </div>
        <p className="note">
          {!allowed
            ? 'Date-based orbits are available for 1800–2050. Outside this range, starting positions are illustrative.'
            : dated
              ? 'Approximate positions for the eight planets using JPL orbital elements, 1800–2050. Moons and smaller objects remain illustrative.'
              : 'Designed starting positions with Keplerian motion. Choose By date for approximate planetary positions.'}
        </p>
        <div className="actions">
          <button type="button" className="secondary" onClick={close}>
            Cancel
          </button>
          <button className="primary" disabled={!valid}>
            Go to date
          </button>
        </div>
      </form>
    </Modal>
  )
}
