import { AnimatePresence, motion } from 'framer-motion'
import { Check, ExternalLink, Search } from 'lucide-react'
import { useState } from 'react'
import { costToFinish, isFree, isPaid, platformOf, searchLinks, type Option } from '../services/pathService'
import { Button, Chips, Slider } from './ui'

const hours = (o: Option) => (o.hours === null ? 'Not stated' : `${o.hours} h`)
const certificate = (o: Option) => (o.certificate === null ? 'Not stated' : o.certificate ? 'Yes' : 'No')

function Title({ option }: { option: Option }) {
  return option.url
    ? <a href={option.url} target="_blank" rel="noreferrer" className="font-semibold underline decoration-line underline-offset-4 hover:decoration-accent">{option.title}<ExternalLink aria-label="opens in a new tab" className="ml-1 inline size-3.5" /></a>
    : <span className="font-semibold">{option.title}</span>
}

function Pick({ picked, onPick, title }: { picked: boolean; onPick: () => void; title: string }) {
  return (
    <Button variant={picked ? 'primary' : 'ghost'} aria-pressed={picked} aria-label={`${picked ? 'Chosen' : 'Choose'}: ${title}`} onClick={onPick}>
      {picked && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }}><Check className="size-4" /></motion.span>}{picked ? 'Chosen' : 'Choose'}
    </Button>
  )
}

type Row = [string, (o: Option) => string]
const allRows: Row[] = [
  ['Platform', (o) => o.platform],
  ['Level', (o) => o.level ?? 'Not stated'],
  ['Duration', hours],
  ['Cost', (o) => o.cost ?? 'Not stated'],
  ['Certificate', certificate],
  ['Format', (o) => o.format ?? 'Not stated'],
  ['About', (o) => o.highlight ?? '–'],
]
const paidRows = (pace: number): Row[] => [
  ['Platform', (o) => o.platform],
  ['You pay', (o) => (o.cost === 'Subscription' ? 'Subscription' : 'Once, for this course')],
  ['Price', (o) => { const p = platformOf(o); return p ? `${p.price}${p.official ? '' : ' (reported by other sites)'}` : 'Not stated' }],
  ['Cost to finish', (o) => {
    if (o.cost !== 'Subscription') return 'The course price, paid once'
    const c = costToFinish(o, pace)
    return c ? `About ${c.cost} · ${c.months} ${c.months === 1 ? 'month' : 'months'}${c.yearly ? ', on a yearly plan' : ''}` : 'Cannot estimate: length not stated'
  }],
  ['Free trial', (o) => platformOf(o)?.trial ?? 'Not stated'],
  ['Refund', (o) => platformOf(o)?.refund ?? 'Not stated'],
  ['Duration', hours],
  ['Certificate', certificate],
  ['Level', (o) => o.level ?? 'Not stated'],
  ['About', (o) => o.highlight ?? '–'],
]

function Table({ options, rows, label, chosen, onPick }: { options: Option[]; rows: Row[]; label: string; chosen?: string; onPick: (id: string) => void }) {
  const tint = (o: Option) => (o.id === chosen ? 'bg-accent/10' : '')
  return (
    <div className="overflow-x-auto rounded-xl border border-line" tabIndex={0} role="region" aria-label={label}>
      <table className="w-full min-w-max text-left text-sm">
        <thead>
          <tr>
            <th className="sticky left-0 z-10 bg-surface p-3"><span className="sr-only">Detail</span></th>
            {options.map((o) => <th key={o.id} scope="col" className={`w-52 max-w-52 whitespace-normal p-3 align-top ${tint(o)}`}><Title option={o} /></th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, value]) => (
            <tr key={name} className="border-t border-line align-top transition-colors hover:bg-raised">
              <th scope="row" className="sticky left-0 z-10 max-w-28 bg-surface p-3 text-xs font-semibold uppercase text-muted">{name}</th>
              {options.map((o) => <td key={o.id} className={`max-w-52 whitespace-normal p-3 ${tint(o)} ${name === 'Cost to finish' ? 'font-semibold' : ''}`}>{value(o)}</td>)}
            </tr>
          ))}
          <tr className="border-t border-line">
            <th className="sticky left-0 z-10 bg-surface p-3"><span className="sr-only">Choose</span></th>
            {options.map((o) => <td key={o.id} className={`p-3 ${tint(o)}`}><Pick picked={o.id === chosen} onPick={() => onPick(o.id)} title={o.title} /></td>)}
          </tr>
        </tbody>
      </table>
    </div>
  )
}

