// Vite supplies BASE_URL for the browser; Node-based scene tests run without Vite.
export function publicAssetUrl(path: string): string {
  return (import.meta.env?.BASE_URL ?? '/') + path
}
