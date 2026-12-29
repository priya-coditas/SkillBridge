import { ExternalLink, RefreshCw } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button, Card, Chips } from '../components/ui'
import { TiltCard } from '../components/ui/motion'
import courses from '../data/trending.json'

interface Course { id: string; title: string; platform: string; url: string; topic: string; cost: string | null; date: string | null; why: string; source: string }
interface Post { id: number; title: string; url: string; description: string; published_at: string; reading_time_minutes: number; public_reactions_count: number; user: { name: string } }

const topics = [
  { value: '', label: 'All', tag: 'programming' },
  { value: 'AI', label: 'AI', tag: 'ai' },
  { value: 'Web', label: 'Web', tag: 'webdev' },
  { value: 'Data', label: 'Data', tag: 'datascience' },
  { value: 'Cloud & DevOps', label: 'Cloud & DevOps', tag: 'devops' },
  { value: 'Security', label: 'Security', tag: 'security' },
]

const month = (value: string) => new Date(`${value}-01T00:00:00`).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })
const day = (value: string) => new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
const link = 'font-semibold underline decoration-line underline-offset-4'
const NewTab = () => <ExternalLink aria-label="opens in a new tab" className="ml-1 inline size-3.5" />

function Blogs({ tag }: { tag: string }) {
  const [posts, setPosts] = useState<Post[]>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setPosts(undefined)
    setFailed(false)
    fetch(`https://dev.to/api/articles?top=7&per_page=12${tag ? `&tag=${tag}` : ''}`, { signal: controller.signal, referrerPolicy: 'no-referrer' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: Post[]) => setPosts(data.filter((p) => p.url.startsWith('https://'))))
      .catch(() => { if (!controller.signal.aborted) setFailed(true) })
    return () => controller.abort()
  }, [tag, attempt])

  if (failed) {
    return (
      <Card>
        <p className="mb-3 text-sm">Could not load blogs. Check your connection and try again.</p>
        <Button variant="ghost" onClick={() => setAttempt(attempt + 1)}><RefreshCw className="size-4" />Try again</Button>
      </Card>
    )
  }
  if (!posts) return <p role="status" className="text-sm text-muted">Loading blogs…</p>
  if (!posts.length) return <p className="text-sm text-muted">No blogs for this topic this week.</p>
  return (
    <ul className="grid gap-3 md:grid-cols-2">
      {posts.map((p, i) => (
        <TiltCard key={p.id} index={i} className="flex flex-col gap-2 p-4 text-sm">
          <h4><a href={p.url} target="_blank" rel="noreferrer" className={link}>{p.title}<NewTab /></a></h4>
          <p className="line-clamp-3 text-muted">{p.description}</p>
          <p className="mt-auto text-xs text-muted">{p.user.name} · {day(p.published_at)} · {p.reading_time_minutes} min read · {p.public_reactions_count} reactions</p>
        </TiltCard>
      ))}
    </ul>
  )
}

export default function Trending() {
  const [kind, setKind] = useState<'courses' | 'blogs'>('courses')
  const [topic, setTopic] = useState('')
  const shown = (courses as Course[]).filter((c) => !topic || c.topic === topic).sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))

  return (
    <>
      <div>
        <h2 className="text-2xl font-bold">Trending</h2>
        <p className="text-sm text-muted">New and popular courses, and this week's most popular tech blogs.</p>
      </div>
      <Chips label="Show" value={kind} onChange={setKind} options={[{ value: 'courses', label: 'Courses' }, { value: 'blogs', label: 'Blogs' }]} />
      <Chips label="Topic" value={topic} onChange={setTopic} options={topics} />
      {kind === 'blogs' ? (
        <>
          <p className="text-xs text-muted">Live from DEV Community (dev.to), top posts of the past 7 days. Written by community members and not reviewed by SkillBridge.</p>
          <Blogs tag={topics.find((t) => t.value === topic)!.tag} />
        </>
      ) : (
        <>
          <p className="text-xs text-muted">A hand-checked list as of 28 December 2026. It does not update itself.</p>
          {!shown.length && <p className="text-sm text-muted">No courses listed for this topic.</p>}
          <ul className="grid gap-3 md:grid-cols-2">
            {shown.map((c, i) => (
              <TiltCard key={c.id} index={i} className="flex flex-col gap-2 p-4 text-sm">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-accent">{c.platform} · {c.topic}</span>
                  {c.cost && <span className="rounded-full border border-line px-2 py-0.5 text-muted">{c.cost}</span>}
                </div>
                <h4><a href={c.url} target="_blank" rel="noreferrer" className={link}>{c.title}<NewTab /></a></h4>
                <p className="text-muted">{c.why}</p>
                <p className="mt-auto text-xs text-muted">{c.date && `${month(c.date)} · `}<a href={c.source} target="_blank" rel="noreferrer" className="underline">Source<NewTab /></a></p>
              </TiltCard>
            ))}
          </ul>
        </>
      )}
    </>
  )
}
