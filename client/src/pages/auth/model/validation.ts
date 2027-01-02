// Client-side preflight validation mirrors the implemented Identity module rules.
// Server validation remains authoritative.
const BASIC_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function hasControlChar(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i)
    if (code <= 0x1f || code === 0x7f) return true
  }
  return false
}

export function isValidEmail(email: string): boolean {
  if (email.length === 0 || email.length > 254) return false
  if (/\s/.test(email) || hasControlChar(email)) return false
  return BASIC_EMAIL_RE.test(email)
}

export function isSyntheticEmail(email: string): boolean {
  return email.toLowerCase().endsWith('@example.invalid')
}

export function isValidDisplayName(displayName: string): boolean {
  const trimmed = displayName.trim()
  if (trimmed.length === 0 || trimmed.length > 40) return false
  return !hasControlChar(trimmed)
}

export function isValidNewPassword(password: string): boolean {
  return password.length >= 12 && password.length <= 128 && password.trim().length > 0
}

export function isValidCurrentPassword(password: string): boolean {
  return password.length > 0 && password.length <= 128
}

export function sanitizeReturnTo(raw: string | null | undefined, fallback: string): string {
  if (!raw) return fallback
  // Reject external URLs, protocol-relative paths, backslashes, and control characters.
  if (
    !raw.startsWith('/') ||
    raw.startsWith('//') ||
    /[\\]/.test(raw) ||
    hasControlChar(raw) ||
    /^[a-z]+:/i.test(raw)
  ) {
    return fallback
  }
  return raw
}
