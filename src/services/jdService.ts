import { extractSkills, findSkills } from './careerService'
import type { Span } from './negation'
import { unknownTerms } from './unknownTerms'

export interface JdSkill { id: string; evidence: string; mentions: number; required: boolean }
export interface JdProfile { skills: JdSkill[]; minYears: number | null; unknown?: string[] } // unknown is missing on jobs saved before it was added

const NICE = /\b(nice[ -]to[ -]have|good[ -]to[ -]have|preferred|desirable|bonus|(a|an) (big |strong )?plus)\b/i
const MUST = /\b(requirements?|required|must[ -]haves?|mandatory|essential|responsibilit\w+|what you('| wi)ll|qualifications)\b/i

// A short line without a full stop, such as "Nice to have:", applies to the lines below it.
const isHeading = (line: string) => line.length <= 45 && !/[.;,]/.test(line)

/** Headings that end a "nice to have" list. Benefits are not here: what they name is not a requirement. */
const NEW_SECTION = /^\W*(?:about (?:the|this|your) (?:role|job|position|team)|(?:the|your) role|role overview|job description|what you['’]?(?:ll| will) do|who you are|(?:key |technical )?skills|(?:our )?tech(?:nology)? stack)\W*$/i
/** Labels inside a list, such as "Tools:", and sections about the employer. */
const SAME_SECTION = /\b(?:tools?|technolog\w+|languages?|frameworks?|databases?|cloud|platforms?|others?|certifications?|offer|benefits?|perks?)\b/i
const endsNice = (line: string) => NEW_SECTION.test(line) || (/:$/.test(line) && !SAME_SECTION.test(line) && !findSkills(line, 'all').length)

const ASKED = /(?<!\bnot |n['’]t )\b(?:required?|requires|must|mandatory|essential|needed)\b/i
const asked = (part: string) => ASKED.test(part) && !NICE.test(part) && !/\bno\b/i.test(part)

interface Piece extends Span { text: string }
const pieces = ({ text, start }: { text: string; start: number }, between: RegExp): Piece[] => {
  const cuts = [...text.matchAll(between)]
  return [...cuts, null].map((cut, i) => {
    const from = i ? cuts[i - 1].index + cuts[i - 1][0].length : 0
    const to = cut?.index ?? text.length
    return { text: text.slice(from, to), start: start + from, end: start + to }
  })
}

/**
 * The parts of a sentence that are required, when it also names something nice to have: "React is required, Docker is a plus".
 * A part with no such word goes with the one before it if that one opens with the word ("Must have React, Go"), otherwise with the next.
 */
function requiredParts(sentence: Piece): Piece[] {
  const parts = pieces(sentence, /\s*[,;(]\s*|\s+(?:and|but|while|whereas|though)\s+/gi)
  const marks = parts.map((p) => (NICE.test(p.text) ? 'nice' : asked(p.text) ? 'must' : ''))
  if (!marks.includes('must')) return []
  // "React (required)" is about React, not about what follows.
  const opens = (p: Piece) => !p.text.includes(')') && /^\W*(?:(?:you|we|candidates?)\s+)?(?:required?|requires|must|mandatory|essential|nice|good|preferred|bonus)\b/i.test(p.text)
  let carried = ''
  return parts.filter((p, i) => {
    if (marks[i]) carried = opens(p) ? marks[i] : ''
    return (marks[i] || carried || marks.slice(i).find(Boolean) || marks.slice(0, i).filter(Boolean).at(-1)) === 'must'
  })
}

const NUMBERS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen']
const N = `(?:\\d{1,2}|\\b(?:${NUMBERS.join('|')})\\b)`
const SPAN = `(${N})\\s*(?:\\(\\d{1,2}\\)\\s*)?(?:\\+|(?:-|–|to)\\s*${N}\\s*\\+?)?\\s*(?:years?|yrs?)\\b`
const YEARS = new RegExp(`${SPAN}[^.\\n]{0,60}?\\bexp(?:erience|\\b)|\\bexp(?:erience|\\b)[^.\\n]{0,30}?${SPAN}`, 'gi')
const toNumber = (word: string) => NUMBERS.indexOf(word.toLowerCase()) + 1 || Number(word)
// Words before the number that make it the employer's own history, as in "a company with 25 years of experience".
const EMPLOYER = /\b(?:we (?:are|have|bring)|we['’](?:re|ve)|(?:company|firm|agency|organi[sz]ation|consultancy|business|leader) (?:with|has|have|brings?)|our)\s+(?:(?:over|more than|nearly|almost|about|around|a|combined|collective|team['’]?s?)\s+)*$/i

/** The first number of years asked of the candidate. */
function yearsAsked(text: string): number | null {
  for (const m of text.matchAll(YEARS)) if (!EMPLOYER.test(text.slice(Math.max(0, m.index - 80), m.index))) return toNumber(m[1] ?? m[2])
  return null
}

/** Skills a job description asks for, split into required and nice to have. */
export function analyseJd(text: string): JdProfile {
  let niceSection = false
  const required: Span[] = []
  for (const piece of pieces({ text, start: 0 }, /\n|(?<=\.)\s+/g)) {
    const line = piece.text.trim()
    if (!line) continue
    const nice = NICE.test(line)
    if (isHeading(line)) {
      if (nice || MUST.test(line)) niceSection = nice
      else if (endsNice(line)) niceSection = false
    }
    if (nice) required.push(...requiredParts(piece))
    else if (!niceSection) required.push(piece)
  }

  const hits = new Map(findSkills(text, 'job').map((s) => [s.id, s.hits]))
  const isRequired = (h: Span) => required.some((r) => h.start >= r.start && h.start < r.end)
  const found = extractSkills(text, 'job').map((s) => ({ ...s, mentions: hits.get(s.id)!.length, required: hits.get(s.id)!.some(isRequired) }))

  return { skills: found, minYears: yearsAsked(text), unknown: unknownTerms(text) }
}
