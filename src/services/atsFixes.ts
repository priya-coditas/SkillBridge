// Changes that make a resume easier for an ATS to read. They only reuse what is already in the text
// or what the person types in. Nothing here invents experience, numbers or dates.
import { checkAts, findSection, METRIC, PHONE, VERBS } from './atsService'
import { markSkills, skillName } from './careerService'
import { BULLET, isSectionHeading } from './resumeFormat'

export interface FixContext { role: string; wanted: string[] } // `wanted`: skills the job asks for, shown first

const OTHER_NAMES: Record<string, [string, RegExp]> = {
  experience: ['Experience', /^(?:career history|professional (?:background|history)|work|work details|employment details|(?:my|relevant|organi[sz]ational|industry|job) experience|internship experience)$/i],
  education: ['Education', /^(?:academics?|academic (?:details|qualifications?|profile|history)|educational? (?:details|qualifications?|background)|scholastics|studies)$/i],
  skills: ['Skills', /^(?:technical (?:expertise|proficienc(?:y|ies)|summary|skill ?set)|technologies|tech(?:nology)? stack|(?:areas of )?expertise|tools (?:and|&) technologies|(?:it|software|programming|professional|computer) skills?|skill ?set|competenc(?:y|ies))$/i],
  summary: ['Summary', /^(?:about|overview|(?:career|executive) (?:summary|objective|profile|overview)|personal (?:statement|profile))$/i],
}
const bare = (line: string) => line.trim().replace(/^[^A-Za-z]+|[\s:_-]+$/g, '')

/** Renames a heading such as "Academics" to the usual word. */
function rename(text: string, id: string): string | null {
  const [name, pattern] = OTHER_NAMES[id]
  const lines = text.split('\n')
  const at = lines.findIndex((l) => pattern.test(bare(l)))
  if (at < 0) return null
  lines[at] = bare(lines[at]) === bare(lines[at]).toUpperCase() ? name.toUpperCase() : name
  return lines.join('\n')
}

/** Puts a section above the first one matching `above`, or at the end. A heading that is there with nothing under it is filled in instead. */
export function addSection(text: string, heading: string, body: string, above?: RegExp): string {
  const lines = text.trimEnd().split('\n')
  const there = findSection(text, heading.toLowerCase())
  if (there.line >= 0 && !there.filled) {
    lines.splice(there.line + 1, 0, body.trim())
    return lines.join('\n')
  }
  const caps = lines.filter(isSectionHeading)
  const name = caps.length && caps.every((l) => l === l.toUpperCase()) ? heading.toUpperCase() : heading
  let at = above ? lines.findIndex((l) => isSectionHeading(l) && above.test(bare(l))) : lines.length
  if (at < 0) at = lines.length
  lines.splice(at, 0, ...(at > 0 && lines[at - 1].trim() ? [''] : []), name, body.trim(), ...(at < lines.length ? [''] : []))
  return lines.join('\n')
}

const CONTACT = /@|linkedin\.com|github\.com/i

/** Adds an email, phone number or link to the contact line, or below the name when there is none. */
export function addContact(text: string, value: string): string {
  const lines = text.split('\n')
  const body = lines.findIndex((l, i) => i > 0 && isSectionHeading(l))
  const at = lines.slice(0, body < 0 ? 8 : body).findIndex((l) => CONTACT.test(l) || PHONE.test(l))
  if (at >= 0) lines[at] = `${lines[at].trimEnd()} | ${value.trim()}`
  else lines.splice(Math.max(0, lines.findIndex((l) => l.trim())) + 1, 0, value.trim())
  return lines.join('\n')
}

/** Skills as they are written in the text, one name for each. */
function written(text: string): { id: string; term: string }[] {
  const seen = new Map<string, string>()
  for (const p of markSkills(text)) if (p.skill && !seen.has(p.skill)) seen.set(p.skill, p.text.replace(/\s+/g, ' '))
  return [...seen].map(([id, term]) => ({ id, term: term === term.toLowerCase() ? skillName(id) : term }))
}

