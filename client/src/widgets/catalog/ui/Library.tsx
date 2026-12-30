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
import { useState } from 'react'
import { bodies } from '@/shared/lib/astronomy'
import { scenarios, limits } from '@/shared/lib/physics'
import type { Simulation } from '@/entities/simulation'
import { useSimSelector, useSimSnapshot } from '@/entities/simulation/react'
import { bodyKind, bodyName, formatMessage, scenarioText } from '@/shared/i18n'
import { useI18n } from '@/shared/i18n/context'
import { IconButton, Thumb } from '@/shared/ui'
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
  const { locale, t } = useI18n()
  const [query, setQuery] = useState('')
  const lab = useSimSelector(sim, 'shell', (s) => s.inLab)
  const selected = useSimSelector(sim, 'shell', (s) => s.selected)
  const roster = useSimSnapshot(sim, 'roster')
  const [expanded, setExpanded] = useState<string[]>(['earth'])
  const groupOf = (id: string) => {
    const b = bodies.find((b) => b.id === id)
    return b?.parent || (b?.kind === 'Dwarf planet' || b?.kind === 'Comet' ? 'minor' : '')
  }
  const [lastSelection, setLastSelection] = useState<string | null>(null)
  const selection = lab ? null : selected
  if (selection !== lastSelection) {
    setLastSelection(selection)
    const group = selection && groupOf(selection)
    if (group && !expanded.includes(group)) setExpanded([...expanded, group])
  }
  const toggle = (id: string) =>
    setExpanded(expanded.includes(id) ? expanded.filter((x) => x !== id) : [...expanded, id])
  const normalizedQuery = query.trim().toLowerCase()
  const items = lab
    ? roster.bodies
    : bodies.filter((b) => {
        const localName = bodyName(locale, b.id, b.name)
        const localKind = bodyKind(locale, b.kind)
        return (localName + ' ' + localKind + ' ' + b.name + ' ' + b.kind)
          .toLowerCase()
          .includes(normalizedQuery)
      })
  function row(b: { id: string; name: string; color: string }, child = false) {
    const displayName = lab ? b.name : bodyName(locale, b.id, b.name)
    return (
      <button
        className={'body-row ' + (child ? 'satellite' : '')}
        key={b.id}
        onClick={() => select(b.id)}
        aria-pressed={selected === b.id}
        title={formatMessage(t.library.focusOn, { name: displayName })}
      >
        {child && <CornerDownRight size={14} />}
        <span className="thumb-wrap">
          <Thumb id={b.id} color={lab ? b.color : undefined} />
        </span>
        <span className="objname">{displayName}</span>
        {selected === b.id && <Scan size={16} />}
      </button>
    )
  }
  return (
    <aside className={'library glass ' + (lab ? 'lab' : '')} aria-label={t.library.aria}>
      <div className="heading">
        <h2>{lab ? t.library.scenarios : t.library.solarSystem}</h2>
        <IconButton title={t.library.hideSidebar} onClick={collapse}>
          <PanelLeftClose size={17} />
        </IconButton>
      </div>
      {lab ? (
        <div className="presets">
          {scenarios.map((scenario) => {
            const Icon = presetIcons[scenario.id as keyof typeof presetIcons]
            const text = scenarioText(locale, scenario.id, scenario.name, scenario.description)
            return (
              <button
                key={scenario.id}
                title={text.description}
                aria-pressed={roster.scenarioId === scenario.id}
                onClick={() => preset(scenario.id)}
              >
                <Icon size={17} />
                {text.name}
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
            placeholder={t.library.searchPlaceholder}
            aria-label={t.library.searchAria}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && items.length && !e.nativeEvent.isComposing) {
                // Focus transfers to the inspector. Never let Enter also click its first button.
                e.preventDefault()
                select(items[0].id)
              }
              if (e.key === 'Escape') {
                e.preventDefault()
                if (query) setQuery('')
                else collapse()
              }
            }}
          />
          {query ? (
            <button aria-label={t.library.clearSearch} onClick={() => setQuery('')}>
              <X size={14} />
            </button>
          ) : (
            <kbd>/</kbd>
          )}
        </label>
      )}
      {lab && (
        <div className="heading lab-list-title">
          <h3>{formatMessage(t.library.bodiesHeading, { count: items.length })}</h3>
          <button
            className="goldlink"
            disabled={items.length >= limits.count}
            title={items.length >= limits.count ? t.library.addBodyFull : t.library.addBody}
            onClick={add}
          >
            <Plus size={16} />
            {t.library.addBody}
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
                          title={formatMessage(t.library.satellitesSuffix, {
                            name: bodyName(locale, b.id, b.name),
                          })}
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
              {t.library.dwarfsAndComets}{' '}
              {expanded.includes('minor') ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            </button>
            {expanded.includes('minor') &&
              bodies.filter((b) => groupOf(b.id) === 'minor').map((b) => row(b))}
          </>
        )}
        {!items.length && <p className="empty">{lab ? t.library.emptyLab : t.library.emptySearch}</p>}
      </div>
      {lab && (
        <div className="lab-tools">
          <button onClick={() => open('science')}>
            <ChartNoAxesCombined size={16} />
            {t.library.measurements}
          </button>
          <button onClick={() => open('files')}>
            <FolderOpen size={16} />
            {t.library.savedSystems}
          </button>
        </div>
      )}
      {lab && <p className="note">{t.library.note}</p>}
    </aside>
  )
}
