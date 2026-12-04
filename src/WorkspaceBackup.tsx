import { isFarsi, tr } from './i18n'
import { ArrowLeft, Download } from 'lucide-react'
import { useState } from 'react'
import { mergeWorkspace, readWorkspace } from './library'
import { parseWorkspaceBackup, workspaceFormat, type Workspace } from './workspace'

export default function WorkspaceBackup({ ready, backLabel, onBack, onRestored }: {
  ready: boolean
  backLabel: string
  onBack: () => void
  onRestored: (workspace: Workspace) => void
}) {
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  async function download() {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const workspace = await readWorkspace()
      const backup = JSON.stringify({ format: workspaceFormat, ...workspace })
      const url = URL.createObjectURL(new Blob([backup], { type: 'application/json' }))
      const link = document.createElement('a')
      link.href = url
      link.download = 'stillroom-workspace.json'
      document.body.append(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      setNotice('Workspace backup downloaded.')
    } catch {
      setError('Could not download the workspace. Check browser storage and try again.')
    } finally {
      setBusy(false)
    }
  }

  async function restore(file: File) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const workspace = parseWorkspaceBackup(await file.text())
      const added = await mergeWorkspace(workspace)
      try { onRestored(await readWorkspace()) }
      catch {
        setNotice('Backup restored. Reload to refresh the workspace.')
        return
      }
      const labels = [
        added.exams && `${added.exams} exam ${added.exams === 1 ? 'attempt' : 'attempts'}`,
        added.lectures && `${added.lectures} ${added.lectures === 1 ? 'lecture' : 'lectures'}`,
        added.reviewDates && `${added.reviewDates} review ${added.reviewDates === 1 ? 'date' : 'dates'}`,
        added.dailySubjects && `${added.dailySubjects} daily ${added.dailySubjects === 1 ? 'subject' : 'subjects'}`,
        added.feynmanSessions && `${added.feynmanSessions} Feynman ${added.feynmanSessions === 1 ? 'session' : 'sessions'}`,
        added.dailyQuestions && `${added.dailyQuestions} daily ${added.dailyQuestions === 1 ? 'question' : 'questions'}`,
      ].filter(Boolean)
      const faLabels = [
        added.exams && `${added.exams} تلاش آزمون`, added.lectures && `${added.lectures} درس`,
        added.reviewDates && `${added.reviewDates} تاریخ مرور`, added.feynmanSessions && `${added.feynmanSessions} جلسه فاینمن`,
        added.dailySubjects && `${added.dailySubjects} درس روزانه`, added.dailyQuestions && `${added.dailyQuestions} پرسش روز`,
      ].filter(Boolean)
      setNotice(labels.length ? isFarsi() ? `${faLabels.join('، ')} بازیابی شد.` : `Restored ${labels.join(', ')}.` : 'No new items to restore.')
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not restore the workspace. Check browser storage and try again.')
    } finally {
      setBusy(false)
    }
  }

  return <main className="exam-library workspace-backup">
    <button className="back-link" onClick={onBack} disabled={busy}><ArrowLeft size={15} /> {backLabel}</button>
    <h1>{tr("Workspace backup")}</h1>
    <p>{tr("Save your exams, lectures, Feynman sessions, drafts, review dates, and daily questions in one file. Restoring adds missing items and keeps the progress already on this device.")}</p>
    <div className="workspace-backup-actions">
      <button className="primary-button" disabled={!ready || busy} onClick={download}><Download size={16} /> {' '}{tr("Download workspace backup")}</button>
      <label className="backup-input">
        {tr("Restore backup")}{' '}<input type="file" accept=".json,application/json" disabled={!ready || busy} onChange={event => {
          const file = event.currentTarget.files?.[0]
          event.currentTarget.value = ''
          if (file) void restore(file)
        }} />
      </label>
    </div>
    {error && <p role="alert">{tr(error)}</p>}
    {notice && <p role="status">{tr(notice)}</p>}
  </main>
}
