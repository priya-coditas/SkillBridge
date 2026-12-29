import { describe, expect, it } from 'vitest'
import { analyseJd } from '../../src/services/jdService'
import { unknownTerms } from '../../src/services/unknownTerms'
import { JD } from '../fixtures'

describe('analyseJd', () => {
  it('splits skills into required and nice to have', () => {
    const { skills } = analyseJd(JD)
    const pick = (required: boolean) => skills.filter((s) => s.required === required).map((s) => s.id).sort()
    expect(pick(true)).toEqual(['react', 'sql', 'typescript'])
    expect(pick(false)).toEqual(['dataeng', 'docker'])
  })

  it('goes back to required under a new heading', () => {
    const { skills } = analyseJd('Nice to have:\nDocker\nRequirements:\nPython')
    expect(skills.map((s) => [s.id, s.required])).toEqual(expect.arrayContaining([['docker', false], ['python', true]]))
  })

  it('treats a single line marked as a plus as nice to have', () => {
    const { skills } = analyseJd('You must know Python.\nDocker is a plus.')
    expect(skills.find((s) => s.id === 'docker')?.required).toBe(false)
    expect(skills.find((s) => s.id === 'python')?.required).toBe(true)
  })

  const split = (text: string) => {
    const { skills } = analyseJd(text)
    const pick = (required: boolean) => skills.filter((s) => s.required === required).map((s) => s.id).sort()
    return { must: pick(true), nice: pick(false) }
  }

  it.each([
    ['React is required, Docker is a plus.', ['react'], ['docker']],
    ['React and TypeScript are required but Docker is a plus', ['react', 'typescript'], ['docker']],
    ['Must have React, TypeScript, Docker is a plus', ['react', 'typescript'], ['docker']],
    ['Required: React; nice to have: Docker, Python', ['react'], ['docker', 'python']],
    ['React (required), Docker (nice to have)', ['react'], ['docker']],
    ['Docker, Python and React are a plus', [], ['docker', 'python', 'react']],
    ['Docker is not required but a plus', [], ['docker']],
    ['No Docker experience required, but it is a plus', [], ['docker']],
  ])('judges each part of "%s"', (text, must, nice) => expect(split(text)).toEqual({ must, nice }))

  it('ends a nice to have list at the next section', () => {
    expect(split('Nice to have:\nDocker\nAbout the role:\nYou will write Python every day.')).toEqual({ must: ['python'], nice: ['docker'] })
    expect(split('Nice to have\nDocker\nYour role\nWrite Python')).toEqual({ must: ['python'], nice: ['docker'] })
  })

  it('does not end it at a label or at the benefits', () => {
    expect(split('Nice to have:\nTools:\nDocker\nWhat we offer:\nPython training')).toEqual({ must: [], nice: ['docker', 'python'] })
  })

  it('leaves out skills the job rules out', () => {
    expect(analyseJd('No Java experience needed. We do not use PHP.')).toMatchObject({ skills: [], unknown: [] })
  })

  it('keeps a skill the job wants people to learn', () => {
    expect(split('You are eager to learn Python')).toEqual({ must: ['python'], nice: [] })
  })

  it('counts mentions', () => {
    expect(analyseJd('Python. More Python. Python again.').skills[0]).toMatchObject({ id: 'python', mentions: 3 })
  })

  it.each([
    ['3+ years of experience', 3],
    ['5-7 years of relevant experience', 5],
    ['2 to 4 yrs experience', 2],
    ['Experience: 6 years', 6],
    ['We are a company with 25 years of experience.', null],
    ['Our 10 years of experience help you grow. You have 4 years of experience.', 4],
    ['Minimum five years of experience in Java', 5],
    ['3-5 yrs exp in React', 3],
    ['Three to five years of experience', 3],
    ['Exp: 4+ yrs', 4],
    ['We are a company with ten years of experience.', null],
    ['No number given', null],
  ])('years asked in "%s"', (text, years) => expect(analyseJd(text).minYears).toBe(years))

  it('copes with an empty description', () => {
    expect(analyseJd('')).toEqual({ skills: [], minYears: null, unknown: [] })
  })
})

describe('unknownTerms', () => {
  it('lists tools that are not in the skill list', () => {
    expect(unknownTerms('Experience with Zorbify, FooBarDB and Python')).toEqual(['Zorbify', 'FooBarDB'])
  })

  it('keeps a two-word name together', () => {
    expect(unknownTerms('Hands-on experience with Quux Flurble')).toEqual(['Quux Flurble'])
  })

  it('names a term once, whatever its capitals', () => {
    expect(unknownTerms('Experience with FooBarDB.\nKnowledge of foobarDB.')).toEqual(['FooBarDB'])
  })

  it('ignores pay, places and lines that are not about skills', () => {
    expect(unknownTerms('Salary and benefits include FooBarDB tools\nJoin Zorbify today')).toEqual([])
  })

  it('flags AI on its own as too broad', () => {
    expect(unknownTerms('Experience with AI')).toEqual(['AI (general)'])
  })

  it('stops at 12', () => {
    const names = Array.from({ length: 20 }, (_, i) => `FooDb${i}`)
    expect(unknownTerms(`Tools: ${names.join(', ')}`)).toHaveLength(12)
  })
})
