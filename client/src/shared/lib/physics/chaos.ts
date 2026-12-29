import type { Body } from './model'

/**
 * Fictional, inclined three-star encounter. The 4:3:2 mass ratio balances
 * both sets of vectors about the origin. These are initial conditions only.
 * The same gravity and contact laws as any edited system determine the paths.
 */
export function chaoticTriple(): Body[] {
  return [
    {
      id: 'astra',
      name: 'Astra',
      kind: 'star',
      color: '#ffc160',
      mass: 400,
      radius: 8,
      position: [-33, 17.6, -23.2],
      velocity: [8, 28.6, -10.2],
    },
    {
      id: 'boreas',
      name: 'Boreas',
      kind: 'star',
      color: '#72c9ff',
      mass: 300,
      radius: 7,
      position: [35, -6.8, -7.4],
      velocity: [8, -41.4, 19.8],
    },
    {
      id: 'cyra',
      name: 'Cyra',
      kind: 'star',
      color: '#ff806d',
      mass: 200,
      radius: 6,
      position: [13.5, -25, 57.5],
      velocity: [-28, 4.9, -9.3],
    },
  ]
}
