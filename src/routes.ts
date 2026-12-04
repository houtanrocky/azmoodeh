import { matchRoutes } from 'react-router-dom'

export type Screen = 'library' | 'welcome' | 'run' | 'results' | 'statistics' | 'lectures' | 'lecture' | 'backup' | 'daily' | 'mistakes' | 'feynman' | 'notfound'
const routes = [
  { path: '/', screen: 'welcome' }, { path: '/study', screen: 'welcome' },
  { path: '/exams', screen: 'library' }, { path: '/exam/:id', screen: 'run' },
  { path: '/exam/:id/results', screen: 'results' }, { path: '/lectures', screen: 'lectures' },
  { path: '/lecture/:id', screen: 'lecture' }, { path: '/feynman', screen: 'feynman' },
  { path: '/feynman/:id', screen: 'feynman' }, { path: '/daily', screen: 'daily' },
  { path: '/mistakes', screen: 'mistakes' }, { path: '/statistics', screen: 'statistics' },
  { path: '/backup', screen: 'backup' },
] as const
export function resolveRoute(pathname: string) {
  const match = matchRoutes([...routes], pathname)?.[0]
  return { screen: (match?.route.screen ?? 'notfound') as Screen, id: match?.params.id }
}
export const screenPaths: Partial<Record<Screen, string>> = {
  welcome: '/study', library: '/exams', lectures: '/lectures', feynman: '/feynman',
  daily: '/daily', mistakes: '/mistakes', statistics: '/statistics', backup: '/backup',
}
export const itemPath = (kind: 'exam' | 'lecture' | 'feynman', id: string) => `/${kind}/${encodeURIComponent(id)}`
