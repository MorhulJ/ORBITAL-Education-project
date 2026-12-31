import type { BodyId } from '@/shared/lib/astronomy'
import type { Shot } from '../lib/controls/framing'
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
