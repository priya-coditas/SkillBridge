import rules from '../data/evidence.json'
import { skillName } from './careerService'

// Checks a public GitHub repository from the browser. It shows that you can edit the repository and that the skill is
// used in it. It cannot show who wrote each line, so the wording in the app must not claim that.
export interface Verified { at: string; repo: string; evidence: string }
export interface RepoCheck { id: 'public' | 'yours' | 'history' | 'skill'; label: string; passed: boolean; tip: string }
export interface RepoResult { checks: RepoCheck[]; verified: Verified | null }

interface Rule { languages?: string[]; files?: string[]; packages?: string[] }
const ruleFor = (skill: string) => (rules as Record<string, Rule>)[skill]
/** Skills such as leadership leave no trace in code, so they cannot be checked this way. */
export const canCheck = (skill: string) => !!ruleFor(skill)

const MIN_COMMITS = 5
const MIN_DAYS = 2
const MIN_SHARE = 0.05 // of the code, so one stray file does not count as knowing a language
const MAX_MANIFESTS = 6

export const newCode = () => `skillbridge-${[...crypto.getRandomValues(new Uint8Array(5))].map((b) => b.toString(16).padStart(2, '0')).join('')}`

/** "owner/name" from a GitHub address, or null for anything else. */
export function repoOf(address: string): string | null {
  try {
    const url = new URL(address)
    const [owner, name] = url.pathname.split('/').filter(Boolean)
    const repo = name?.replace(/\.git$/, '')
    return /^(www\.)?github\.com$/i.test(url.hostname) && /^[\w-]+$/.test(owner ?? '') && /^[\w.-]+$/.test(repo ?? '') && !/^\.+$/.test(repo) ? `${owner}/${repo}` : null
  } catch {
    return null
  }
}
export const sameRepo = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

/** A problem with the check itself, not with the project. The earlier result is kept. */
export class CheckError extends Error {}

async function get(url: string, signal: AbortSignal, accept = 'application/vnd.github+json'): Promise<Response | null> {
  let res: Response
  try {
    res = await fetch(url, { signal, cache: 'no-store', referrerPolicy: 'no-referrer', headers: { Accept: accept } })
  } catch (e) {
    if (signal.aborted) throw e
    throw new CheckError('Could not reach GitHub. Check your connection and try again.')
  }
  if (res.ok) return res
  if (res.status === 404 || res.status === 409) return null // not there, or an empty repository
  if (res.status === 429 || (res.status === 403 && res.headers.get('x-ratelimit-remaining') === '0')) throw new CheckError('GitHub allows a limited number of checks an hour, and this connection has used them. Try again later.')
  throw new CheckError(`GitHub could not answer (error ${res.status}). Try again later.`)
}

const MANIFEST = /(^|\/)(package\.json|requirements[^/]*\.txt|pyproject\.toml|Pipfile|environment\.ya?ml|go\.mod|pom\.xml|build\.gradle(\.kts)?|composer\.json|Gemfile|Cargo\.toml|pubspec\.yaml|[^/]+\.csproj)$/
const VENDORED = /(^|\/)(node_modules|vendor|dist|build|third_party|\.venv|venv|site-packages)\//