/** The courses for one skill as cards, side by side, or with paid courses compared on price. */
export default function CourseOptions({ skill, filtered, options, chosen, onPick }: { skill: string; filtered: boolean; options: Option[]; chosen?: string; onPick: (id: string) => void }) {
  const [picked, setView] = useState<'cards' | 'table' | 'paid'>('cards')
  const [pace, setPace] = useState(5)
  const paid = options.filter(isPaid)
  const view = picked === 'paid' && !paid.length ? 'cards' : picked
  const views = [
    { value: 'cards' as const, label: 'Cards' },
    { value: 'table' as const, label: 'Compare all' },
    ...(paid.length ? [{ value: 'paid' as const, label: `Compare paid (${paid.length})` }] : []),
  ]
  return (
    <div className="space-y-3">
      {!options.length ? <p className="text-sm text-warn">{filtered ? 'No course matches this filter. Try another filter, or search below.' : 'We have not listed a course for this skill yet. Search for one below.'}</p> : (
        <>
          <Chips label="View" value={view} onChange={setView} options={views} />
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={view} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} className="space-y-3">
              {view === 'cards' && (
                <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {options.map((o, i) => (
                    <motion.li key={o.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 8) * 0.04 } }} whileHover={{ y: -4 }}
                      className={`flex flex-col gap-2 rounded-xl border bg-raised p-4 text-sm transition-[border-color,box-shadow] hover:border-accent hover:shadow-lg hover:shadow-accent/10 ${o.id === chosen ? 'border-accent' : 'border-line'}`}>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-accent">{o.platform}</span>
                        {o.cost && <span className={`rounded-full border px-2 py-0.5 ${isFree(o) ? 'border-good text-good' : 'border-line text-muted'}`}>{o.cost}</span>}
                      </div>
                      <h5><Title option={o} /></h5>
                      <p className="text-xs text-muted">{o.level ?? 'Level not stated'} · {o.hours === null ? 'duration not stated' : `${o.hours} h`}{o.certificate ? ' · certificate' : ''}</p>
                      {o.highlight && <p className="text-muted">{o.highlight}</p>}
                      <div className="mt-auto pt-1"><Pick picked={o.id === chosen} onPick={() => onPick(o.id)} title={o.title} /></div>
                    </motion.li>
                  ))}
                </ul>
              )}
              {view === 'table' && <Table label="Course comparison" options={options} rows={allRows} chosen={chosen} onPick={onPick} />}
              {view === 'paid' && (
                <>
                  <div className="max-w-sm"><Slider label="Hours you can study each week" value={pace} min={1} max={20} onChange={setPace} /></div>
                  <Table label="Paid course comparison" options={paid} rows={paidRows(pace)} chosen={chosen} onPick={onPick} />
                  <p className="text-xs text-muted">Prices checked on 29 December 2026. They differ by country and change often. “Cost to finish” uses the cheaper of the monthly and yearly plans we have a price for, at your weekly pace. A subscription also covers the platform's other included courses.</p>
                </>
              )}
            </motion.div>
          </AnimatePresence>
        </>
      )}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="inline-flex items-center gap-1 text-muted"><Search className="size-3.5" />Search {skill} on</span>
        {searchLinks(skill).map((s) => <a key={s.name} href={s.url} target="_blank" rel="noreferrer" className="press rounded-full border border-line px-2.5 py-1 hover:border-accent hover:text-accent">{s.name}<span className="sr-only"> (opens in a new tab)</span></a>)}
      </div>
    </div>
  )
}
