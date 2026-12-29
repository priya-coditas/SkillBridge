import { beforeEach, describe, expect, it, vi } from 'vitest'
import { canCheck, CheckError, checkRepo, evidenceFor, newCode, repoOf } from '../../src/services/repoCheck'

it.each([
  ['https://github.com/asha/shop', 'asha/shop'],
  ['https://www.github.com/asha/shop.git', 'asha/shop'],
  ['https://github.com/asha/shop/tree/main/src', 'asha/shop'],
  ['https://github.com/asha', null],
  ['https://github.com/asha/..', null],
  ['https://github.com.evil.com/asha/shop', null],
  ['https://gitlab.com/asha/shop', null],
  ['not a link', null],
])('repoOf(%s)', (address, expected) => expect(repoOf(address)).toBe(expected))

it('newCode is different each time', () => {
  expect(newCode()).toMatch(/^skillbridge-[0-9a-f]{10}$/)
  expect(newCode()).not.toBe(newCode())
})

it('canCheck is false for skills that leave no trace in code', () => {
  expect(canCheck('python')).toBe(true)
  expect(canCheck('comms')).toBe(false)
})

describe('evidenceFor', () => {
  const manifest = (json: object) => [{ path: 'package.json', text: JSON.stringify(json) }]

  it('needs a language to be at least 5% of the code', () => {
    expect(evidenceFor('python', { Python: 5, Go: 95 }, [], [])).toBe('5% of the code is Python')
    expect(evidenceFor('python', { Python: 4, Go: 96 }, [], [])).toBeNull()
    expect(evidenceFor('python', {}, [], [])).toBeNull()
  })

  it('finds a package among the dependencies', () => {
    expect(evidenceFor('react', {}, [], manifest({ dependencies: { react: '19' } }))).toBe('package.json uses react')
  })

  it('is not fooled by a project name or a similar package', () => {
    expect(evidenceFor('react', {}, [], manifest({ name: 'react', description: 'react', dependencies: {} }))).toBeNull()
    expect(evidenceFor('react', {}, [], manifest({ dependencies: { 'react-native': '1', '@types/react': '1' } }))).toBeNull()
  })

  it('ignores comments in other manifests', () => {
    const text = (body: string) => [{ path: 'requirements.txt', text: body }]
    expect(evidenceFor('pyweb', {}, [], text('# django'))).toBeNull()
    expect(evidenceFor('pyweb', {}, [], text('Django==5.0'))).toBe('requirements.txt uses django')
  })

  it('copes with a broken manifest', () => {
    expect(evidenceFor('react', {}, [], [{ path: 'package.json', text: '{ broken' }])).toBeNull()
  })

  it('accepts a telling file', () => {
    expect(evidenceFor('api', {}, ['docs/openapi.yaml'], [])).toBe('It contains docs/openapi.yaml')
  })
})

describe('checkRepo', () => {
  const API = 'https://api.github.com/repos/asha/shop'
  const CODE = 'skillbridge-0123456789'
  const commits = (...dates: string[]) => dates.map((date) => ({ commit: { author: { date } } }))
  let replies: Record<string, unknown>
  const signal = () => new AbortController().signal
  const passed = async (known = false) => {
    const result = await checkRepo('asha/shop', 'react', CODE, known, signal())
    return { ...result, checks: Object.fromEntries(result.checks.map((c) => [c.id, c.passed])) }
  }

  beforeEach(() => {
    replies = {
      [API]: { full_name: 'asha/shop', fork: false, default_branch: 'main', description: null },
      [`${API}/readme`]: `# Shop ${CODE}`,
      [`${API}/languages`]: { TypeScript: 100 },
      [`${API}/commits?per_page=100`]: commits('2026-01-01T09:00:00Z', '2026-01-01T10:00:00Z', '2026-01-02T09:00:00Z', '2026-01-02T10:00:00Z', '2026-01-03T09:00:00Z'),
      [`${API}/git/trees/main?recursive=1`]: { tree: [{ path: 'package.json', type: 'blob' }, { path: 'node_modules/x/package.json', type: 'blob' }] },
      'https://raw.githubusercontent.com/asha/shop/main/package.json': JSON.stringify({ dependencies: { react: '19' } }),
    }
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (!(url in replies)) return new Response('', { status: 404 })
      const body = replies[url]
      return new Response(typeof body === 'string' ? body : JSON.stringify(body))
    }))
  })

  it('verifies a project that passes everything', async () => {
    const { checks, verified } = await passed()
    expect(checks).toEqual({ public: true, yours: true, history: true, skill: true })
    expect(verified).toMatchObject({ repo: 'asha/shop', evidence: 'package.json uses react' })
  })

  it('does not read packages from vendored folders', async () => {
    await passed()
    expect(vi.mocked(fetch).mock.calls.map(([url]) => String(url)).filter((url) => url.includes('node_modules'))).toEqual([])
  })

  it('stops at a missing project or a fork', async () => {
    replies[API] = { full_name: 'asha/shop', fork: true, default_branch: 'main', description: null }
    expect(await passed()).toEqual({ checks: { public: false }, verified: null })
    delete replies[API]
    expect(await passed()).toEqual({ checks: { public: false }, verified: null })
  })

  it('needs the code in the README or description, unless the project is known', async () => {
    replies[`${API}/readme`] = '# Shop'
    expect(await passed()).toMatchObject({ checks: { yours: false }, verified: null })
    expect((await passed(true)).verified).not.toBeNull()
    replies[API] = { full_name: 'asha/shop', fork: false, default_branch: 'main', description: CODE }
    expect((await passed()).checks.yours).toBe(true)
  })

  it('needs 5 commits on 2 days', async () => {
    const key = `${API}/commits?per_page=100`
    replies[key] = commits(...Array(5).fill('2026-01-01T09:00:00Z'))
    expect((await passed()).checks.history).toBe(false)
    replies[key] = commits('2026-01-01T09:00:00Z', '2026-01-02T09:00:00Z', '2026-01-03T09:00:00Z', '2026-01-04T09:00:00Z')
    expect((await passed()).checks.history).toBe(false)
  })

  it('tells a used-up limit, an outage and a lost connection apart', async () => {
    const answer = (reply: () => Response) => vi.stubGlobal('fetch', vi.fn(async () => reply()))
    answer(() => new Response('', { status: 403, headers: { 'x-ratelimit-remaining': '0' } }))
    await expect(passed()).rejects.toThrow(/limited number of checks/)
    answer(() => new Response('', { status: 500 }))
    await expect(passed()).rejects.toThrow(/error 500/)
    answer(() => { throw new TypeError('offline') })
    await expect(passed()).rejects.toThrow(CheckError)
  })
})
