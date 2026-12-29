import { ArrowLeft, Route } from 'lucide-react'
import { useState } from 'react'
import { skillName } from '../services/careerService'
import { isFree, isPaid, optionsFor } from '../services/pathService'
import { useCareerStore } from '../store/useCareerStore'
import CourseOptions from './CourseOptions'
import { Card, Chips, LinkButton, PageTitle } from './ui'

/** Courses for one skill, with nothing else from the path. */
export default function SkillCourses({ skill }: { skill: string }) {
  const { picks, pick } = useCareerStore()
  const [cost, setCost] = useState<'all' | 'free' | 'paid'>('all')
  const options = optionsFor(skill).filter((o) => cost === 'all' || (cost === 'free' ? isFree(o) : isPaid(o)))
  const name = skillName(skill)

  return (
    <>
      <PageTitle title={`${name} courses`}>Only courses for {name}. Your choice is saved to your learning path.</PageTitle>
      <div className="flex flex-wrap gap-3">
        <LinkButton variant="ghost" href="#prove"><ArrowLeft className="size-4" />Back to Prove It</LinkButton>
        <LinkButton variant="ghost" href="#path"><Route className="size-4" />See my full learning path</LinkButton>
      </div>
      <Chips label="Cost" value={cost} onChange={setCost} options={[{ value: 'all', label: 'All courses' }, { value: 'free', label: 'Free' }, { value: 'paid', label: 'Paid' }]} />

      <Card title={`Learn ${name}`}>
        <CourseOptions skill={name} filtered={cost !== 'all'} options={options} chosen={picks[skill]} onPick={(id) => pick(skill, id)} />
      </Card>
      <p className="text-xs text-muted">Course details were taken from each platform's pages and can change. Check cost and content on the platform before you enrol.</p>
    </>
  )
}
