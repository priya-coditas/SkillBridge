import { isSectionHeading } from './resumeFormat'

// Rule-of-thumb checks on resume text. Applicant tracking systems differ, so these are guidance, not a guarantee.
export interface AtsCheck { id: string; label: string; passed: boolean; weight: number; tip: string }

/** Starts only at the beginning of a word, so a very long unbroken string stays quick to check. */
const EMAIL = /(?<![\w.+-])[\w.+-]+@[\w-]+\.[\w.]+/
/** At least nine digits on one line, so a range of years such as 2020 - 2024 is not taken for a phone number. */
export const PHONE = /\+?(?:\d[ \t().-]{0,3}){8,}\d/
export const VERBS = /^\W*(achieved|automated|built|created|cut|delivered|designed|developed|drove|implemented|improved|increased|launched|led|maintained|managed|mentored|migrated|optimi[sz]ed|owned|reduced|refactored|resolved|shipped|streamlined|tested|wrote|analy[sz]ed|architected|collaborated|deployed|established|integrated)\b/i
export const METRIC = /\d+(\.\d+)?\s?(%|x\b|percent|users?|customers?|clients?|hours?|days?|ms\b|seconds?|requests?|projects?|members?|people|engineers?)|[$€£₹]\s?\d/i

const SECTIONS: Record<string, string> = {
  summary: 'summary|professional summary|profile|objective|about me',
  experience: 'experience|work experience|professional experience|employment|employment history|work history|internships?|projects',
  education: 'education|academic background|qualifications',
  skills: 'skills|technical skills|key skills|core skills|core competencies',
}
const isContent = (line: string) => /\p{L}/u.test(line) && !/@|linkedin\.com|github\.com/i.test(line)

/** Finds a section by its heading: whether it has anything in it, and the line of its first heading (-1 if there is none). */
export function findSection(text: string, id: string): { line: number; filled: boolean } {
  const heading = new RegExp(`^\\W*(?:${SECTIONS[id]})\\b(?:[^.]{0,20}$|\\s*:)`, 'i')
  const lines = text.split('\n').map((l) => l.trim())
  let line = -1
  for (const [i, l] of lines.entries()) {
    if (!heading.test(l)) continue
    if (line < 0) line = i
    if (isContent(/:(.*)/.exec(l)?.[1] ?? '')) return { line, filled: true } // "Skills: Java, SQL"
    const rest = lines.slice(i + 1)
    const end = rest.findIndex(isSectionHeading)
    if (rest.slice(0, end < 0 ? undefined : end).some(isContent)) return { line, filled: true }
  }
  return { line, filled: false }
}

const MIN_POINT_WORDS = 4 // "Led 5 people" says too little to count as a point
const MIN_VARIETY = 0.2 // share of different words; real resumes are well above this, repeated filler is far below

export function checkAts(text: string): AtsCheck[] {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean)
  const all = text.toLowerCase().split(/\s+/).filter((w) => /[a-z0-9]/.test(w))
  const words = all.length
  const repeated = words >= 250 && new Set(all).size / words < MIN_VARIETY
  const verbs = lines.filter((l) => VERBS.test(l) && l.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length >= MIN_POINT_WORDS).length
  const metrics = lines.filter((l) => METRIC.test(l)).length
  const check = (id: string, label: string, weight: number, passed: boolean, tip: string): AtsCheck => ({ id, label, weight, passed, tip })
  const sections = Object.fromEntries(Object.keys(SECTIONS).map((id) => [id, findSection(text, id)]))
  const section = (id: string) => sections[id]
  const sectionTip = (id: string, missing: string) => (section(id).line >= 0 ? 'We found this heading with nothing under it. Add the details directly below it.' : missing)

  return [
    check('email', 'Email address', 10, EMAIL.test(text), 'Add your email as plain text at the top, not inside an image or page header.'),
    check('phone', 'Phone number', 8, PHONE.test(text), 'Add a phone number with country code.'),
    check('linkedin', 'Profile link', 4, /linkedin\.com|github\.com|portfolio/i.test(text), 'Add your LinkedIn, GitHub or portfolio address written out in full.'),
    check('summary', 'Summary section', 6, section('summary').filled, sectionTip('summary', 'Add a 2 to 3 line "Summary" naming your role, years of experience and main skills.')),
    check('experience', 'Experience section', 14, section('experience').filled, sectionTip('experience', 'Use a standard heading such as "Experience" or "Projects" on its own line.')),
    check('education', 'Education section', 10, section('education').filled, sectionTip('education', 'Use a standard "Education" heading on its own line.')),
    check('skills', 'Skills section', 14, section('skills').filled, sectionTip('skills', 'Add a "Skills" section listing tools and technologies by name.')),
    check('dates', 'Dates on your history', 6, /\b(19|20)\d{2}\b/.test(text), 'Give month and year for each role and course, for example "Jan 2024 – Mar 2026".'),
    check('verbs', 'Points start with action verbs', 10, verbs >= 3, `Start your points with verbs such as Built, Led or Reduced. Found ${verbs}; aim for at least 3.`),
    check('metrics', 'Measurable results', 10, metrics >= 2, `Show impact with numbers, for example "Cut load time by 40%". Found ${metrics}; aim for at least 2.`),
    check('length', 'Length', 5, words >= 250 && words <= 1000 && !repeated, repeated ? 'The same few words are repeated many times. Use 250 to 1,000 words that describe your work.' : `Your resume has about ${words} words. Aim for 250 to 1,000 (1 to 2 pages).`),
    check('symbols', 'Readable characters', 3, !/[\uE000-\uF8FF\uFFFD★☆●○]{3,}/.test(text), 'Replace icons, star ratings and unusual fonts with plain words; they are often read as garbage.'),
  ]
}

export const atsScore = (checks: AtsCheck[]) =>
  Math.round((checks.filter((c) => c.passed).reduce((s, c) => s + c.weight, 0) / checks.reduce((s, c) => s + c.weight, 0)) * 100)
