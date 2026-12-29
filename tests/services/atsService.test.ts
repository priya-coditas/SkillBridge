import { describe, expect, it } from 'vitest'
import { addContact, addSection, autoFix, autoFixAll, pointsWithoutNumbers } from '../../src/services/atsFixes'
import { atsScore, checkAts, PHONE } from '../../src/services/atsService'
import { RESUME } from '../fixtures'

const failed = (text: string) => checkAts(text).filter((c) => !c.passed).map((c) => c.id)
const context = { role: 'Frontend Developer', wanted: [] as string[] }

describe('checkAts', () => {
  it('passes a complete resume on everything but its length', () => expect(failed(RESUME)).toEqual(['length']))

  it('accepts 250 to 1,000 words', () => {
    const words = (n: number) => failed(Array.from({ length: n }, (_, i) => `word${i}`).join(' ')).includes('length')
    expect([249, 250, 1000, 1001].map(words)).toEqual([true, false, false, true])
  })

  it('does not give a full score to bare headings and filler', () => {
    const text = `Summary\nExperience\nEducation\nSkills\na@b.co\n+91 98765 43210\nlinkedin.com\n2024\nBuilt 5 projects\nLed 5 people\nCut 5%\n${'word '.repeat(250)}`
    expect(failed(text)).toEqual(expect.arrayContaining(['summary', 'experience', 'education', 'verbs', 'length']))
    expect(atsScore(checkAts(text))).toBeLessThan(60)
  })

  it('needs something under a section heading', () => {
    expect(failed('Education\n\nSkills\nPython')).toContain('education')
    expect(failed('Education\n\nSkills\nPython')).not.toContain('skills')
    expect(failed('Work Experience\nInternships\nAcme, 2024')).not.toContain('experience')
    expect(failed('Skills: Python, React, Docker, PostgreSQL')).not.toContain('skills')
    expect(checkAts('Education').find((c) => c.id === 'education')?.tip).toContain('nothing under it')
  })

  it('does not take a range of years for a phone number', () => {
    expect(PHONE.test('2020 - 2024')).toBe(false)
    expect(PHONE.test('+91 98765 43210')).toBe(true)
    expect(PHONE.test('(555) 123-4567')).toBe(true)
  })

  it('stays quick on a very long unbroken string', () => {
    const start = performance.now()
    checkAts('a'.repeat(200_000))
    expect(performance.now() - start).toBeLessThan(2000)
  })
})

describe('atsScore', () => {
  const check = (passed: boolean, weight: number) => ({ id: '', label: '', tip: '', passed, weight })
  it('is the share of the weight that passed', () => {
    expect(atsScore([check(true, 3), check(false, 1)])).toBe(75)
    expect(atsScore(checkAts(RESUME))).toBe(95)
  })
})

describe('autoFix', () => {
  it('renames unusual headings and keeps their capitals', () => {
    expect(autoFix('education', 'Academics\nB.Sc.', context)).toBe('Education\nB.Sc.')
    expect(autoFix('experience', 'CAREER HISTORY\nAcme', context)).toBe('EXPERIENCE\nAcme')
  })

  it('turns duties into action verbs and leaves the facts alone', () => {
    expect(autoFix('verbs', '- Responsible for managing a team of 5\n- Developing APIs', context)).toBe('- Managed a team of 5\n- Developed APIs')
  })

  it('does not change a word that may be a noun', () => {
    expect(autoFix('verbs', '- Testing', context)).toBeNull()
  })

  it('replaces icon bullets and star ratings', () => {
    expect(autoFix('symbols', '● Python ★★★☆☆', context)).toBe('- Python')
  })

  it('returns null when only the person can supply what is missing', () => {
    for (const id of ['email', 'phone', 'dates', 'metrics']) expect(autoFix(id, 'Asha Rao', context)).toBeNull()
    expect(autoFix('skills', 'Nothing known here', context)).toBeNull()
  })

  it('writes a summary from skills in the text, those the job wants first', () => {
    const text = 'Asha Rao\nExperience\nUsed Python and Docker'
    expect(autoFix('summary', text, { role: 'Developer', wanted: ['docker'] })).toContain('Developer with skills in Docker and Python.')
  })
})

describe('autoFixAll', () => {
  const rough = 'Asha Rao\nasha@example.com\n\nCareer History\nAcme, 2020\n● Responsible for building a React app\n\nAcademics\nB.Sc.'

  it('names what it changed and raises the score', () => {
    const { text, changed } = autoFixAll(rough, context)
    expect(changed).toEqual(expect.arrayContaining(['Experience section', 'Education section', 'Skills section', 'Summary section']))
    expect(atsScore(checkAts(text))).toBeGreaterThan(atsScore(checkAts(rough)))
  })

  it('never adds a number or a skill that was not there', () => {
    const { text } = autoFixAll(rough, context)
    expect(new Set(text.match(/\d+/g))).toEqual(new Set(rough.match(/\d+/g)))
    expect(text).not.toMatch(/TypeScript|Docker|Python/)
  })

  it('leaves a good resume unchanged', () => expect(autoFixAll(RESUME, context)).toEqual({ text: RESUME, changed: [] }))
})

describe('adding to the text', () => {
  it('joins a contact detail to the contact line', () => {
    expect(addContact('Asha Rao\nasha@example.com\n\nExperience', ' +91 98765 43210 ')).toBe('Asha Rao\nasha@example.com | +91 98765 43210\n\nExperience')
  })

  it('puts it below the name when there is no contact line', () => {
    expect(addContact('Asha Rao\n\nExperience', 'a@b.com')).toBe('Asha Rao\na@b.com\n\nExperience')
  })

  it('fills in an empty section instead of adding a second one', () => {
    expect(addSection('Asha Rao\n\nEducation\n\nSkills\nPython', 'Education', 'B.Sc.')).toBe('Asha Rao\n\nEducation\nB.Sc.\n\nSkills\nPython')
  })

  it('places a section above another, matching heading capitals', () => {
    expect(addSection('Asha Rao\n\nEDUCATION\nB.Sc.', 'Skills', 'Python', /education/i)).toBe('Asha Rao\n\nSKILLS\nPython\n\nEDUCATION\nB.Sc.')
  })
})

it('pointsWithoutNumbers gives the place of each point that shows no result', () => {
  const text = 'Asha\n- Built a dashboard for the sales team\n- Reduced load time by 40% overall'
  const points = pointsWithoutNumbers(text)
  expect(points.map((p) => p.text)).toEqual(['Built a dashboard for the sales team'])
  expect(text.slice(points[0].start, points[0].end)).toBe('- Built a dashboard for the sales team')
})
