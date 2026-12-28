import {
  CornerDownRight,
  ChevronDown,
  ChartNoAxesCombined,
  FolderOpen,
  ChevronRight,
  PanelLeftClose,
  Plus,
  Search,
  X,
  Orbit,
  Sparkles,
  Eclipse,
  Atom,
  Shuffle,
  Blend,
  Scan,
} from 'lucide-react'
import { useState, useEffect } from 'react'
import { bodies } from '../data/astronomy'
import { scenarios, limits } from '../physics'
import type { Simulation } from '../state/model'
import { useSimSelector, useSimSnapshot } from '../hooks/useSimulation'
import { IconButton, Thumb } from './Elements'
const presetIcons = {
  orbit: Orbit,
  binary: Eclipse,
  three: Atom,
  chaos: Shuffle,
  comet: Sparkles,
  collision: Blend,
}
interface Props {
  sim: Simulation
  collapse: () => void
  select: (id: string) => void
  add: () => void
  open: (p: 'files' | 'science') => void
  preset: (id: string) => void
}
export function Library({ sim, collapse, select, add, preset, open }: Props) {
  const [query, setQuery] = useState('')
  const lab = useSimSelector(sim, 'shell', (s) => s.inLab)
  const selected = useSimSelector(sim, 'shell', (s) => s.selected)
  const roster = useSimSnapshot(sim, 'roster')
  const [expanded, setExpanded] = useState<string[]>(['earth'])
  const groupOf = (id: string) => {
    const b = bodies.find((b) => b.id === id)
    return b?.parent || (b?.kind === 'Dwarf planet' || b?.kind === 'Comet' ? 'minor' : '')
  }
  useEffect(() => {
    if (!selected || lab) return
    const group = groupOf(selected)
    if (group) setExpanded((prev) => (prev.includes(group) ? prev : [...prev, group]))
  }, [selected, lab])
  const toggle = (id: string) =>
    setExpanded(expanded.includes(id) ? expanded.filter((x) => x !== id) : [...expanded, id])
  const items = lab
    ? roster.bodies
    : bodies.filter((b) => (b.name + ' ' + b.kind).toLowerCase().includes(query.trim().toLowerCase()))
  function row(b: { id: string; name: string; color: string }, child = false) {
    return (
      <button
        className={'body-row ' + (child ? 'satellite' : '')}
        key={b.id}
        onClick={() => select(b.id)}
        aria-pressed={selected === b.id}
        title={'Focus on ' + b.name}
      >
        {child && <CornerDownRight size={14} />}
        <span className="thumb-wrap">
          <Thumb id={b.id} color={lab ? b.color : undefined} />
        </span>
        <span className="objname">{b.name}</span>
        {selected === b.id && <Scan size={16} />}
      </button>
    )
  }
  return (
    <aside className={'library glass ' + (lab ? 'lab' : '')} aria-label="Object browser">
      <div className="heading">
        <h2>{lab ? 'Scenarios' : 'Solar system'}</h2>
        <IconButton title="Hide sidebar" onClick={collapse}>
          <PanelLeftClose size={17} />
        </IconButton>
      </div>
      {lab ? (
        <div className="presets">
          {scenarios.map((scenario) => {
            const Icon = presetIcons[scenario.id as keyof typeof presetIcons]
            return (
              <button
                key={scenario.id}
                title={scenario.description}
                aria-pressed={roster.scenarioId === scenario.id}
                onClick={() => preset(scenario.id)}
              >
                <Icon size={17} />
                {scenario.name}
              </button>
            )
          })}
        </div>
      ) : (
        <label className="searchbox">
          <Search size={16} />
          <input
            type="search"
            id="search"
            placeholder="Search bodies"
            aria-label="Search bodies"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && items.length) select(items[0].id)
              if (e.key === 'Escape') {
                setQuery('')
                e.currentTarget.blur()
              }
            }}
          />
          {query ? (
            <button aria-label="Clear search" onClick={() => setQuery('')}>
              <X size={14} />
            </button>
          ) : (
            <kbd>/</kbd>
          )}
        </label>
      )}
      {lab && (
        <div className="heading lab-list-title">
          <h3>Bodies · {items.length}</h3>
          <button
            className="goldlink"
            disabled={items.length >= limits.count}
            title={items.length >= limits.count ? 'Remove a body first' : 'Add a body'}
            onClick={add}
          >
            <Plus size={16} />
            Add body
          </button>
        </div>
      )}
      <div className="bodylist">
        {lab || query.trim() ? (
          items.map((b) => row(b))
        ) : (
          <>
            {bodies
              .filter((b) => !groupOf(b.id))
              .map((b) => {
                const moons = bodies.filter((m) => m.parent === b.id)
                const visible = expanded.includes(b.id)
                return (
                  <div key={b.id}>
                    <div className="body-group">
                      {row(b)}
                      {!!moons.length && (
                        <IconButton
                          className="show-moons"
                          title={b.name + ' satellites'}
                          aria-expanded={visible}
                          onClick={() => toggle(b.id)}
                        >
                          {visible ? <ChevronDown /> : <ChevronRight />}
                        </IconButton>
                      )}
                    </div>
                    {visible && moons.map((m) => row(m, true))}
                  </div>
                )
              })}
            <button
              className="minor-toggle"
              aria-expanded={expanded.includes('minor')}
              onClick={() => toggle('minor')}
            >
              Dwarfs &amp; comets{' '}
              {expanded.includes('minor') ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            </button>
            {expanded.includes('minor') &&
              bodies.filter((b) => groupOf(b.id) === 'minor').map((b) => row(b))}
          </>
        )}
        {!items.length && (
          <p className="empty">{lab ? 'Add a body to get started.' : 'No bodies found'}</p>
        )}
      </div>
      {lab && (
        <div className="lab-tools">
          <button onClick={() => open('science')}>
            <ChartNoAxesCombined size={16} />
            Measurements
          </button>
          <button onClick={() => open('files')}>
            <FolderOpen size={16} />
            Saved systems
          </button>
        </div>
      )}
      {lab && <p className="note">Dashed lines predict motion. Bodies merge on contact.</p>}
    </aside>
  )
}
