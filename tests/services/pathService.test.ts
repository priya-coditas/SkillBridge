import { describe, expect, it } from 'vitest'
import externalCourses from '../../src/data/externalCourses.json'
import roles from '../../src/data/roles.json'
import { costToFinish, findRoles, goalOf, isFree, isPaid, optionsFor, roadmap, searchLinks, type Option } from '../../src/services/pathService'

const course = (over: Partial<Option>): Option => ({ id: 'x', teaches: ['python'], platform: 'Coursera', title: 'X', url: null, level: null, hours: 10, cost: 'Subscription', certificate: null, format: null, highlight: null, ...over })

describe('cost', () => {
  it('counts auditing as free, and an unknown cost as neither', () => {
    expect([isFree(course({ cost: 'Free to audit' })), isPaid(course({ cost: 'Free to audit' }))]).toEqual([true, false])
    expect([isFree(course({ cost: null })), isPaid(course({ cost: null }))]).toEqual([false, false])
  })

  it('rounds a subscription up to whole months', () => {
    // 5 hours a week is about 21.7 hours a month.
    expect(costToFinish(course({ hours: 21 }), 5)).toMatchObject({ months: 1, yearly: false })
    expect(costToFinish(course({ hours: 22 }), 5)).toMatchObject({ months: 2, yearly: false })
  })

  it('picks the yearly plan once it is cheaper', () => {
    const slow = costToFinish(course({ hours: 200 }), 5)! // 10 months
    expect(slow).toMatchObject({ months: 10, yearly: true })
    expect(slow.cost).toContain('13,999')
  })

  it('is null when the price or length is unknown', () => {
    expect(costToFinish(course({ hours: null }), 5)).toBeNull()
    expect(costToFinish(course({ cost: 'Free' }), 5)).toBeNull()
    expect(costToFinish(course({ platform: 'Nowhere' }), 5)).toBeNull()
  })
})

describe('optionsFor', () => {
  it('lists every course for a skill, those mainly about it first, then free ones', () => {
    const found = optionsFor('typescript')
    expect(found.length).toBe(externalCourses.filter((c) => c.teaches.includes('typescript')).length)
    const order = found.map((o) => (o.teaches[0] === 'typescript' ? 0 : 2) + (isFree(o) ? 0 : 1))
    expect(order).toEqual([...order].sort())
  })
})

it('searchLinks makes safe addresses', () => {
  for (const { url } of searchLinks('C# & C++')) expect(url).toContain('C%23%20%26%20C%2B%2B')
})

describe('findRoles', () => {
  const titles = (query: string) => findRoles(query).map((r) => r.title)
  it('returns every role for an empty search', () => expect(findRoles('  ')).toEqual(roles))
  it('puts title matches first', () => expect(titles('data')[0]).toMatch(/^Data/))
  it('ignores spaces and dashes', () => expect(titles('fullstack')).toContain('Full-Stack Developer'))
  it('finds roles by a skill they need', () => expect(titles('spring boot')).toContain('Java Developer'))
  it('returns nothing when nothing matches', () => expect(titles('zzzz')).toEqual([]))
})

it('goalOf uses the job description when chosen', () => {
  const jd = { minYears: null, skills: [{ id: 'sql', evidence: '', mentions: 1, required: true }] }
  expect(goalOf('jd', jd)?.skills).toEqual(['sql'])
  expect(goalOf('jd', null)).toBeNull()
  expect(goalOf('data', null)?.title).toBe('Data Analyst')
  expect(goalOf('', null)).toBeUndefined()
})

describe('roadmap', () => {
  const ids = (owned: string[], target: string[]) => roadmap(owned, target).flatMap((s) => s.skills.map((k) => k.id))

  it.each(roles.map((r) => [r.title, r.skills] as const))('%s: covers every missing skill once and repeats none you have', (_, target) => {
    const owned = target.slice(0, 2)
    const path = ids(owned, target)
    expect(path).toEqual(expect.arrayContaining(target.slice(2)))
    expect(new Set(path).size).toBe(path.length)
    expect(path.filter((id) => owned.includes(id))).toEqual([])
  })

  it('marks skills that are only there as a prerequisite', () => {
    const steps = roadmap([], ['pyweb']).flatMap((s) => s.skills)
    expect(steps.find((s) => s.id === 'python')?.prerequisite).toBe(true)
    expect(steps.find((s) => s.id === 'pyweb')?.prerequisite).toBe(false)
  })

  it('is empty when nothing is missing', () => expect(roadmap(['sql'], ['sql'])).toEqual([]))
})
