import { tr } from './i18n'

export default function QuestionSources({ sources }: { sources?: string[] }) {
  if (!sources?.length) return null

  return <div className="question-sources">
    <strong>{tr('Source references')}</strong>
    <ul>{sources.map((source, index) => <li key={index} dir="auto">{source}</li>)}</ul>
  </div>
}
