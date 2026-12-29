import { expect, it } from 'vitest'
import { extractProfile } from '../../src/services/profileService'
import { RESUME } from '../fixtures'

it.each([
  ['a normal resume', RESUME, '', { name: 'Asha Rao', role: 'Senior Frontend Developer' }],
  ['all capitals', 'ASHA RAO\nQA ENGINEER', '', { name: 'Asha Rao', role: 'QA Engineer' }],
  ['name and role on one line', 'Asha Rao | Data Analyst', '', { name: 'Asha Rao', role: 'Data Analyst' }],
  ['a lower-case particle', 'José da Silva\nWeb Developer', '', { name: 'José da Silva', role: 'Web Developer' }],
  ['the role from the latest job', 'Asha Rao\n\nExperience\nBackend Developer, Acme, 2020 - 2024\nJunior Developer, Beta, 2018', '', { name: 'Asha Rao', role: 'Backend Developer' }],
  ['the name from the file', 'Skills\nPython', 'Asha_Rao_Resume_2024.pdf', { name: 'Asha Rao', role: '' }],
  ['nothing to go on', '', '', { name: '', role: '' }],
])('reads %s', (_, text, file, expected) => expect(extractProfile(text, file)).toEqual(expected))

it('does not take a manager mentioned in a point for the job title', () => {
  expect(extractProfile('Asha Rao\n\nExperience\n- Reported to the project manager').role).toBe('')
})
