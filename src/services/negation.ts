// Rules of thumb for skills a text names only to rule them out ("no Java needed") or to wish for ("want to learn Rust").
export interface Span { start: number; end: number }
/** How to read a text. In a resume a wish to learn is not a skill; in a job description it is still something the job wants. `all` keeps every mention. */
export type Reading = 'resume' | 'job' | 'all'

const s = '\\s+'
const NOT = "(?:\\s+not|n['’]t)"
const ABOUT = `(?:(?:any|prior|previous|real|hands[ -]on|professional|commercial|formal|direct|much|experience|knowledge|background|exposure|expertise|skills?|with|in|of|to|on|using|know|use|working)${s})*`
// Each must run right up to the skill, so "No degree needed, but Python is" leaves Python alone.
const RULED_OUT = new RegExp(`(?:${[
  `\\b(?:no|without|zero|lack(?:s|ing)?)${s}`,
  `\\b(?:(?:do|does|did|have|has|had|will|would)${NOT}|never|cannot|can['’]t)${s}(?:(?:yet|currently|really|ever|actually|personally)${s})*(?:used?|using|need|require|know|learn(?:ed|t)|touch(?:ed)?|tried|work(?:ed)?|have|support)${s}`,
  `(?:\\bnot|n['’]t)${s}(?:yet${s})?(?:familiar|experienced|proficient|comfortable|skilled|using)${s}`,
].join('|')})${ABOUT}$`, 'i')
const RULED_OUT_AFTER = new RegExp(`^(?:${s}(?:experience|knowledge|skills?))?(?:${s}(?:is|are))?${NOT}${s}(?:required|needed|necessary|used)\\b`, 'i')
// "Want to learn more about React" suggests they know some, so "more" is left out on purpose.
const WISH = new RegExp(`\\b(?:want(?:ing)?|wish(?:ing)?|hop(?:e|ing)|plan(?:ning)?|eager|keen|looking|aim(?:ing)?|would like|interested|aspir(?:e|ing))${s}(?:to${s}learn|in${s}learning|on${s}learning)${s}(?:(?:about|how|to|use)${s})*$`, 'i')
// "No Docker experience required, but it is a plus": the job does want it.
const WANTED_ANYWAY = /^[^.;\n]*\bbut\b[^.;\n]*\b(?:plus|bonus|preferred|desirable|helpful|nice|good)\b/i

/** Which of these mentions do not count. Expects them in order. */
export function discounted(text: string, hits: Span[], reading: Reading): Set<number> {
  const out = new Set<number>()
  if (reading === 'all') return out
  for (const { start, end } of hits) {
    const before = text.slice(Math.max(0, start - 120), start)
    const after = text.slice(end, end + 120)
    if (((RULED_OUT.test(before) || RULED_OUT_AFTER.test(after)) && !WANTED_ANYWAY.test(after)) || (reading === 'resume' && WISH.test(before))) out.add(start)
  }
  if (!out.size) return out
  // The rest of a list goes the same way: "no PHP, Ruby or Perl". Commas alone are not enough: "No PHP, Python is our main language".
  hits.forEach((first, i) => {
    if (!out.has(first.start)) return
    let end = first.end
    const waiting: number[] = []
    for (const next of hits.slice(i + 1)) {
      if (next.start < end) continue
      const between = text.slice(end, next.start)
      if (!/^\s*(?:,|\/|,?\s*\b(?:or|nor|and)\b)\s*$/i.test(between)) break
      waiting.push(next.start)
      if (/\/|or|and/i.test(between)) waiting.splice(0).forEach((at) => out.add(at))
      end = next.end
    }
  })
  return out
}
