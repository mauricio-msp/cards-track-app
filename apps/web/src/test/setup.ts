import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// Component specs opt into the DOM with `// @vitest-environment jsdom`; unmount between tests.
afterEach(() => {
  cleanup()
})
