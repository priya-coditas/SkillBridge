import { describe, expect, it } from 'vitest'
import { isSectionHeading, parseResume, splitLabel } from '../../src/services/resumeFormat'
import { toText, unsupported, usesOtherFont } from '../../src/services/exportService'
import { RESUME } from '../fixtures'

describe('parseResume', () => {
  const blocks = parseResume(RESUME, false)
  const of = (kind: string) => blocks.filter((b) => b.kind === kind).map((b) => b.text)

  it('finds the name, headings and bullets', () => {
    expect(of('name')).toEqual(['Asha Rao'])
    expect(of('heading')).toEqual(['Summary', 'Experience', 'Education', 'Skills'])
    expect(of('bullet')).toEqual(['Built a React dashboard for 200 users', 'Reduced load time by 40% with TypeScript', 'Led the move to Docker'])
  })

  it('keeps every word', () => {
    const words = (text: string) => text.match(/[\p{L}\p{N}]+/gu)
    expect(words(toText(blocks))).toEqual(words(RESUME))
  })

  it('joins a sentence that a PDF cut at the edge of the page', () => {
    const text = 'Asha Rao\nExperience\n- Built a reporting dashboard for the sales team that\nshows weekly numbers'
    expect(parseResume(text, true).at(-1)).toEqual({ kind: 'bullet', text: 'Built a reporting dashboard for the sales team that shows weekly numbers' })
  })

  it('reads Markdown headings and bold', () => {
    expect(parseResume('# Asha Rao\n## Skills\n**Languages**', false).map((b) => b.text)).toEqual(['Asha Rao', 'Skills', 'Languages'])
  })

  it('returns nothing for empty text', () => expect(parseResume('', false)).toEqual([]))
})

it.each([['Experience', true], ['WORK EXPERIENCE:', true], ['## Skills', true], ['Skills & Tools', true], ['I have experience', false], ['Acme Ltd', false]])('isSectionHeading(%s)', (line, expected) => {
  expect(isSectionHeading(line)).toBe(expected)
})

it('splitLabel separates "Languages:" from its list', () => {
  expect(splitLabel('Languages: Java, Go')).toEqual(['Languages:', ' Java, Go'])
  expect(splitLabel('No label here')).toEqual(['', 'No label here'])
})

describe('fonts', () => {
  it('finds characters the PDF cannot draw', () => {
    expect(unsupported('Asha – ₹5 • José')).toEqual([])
    expect(unsupported('आशा 🚀🚀')).toContain('🚀')
  })

  it('changes font only when the chosen one lacks a character', () => {
    expect(usesOtherFont('classic', '₹5')).toBe(true)
    expect(usesOtherFont('classic', 'José')).toBe(false)
    expect(usesOtherFont('plain', '₹5')).toBe(false)
  })
})