function summarise(text: string, { role, wanted }: FixContext): string | null {
  const found = written(text).sort((a, b) => Number(wanted.includes(b.id)) - Number(wanted.includes(a.id))).slice(0, 5).map((s) => s.term)
  if (!found.length) return null
  const list = found.length > 1 ? `${found.slice(0, -1).join(', ')} and ${found.at(-1)}` : found[0]
  const body = `${role || 'Professional'} with skills in ${list}.`
  const lines = text.split('\n')
  const first = lines.find((l, i) => i > 0 && isSectionHeading(l))
  if (first) return addSection(text, 'Summary', body, new RegExp(`^${bare(first).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'))
  // No headings at all: below the name and contact lines.
  const top = lines.slice(0, 6).map((l) => CONTACT.test(l) || PHONE.test(l)).lastIndexOf(true)
  lines.splice((top < 0 ? 0 : top) + 1, 0, '', 'Summary', body, '')
  return lines.join('\n')
}

const PAST: Record<string, string> = {
  managing: 'Managed', developing: 'Developed', building: 'Built', designing: 'Designed', creating: 'Created', leading: 'Led', implementing: 'Implemented',
  maintaining: 'Maintained', improving: 'Improved', automating: 'Automated', testing: 'Tested', writing: 'Wrote', reducing: 'Reduced', delivering: 'Delivered',
  launching: 'Launched', migrating: 'Migrated', optimizing: 'Optimized', optimising: 'Optimised', analyzing: 'Analyzed', analysing: 'Analysed', mentoring: 'Mentored',
  resolving: 'Resolved', refactoring: 'Refactored', increasing: 'Increased', streamlining: 'Streamlined', deploying: 'Deployed', integrating: 'Integrated',
}
const DUTY = new RegExp(`^(?:(?:was |were )?responsible for|in charge of|duties included?|tasked with)\\s+(?:the\\s+)?(${Object.keys(PAST).join('|')})\\b`, 'i')
// "Testing" or "Leading" alone may be a noun or an adjective, so those need the phrase above.
const GERUND = new RegExp(`^(${Object.keys(PAST).filter((g) => g !== 'testing' && g !== 'leading').join('|')})\\b(?!\\s*,)`, 'i')

function strongVerbs(text: string): string | null {
  const next = text.split('\n').map((line) => {
    const mark = BULLET.exec(line)?.[0] ?? /^\s*/.exec(line)![0]
    const rest = line.slice(mark.length)
    const hit = DUTY.exec(rest) ?? (BULLET.test(line) || rest.length > 40 ? GERUND.exec(rest) : null)
    return hit ? mark + PAST[hit[1].toLowerCase()] + rest.slice(hit[0].length) : line
  }).join('\n')
  return next === text ? null : next
}

function plainSymbols(text: string): string | null {
  const next = text.split('\n')
    .map((l) => l.replace(/^\s*[●○\uE000-\uF8FF](?![●○★☆\uE000-\uF8FF])\s*/, '- ').replace(/[★☆●○\uE000-\uF8FF\uFFFD]+/g, ' ').replace(/ +$/, ''))
    .join('\n')
  return next === text ? null : next
}

/** What each automatic fix does, in words for its button. */
export const FIX_LABELS: Record<string, string> = {
  summary: 'Write one from my resume', experience: 'Rename my heading', education: 'Rename my heading', skills: 'Add from my resume',
  verbs: 'Use action verbs', symbols: 'Clean up symbols',
}

/** The text with one check improved, or null when only the person can supply what is missing. */
export function autoFix(id: string, text: string, context: FixContext): string | null {
  if (id === 'symbols') return plainSymbols(text)
  if (id === 'verbs') return strongVerbs(text)
  if (id === 'experience' || id === 'education') return rename(text, id)
  if (id === 'summary') return rename(text, id) ?? summarise(text, context)
  if (id === 'skills') {
    const terms = written(text).map((s) => s.term)
    return rename(text, id) ?? (terms.length ? addSection(text, 'Skills', terms.join(', '), /experience|employment|work history|internship|projects|education/i) : null)
  }
  return null
}

/** Every automatic fix, one after another, with the names of the checks it changed. */
export function autoFixAll(text: string, context: FixContext): { text: string; changed: string[] } {
  const changed: string[] = []
  for (const id of ['symbols', 'experience', 'education', 'skills', 'summary', 'verbs']) {
    const check = checkAts(text).find((c) => c.id === id)
    const next = check && !check.passed ? autoFix(id, text, context) : null
    if (check && next) { text = next; changed.push(check.label) }
  }
  return { text, changed }
}

/** Points that start well but show no result, for the person to add a number to. */
export function pointsWithoutNumbers(text: string): { start: number; end: number; text: string }[] {
  let at = 0
  return text.split('\n').flatMap((line) => {
    const start = at
    at += line.length + 1
    return line.trim().length > 25 && VERBS.test(line) && !METRIC.test(line) ? [{ start, end: start + line.length, text: line.replace(BULLET, '').trim() }] : []
  }).slice(0, 3)
}
