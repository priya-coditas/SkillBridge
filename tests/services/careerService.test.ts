import { describe, expect, it } from 'vitest'
import { extractSkills, findSkills, gapPath, markSkills, skillName } from '../../src/services/careerService'

const ids = (text: string) => findSkills(text).map((s) => s.id).sort()

describe('findSkills', () => {
  it.each([
    ['JavaScript is not Java', ['java', 'javascript']],
    ['Only JavaScript here', ['javascript']],
    ['Wrote C++ for games', ['cpp']],
    ['Used C# at work', ['csharp']],
    ['We react quickly to change', []],
    ['Built with React', ['react']],
    ['Designed REST endpoints', ['api']],
    ['Take a rest at noon', []],
  ])('%s', (text, expected) => expect(ids(text)).toEqual(expected))

  it.each([
    ['Java, Go, Python', true],
    ['Services written in Go', true],
    ['Go developer', true],
    ['Own the go-to-market plan', false],
    ['Go beyond what is asked', false],
    ['Go to the office', false],
    ['Go/No-Go decisions', false],
  ])('counts "Go" as a language only where it reads as one: %s', (text, expected) => {
    expect(ids(text).includes('golang')).toBe(expected)
  })

  it('does not take GitHub Copilot for Git', () => {
    expect(ids('GitHub Copilot')).not.toContain('git')
    expect(ids('GitHub Copilot and GitHub')).toContain('git')
  })

  it('counts every mention', () => {
    expect(findSkills('Python, then more python').find((s) => s.id === 'python')?.hits).toEqual([{ start: 0, end: 6 }, { start: 18, end: 24 }])
  })

  it('finds a term split over two lines', () => {
    expect(ids('Used Spring\nBoot daily')).toContain('spring')
  })
})

describe('skills that are ruled out', () => {
  it.each([
    ['I have no experience with Kubernetes. Want to learn Rust and React.', []],
    ['I have not used Docker, but I know Python', ['python']],
    ['No PHP, Ruby or Java', []],
    ['We do not use PHP, Python is our main language', ['python']],
    ['No degree needed, Python is enough', ['python']],
    ['Java is not required. SQL is.', ['sql']],
    ['Want to learn more about React', ['react']],
    ['Not only Python but also Java', ['java', 'python']],
  ])('%s', (text, expected) => expect(ids(text)).toEqual(expected))

  it('still counts a skill that is named elsewhere', () => {
    expect(findSkills('No Java at school. Used Java at Acme.').find((s) => s.id === 'java')?.hits).toHaveLength(1)
  })

  it('is not highlighted', () => expect(markSkills('No experience with Docker').some((p) => p.skill)).toBe(false))
})

describe('markSkills', () => {
  it('splits text without losing any of it', () => {
    const text = 'Built with React, C++ and GitHub Actions.'
    const parts = markSkills(text)
    expect(parts.map((p) => p.text).join('')).toBe(text)
    expect(parts).toContainEqual({ text: 'React', skill: 'react' })
  })

  it('returns nothing for empty text', () => expect(markSkills('')).toEqual([]))
})

it('extractSkills quotes the words around the first mention', () => {
  const [found] = extractSkills('Built dashboards\nwith Python for the team')
  expect(found).toEqual({ id: 'python', evidence: 'Built dashboards with Python for the team' })
})

it('skillName falls back to the id', () => {
  expect(skillName('nodejs')).toBe('Node.js')
  expect(skillName('unheard-of')).toBe('unheard-of')
})

describe('gapPath', () => {
  const courseIds = (owned: string[], gap: string[]) => gapPath(owned, gap).stages.map((stage) => stage.map((s) => s.course.id))

  it('is empty when nothing is missing', () => expect(gapPath(['python'], [])).toEqual({ stages: [], uncovered: [] }))

  it('puts a course after the one it builds on', () => {
    const flat = courseIds([], ['python', 'pyweb']).flat()
    expect(flat).toEqual(['py-start', 'pyapi'])
  })

  it('leaves out the prerequisite when it is already known', () => {
    expect(courseIds(['python'], ['pyweb'])).toEqual([['pyapi']])
    expect(gapPath(['python'], ['pyweb']).stages[0][0].reason).toContain('Builds on your Python.')
  })

  it('reports skills that no course teaches', () => {
    expect(gapPath([], ['unheard-of']).uncovered).toEqual(['unheard-of'])
  })
})
