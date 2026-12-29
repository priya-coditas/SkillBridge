import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RESUME } from '../fixtures'

vi.setConfig({ testTimeout: 30_000 }) // each test loads the whole app afresh

const real = { localStorage: Object.getOwnPropertyDescriptor(window, 'localStorage')!, sessionStorage: Object.getOwnPropertyDescriptor(window, 'sessionStorage')! }
const block = () => (['localStorage', 'sessionStorage'] as const).forEach((name) =>
  Object.defineProperty(window, name, { configurable: true, get() { throw new DOMException('denied', 'SecurityError') } }))
const fill = () => vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('full', 'QuotaExceededError') })

/** The app as it starts in a new tab, so the saved data is read again. */
async function openResume() {
  vi.resetModules()
  const { default: App } = await import('../../src/App')
  history.replaceState(null, '', '/careers')
  render(<App />)
  await screen.findByRole('heading', { level: 2, name: 'My Resume' }, { timeout: 10_000 })
  return userEvent.setup()
}

beforeEach(() => { history.replaceState(null, '', '/') })
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  Object.defineProperties(window, real)
})

describe.each([['blocked', block], ['full', fill]])('when storage is %s', (_, breakStorage) => {
  it('still reads a pasted resume, and says it is not saved', async () => {
    breakStorage()
    const user = await openResume()
    await user.click(screen.getByLabelText('Or paste the text'))
    await user.paste(RESUME)
    await user.click(screen.getByRole('button', { name: 'Find my skills' }))
    expect(await screen.findByText(/^Found \d+ skills/)).toBeTruthy()
    expect(screen.getByRole('alert').textContent).toContain('not being saved')
    expect(screen.queryByText(/results are saved in this browser/)).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Edit for ATS' }))
    expect((screen.getByLabelText('Resume text') as HTMLTextAreaElement).value).toBe(RESUME)
  })

  it('still reads an uploaded file', async () => {
    breakStorage()
    const user = await openResume()
    await user.upload(screen.getByLabelText(/Drop a file here/), new File([RESUME], 'asha.txt', { type: 'text/plain' }))
    expect(await screen.findByText(/^Found \d+ skills/)).toBeTruthy()
  })
})

it('shows no notice when storage works', async () => {
  const user = await openResume()
  await user.click(screen.getByLabelText('Or paste the text'))
  await user.paste(RESUME)
  await user.click(screen.getByRole('button', { name: 'Find my skills' }))
  expect(await screen.findByText(/results are saved in this browser/)).toBeTruthy()
  expect(screen.queryByRole('alert')).toBeNull()
})
