import { describe, expect, it } from 'vitest'
import challenges from '../../src/data/challenges.json'
import { challengeFor, passMark } from '../../src/services/challengeService'
import { backed, levelOf, resumeBullet, webAddress } from '../../src/services/proofService'

const project = { title: 'Shop', url: 'https://github.com/asha/shop', did: 'Built a shop' }
const verified = { at: '2026-01-01', repo: 'asha/shop', evidence: 'x' }

it('levelOf takes the strongest proof', () => {
  expect(levelOf(false)).toBe('missing')
  expect(levelOf(true)).toBe('claimed')
  expect(levelOf(true, { project })).toBe('linked')
  expect(levelOf(true, { project, testedAt: '2026-01-01' })).toBe('tested')
  expect(levelOf(false, { project: { ...project, verified }, testedAt: '2026-01-01' })).toBe('proven')
})

it('backed needs a test or a project', () => {
  expect([backed(), backed({}), backed({ project }), backed({ testedAt: '2026-01-01' })]).toEqual([false, false, true, true])
})

it.each([
  ['github.com/asha/shop', 'https://github.com/asha/shop'],
  [' http://example.com ', 'http://example.com/'],
  ['javascript:alert(1)', null],
  ['data:text/html,x', null],
  ['ftp://example.com', null],
  ['localhost', null],
  ['', null],
])('webAddress(%s)', (input, expected) => expect(webAddress(input)).toBe(expected))

it('resumeBullet tidies the text and the link', () => {
  expect(resumeBullet({ title: ' Shop ', url: 'https://www.example.com/shop/', did: 'Built a shop. ' })).toBe('Built a shop (Shop: example.com/shop)')
})

describe('challengeFor', () => {
  it('gives ten questions, easiest first, each with its right answer among three options', () => {
    const questions = challengeFor('python')
    expect(questions.map((q) => q.difficulty)).toEqual([...Array(3).fill('easy'), ...Array(4).fill('medium'), ...Array(3).fill('difficult')])
    const source = Object.values(challenges.python).flat()
    for (const q of questions) {
      const [, answer, second, third, why] = source.find(([text]) => text === q.text)!
      expect(q.answer).toBe(answer)
      expect(q.why).toBe(why)
      expect([...q.options].sort()).toEqual([answer, second, third].sort())
    }
  })

  it('can give one level', () => expect(challengeFor('python', 'medium')).toHaveLength(4))
  it('gives none for a skill without questions', () => expect(challengeFor('unheard-of')).toEqual([]))
})

it('passMark is 80%, rounded up', () => expect([10, 4, 3].map(passMark)).toEqual([8, 4, 3]))
