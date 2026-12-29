// The files in src/data are edited by hand. These checks catch the slips the app would otherwise hide.
import { describe, expect, it } from 'vitest'
import challenges from '../src/data/challenges.json'
import courses from '../src/data/courses.json'
import evidence from '../src/data/evidence.json'
import externalCourses from '../src/data/externalCourses.json'
import platforms from '../src/data/platforms.json'
import roles from '../src/data/roles.json'
import skills from '../src/data/skills.json'
import trending from '../src/data/trending.json'
import { findSkills } from '../src/services/careerService'

const skillIds = skills.map((s) => s.id)
const unknownIds = (ids: string[]) => ids.filter((id) => !skillIds.includes(id))
const repeated = (values: string[]) => values.filter((v, i) => values.indexOf(v) !== i)

describe('ids', () => {
  it.each(Object.entries({ skills, roles, courses, externalCourses, trending }))('are unique in %s', (_, list) => {
    expect(repeated(list.map((item) => item.id))).toEqual([])
  })

  it('point to real skills wherever they are used', () => {
    expect(unknownIds(roles.flatMap((r) => r.skills))).toEqual([])
    expect(unknownIds(courses.flatMap((c) => [...c.teaches, ...c.related]))).toEqual([])
    expect(unknownIds(externalCourses.flatMap((c) => c.teaches))).toEqual([])
    expect(unknownIds(Object.keys(evidence))).toEqual([])
    expect(unknownIds(Object.keys(challenges))).toEqual([])
  })
})

describe('skills', () => {
  it.each(skills.map((s) => [s.id, s] as const))('%s is found by each of its aliases', (id, skill) => {
    const missed = skill.aliases.filter((alias) => !findSkills(alias).some((s) => s.id === id))
    expect(missed).toEqual([])
  })
})

describe('challenges', () => {
  it.each(skillIds)('%s has 3 easy, 4 medium and 3 difficult questions', (id) => {
    const levels = (challenges as Record<string, Record<string, string[][]>>)[id]
    expect(levels, 'every skill needs an entry').toBeDefined()
    expect([levels.easy.length, levels.medium.length, levels.difficult.length]).toEqual([3, 4, 3])
    const questions = Object.values(levels).flat()
    expect(repeated(questions.map(([text]) => text))).toEqual([])
    for (const question of questions) {
      expect(question, question[0]).toHaveLength(5)
      expect(question.every((part) => part.trim()), question[0]).toBe(true)
      expect(repeated(question.slice(1, 4)), question[0]).toEqual([])
    }
  })
})

describe('courses', () => {
  it('have web addresses that can be opened', () => {
    const urls = [...externalCourses, ...trending].map((c) => c.url)
    expect(urls.filter((url) => !URL.canParse(url) || !url.startsWith('https://'))).toEqual([])
  })

  it('use only the levels and costs the app understands', () => {
    const levels = ['Beginner', 'Intermediate', 'Advanced']
    const costs = ['Free', 'Free to audit', 'Subscription', 'One-time purchase', null]
    expect(courses.filter((c) => !levels.includes(c.level))).toEqual([])
    expect(externalCourses.filter((c) => c.level !== null && !levels.includes(c.level))).toEqual([])
    expect(externalCourses.filter((c) => !costs.includes(c.cost))).toEqual([])
  })

  it('have a length above zero, or null when none is stated', () => {
    expect(externalCourses.filter((c) => c.hours !== null && !(c.hours > 0))).toEqual([])
  })
})

it('platforms with a price have a currency', () => {
  expect(platforms.filter((p) => (p.monthly !== null || p.yearly !== null) && !p.currency)).toEqual([])
})

it('evidence file patterns are valid regular expressions', () => {
  const patterns = Object.values(evidence as Record<string, { files?: string[] }>).flatMap((r) => r.files ?? [])
  expect(patterns.length).toBeGreaterThan(0)
  for (const pattern of patterns) expect(() => new RegExp(pattern), pattern).not.toThrow()
})
