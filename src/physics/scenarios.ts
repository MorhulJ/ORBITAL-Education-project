import { circularSpeed, type Body, type Vec3 } from './model'
import { chaoticTriple } from './chaos'

export const scenarios = [
  {
    id: 'orbit',
    name: 'Stable planetary orbit',
    description: 'A planet and a star circle their common center of mass.',
  },
  {
    id: 'binary',
    name: 'Binary star system',
    description: 'Twin stars orbit a point halfway between them.',
  },
  {
    id: 'three',
    name: 'Figure-eight triple',
    description: 'Three equal masses trace a shared figure eight.',
  },
  {
    id: 'chaos',
    name: 'Chaotic three-body',
    description:
      'Three unequal stars exchange energy. Small velocity changes can send them on very different paths.',
  },
  {
    id: 'comet',
    name: 'Escaping comet',
    description: 'A fast comet bends around a star and escapes its pull.',
  },
  {
    id: 'collision',
    name: 'Planetary collision',
    description: 'Two planets merge on impact, conserving mass and momentum.',
  },
]

// These fictional systems use compact bodies so the orbital timescales suit
// the controls. The renderer uses the same radii as the collision solver.
function makeBody(
  id: string,
  name: string,
  kind: Body['kind'],
  color: string,
  mass: number,
  radius: number,
  position: Vec3,
  velocity: Vec3,
): Body {
  return { id, name, kind, color, mass, radius, position, velocity }
}

function pair(binary: boolean): Body[] {
  const m1 = 320,
    m2 = binary ? m1 : 1
  const separation = binary ? 92 : 80
  const speed = circularSpeed(m1 + m2, separation)
  // Split relative position and velocity about the barycenter. This avoids
  // pinning either body in space and keeps the net linear momentum zero.
  const a = -m2 / (m1 + m2),
    b = m1 / (m1 + m2)
  return [
    makeBody('solis', 'Solis', 'star', '#ffb65c', m1, 15, [a * separation, 0, 0], [0, 0, a * speed]),
    binary
      ? makeBody('lyra', 'Lyra', 'star', '#83c4ff', m2, 15, [b * separation, 0, 0], [0, 0, b * speed])
      : makeBody(
          'aeris',
          'Aeris',
          'planet',
          '#5eaaff',
          m2,
          6,
          [b * separation, 0, 0],
          [0, 0, b * speed],
        ),
  ]
}

function figureEight(): Body[] {
  // Simó's dimensionless figure-eight initial conditions, transposed into XZ.
  // https://people.ucsc.edu/~rmont/Nbdy/NbdyB.html
  // For a length scale L, the velocity scale is sqrt(G M / L).
  const mass = 320,
    length = 78
  const speed = circularSpeed(mass, length)
  const x = 0.97000436 * length,
    z = -0.24308753 * length
  // Refine Simó's rounded velocities by shooting for cyclic closure after
  // a third of a period (T = 6.325914009782138 in dimensionless units).
  const u = 0.4662036840695393 * speed,
    w = 0.4323657309174769 * speed
  return [
    makeBody('altair', 'Altair', 'star', '#79beff', mass, 9, [x, 0, z], [u, 0, w]),
    makeBody('vega', 'Vega', 'star', '#ffab53', mass, 9, [-x, 0, -z], [u, 0, w]),
    makeBody('deneb', 'Deneb', 'star', '#ffe6ad', mass, 9, [0, 0, 0], [-2 * u, 0, -2 * w]),
  ]
}

export function initialBodies(id: string): Body[] {
  switch (id) {
    case 'orbit':
      return pair(false)
    case 'binary':
      return pair(true)
    case 'three':
      return figureEight()
    case 'chaos':
      return chaoticTriple()
    case 'comet':
      return [
        makeBody('solis', 'Solis', 'star', '#ffb65c', 180, 15, [0, 0, 0], [0, 0, 0]),
        makeBody('ione', 'Ione', 'comet', '#96e6ff', 0.002, 3, [-100, 4, 50], [50, 0, 0]),
      ]
    case 'collision':
      return [
        makeBody('eros', 'Eros', 'planet', '#559eff', 90, 14, [-48, 0, 8], [12, 0, 0]),
        makeBody('theia', 'Theia', 'planet', '#fd7e54', 64, 12, [67.5, 0, -11.25], [-16.875, 0, 0]),
      ]
    default:
      throw new Error('Unknown sandbox scenario.')
  }
}
