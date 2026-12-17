import { describe, expect, it } from 'vitest'

import { isNetworkError } from './is-network-error'

describe('isNetworkError', () => {
  it.each([
    'Failed to fetch',
    'NetworkError when attempting to fetch resource.',
    'Load failed',
    'Network request failed',
  ])('recognizes the browser fetch failure "%s"', message => {
    expect(isNetworkError(new TypeError(message))).toBe(true)
  })

  it('ignores other errors', () => {
    expect(isNetworkError(new TypeError('x is not a function'))).toBe(false)
    expect(isNetworkError(new Error('Failed to fetch'))).toBe(false)
    expect(isNetworkError('Failed to fetch')).toBe(false)
    expect(isNetworkError(undefined)).toBe(false)
  })
})
