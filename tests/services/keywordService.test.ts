import { describe, expect, it } from 'vitest'
import { analyseJd } from '../../src/services/jdService'
import { addToSkills, jdKeywords, roleKeywords } from '../../src/services/keywordService'

describe('jdKeywords', () => {
  it('lists missing keywords, required first, in the wording of the job', () => {
    const jd = analyseJd('Nice to have:\nPostgreSQL\nRequirements:\nReactJS\nPython')
    const { missing, present } = jdKeywords(jd, 'I know Python')
    expect(missing.map((k) => [k.term, k.required])).toEqual([['ReactJS', true], ['PostgreSQL', false]])
    expect(present.map((k) => k.id)).toEqual(['python'])
  })
})

it('roleKeywords uses the short name that suits a resume', () => {
  expect(roleKeywords(['golang', 'python'], 'Python').missing).toEqual([{ id: 'golang', required: false, term: 'Golang' }])
})

describe('addToSkills', () => {
  it.each([
    ['a list on the heading line', 'Skills: Python, Git', 'Skills: Docker, Python, Git'],
    ['a list below the heading', 'Skills\nPython, Git', 'Skills\nDocker, Python, Git'],
    ['a bulleted list', 'Skills\n- Python, Git', 'Skills\n- Docker, Python, Git'],
    ['labelled lists', 'Technical Skills\nLanguages: Python', 'Technical Skills\nDocker\nLanguages: Python'],
    ['no Skills section', 'Asha Rao\n', 'Asha Rao\n\nSkills\nDocker\n'],
  ])('%s', (_, text, expected) => expect(addToSkills(text, 'Docker')).toBe(expected))
})
