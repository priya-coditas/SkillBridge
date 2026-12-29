import skillList from '../data/skills.json'
import { extractSkills, markSkills, skillName } from './careerService'
import type { JdProfile } from './jdService'

export interface Keyword { id: string; term: string; required: boolean }

/** How a skill is best written on a resume, for example "Docker" rather than "Docker & Kubernetes". */
const resumeTerm = (id: string) => skillList.find((s) => s.id === id)?.term ?? skillName(id)

/** Skills split by whether the resume text mentions them. */
function split(all: Keyword[], text: string): { missing: Keyword[]; present: Keyword[] } {
  const inText = new Set(extractSkills(text).map((s) => s.id))
  return { missing: all.filter((k) => !inText.has(k.id)), present: all.filter((k) => inText.has(k.id)) }
}

/** Keywords from a job description, required first, in the job's own wording. */
export const jdKeywords = (jd: JdProfile, text: string) => split(
  jd.skills
    .map((s) => ({ id: s.id, required: s.required, term: markSkills(s.evidence, 'job').find((p) => p.skill === s.id)?.text ?? resumeTerm(s.id) }))
    .sort((a, b) => Number(b.required) - Number(a.required)),
  text,
)

/** Common skills for a role, used when there is no job description. */
export const roleKeywords = (skills: string[], text: string) => split(skills.map((id) => ({ id, required: false, term: resumeTerm(id) })), text)

const HEADING = /^\W*(?:technical |key |core )?(?:skills|core competencies)\b/i

/**
 * Adds a term to the Skills section, or creates one at the end. The term goes at the start of the list,
 * because a list read from a PDF can wrap in the middle of a term.
 */
export function addToSkills(text: string, term: string): string {
  const lines = text.split('\n')
  const at = lines.findIndex((l) => HEADING.test(l) && (l.includes(':') || l.trim().length <= 30))
  if (at < 0) return `${text.trimEnd()}\n\nSkills\n${term}\n`

  const inline = /^([^:]*:\s*)(\S.*)$/.exec(lines[at])
  if (inline) {
    lines[at] = `${inline[1]}${term}, ${inline[2]}`
    return lines.join('\n')
  }
  const next = lines[at + 1] ?? ''
  const [, bullet, rest] = /^(\s*(?:[-*•▪◦–]\s*)?)(.*)$/.exec(next)!
  // Join a plain list of skills. Anything else, such as "Languages: Java", gets its own line above it.
  if (rest && !rest.includes(':') && extractSkills(rest).length) lines[at + 1] = `${bullet}${term}, ${rest}`
  else lines.splice(at + 1, 0, `${rest ? bullet : ''}${term}`)
  return lines.join('\n')
}
