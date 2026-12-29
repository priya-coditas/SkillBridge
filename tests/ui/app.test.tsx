import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../src/App'
import challenges from '../../src/data/challenges.json'
import { navigate, upgradeOldLink } from '../../src/router'
import { useCareerStore } from '../../src/store/useCareerStore'
import { JD, RESUME } from '../fixtures'

const store = () => useCareerStore.getState()
const open = async (address: string, title: string) => {
  history.replaceState(null, '', address)
  const user = userEvent.setup()
  render(<App />)
  await screen.findByRole('heading', { level: 2, name: title }, { timeout: 10_000 })
  return user
}

beforeEach(() => {
  useCareerStore.setState(useCareerStore.getInitialState(), true)
  localStorage.setItem('la-intro-seen', '1')
})

describe('moving around', () => {
  it('opens on the welcome screen, also for an unknown address', async () => {
    await open('/nothing-here', 'From your resume to the role you want')
  })

  it('shows the intro only on the first visit', async () => {
    localStorage.removeItem('la-intro-seen')
    history.replaceState(null, '', '/')
    const first = render(<App />)
    expect(screen.getByRole('dialog', { name: 'How SkillBridge works' })).toBeTruthy()
    first.unmount()
    render(<App />)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it.each([['/careers', 'My Resume'], ['/job', 'Job Match'], ['/prove', 'Prove It'], ['/path', 'Learning Path']])('opens %s', async (address, title) => { await open(address, title) })

  it('follows a change of address', async () => {
    await open('/careers', 'My Resume')
    act(() => navigate('/job'))
    await screen.findByRole('heading', { level: 2, name: 'Job Match' }, { timeout: 10_000 })
  })

  it('opens a clicked link without a # and goes back', async () => {
    const user = await open('/careers', 'My Resume')
    await user.click(screen.getAllByRole('link', { name: /Job Match/ })[0])
    await screen.findByRole('heading', { level: 2, name: 'Job Match' }, { timeout: 10_000 })
    expect(location.pathname + location.hash).toBe('/job')
    history.back()
    await screen.findByRole('heading', { level: 2, name: 'My Resume' }, { timeout: 10_000 })
  })

  it('opens the courses for one skill', async () => {
    history.replaceState(null, '', '/path/react')
    render(<App />)
    expect(await screen.findByRole('link', { name: /See my full learning path/ }, { timeout: 10_000 })).toBeTruthy()
  })

  it.each([['/#careers', '/careers'], ['/#path/react', '/path/react'], ['/job', '/job'], ['/', '/']])('moves %s to %s', (from, to) => {
    history.replaceState(null, '', from)
    upgradeOldLink()
    expect(location.pathname + location.hash).toBe(to)
  })
})

describe('My Resume', () => {
  it('finds the skills in pasted text and shows the name', async () => {
    const user = await open('/careers', 'My Resume')
    await user.click(screen.getByLabelText('Or paste the text'))
    await user.paste(RESUME)
    await user.click(screen.getByRole('button', { name: 'Find my skills' }))
    expect(await screen.findByText(/^Found \d+ skills/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Remove React' })).toBeTruthy()
    expect(within(screen.getByRole('banner')).getByText('Asha Rao')).toBeTruthy()
  })

  it('reads an uploaded file', async () => {
    const user = await open('/careers', 'My Resume')
    await user.upload(screen.getByLabelText(/Drop a file here/), new File([RESUME], 'asha.txt', { type: 'text/plain' }))
    await waitFor(() => expect(store().resumeDoc?.name).toBe('asha.txt'))
    expect(store().skills.map((s) => s.id)).toContain('react')
  })

  it('says so when a file has no text', async () => {
    const user = await open('/careers', 'My Resume')
    await user.upload(screen.getByLabelText(/Drop a file here/), new File(['  '], 'scan.txt', { type: 'text/plain' }))
    expect(await screen.findByText(/No text found/)).toBeTruthy()
    expect(store().analysed).toBe(false)
  })

  it('asks before clearing everything', async () => {
    store().addSkill('python')
    const user = await open('/careers', 'My Resume')
    await user.click(screen.getByRole('button', { name: 'Clear all my data' }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(store().skills).toHaveLength(1)
    await user.click(screen.getByRole('button', { name: 'Clear all my data' }))
    await user.click(screen.getByRole('button', { name: 'Clear everything' }))
    expect(store().skills).toEqual([])
  })
})

it('Job Match scores required skills double', async () => {
  store().addSkill('react')
  store().addSkill('docker')
  const user = await open('/job', 'Job Match')
  await user.click(screen.getByLabelText('Or paste the job description'))
  await user.paste(JD)
  await user.click(screen.getByRole('button', { name: 'Analyse this job' }))
  // Required: React of 3 (2 of 6 points). Nice to have: Docker of 2 (1 of 2 points). So 3 of 8.
  expect((await screen.findByText('Match score')).closest('li')?.textContent).toContain('38%')
  expect(screen.getByText('Required skills').closest('li')?.textContent).toContain('1 of 3')
  expect(screen.getByText('Experience asked').closest('li')?.textContent).toContain('3+ yrs')
})

describe('Prove It', () => {
  const answers = new Map(Object.values(challenges.python).flat().map(([text, right, wrong]) => [text, { right, wrong }]))
  const take = async (rightAnswers: number) => {
    store().addSkill('python')
    const user = await open('/prove', 'Prove It')
    await user.click(screen.getByRole('button', { name: 'Take the Python challenge' }))
    const questions = within(screen.getByRole('dialog')).getAllByRole('group').filter((g) => g.tagName === 'FIELDSET')
    expect(questions).toHaveLength(10)
    for (const [i, group] of questions.entries()) {
      const [text, answer] = [...answers].find(([t]) => group.querySelector('legend')!.textContent!.includes(t))!
      expect(text).toBeTruthy()
      await user.click(within(group).getByRole('radio', { name: i < rightAnswers ? answer.right : answer.wrong }))
    }
    await user.click(screen.getByRole('button', { name: 'Check answers' }))
  }

  it('marks a skill as Tested at 8 of 10', async () => {
    await take(8)
    expect(screen.getByText(/Passed with 8 of 10/)).toBeTruthy()
    expect(store().proofs.python.testedAt).toBeTruthy()
  })

  it('does not at 7 of 10, and keeps the right answers hidden', async () => {
    await take(7)
    expect(screen.getByText(/7 of 10 right, and you need 8/)).toBeTruthy()
    expect(screen.queryByText('Right answer')).toBeNull()
    expect(store().proofs.python).toBeUndefined()
  })

  it('refuses an unsafe project link, then saves a good one', async () => {
    store().addSkill('python')
    const user = await open('/prove', 'Prove It')
    await user.click(screen.getByRole('button', { name: 'Add Python project' }))
    await user.type(screen.getByLabelText('Project name'), 'Shop')
    await user.type(screen.getByLabelText('What you did with Python'), 'Built a shop')
    const link = screen.getByLabelText('Link to the work')
    await user.type(link, 'javascript:alert(1)')
    await user.click(screen.getByRole('button', { name: 'Save project' }))
    expect(screen.getByRole('alert').textContent).toContain('Enter a full web address')
    expect(store().proofs.python).toBeUndefined()
    await user.clear(link)
    await user.type(link, 'example.com/shop')
    await user.click(screen.getByRole('button', { name: 'Save project' }))
    expect(store().proofs.python.project).toMatchObject({ title: 'Shop', url: 'https://example.com/shop' })
    expect(vi.mocked(fetch)).not.toHaveBeenCalled()
  })
})

it('Learning Path builds a path for a chosen goal', async () => {
  store().addSkill('sql')
  const user = await open('/path', 'Learning Path')
  await user.type(screen.getByLabelText('Search goals'), 'data analyst')
  await user.click(screen.getAllByRole('button', { name: /Data Analyst/ })[0])
  expect(store().roleId).toBe('data')
  expect(within(screen.getByRole('list', { name: 'Skills you have' })).getByText('SQL')).toBeTruthy()
})