/** The part of a manifest that lists packages, so a project merely named "react" does not count. */
function packageText(path: string, text: string): string {
  if (!/(package|composer)\.json$/.test(path)) return text.replace(/^\s*(#|\/\/).*$/gm, '').replace(/^\s*(name|description|keywords)\s*[=:].*$/gm, '')
  try {
    const json = JSON.parse(text)
    return ['dependencies', 'devDependencies', 'peerDependencies', 'require', 'require-dev'].flatMap((k) => Object.keys(json[k] ?? {})).join('\n')
  } catch {
    return ''
  }
}

const named = (name: string) => new RegExp(`(?<![\\w@/.-])${name.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[\\w./-]*')}(?![\\w/-])`, 'i')

/** Where the skill shows in the code, in words, or null. */
export function evidenceFor(skill: string, languages: Record<string, number>, paths: string[], manifests: { path: string; text: string }[]): string | null {
  const rule = ruleFor(skill)
  if (!rule) return null
  const total = Object.values(languages).reduce((a, b) => a + b, 0)
  const language = rule.languages?.find((l) => total > 0 && (languages[l] ?? 0) / total >= MIN_SHARE)
  if (language) return `${Math.round((languages[language] / total) * 100)}% of the code is ${language}`
  for (const { path, text } of manifests) {
    const list = packageText(path, text)
    const hit = rule.packages?.find((p) => named(p).test(list))
    if (hit) return `${path} uses ${hit.replace(/[-/]?\*$/, '')}`
  }
  const file = rule.files && paths.find((p) => rule.files!.some((f) => new RegExp(f).test(p)))
  return file ? `It contains ${file}` : null
}

/** `known`: this repository already passed the ownership check for another skill, so the code may be gone from it. */
export async function checkRepo(repo: string, skill: string, code: string, known: boolean, signal: AbortSignal): Promise<RepoResult> {
  const api = `https://api.github.com/repos/${repo}`
  const check = (id: RepoCheck['id'], label: string, passed: boolean, tip: string): RepoCheck => ({ id, label, passed, tip })

  const found = await get(api, signal)
  if (!found) return { checks: [check('public', 'Public project', false, 'GitHub shows no public project at this address. Check the link, or make the project public.')], verified: null }
  const info = await found.json() as { full_name: string; fork: boolean; default_branch: string; description: string | null }
  if (info.fork) return { checks: [check('public', 'Public project, not a fork', false, 'This is a copy of someone else’s project. Link one you started.')], verified: null }

  const [readme, languages, commits, tree] = await Promise.all([
    known ? '' : get(`${api}/readme`, signal, 'application/vnd.github.raw+json').then((r) => r?.text() ?? ''),
    get(`${api}/languages`, signal).then(async (r) => (r ? await r.json() : {}) as Record<string, number>),
    get(`${api}/commits?per_page=100`, signal).then(async (r) => (r ? await r.json() : []) as { commit: { author: { date: string } | null } }[]),
    get(`${api}/git/trees/${encodeURIComponent(info.default_branch)}?recursive=1`, signal).then(async (r) => (r ? await r.json() : { tree: [] }) as { tree: { path: string; type: string }[] }),
  ])
  const paths = tree.tree.filter((f) => f.type === 'blob' && !VENDORED.test(f.path)).map((f) => f.path)
  const wanted = ruleFor(skill)?.packages ? paths.filter((p) => MANIFEST.test(p)).sort((a, b) => a.split('/').length - b.split('/').length).slice(0, MAX_MANIFESTS) : []
  const manifests = await Promise.all(wanted.map(async (path) => {
    const res = await get(`https://raw.githubusercontent.com/${info.full_name}/${encodeURIComponent(info.default_branch)}/${path.split('/').map(encodeURIComponent).join('/')}`, signal, '*/*')
    return { path, text: (await res?.text()) ?? '' }
  }))

  const days = new Set(commits.map((c) => c.commit.author?.date.slice(0, 10)).filter(Boolean)).size
  const yours = known || `${readme}\n${info.description ?? ''}`.includes(code)
  const evidence = evidenceFor(skill, languages, paths, manifests)
  const checks = [
    check('public', 'Public project, not a fork', true, ''),
    check('yours', 'You can edit it', yours, 'Your code is not in the README or description yet. GitHub can take a minute to show a change.'),
    check('history', 'Built over time', commits.length >= MIN_COMMITS && days >= MIN_DAYS, `Needs at least ${MIN_COMMITS} commits on ${MIN_DAYS} different days. Found ${commits.length} on ${days}.`),
    check('skill', evidence ? `Uses ${skillName(skill)}: ${evidence}` : `Uses ${skillName(skill)}`, !!evidence, `No sign of ${skillName(skill)} in its languages, packages or files. A mention in the README does not count.`),
  ]
  return { checks, verified: checks.every((c) => c.passed) ? { at: new Date().toISOString(), repo: info.full_name, evidence: evidence! } : null }
}
