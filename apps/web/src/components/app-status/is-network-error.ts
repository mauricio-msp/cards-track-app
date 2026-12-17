/**
 * True when the request never reached the API (server down, still booting, offline or CORS):
 * `fetch` rejects with a TypeError whose message depends on the browser.
 */
const NETWORK_ERROR_MESSAGES = [
  'failed to fetch', // Chromium
  'networkerror when attempting to fetch resource', // Firefox
  'load failed', // Safari
  'network request failed',
]

export function isNetworkError(error: unknown): boolean {
  if (!(error instanceof TypeError)) return false
  const message = error.message.toLowerCase()
  return NETWORK_ERROR_MESSAGES.some(known => message.includes(known))
}
