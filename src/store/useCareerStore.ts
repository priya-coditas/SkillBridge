import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import roles from '../data/roles.json'
import type { FoundSkill } from '../services/careerService'
import type { AtsCheck } from '../services/atsService'
import { dropDocument, readKept, type DocInfo } from '../services/documentVault'
import type { JdProfile } from '../services/jdService'
import { extractProfile, type Profile } from '../services/profileService'
import type { Project, Proof } from '../services/proofService'
import { safeStorage } from '../services/safeStorage'

// Only the analysis results are saved here. The document text is kept separately, for this tab only (see documentVault).
interface CareerState {
  skills: FoundSkill[]
  removed: string[] // skills the user said are wrong; an edit must not bring them back
  analysed: boolean
  roleId: string
  jd: JdProfile | null
  ats: AtsCheck[] | null
  resumeDoc: DocInfo | null
  profile: Profile | null // name and role shown in the header
  jdDoc: DocInfo | null
  picks: Record<string, string> // skill id to chosen course id
  done: string[] // skill ids finished on the path
  proofs: Record<string, Proof> // skill id to the challenge passed or project linked
  proofCode: string // put in a repository to show it is yours; made when first needed
  setProofCode: (code: string) => void
  passTest: (skill: string) => void
  setProject: (skill: string, project?: Project) => void
  pick: (skill: string, courseId: string) => void
  toggleDone: (skill: string) => void
  saveResume: (skills: FoundSkill[], ats: AtsCheck[], resumeDoc: DocInfo, profile: Profile, removed?: string[]) => void
  deleteResume: () => void
  addSkill: (id: string) => void
  removeSkill: (id: string) => void
  setRole: (roleId: string) => void
  saveJd: (jd: JdProfile, jdDoc: DocInfo) => void
  deleteJd: () => void
  clear: () => void
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const listOf = (ok: (v: unknown) => boolean) => (v: unknown) => Array.isArray(v) && v.every(ok)
const recordOf = (ok: (v: unknown) => boolean) => (v: unknown) => isRecord(v) && Object.values(v).every(ok)
const orNull = (ok: (v: unknown) => boolean) => (v: unknown) => v === null || ok(v)
const isText = (v: unknown) => typeof v === 'string'
const hasId = (v: unknown) => isRecord(v) && isText(v.id)
const isDoc = (v: unknown) => isRecord(v) && isText(v.name) && isText(v.addedAt) && typeof v.words === 'number'
const isProject = (v: unknown) => isRecord(v) && isText(v.title) && isText(v.url) && isText(v.did) && (v.verified === undefined || (isRecord(v.verified) && isText(v.verified.repo)))

/** What each saved value must look like. One that does not is dropped, so damaged storage cannot stop the app from opening. */
const VALID: Record<string, (v: unknown) => boolean> = {
  skills: listOf(hasId), removed: listOf(isText), analysed: (v) => typeof v === 'boolean', roleId: isText,
  jd: orNull((v) => isRecord(v) && listOf((s) => hasId(s) && isText((s as { evidence?: unknown }).evidence))(v.skills)), ats: orNull(listOf(hasId)),
  resumeDoc: orNull(isDoc), jdDoc: orNull(isDoc), profile: orNull((v) => isRecord(v) && isText(v.name) && isText(v.role)),
  picks: recordOf(isText), done: listOf(isText), proofs: recordOf((v) => isRecord(v) && (v.project === undefined || isProject(v.project))), proofCode: isText,
}
const readable = (saved: unknown) => (isRecord(saved) ? Object.fromEntries(Object.entries(saved).filter(([key, value]) => VALID[key]?.(value))) : {}) as Partial<CareerState>

export const useCareerStore = create<CareerState>()(
  persist(
    (set) => ({
      skills: [],
      removed: [],
      analysed: false,
      roleId: '',
      jd: null,
      ats: null,
      resumeDoc: null,
      profile: null,
      jdDoc: null,
      picks: {},
      done: [],
      proofs: {},
      proofCode: '',
      setProofCode: (proofCode) => set({ proofCode }),
      passTest: (skill) => set((s) => ({ proofs: { ...s.proofs, [skill]: { ...s.proofs[skill], testedAt: new Date().toISOString() } } })),
      setProject: (skill, project) => set((s) => ({ proofs: { ...s.proofs, [skill]: { ...s.proofs[skill], project } } })),
      pick: (skill, courseId) => set((s) => ({ picks: { ...s.picks, [skill]: courseId } })),
      toggleDone: (skill) => set((s) => ({ done: s.done.includes(skill) ? s.done.filter((x) => x !== skill) : [...s.done, skill] })),
      saveResume: (skills, ats, resumeDoc, profile, removed = []) => set({ skills, ats, resumeDoc, profile, removed, analysed: true }),
      // The goal, chosen courses and learned skills are kept, so a new resume carries on from there.
      deleteResume: () => { dropDocument('resume'); set({ skills: [], removed: [], analysed: false, ats: null, resumeDoc: null, profile: null }) },
      addSkill: (id) => set((s) => (s.skills.some((k) => k.id === id) ? s : { skills: [...s.skills, { id, evidence: 'Added by you' }], removed: s.removed.filter((r) => r !== id), analysed: true })),
      removeSkill: (id) => set((s) => ({ skills: s.skills.filter((k) => k.id !== id), removed: [...s.removed, id] })),
      setRole: (roleId) => set({ roleId }),
      saveJd: (jd, jdDoc) => set({ jd, jdDoc }),
      deleteJd: () => { dropDocument('jd'); set((s) => ({ jd: null, jdDoc: null, roleId: s.roleId === 'jd' ? '' : s.roleId })) },
      clear: () => {
        dropDocument('resume')
        dropDocument('jd')
        set({ skills: [], removed: [], analysed: false, roleId: '', jd: null, picks: {}, done: [], proofs: {}, ats: null, resumeDoc: null, jdDoc: null, profile: null })
      },
    }),
    {
      name: 'la-career',
      storage: safeStorage(),
      merge: (saved, current) => {
        const state = { ...current, ...readable(saved) }
        // Resumes added before names were read: use the text if this tab still has it.
        const text = state.resumeDoc && !state.profile ? readKept('resume').text : null
        if (text) state.profile = extractProfile(text, state.resumeDoc?.name)
        return state.roleId === 'jd' || roles.some((r) => r.id === state.roleId) ? state : { ...state, roleId: '' }
      },
    },
  ),
)
