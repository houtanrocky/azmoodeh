import { isFarsi, tr } from './i18n'
import { Pagination, usePagination } from './Pagination'
import { useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import type { topicStatistics } from './questionHistory'

export default function TopicStatistics({ topics, ready, onBack, onPractice }: {
  topics: ReturnType<typeof topicStatistics>
  ready: boolean
  onBack: () => void
  onPractice: (topic: string) => void
}) {
  const [topic, setTopic] = useState('')
  const visibleTopics = topic ? topics.filter(item => item.key === topic) : topics
  const pagination = usePagination(visibleTopics)

  return <main className="exam-library">
    <button className="back-link" onClick={onBack}><ArrowLeft size={15} /> {' '}{tr("Exams")}</button>
    <h1>{tr("Topic statistics")}</h1>
    {topics.length === 0 ? <p>{ready ? tr("Start an exam to see your progress by topic.") : tr("Loading your exam history...")}</p> : <>
      <p>{tr("Accuracy is based on graded answers. Each saved attempt counts separately, including exams in progress.")}</p>
      <label className="topic-filter">{tr("Filter by topic")}{' '}<select value={topic} onChange={event => { setTopic(event.target.value); pagination.setPage(1) }}>
          <option value="">{tr("All topics")}</option>
          {topics.map(item => <option key={item.key} value={item.key}>{item.topic}</option>)}
        </select>
      </label>
      {pagination.items.map(item => {
        const graded = item.correct + item.review
        return <article key={item.key}>
          <h2>{item.topic}</h2>
          <p>{graded ? isFarsi() ? `${Math.round(item.correct / graded * 100)}٪ دقت (${item.correct} از ${graded} پاسخ ارزیابی‌شده)` : `${Math.round(item.correct / graded * 100)}% accuracy (${item.correct} of ${graded} graded)` : tr("No graded answers yet")}</p>
          <dl className="topic-metrics">
            <div><dt>{tr("Correct")}</dt><dd>{item.correct}</dd></div>
            <div><dt>{tr("Needs review")}</dt><dd>{item.review}</dd></div>
            <div><dt>{tr("Ungraded")}</dt><dd>{item.ungraded}</dd></div>
            <div><dt>{tr("Unanswered")}</dt><dd>{item.unanswered}</dd></div>
            <div><dt>{tr("Used hints")}</dt><dd>{item.hinted}</dd></div>
          </dl>
          {item.practice > 0 && <button className="secondary-button" onClick={() => onPractice(item.key)}>{tr("Practice from mistakes")}</button>}
        </article>
      })}
      <Pagination {...pagination} onChange={pagination.setPage} label="Topics" />
    </>}
  </main>
}
