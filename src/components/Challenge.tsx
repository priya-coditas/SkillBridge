import { useState } from 'react'
import { skillName } from '../services/careerService'
import { challengeFor, DIFFICULTIES, passMark, type Difficulty } from '../services/challengeService'
import { useCareerStore } from '../store/useCareerStore'
import { Button, Chips, LinkButton } from './ui'
import { Modal } from './ui/Modal'

const LABELS: Record<Difficulty, string> = { easy: 'Easy', medium: 'Medium', difficult: 'Difficult' }
const STYLES: Record<Difficulty, string> = { easy: 'border-good text-good', medium: 'border-warn text-warn', difficult: 'border-bad text-bad' }

/** Ten questions about one skill. Passing all levels together marks it as Tested; a single level is practice. */
export default function Challenge({ skill, onClose }: { skill: string; onClose: () => void }) {
  const passTest = useCareerStore((s) => s.passTest)
  const [level, setLevel] = useState<Difficulty | 'all'>('all')
  const [questions, setQuestions] = useState(() => challengeFor(skill))
  const [answers, setAnswers] = useState<Record<number, string>>({})
  const [checked, setChecked] = useState(false)
  const [round, setRound] = useState(0) // a new round scrolls the list back to the top
  const full = level === 'all'
  const need = passMark(questions.length)
  const right = questions.filter((q, i) => answers[i] === q.answer).length
  const passed = checked && right >= need
  const check = () => { setChecked(true); if (full && right >= need) passTest(skill) }
  const start = (next: Difficulty | 'all') => { setLevel(next); setQuestions(challengeFor(skill, next === 'all' ? undefined : next)); setAnswers({}); setChecked(false); setRound(round + 1) }

  // The right answers are shown only after a pass, so a retry is still a real test.
  const optionStyle = (picked: boolean, correct: boolean) =>
    passed && correct ? 'border-good bg-good/10' : passed && picked ? 'border-bad bg-bad/10' : picked ? 'border-accent bg-accent/10' : checked ? 'border-line' : 'border-line hover:border-accent'

  return (
    <Modal wide title={`${skillName(skill)} challenge`} onClose={onClose}>
      <div className="mb-4 space-y-2">
        <Chips label="Difficulty" value={level} onChange={(next) => { if (next !== level) start(next) }}
          options={[{ value: 'all', label: 'All levels' }, ...DIFFICULTIES.map((d) => ({ value: d, label: LABELS[d] }))]} />
        <p className="text-sm text-muted">{questions.length} questions. {full ? `Get ${need} right to mark this skill as Tested. This is a quick self-check, not a certificate.` : `Get ${need} right to pass. This is practice: take All levels to mark the skill as Tested.`}</p>
      </div>
      <div key={round} className="min-h-0 flex-1 overflow-y-auto pr-1">
        <ol className="space-y-5">
          {questions.map((q, i) => (
            <li key={q.text}>
              <fieldset disabled={checked}>
                <legend className="mb-2 text-sm font-semibold">{i + 1}. {q.text} <span className={`ml-1 inline-block rounded-full border px-2 text-xs ${STYLES[q.difficulty]}`}>{LABELS[q.difficulty]}</span></legend>
                <div className="space-y-2">
                  {q.options.map((o) => (
                    <label key={o} className={`flex cursor-pointer gap-3 rounded-xl border p-3 text-sm transition-colors ${optionStyle(answers[i] === o, o === q.answer)}`}>
                      <input type="radio" name={`q${i}`} checked={answers[i] === o} onChange={() => setAnswers({ ...answers, [i]: o })} className="mt-0.5 size-4 shrink-0 accent-(--accent)" />
                      <span>{o}{passed && o === q.answer && answers[i] !== o && <strong className="ml-2 text-good">Right answer</strong>}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              {passed && <p className="mt-2 text-sm text-muted">{q.why}</p>}
            </li>
          ))}
        </ol>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-end gap-3 border-t border-line pt-4">
        <p role="status" className={`mr-auto text-sm font-semibold ${passed ? 'text-good' : checked ? 'text-warn' : 'text-muted'}`}>
          {!checked ? `${Object.keys(answers).length} of ${questions.length} answered`
            : passed ? `Passed with ${right} of ${questions.length}. ${full ? `${skillName(skill)} is now Tested.` : 'Try another level next.'}`
            : `${right} of ${questions.length} right, and you need ${need}. Review the topic, then try again.`}
        </p>
        {!checked ? <Button disabled={Object.keys(answers).length < questions.length} onClick={check}>Check answers</Button>
          : <><LinkButton variant="ghost" href={`/path/${skill}`}>See {skillName(skill)} courses</LinkButton>{passed ? <Button onClick={onClose}>Done</Button> : <Button onClick={() => start(level)}>Try again</Button>}</>}
      </div>
    </Modal>
  )
}
