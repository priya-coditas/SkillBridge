import { useState } from 'react'
import JdAnalytics from '../components/JdAnalytics'
import SavedDocument from '../components/SavedDocument'
import UploadBox from '../components/UploadBox'
import { PageTitle } from '../components/ui'
import { keepDocument } from '../services/documentVault'
import { analyseJd } from '../services/jdService'
import { useCareerStore } from '../store/useCareerStore'

export default function JobMatch() {
  const { skills, analysed, jd, jdDoc, saveJd, deleteJd } = useCareerStore()
  const [replacing, setReplacing] = useState(false)
  const [message, setMessage] = useState('')

  const analyseJob = (text: string, file?: File) => {
    const result = analyseJd(text)
    saveJd(result, keepDocument('jd', text, file))
    setReplacing(false)
    setMessage(result.skills.length ? `Found ${result.skills.length} skills in this job. See the job match below.` : 'No known skills found in this job description.')
  }

  return (
    <>
      <PageTitle title="Job Match">Add a job description to see how your skills compare. Files are read in your browser and never uploaded.</PageTitle>
      {jd && <SavedDocument kind="jd" title="Your job description (JD)" info={jdDoc} message={message} replacing={replacing} onReplace={() => setReplacing(!replacing)} onDelete={() => { deleteJd(); setReplacing(false); setMessage('') }} />}
      {(!jd || replacing) && <UploadBox title={jd ? 'Add a new job description' : 'Add a job description (JD)'} note={jd ? 'This replaces the current job description.' : undefined} pasteLabel="Or paste the job description" action="Analyse this job" onText={analyseJob} />}
      {jd && <JdAnalytics jd={jd} owned={skills.map((s) => s.id)} hasResume={analysed} />}
    </>
  )
}
