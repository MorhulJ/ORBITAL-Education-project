import type { Mode } from '@/entities/simulation'

export const APP_ROUTES = {
  home: '/',
  explore: '/explore',
  sandbox: '/sandbox',
  login: '/login',
  register: '/register',
  verify: '/verify',
  forgotPassword: '/forgot-password',
  resetPassword: '/reset-password',
  account: '/account',
} as const

export const SPA_ROUTE_PARAM = '__orbital_route'

export function normalizeBasename(base: string): string {
  if (!base || base === '/') return '/'
  const trimmed = base.replace(/\/+$/, '')
  return trimmed.startsWith('/') ? trimmed : '/' + trimmed
}

function ensureTrailingSlash(base: string): string {
  const normalized = normalizeBasename(base)
  return normalized === '/' ? '/' : normalized + '/'
}

export function pathForMode(mode: Mode): string {
  return APP_ROUTES[mode]
}

export function modeForPath(pathname: string): Mode | null {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  if (clean === APP_ROUTES.explore) return 'explore'
  if (clean === APP_ROUTES.sandbox) return 'sandbox'
  return null
}

export function isScenePath(pathname: string): boolean {
  return modeForPath(pathname) !== null
}

export function stripBasename(pathname: string, base: string): string {
  const normalized = normalizeBasename(base)
  if (normalized === '/') return pathname || '/'
  if (pathname === normalized) return '/'
  if (pathname.startsWith(normalized + '/')) return pathname.slice(normalized.length)
  return pathname
}

export function encodeSpaRedirect(
  location: { pathname: string; search: string; hash: string },
  base: string,
): string {
  const prefix = ensureTrailingSlash(base)
  if (!location.pathname.startsWith(prefix)) return prefix
  const route = location.pathname.slice(prefix.length - 1) || '/'
  const params = new URLSearchParams(location.search)
  params.set(SPA_ROUTE_PARAM, route)
  return prefix + '?' + params.toString() + location.hash
}

export function decodeSpaRedirect(search: string, base: string): string | null {
  if (!search) return null
  const params = new URLSearchParams(search)
  const raw = params.get(SPA_ROUTE_PARAM)
  if (!raw) return null
  // Reject protocol-relative URLs, schemes, backslashes, and control characters.
  if (!raw.startsWith('/') || raw.startsWith('//') || /[\\\r\n\t]/.test(raw) || /^[a-z]+:/i.test(raw))
    return null
  params.delete(SPA_ROUTE_PARAM)
  const prefix = ensureTrailingSlash(base)
  const rest = params.toString()
  return prefix + raw.slice(1) + (rest ? '?' + rest : '')
}

export function restoreSpaRoute(win: Window, base: string): void {
  const target = decodeSpaRedirect(win.location.search, base)
  if (!target) return
  win.history.replaceState(null, '', target + win.location.hash)
}
