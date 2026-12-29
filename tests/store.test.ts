import { beforeEach, describe, expect, it } from 'vitest'
import { keepDocument, readKept } from '../src/services/documentVault'
import { useCareerStore } from '../src/store/useCareerStore'

const store = () => useCareerStore.getState()
const doc = { name: 'cv.pdf', addedAt: '2026-01-01', words: 10 }
const project = { title: 'Shop', url: 'https://github.com/asha/shop', did: 'Built a shop' }
const python = { id: 'python', evidence: 'Used Python' }
const jd = { minYears: null, skills: [{ id: 'sql', evidence: 'SQL', mentions: 1, required: true }] }

beforeEach(() => useCareerStore.setState(useCareerStore.getInitialState(), true))

describe('skills', () => {
  it('adds a skill once', () => {
    store().addSkill('python')
    store().addSkill('python')
    expect(store().skills).toEqual([{ id: 'python', evidence: 'Added by you' }])
  })

  it('remembers a removed skill until it is added again', () => {
    store().saveResume([python], [], doc, { name: '', role: '' })
    store().removeSkill('python')
    expect(store()).toMatchObject({ skills: [], removed: ['python'] })
    store().addSkill('python')
    expect(store().removed).toEqual([])
  })
})

it('keeps a passed test when a project is linked, and the reverse', () => {
  store().passTest('python')
  store().setProject('python', project)
  expect(store().proofs.python).toMatchObject({ testedAt: expect.any(String), project })
  store().setProject('python')
  expect(store().proofs.python).toMatchObject({ testedAt: expect.any(String), project: undefined })
})

it('toggles a learned skill', () => {
  store().toggleDone('sql')
  expect(store().done).toEqual(['sql'])
  store().toggleDone('sql')
  expect(store().done).toEqual([])
})

describe('deleting', () => {
  beforeEach(() => {
    store().saveResume([python], [], keepDocument('resume', 'resume text'), { name: 'Asha', role: '' })
    store().saveJd(jd, keepDocument('jd', 'job text'))
    store().setRole('jd')
    store().toggleDone('sql')
    store().passTest('python')
  })

  it('a resume keeps the job, goal and progress', () => {
    store().deleteResume()
    expect(store()).toMatchObject({ skills: [], analysed: false, profile: null, resumeDoc: null, jd, roleId: 'jd', done: ['sql'] })
    expect(readKept('resume').text).toBeNull()
    expect(readKept('jd').text).toBe('job text')
  })

  it('a job also clears a goal that pointed to it, and no other goal', () => {
    store().deleteJd()
    expect(store()).toMatchObject({ jd: null, roleId: '', skills: [python] })
    store().setRole('data')
    store().deleteJd()
    expect(store().roleId).toBe('data')
  })

  it('everything leaves nothing personal behind', () => {
    store().clear()
    expect(store()).toMatchObject({ skills: [], jd: null, roleId: '', done: [], proofs: {}, profile: null, resumeDoc: null, jdDoc: null })
    expect(sessionStorage).toHaveLength(0)
    expect(localStorage.getItem('la-career')).not.toContain('Asha')
  })
})

describe('loading saved data', () => {
  const load = async (state: unknown) => {
    localStorage.setItem('la-career', JSON.stringify({ state, version: 0 }))
    await useCareerStore.persist.rehydrate()
  }

  it('restores what was saved', async () => {
    await load({ skills: [python], roleId: 'data', done: ['sql'], proofs: { python: { project } } })
    expect(store()).toMatchObject({ skills: [python], roleId: 'data', done: ['sql'], proofs: { python: { project } } })
  })

  it('drops damaged values and keeps the good ones', async () => {
    await load({ skills: 'oops', jd: { skills: null }, proofs: { python: 3 }, picks: [], done: ['sql'] })
    expect(store()).toMatchObject({ skills: [], jd: null, proofs: {}, picks: {}, done: ['sql'] })
  })

  it('drops a role that no longer exists', async () => {
    await load({ roleId: 'retired-role' })
    expect(store().roleId).toBe('')
  })

  it('reads the name for a resume saved before names were kept', async () => {
    sessionStorage.setItem('la-doc-resume', 'Asha Rao\nData Analyst')
    await load({ resumeDoc: doc, analysed: true })
    expect(store().profile).toEqual({ name: 'Asha Rao', role: 'Data Analyst' })
  })
})
