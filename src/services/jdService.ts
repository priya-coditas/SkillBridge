import { extractSkills, findSkills } from './careerService'
import { unknownTerms } from './unknownTerms'

export interface JdSkill { id: string; evidence: string; mentions: number; required: boolean }
export interface JdProfile { skills: JdSkill[]; minYears: number | null; unknown?: string[] } // unknown is missing on jobs saved before it was added

const NICE = /\b(nice[ -]to[ -]have|good[ -]to[ -]have|preferred|desirable|bonus|(a|an) (big |strong )?plus)\b/i
const MUST = /\b(requirements?|required|must[ -]haves?|mandatory|essential|responsibilit\w+|what you('| wi)ll|qualifications)\b/i

// A short line without a full stop, such as "Nice to have:", applies to the lines below it.
const isHeading = (line: string) => line.length <= 45 && !/[.;,]/.test(line)

const YEARS = /(\d{1,2})\s*(?:\+|(?:-|–|to)\s*\d{1,2}\s*\+?)?\s*(?:years?|yrs?)\b[^.\n]{0,60}?experience|experience[^.\n]{0,30}?(\d{1,2})\s*(?:\+|(?:-|–|to)\s*\d{1,2})?\s*(?:years?|yrs?)\b/gi
// Words before the number that make it the employer's own history, as in "a company with 25 years of experience".
const EMPLOYER = /\b(?:we (?:are|have|bring)|we['’](?:re|ve)|(?:company|firm|agency|organi[sz]ation|consultancy|business|leader) (?:with|has|have|brings?)|our)\s+(?:(?:over|more than|nearly|almost|about|around|a|combined|collective|team['’]?s?)\s+)*$/i

/** The first number of years asked of the candidate. */
function yearsAsked(text: string): number | null {
  for (const m of text.matchAll(YEARS)) if (!EMPLOYER.test(text.slice(Math.max(0, m.index - 80), m.index))) return Number(m[1] ?? m[2])
  return null
}

/** Skills a job description asks for, split into required and nice to have. */
export function analyseJd(text: string): JdProfile {
  let niceSection = false
  const required: string[] = []
  for (const line of text.split(/\n|(?<=\.)\s+/).map((l) => l.trim()).filter(Boolean)) {
    const nice = NICE.test(line)
    if (isHeading(line) && (nice || MUST.test(line))) niceSection = nice
    if (!nice && !niceSection) required.push(line)
  }
  const must = new Set(extractSkills(required.join('\n')).map((s) => s.id))

  const mentions = new Map(findSkills(text).map((s) => [s.id, s.hits.length]))
  const found = extractSkills(text).map((s) => ({ ...s, mentions: mentions.get(s.id) ?? 1, required: must.has(s.id) }))

  return { skills: found, minYears: yearsAsked(text), unknown: unknownTerms(text) }
}
