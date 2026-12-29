import { findSkills } from './careerService'

// Rules of thumb for spotting tools and technologies that skills.json does not know, so the match score can say what it left out.
const MAX = 12

/** Lines that talk about skills. Elsewhere, capitals are mostly company names and places. */
const CUE = /\b(experience|knowledge|proficien\w+|familiar\w*|expertise|hands[ -]on|skills?|tools?|technolog\w+|frameworks?|stack|such as|using|certifi\w+|understanding of|exposure to)\b/i
/** Pay, benefits, hiring terms and company details. */
const SKIP_LINE = /\b(salary|ctc|lpa|benefits?|insurance|equal opportunity|notice period|location|about us|who we are|our (?:client|company|mission)|apply|degree|bachelor\S*|master'?s|b\.?\s?tech|m\.?\s?tech|bca|mca|b\.?e\.?)\b/i

const COMMON = new Set(`a an and or the of in on at to for with by from as is are be we you your our this that it its if not no new
strong good excellent solid deep proven working hands experience experienced knowledge understanding familiarity familiar proficiency proficient expertise exposure ability skills skill
required requirements requirement responsibilities qualifications preferred must nice bonus plus key technical tools tool technologies technology framework frameworks stack platform platforms
design develop build create write manage lead support work collaborate ensure maintain deliver drive implement define use using own develops test deploy monitor optimize optimise review analyse analyze participate troubleshoot integrate
developer engineer engineers senior junior lead manager architect analyst consultant intern team teams role job company client clients business product project projects software web mobile data cloud digital
english hindi india bangalore bengaluru pune mumbai hyderabad chennai delhi noida gurgaon gurugram kolkata usa uk us eu remote hybrid office onsite
monday tuesday wednesday thursday friday saturday sunday january february march april may june july august september october november december
finance sales marketing operations accounting computer science engineering
hr it ui ux qa id kpi kpis okr okrs roi sla slas b2b b2c saas paas iaas sdlc stlc mvp poc pocs rfp crud etc eg ie ist est pst gmt yrs years year minimum min ceo cto cfo vp gcc mnc nda faq pdf ppt cv jd
other also both all any one two three more including include like least well high first end full time`.split(/\s+/))

const TOKEN = /[A-Za-z][A-Za-z0-9]*(?:[.+#/-][A-Za-z0-9]+)*[+#]*/g
/** LangFuse, gRPC, n8n, OWASP, Node.js: spelled in a way ordinary words are not. */
const looksTechnical = (w: string) => /[a-z][A-Z]|^[A-Z]{2,6}\d*$|[A-Za-z]\d|\.(?:js|io|ai|net)$|[+#]$/.test(w)

/** Terms in a job description that look like tools but are not in the skill list, in the order they appear. */
export function unknownTerms(text: string): string[] {
  const found = new Map<string, string>()
  const keep = (term: string) => { if (!found.has(term.toLowerCase())) found.set(term.toLowerCase(), term) }

  for (const line of text.split(/\n|(?<=[.;])\s+/)) {
    const hits = findSkills(line, 'all').flatMap((s) => s.hits)
    if (SKIP_LINE.test(line) || !(hits.length || CUE.test(line))) continue
    // Too broad to score: it could mean anything from using a chatbot to training models.
    if (/(?<![A-Za-z0-9/-])(?:AI|[Aa]rtificial [Ii]ntelligence)(?![A-Za-z0-9/-])/.test(line) && !hits.some((h) => /\bAI\b/i.test(line.slice(h.start, h.end)))) keep('AI (general)')

    let last: { term: string; end: number } | null = null
    const names: string[] = []
    const wordCount = line.match(TOKEN)?.length ?? 0
    const titled = line.match(/\b[A-Z][a-z]+/g)?.length ?? 0
    const isTitle = wordCount > 1 && titled === wordCount && !/[,:/]/.test(line)
    for (const m of line.matchAll(TOKEN)) {
      const word = m[0]
      const end = m.index + word.length
      const known = hits.some((h) => m.index < h.end && end > h.start)
      const plain = word.toLowerCase()
      if (known || /^(ai|artificial|intelligence)$/i.test(word) || COMMON.has(plain) || plain.split(/[/-]/).every((p) => COMMON.has(p))) { last = null; continue }
      const before = line.slice(0, m.index).trimEnd()
      const opens = !/[A-Za-z0-9,;:(/&]/.test(before) // the first word of a sentence has a capital anyway
      const listed = /^\s*[,/)]/.test(line.slice(end))
      const named = /^[A-Z]/.test(word) && !isTitle && (!opens || listed)
      if (!looksTechnical(word) && !named) { last = null; continue }
      // "Apache Flink" is one name, not two.
      if (last && line.slice(last.end, m.index) === ' ') { names[names.length - 1] = `${last.term} ${word}`; last = { term: `${last.term} ${word}`, end } }
      else { names.push(word); last = { term: word, end } }
    }
    names.forEach(keep)
  }
  return [...found.values()].slice(0, MAX)
}
