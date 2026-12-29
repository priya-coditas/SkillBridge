import courses from '../data/courses.json'
import skills from '../data/skills.json'
import { discounted, type Reading, type Span } from './negation'

export interface FoundSkill { id: string; evidence: string }
export type Course = (typeof courses)[number]

export const skillName = (id: string) => skills.find((s) => s.id === id)?.name ?? id
const list = (ids: string[]) => ids.map(skillName).join(', ')

interface Skill {
  id: string
  aliases: string[]
  caseSensitive?: boolean
  exact?: string[] // matched with these capitals only, such as "REST"
  listed?: string[] // everyday words, such as "Go": counted only where they read as a technology
  except?: string[] // longer phrases that mean something else, such as "GitHub Copilot" for Git
}

// Whole terms only, so "Java" does not match "JavaScript" and "C++" stays intact. Longest first.
const anyOf = (terms: string[]) => [...terms].sort((a, b) => b.length - a.length).map((a) => a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+')).join('|')
const whole = (terms: string[], flags: string) => new RegExp(`(?<![A-Za-z0-9])(?:${anyOf(terms)})(?![A-Za-z0-9+#])`, flags)

/** In a list ("Java, Go"), after a word such as "with", or before one such as "developer". Never "Go-to-market" or "Go beyond". */
const asTechnology = (terms: string[]) => {
  const term = `(?<![A-Za-z0-9-])(?:${anyOf(terms)})(?![A-Za-z0-9+#-]|/No\\b|\\s+(?:[Tt]o|[Ll]ive|[Aa]bove|[Bb]eyond)\\b)`
  const before = '(?<=[,/|(:•]\\s*|\\b(?:in|with|using|of|like|as)\\s+|\\b[A-Z][\\w+#.]*\\s+(?:and|or|&)\\s+)'
  const after = '(?=\\s*[,/|)]|\\s+(?:and|or|&)\\s+[A-Z]|\\s+(?:developers?|engineers?|programming|language|services|microservices|jobs|clusters?)\\b)'
  return new RegExp(`${before}${term}|${term}${after}`, 'g')
}

const matchers = (skills as Skill[]).map((s) => ({
  id: s.id,
  find: [whole(s.aliases, s.caseSensitive ? 'g' : 'gi'), ...(s.exact ? [whole(s.exact, 'g')] : []), ...(s.listed ? [asTechnology(s.listed)] : [])],
  except: s.except && whole(s.except, 'gi'),
}))

const spans = (text: string, pattern: RegExp): Span[] => [...text.matchAll(pattern)].map((m) => ({ start: m.index, end: m.index + m[0].length }))

/** Every place the text names each skill, in order and without overlaps within a skill. Skills it rules out are left out (see negation.ts). */
export function findSkills(text: string, reading: Reading = 'resume'): { id: string; hits: Span[] }[] {
  const named = matchers.flatMap(({ id, find, except }) => {
    const barred = except ? spans(text, except) : []
    const hits: Span[] = []
    for (const hit of find.flatMap((p) => spans(text, p)).sort((a, b) => a.start - b.start || b.end - a.end)) {
      if (hit.start >= (hits.at(-1)?.end ?? 0) && !barred.some((b) => hit.start < b.end && hit.end > b.start)) hits.push(hit)
    }
    return hits.length ? [{ id, hits }] : []
  })
  const out = discounted(text, named.flatMap((s) => s.hits).sort((a, b) => a.start - b.start || b.end - a.end), reading)
  return out.size ? named.map((s) => ({ ...s, hits: s.hits.filter((h) => !out.has(h.start)) })).filter((s) => s.hits.length) : named
}

export interface TextPart { text: string; skill?: string }

/** Splits text into plain parts and parts that name a skill, for highlighting. */
export function markSkills(text: string, reading?: Reading): TextPart[] {
  const hits = findSkills(text, reading)
    .flatMap(({ id, hits }) => hits.map((h) => ({ id, ...h })))
    .sort((a, b) => a.start - b.start || b.end - a.end)
  const parts: TextPart[] = []
  let at = 0
  for (const hit of hits) {
    if (hit.start < at) continue // overlaps a longer term, such as "Git" in "GitHub Actions"
    if (hit.start > at) parts.push({ text: text.slice(at, hit.start) })
    parts.push({ text: text.slice(hit.start, hit.end), skill: hit.id })
    at = hit.end
  }
  if (at < text.length) parts.push({ text: text.slice(at) })
  return parts
}

/** Keyword matching against the skill list. A model-backed version can replace this behind your own backend. */
export function extractSkills(text: string, reading?: Reading): FoundSkill[] {
  return findSkills(text, reading).map(({ id, hits: [first] }) => ({ id, evidence: text.slice(Math.max(0, first.start - 30), first.end + 30).replace(/\s+/g, ' ').trim() }))
}

export interface PathStep { course: Course; reason: string }
export interface LearningPath { stages: PathStep[][]; uncovered: string[] }

const rank = (c: Course) => ['Beginner', 'Intermediate', 'Advanced'].indexOf(c.level)
const ready = (c: Course, have: Set<string>) => !c.related.length || c.related.some((s) => have.has(s))

// One you can start now first, then lowest level, then the one covering most of what is missing,
// then the one that adds least beyond it: with Node.js, an API course should not bring in Django.
function best(skill: string, have: Set<string>, gap: string[], skip: Set<string>): Course | undefined {
  const covers = (c: Course) => c.teaches.filter((s) => gap.includes(s)).length
  const strays = (c: Course) => c.teaches.filter((s) => !gap.includes(s) && !have.has(s)).length
  return courses
    .filter((c) => c.teaches.includes(skill) && !skip.has(c.id))
    .sort((a, b) => Number(ready(b, have)) - Number(ready(a, have)) || rank(a) - rank(b) || covers(b) - covers(a) || strays(a) - strays(b) || a.hours - b.hours)[0]
}

/** Picks courses for a role: one per missing skill, plus any prerequisite course needed to start it. */
function coursesForRole(owned: string[], gap: string[]): Course[] {
  const picked: Course[] = []
  const have = new Set(owned)
  const take = (course: Course) => {
    picked.push(course)
    course.teaches.forEach((s) => have.add(s))
  }
  const addPrerequisite = (course: Course, visiting: Set<string>) => {
    if (!ready(course, have)) {
      const need = course.related.find((s) => gap.includes(s)) ?? course.related[0]
      const before = best(need, have, gap, visiting)
      if (before) addPrerequisite(before, new Set([...visiting, before.id]))
    }
    if (!picked.includes(course)) take(course)
  }
  let missing = [...gap]
  while (missing.length) {
    // Anything that can be started now goes first, so it can unlock the rest.
    const open = missing.map((s) => best(s, have, gap, new Set())).find((c) => c && ready(c, have))
    if (open) take(open)
    else {
      const blocked = best(missing[0], have, gap, new Set())
      if (blocked) addPrerequisite(blocked, new Set([blocked.id]))
      else have.add(missing[0]) // nothing teaches it; reported as uncovered
    }
    missing = missing.filter((s) => !have.has(s))
  }
  return picked
}

/** Orders courses into steps: easier first, and never before a course that teaches what it builds on. */
/** Courses for a list of missing skills, in the order to take them. */
export function gapPath(owned: string[], gap: string[]): LearningPath {
  return order(owned, gap, coursesForRole(owned, gap), 'this job')
}

function order(owned: string[], gap: string[], chosen: Course[], target: string): LearningPath {
  const step = new Map<string, number>()
  const visit = (course: Course, seen: Set<string>): number => {
    const known = step.get(course.id)
    if (known !== undefined) return known
    const before = chosen.filter((o) => o !== course && !seen.has(o.id) && rank(o) <= rank(course) && o.teaches.some((s) => course.related.includes(s) && !owned.includes(s)))
    const value = Math.max(rank(course), ...before.map((o) => visit(o, new Set([...seen, course.id])) + 1))
    step.set(course.id, value)
    return value
  }
  chosen.forEach((c) => visit(c, new Set()))
  const levels = [...new Set(step.values())].sort((a, b) => a - b)
  const stages = levels.map((level) =>
    chosen.filter((c) => step.get(c.id) === level).map((course) => {
      const fills = course.teaches.filter((s) => gap.includes(s))
      const builds = course.related.filter((s) => owned.includes(s))
      const later = course.related.filter((s) => !owned.includes(s) && chosen.some((o) => o !== course && o.teaches.includes(s) && step.get(o.id)! < level))
      const reason = [
        fills.length ? `Adds ${list(fills)} for ${target}.` : target ? 'Prerequisite for a later step.' : '',
        builds.length ? `Builds on your ${list(builds)}.` : '',
        later.length ? `Follows on from ${list(later)} in an earlier step.` : '',
        !target && course.teaches.some((s) => owned.includes(s)) ? 'Takes an existing skill further.' : '',
      ].filter(Boolean).join(' ')
      return { course, reason: reason || 'A starting point for this goal.' }
    }),
  )
  const uncovered = gap.filter((s) => !chosen.some((c) => c.teaches.includes(s)))
  return { stages, uncovered }
}
