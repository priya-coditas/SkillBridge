import platformList from '../data/platforms.json'
import external from '../data/externalCourses.json'
import own from '../data/courses.json'
import roles from '../data/roles.json'
import skillList from '../data/skills.json'
import { gapPath } from './careerService'
import type { JdProfile } from './jdService'

export interface Option {
  id: string
  teaches: string[]
  platform: string
  title: string
  url: string | null
  level: string | null
  hours: number | null
  cost: string | null
  certificate: boolean | null
  format: string | null
  highlight: string | null
}

interface OwnCourse { id: string; title: string; level: string; hours: number; teaches: string[]; url?: string }

const options: Option[] = [
  ...(external as Option[]),
  // Our own courses show once they have a `url`. Until then they are samples, used only to put the path in order.
  ...(own as OwnCourse[]).filter((c) => c.url).map((c) => ({ id: c.id, teaches: c.teaches, platform: 'SkillBridge', title: c.title, url: c.url!, level: c.level, hours: c.hours, cost: null, certificate: null, format: null, highlight: null })),
]

export const isFree = (o: Option) => o.cost === 'Free' || o.cost === 'Free to audit'
export const isPaid = (o: Option) => o.cost !== null && !isFree(o)

export interface Platform { platform: string; price: string; monthly: number | null; yearly: number | null; currency: string | null; trial: string | null; refund: string | null; official: boolean; source: string }
export const platformOf = (o: Option) => (platformList as Platform[]).find((p) => p.platform === o.platform)

const WEEKS_PER_MONTH = 52 / 12
/** What a subscription costs by the time you finish, at a given pace. Null when price or length is unknown. */
export function costToFinish(o: Option, hoursPerWeek: number): { months: number; cost: string; yearly: boolean } | null {
  const p = platformOf(o)
  if (o.cost !== 'Subscription' || !p?.currency || o.hours === null) return null
  const months = Math.max(1, Math.ceil(o.hours / (hoursPerWeek * WEEKS_PER_MONTH)))
  const monthly = p.monthly === null ? Infinity : p.monthly * months
  const yearly = p.yearly === null ? Infinity : p.yearly * Math.ceil(months / 12)
  const amount = Math.min(monthly, yearly)
  const cost = new Intl.NumberFormat(p.currency === 'INR' ? 'en-IN' : 'en-US', { style: 'currency', currency: p.currency, maximumFractionDigits: 0 }).format(amount)
  return { months, cost, yearly: yearly < monthly }
}

/** Search pages, so every skill has somewhere to look even when no course is listed. */
export const searchLinks = (skill: string) => {
  const q = encodeURIComponent(skill)
  return [
    { name: 'YouTube', url: `https://www.youtube.com/results?search_query=${q}%20full%20course` },
    { name: 'Udemy', url: `https://www.udemy.com/courses/search/?q=${q}` },
    { name: 'Coursera', url: `https://www.coursera.org/search?query=${q}` },
    { name: 'edX', url: `https://www.edx.org/search?q=${q}` },
    { name: 'LinkedIn Learning', url: `https://www.linkedin.com/learning/search?keywords=${q}` },
    { name: 'Pluralsight', url: `https://www.pluralsight.com/browse?q=${q}` },
    { name: 'Udacity', url: `https://www.udacity.com/catalog?searchValue=${q}` },
    { name: 'Class Central', url: `https://www.classcentral.com/search?q=${q}` },
  ]
}

const levels = ['Beginner', 'Intermediate', 'Advanced']
const rank = (o: Option) => (o.level ? levels.indexOf(o.level) : levels.length)

/** Courses mainly about the skill first, then free, then easiest. */
export const optionsFor = (skill: string) =>
  options.filter((o) => o.teaches.includes(skill)).sort((a, b) =>
    Number(b.teaches[0] === skill) - Number(a.teaches[0] === skill) || Number(isFree(b)) - Number(isFree(a)) || rank(a) - rank(b))

const flat = (text: string) => text.toLowerCase().replace(/[\s/-]/g, '')
const startsWord = (text: string, word: string) => text.toLowerCase().split(/[\s/&(),-]+/).some((w) => w.startsWith(word))

/** Goals matching a search by title, or by a skill they need. Title matches come first. */
export function findRoles(query: string) {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean)
  if (!words.length) return roles
  const joined = flat(query)
  const inTitle = (title: string) => words.every((w) => startsWord(title, w)) || (joined.length > 3 && flat(title).includes(joined))
  const wanted = new Set(skillList.filter((s) => [s.name, ...s.aliases].some((term) => words.every((w) => startsWord(term, w)))).map((s) => s.id))
  const titled = roles.filter((r) => inTitle(r.title))
  return [...titled, ...roles.filter((r) => !titled.includes(r) && r.skills.some((s) => wanted.has(s)))]
}

export const goalOf = (goal: string, jd: JdProfile | null) =>
  goal === 'jd'
    ? jd && { title: 'the job you added', skills: jd.skills.map((s) => s.id) }
    : roles.find((r) => r.id === goal)

export interface Step { skills: { id: string; prerequisite: boolean }[] }

/** Skills still to learn for a goal, in the order they build on each other. */
export function roadmap(owned: string[], target: string[]): Step[] {
  const gap = target.filter((s) => !owned.includes(s))
  const seen = new Set(owned)
  const steps: Step[] = gapPath(owned, gap).stages.map((stage) => ({
    skills: stage.flatMap((s) => s.course.teaches).filter((s) => !seen.has(s) && !!seen.add(s)).map((id) => ({ id, prerequisite: !gap.includes(id) })),
  }))
  // Skills with no sample course still belong on the path: languages and basics first, the rest at the end.
  const basic = (id: string) => !!skillList.find((s) => s.id === id)?.base
  const rest = gap.filter((s) => !seen.has(s))
  const first = rest.filter(basic)
  const left = rest.filter((s) => !basic(s))
  if (first.length) steps.unshift({ skills: first.map((id) => ({ id, prerequisite: false })) })
  if (left.length) steps.push({ skills: left.map((id) => ({ id, prerequisite: false })) })
  return steps.filter((s) => s.skills.length)
}
