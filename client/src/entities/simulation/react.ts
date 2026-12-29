import { useCallback, useSyncExternalStore } from 'react'
import type { Simulation, SimulationChannel, SimulationSnapshots } from './model/simulation'

export function useSimSnapshot<C extends SimulationChannel>(
  sim: Simulation,
  channel: C,
): SimulationSnapshots[C] {
  const subscribe = useCallback(
    (listener: () => void) => sim.subscribe(channel, listener),
    [sim, channel],
  )
  const getSnapshot = useCallback(() => sim.getSnapshot(channel), [sim, channel])
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

export function useSimSelector<C extends SimulationChannel, T>(
  sim: Simulation,
  channel: C,
  selector: (snapshot: SimulationSnapshots[C]) => T,
): T {
  const subscribe = useCallback(
    (listener: () => void) => sim.subscribe(channel, listener),
    [sim, channel],
  )
  const getSnapshot = () => selector(sim.getSnapshot(channel))
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}
