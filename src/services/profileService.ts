import { extractSkills } from './careerService'

export interface Profile { name: string; role: string }

const NOUN = 'developer|engineer|programmer|designer|analyst|architect|manager|scientist|administrator|admin|consultant|tester|lead|specialist|researcher|writer|officer|intern|trainee|associate|executive|coordinator|director|owner|master|technician|support|sde|dba|cto'
const LEVEL = '(?:\\s+(?:i{1,3}|iv|[1-5]|intern|trainee))?'
const MODIFIER = 'senior|sr\\.?|junior|jr\\.?|lead|principal|staff|associate|chief|graduate|trainee|assistant|software|web|front[- ]?end|back[- ]?end|full[- ]?stack|mobile|android|ios|java|javascript|python|php|react(?:\\.?js)?|angular|node(?:\\.?js)?|\\.net|cloud|devops|data|database|business|systems?|network|security|cybersecurity|cyber|site|reliability|machine|learning|ml|ai|llm|mlops|qa|quality|assurance|test|automation|product|project|program|delivery|engineering|technical|solutions?|ui/?ux|ux/?ui|ui|ux|graphic|visual|it|sap|salesforce|embedded|firmware|blockchain|game|unity|marketing|sales|hr|operations|support|scrum|research|content|platform|infrastructure|big|etl|bi|application'
const endsAsRole = new RegExp(`\\b(?:${NOUN})${LEVEL}$`, 'i')
const rolePhrase = new RegExp(`(?<![\\w.])(?:(?:${MODIFIER})\\s+)+(?:${NOUN})\\b`, 'i')
const VERB = /^(?:\w+ed|led|built|working|worked|managing|leading|reporting|report|seeking|looking|the|a|an|to|with|and|for|my|our)\b/i
const PARTICLE = /^(?:de|da|del|van|von|der|bin|al|la)$/
const HEADING = /\b(?:r[eé]sum[eé]|curriculum|vitae|cv|summary|skills?|experience|education|contact|profile|objective|address|e-?mail|phone|mobile|personal|details|about|projects?|certifications?|languages?|linkedin|github|page|university|college|institute|school|limited|ltd|pvt|inc|technologies|solutions)\b/i
const ACRONYMS = /^(?:ai|ml|qa|ui|ux|ui\/ux|ux\/ui|it|hr|bi|sre|sde|dba|php|sap|ios|llm|etl|cto|ii|iii|iv)$/i

/** Fixes text in all capitals or all lower case; mixed case such as "José da Silva" is left alone. */
const tidy = (text: string) => text.split(/\s+/).map((w) => (ACRONYMS.test(w) ? (w.toLowerCase() === 'ios' ? 'iOS' : w.toUpperCase()) : (w === w.toUpperCase() && w.length > 1) || (w === w.toLowerCase() && !PARTICLE.test(w)) ? w.toLowerCase().replace(/(^|[-'’.])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase()) : w)).join(' ')

const pieces = (line: string) => line.split(/\s*[|•·●▪,;:()\t–—]\s*|\s+-\s+|\s{3,}/).map((p) => p.trim()).filter(Boolean)

function isName(text: string) {
  const words = text.split(/\s+/)
  return words.length >= 2 && words.length <= 4 && text.length <= 40 && words.every((w) => /^\p{L}[\p{L}'’.-]*$/u.test(w)) && words.some((w) => w.replace(/\W/g, '').length > 1)
    && !HEADING.test(text) && !rolePhrase.test(text) && !endsAsRole.test(text) && !extractSkills(text).length
    // Names start with capitals; "and other things" does not.
    && words.every((w) => w[0] === w[0].toUpperCase() || PARTICLE.test(w))
}

function roleIn(line: string, inJobs: boolean): string {
  // Under Experience, a point such as "Reported to the project manager" is not a job title.
  if (inJobs && VERB.test(line.replace(/^\W+/, ''))) return ''
  const text = line.replace(/\b(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+)?(?:19|20)\d{2}\b.*$/i, '').replace(/\s+(?:at|@)\s+.*$/i, '')
  const whole = pieces(text).find((p) => { const n = p.split(/\s+/).length; return n >= 2 && n <= 5 && endsAsRole.test(p) && !VERB.test(p) && !/[.!?]\s/.test(p) })
  // A line such as "Asha Rao Senior Developer" holds more than the role, so prefer the known wording inside it.
  const known = rolePhrase.exec(text)?.[0]
  if (whole && (!known || !isName(whole.slice(0, whole.indexOf(known)).trim()))) return whole
  return known ?? ''
}

/** Best guess at the person's name and current role. Either can be empty. */
export function extractProfile(text: string, fileName = ''): Profile {
  const lines = text.split('\n').map((l) => l.replace(/^\s*#{1,6}\s+/, '').trim()).filter(Boolean) // without Markdown heading marks
  const top = lines.slice(0, 10)

  let name = ''
  for (const line of top) {
    const parts = pieces(line.replace(/^(?:full\s+)?name\s*[:-]\s*/i, ''))
    const role = rolePhrase.exec(line)
    const before = role ? line.slice(0, role.index).trim() : ''
    name = parts.find(isName) ?? (isName(before) ? before : '')
    if (name) break
  }
  if (!name) {
    const fromFile = fileName.replace(/\.\w+$/, '').replace(/[_\-.\d()]+/g, ' ').replace(/\b(?:resume|cv|updated|latest|final|new|copy)\b/gi, ' ').replace(/\s+/g, ' ').trim()
    if (isName(tidy(fromFile))) name = fromFile
  }

  // The headline first, then the first job listed, which is normally the latest one.
  const start = lines.findIndex((l) => l.length < 40 && /\b(?:experience|employment|work history)\b/i.test(l))
  const headline = start < 0 ? top : top.slice(0, start)
  let role = ''
  for (const line of headline) if ((role = roleIn(line, false))) break
  if (!role && start >= 0) for (const line of lines.slice(start + 1)) if (line.split(/\s+/).length <= 14 && (role = roleIn(line, true))) break
  return { name: tidy(name), role: tidy(role) }
}
